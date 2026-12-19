export type LLMProviderName = "openai" | "anthropic" | "gemini" | "local";

export interface LLMToolDefinition {
  name: string;
  description: string;
  parameters: Record<string, unknown>;
}

export interface LLMToolCall {
  id: string;
  name: string;
  arguments: Record<string, unknown>;
}

export interface LLMChatMessage {
  role: "system" | "user" | "assistant" | "tool";
  content: string;
  toolCallId?: string;
  toolName?: string;
  toolCalls?: LLMToolCall[];
}

export interface LLMCompletionResult {
  content: string;
  toolCalls: LLMToolCall[];
  provider: LLMProviderName;
}

export function detectLLMProvider(): LLMProviderName {
  const forced = process.env.LLM_PROVIDER?.toLowerCase();
  if (forced === "openai" && process.env.OPENAI_API_KEY) return "openai";
  if (forced === "anthropic" && process.env.ANTHROPIC_API_KEY) return "anthropic";
  if (forced === "gemini" && process.env.GEMINI_API_KEY) return "gemini";
  if (forced === "local") return "local";

  if (
    process.env.OPENAI_API_KEY &&
    !process.env.OPENAI_API_KEY.startsWith("sk-...")
  ) {
    return "openai";
  }
  if (process.env.ANTHROPIC_API_KEY) return "anthropic";
  if (process.env.GEMINI_API_KEY) return "gemini";
  return "local";
}

async function callOpenAI(
  messages: LLMChatMessage[],
  tools: LLMToolDefinition[]
): Promise<LLMCompletionResult> {
  const model = process.env.OPENAI_MODEL || "gpt-4o-mini";
  const body = {
    model,
    temperature: 0.2,
    messages: messages.map((m) => {
      if (m.role === "tool") {
        return {
          role: "tool",
          tool_call_id: m.toolCallId,
          content: m.content,
        };
      }
      if (m.role === "assistant" && m.toolCalls?.length) {
        return {
          role: "assistant",
          content: m.content || null,
          tool_calls: m.toolCalls.map((tc) => ({
            id: tc.id,
            type: "function",
            function: {
              name: tc.name,
              arguments: JSON.stringify(tc.arguments),
            },
          })),
        };
      }
      return { role: m.role, content: m.content };
    }),
    ...(tools.length > 0
      ? {
          tools: tools.map((t) => ({
            type: "function",
            function: {
              name: t.name,
              description: t.description,
              parameters: t.parameters,
            },
          })),
        }
      : {}),
  };

  const res = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
    },
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    throw new Error(`OpenAI API error: ${res.status}`);
  }

  const json = (await res.json()) as {
    choices: Array<{
      message: {
        content?: string | null;
        tool_calls?: Array<{
          id: string;
          function: { name: string; arguments: string };
        }>;
      };
    }>;
  };

  const msg = json.choices?.[0]?.message;
  const toolCalls: LLMToolCall[] = (msg?.tool_calls ?? []).map((tc) => ({
    id: tc.id,
    name: tc.function.name,
    arguments: JSON.parse(tc.function.arguments || "{}") as Record<
      string,
      unknown
    >,
  }));

  return {
    content: msg?.content ?? "",
    toolCalls,
    provider: "openai",
  };
}

async function callAnthropic(
  messages: LLMChatMessage[],
  tools: LLMToolDefinition[]
): Promise<LLMCompletionResult> {
  const model = process.env.ANTHROPIC_MODEL || "claude-3-5-sonnet-latest";
  const systemText = messages
    .filter((m) => m.role === "system")
    .map((m) => m.content)
    .join("\n\n");

  const converted = messages
    .filter((m) => m.role !== "system")
    .map((m) => {
      if (m.role === "tool") {
        return {
          role: "user",
          content: [
            {
              type: "tool_result",
              tool_use_id: m.toolCallId,
              content: m.content,
            },
          ],
        };
      }
      if (m.role === "assistant" && m.toolCalls?.length) {
        return {
          role: "assistant",
          content: [
            ...(m.content ? [{ type: "text", text: m.content }] : []),
            ...m.toolCalls.map((tc) => ({
              type: "tool_use",
              id: tc.id,
              name: tc.name,
              input: tc.arguments,
            })),
          ],
        };
      }
      return { role: m.role, content: m.content };
    });

  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-api-key": process.env.ANTHROPIC_API_KEY as string,
      "anthropic-version": "2023-06-01",
    },
    body: JSON.stringify({
      model,
      max_tokens: 1024,
      system: systemText,
      messages: converted,
      ...(tools.length > 0
        ? {
            tools: tools.map((t) => ({
              name: t.name,
              description: t.description,
              input_schema: t.parameters,
            })),
          }
        : {}),
    }),
  });

  if (!res.ok) {
    throw new Error(`Anthropic API error: ${res.status}`);
  }

  const json = (await res.json()) as {
    content: Array<
      | { type: "text"; text: string }
      | {
          type: "tool_use";
          id: string;
          name: string;
          input: Record<string, unknown>;
        }
    >;
  };

  const textParts: string[] = [];
  const toolCalls: LLMToolCall[] = [];
  for (const block of json.content ?? []) {
    if (block.type === "text") textParts.push(block.text);
    if (block.type === "tool_use") {
      toolCalls.push({ id: block.id, name: block.name, arguments: block.input });
    }
  }

  return {
    content: textParts.join("\n"),
    toolCalls,
    provider: "anthropic",
  };
}

async function callGemini(
  messages: LLMChatMessage[],
  tools: LLMToolDefinition[]
): Promise<LLMCompletionResult> {
  const model = process.env.GEMINI_MODEL || "gemini-2.5-flash";
  const key = process.env.GEMINI_API_KEY as string;
  const systemText = messages
    .filter((m) => m.role === "system")
    .map((m) => m.content)
    .join("\n\n");

  const contents = messages
    .filter((m) => m.role !== "system")
    .map((m) => {
      if (m.role === "tool") {
        return {
          role: "user",
          parts: [
            {
              functionResponse: {
                name: m.toolName || "tool",
                response: { result: m.content },
              },
            },
          ],
        };
      }
      if (m.role === "assistant" && m.toolCalls?.length) {
        return {
          role: "model",
          parts: m.toolCalls.map((tc) => ({
            functionCall: { name: tc.name, args: tc.arguments },
          })),
        };
      }
      return {
        role: m.role === "assistant" ? "model" : "user",
        parts: [{ text: m.content }],
      };
    });

  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(
      key
    )}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: systemText }] },
        contents,
        ...(tools.length > 0
          ? {
              tools: [
                {
                  functionDeclarations: tools.map((t) => ({
                    name: t.name,
                    description: t.description,
                    parameters: t.parameters,
                  })),
                },
              ],
            }
          : {}),
      }),
    }
  );

  if (!res.ok) {
    throw new Error(`Gemini API error: ${res.status}`);
  }

  const json = (await res.json()) as {
    candidates?: Array<{
      content?: {
        parts?: Array<{
          text?: string;
          functionCall?: { name: string; args: Record<string, unknown> };
        }>;
      };
    }>;
  };

  const parts = json.candidates?.[0]?.content?.parts ?? [];
  const textParts: string[] = [];
  const toolCalls: LLMToolCall[] = [];
  parts.forEach((p, idx) => {
    if (p.text) textParts.push(p.text);
    if (p.functionCall) {
      toolCalls.push({
        id: `gem_${idx}_${Date.now()}`,
        name: p.functionCall.name,
        arguments: p.functionCall.args ?? {},
      });
    }
  });

  return {
    content: textParts.join("\n"),
    toolCalls,
    provider: "gemini",
  };
}

export async function generateChatCompletion(params: {
  messages: LLMChatMessage[];
  tools?: LLMToolDefinition[];
  provider?: LLMProviderName;
}): Promise<LLMCompletionResult> {
  const provider = params.provider ?? detectLLMProvider();
  const tools = params.tools ?? [];

  if (provider === "openai") return callOpenAI(params.messages, tools);
  if (provider === "anthropic") return callAnthropic(params.messages, tools);
  if (provider === "gemini") return callGemini(params.messages, tools);

  // Local fallback is handled deterministically by the orchestrator when provider === "local"
  return {
    content: "",
    toolCalls: [],
    provider: "local",
  };
}

export async function generateSimpleText(
  systemPrompt: string,
  userPrompt: string
): Promise<{ text: string; provider: LLMProviderName }> {
  const provider = detectLLMProvider();
  if (provider === "local") {
    return { text: "", provider: "local" };
  }
  const result = await generateChatCompletion({
    provider,
    messages: [
      { role: "system", content: systemPrompt },
      { role: "user", content: userPrompt },
    ],
  });
  return { text: result.content, provider: result.provider };
}
