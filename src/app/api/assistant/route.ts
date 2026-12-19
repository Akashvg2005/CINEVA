import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { runBookingAssistantTurn } from "@/lib/assistant-tools";
import { assistantChatSchema } from "@/lib/validation";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = assistantChatSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid assistant request", issues: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const session = await auth();
    const result = await runBookingAssistantTurn({
      messages: parsed.data.messages,
      holderToken: parsed.data.holderToken,
      userId: session?.user?.id ?? null,
      pendingProposal: parsed.data.pendingProposal ?? null,
    });

    return NextResponse.json(result);
  } catch (err) {
    console.error("POST /api/assistant error:", err);
    return NextResponse.json(
      { error: "Booking assistant encountered an error" },
      { status: 500 }
    );
  }
}
