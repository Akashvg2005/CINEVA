"use client";

import { useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowRight,
  Bot,
  CheckCircle2,
  Send,
  Sparkles,
  X,
} from "lucide-react";
import type { PendingProposal } from "@/lib/assistant-tools";

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  toolsUsed?: string[];
  pendingProposal?: PendingProposal | null;
  heldConfirmation?: {
    showId: string;
    seatCodes: string[];
    expiresAt: string;
    checkoutPath: string;
  } | null;
}

function getOrCreateHolderToken(): string {
  if (typeof window === "undefined") return "cnv_assistant_default";
  let token = window.sessionStorage.getItem("cineva_holder_token");
  if (!token) {
    token = `cnv_${crypto.randomUUID().replace(/-/g, "")}`;
    window.sessionStorage.setItem("cineva_holder_token", token);
  }
  return token;
}

const SAMPLE_PROMPTS = [
  "Two seats for the 7pm show this Friday near the center",
  "Four IMAX seats tomorrow evening",
  "Two couple seats for Glass Meridian tonight",
];

export function BookingAssistant() {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [pendingProposal, setPendingProposal] =
    useState<PendingProposal | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: "welcome",
      role: "assistant",
      content:
        "Welcome to CINEVA Concierge. Ask for a showtime and seating preference (e.g., \"two seats for the 7pm show this Friday near the center\"). I will always ask your confirmation before locking seats.",
    },
  ]);

  const sendMessage = async (textToSend: string) => {
    const trimmed = textToSend.trim();
    if (!trimmed || loading) return;

    const userMsg: ChatMessage = {
      id: `u_${crypto.randomUUID()}`,
      role: "user",
      content: trimmed,
    };

    const nextMessages = [...messages, userMsg];
    setMessages(nextMessages);
    setInput("");
    setLoading(true);

    try {
      const res = await fetch("/api/assistant", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: nextMessages
            .filter((m) => m.id !== "welcome")
            .map((m) => ({ role: m.role, content: m.content })),
          holderToken: getOrCreateHolderToken(),
          pendingProposal,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setMessages((prev) => [
          ...prev,
          {
            id: `e_${crypto.randomUUID()}`,
            role: "assistant",
            content: data.error || "Sorry, I couldn't process that request.",
          },
        ]);
        return;
      }

      setPendingProposal(data.pendingProposal ?? null);
      setMessages((prev) => [
        ...prev,
        {
          id: `a_${crypto.randomUUID()}`,
          role: "assistant",
          content: data.reply,
          toolsUsed: data.toolsUsed,
          pendingProposal: data.pendingProposal ?? null,
          heldConfirmation: data.heldConfirmation ?? null,
        },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: `e_${crypto.randomUUID()}`,
          role: "assistant",
          content: "Network error reaching booking assistant.",
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="no-print fixed bottom-5 right-5 z-50">
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: 18, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 18, scale: 0.96 }}
            transition={{ duration: 0.22 }}
            role="dialog"
            aria-label="CINEVA AI Booking Assistant"
            className="mb-3 flex h-[540px] w-[min(92vw,410px)] flex-col overflow-hidden rounded-3xl border border-white/15 bg-[#09090F]/95 shadow-2xl backdrop-blur-2xl"
          >
            {/* Header */}
            <div className="flex items-center justify-between border-b border-white/10 px-5 py-3.5">
              <div className="flex items-center gap-2.5">
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-amber-400/15 border border-amber-400/40">
                  <Sparkles className="h-4 w-4 text-amber-300" />
                </span>
                <div>
                  <h2 className="font-serif text-lg font-semibold text-white leading-none">
                    CINEVA Concierge
                  </h2>
                  <p className="mt-0.5 font-mono text-[10px] text-zinc-400">
                    Personal Ticket Concierge
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close booking assistant"
                className="rounded-full p-1.5 text-zinc-400 hover:bg-white/10 hover:text-white transition"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Messages */}
            <div className="flex-1 space-y-3.5 overflow-y-auto p-4 text-sm">
              {messages.map((msg) => (
                <div
                  key={msg.id}
                  className={`flex flex-col ${
                    msg.role === "user" ? "items-end" : "items-start"
                  }`}
                >
                  <div
                    className={`max-w-[88%] rounded-2xl px-3.5 py-2.5 leading-relaxed whitespace-pre-wrap ${
                      msg.role === "user"
                        ? "bg-amber-400 text-black font-medium"
                        : "border border-white/10 bg-white/[0.04] text-zinc-200"
                    }`}
                  >
                    {msg.content}
                  </div>

                  {msg.pendingProposal && (
                    <div className="mt-2 w-[90%] rounded-2xl border border-amber-400/35 bg-amber-400/10 p-3 space-y-2">
                      <div className="font-mono text-[10px] uppercase tracking-wider text-amber-300">
                        Awaiting Your Confirmation
                      </div>
                      <div className="text-xs text-white font-medium">
                        {msg.pendingProposal.movieTitle} •{" "}
                        {msg.pendingProposal.timeLabel}
                      </div>
                      <div className="text-xs text-zinc-300">
                        Seats:{" "}
                        <span className="font-mono font-bold text-white">
                          {msg.pendingProposal.seatCodes.join(", ")}
                        </span>{" "}
                        ({msg.pendingProposal.totalPriceFormatted})
                      </div>
                      <button
                        type="button"
                        disabled={loading}
                        onClick={() => sendMessage("Yes, confirm and hold these seats")}
                        className="w-full rounded-full bg-amber-400 py-2 text-xs font-semibold text-black hover:bg-amber-300 transition"
                      >
                        Confirm & Hold Seats (10 min)
                      </button>
                    </div>
                  )}

                  {msg.heldConfirmation && (
                    <div className="mt-2 w-[90%] rounded-2xl border border-emerald-400/35 bg-emerald-400/10 p-3 space-y-2">
                      <div className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider text-emerald-300">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Seats Locked for 10 Min
                      </div>
                      <div className="text-xs text-zinc-200">
                        Seats{" "}
                        <span className="font-mono font-bold text-white">
                          {msg.heldConfirmation.seatCodes.join(", ")}
                        </span>{" "}
                        are held for you. Complete payment yourself on the checkout page:
                      </div>
                      <Link
                        href={msg.heldConfirmation.checkoutPath}
                        onClick={() => setOpen(false)}
                        className="flex w-full items-center justify-center gap-1.5 rounded-full bg-white py-2 text-xs font-semibold text-black hover:bg-zinc-200 transition"
                      >
                        Open 3D Seat Map & Checkout
                        <ArrowRight className="h-3.5 w-3.5" />
                      </Link>
                    </div>
                  )}
                </div>
              ))}

              {loading && (
                <div className="inline-flex items-center gap-2.5 rounded-full border border-white/[0.08] bg-[#16161d]/90 px-3.5 py-2 text-[11px] text-[#a39e95]">
                  <span className="flex items-center gap-1">
                    <span
                      className="h-1.5 w-1.5 rounded-full animate-pulse"
                      style={{ backgroundColor: "var(--cineva-accent)" }}
                    />
                    <span
                      className="h-1.5 w-1.5 rounded-full animate-pulse [animation-delay:150ms]"
                      style={{ backgroundColor: "var(--cineva-accent)" }}
                    />
                    <span
                      className="h-1.5 w-1.5 rounded-full animate-pulse [animation-delay:300ms]"
                      style={{ backgroundColor: "var(--cineva-accent)" }}
                    />
                  </span>
                  <span>Searching showtimes &amp; scoring seats</span>
                </div>
              )}
            </div>

            {/* Quick sample prompts */}
            {messages.length <= 2 && (
              <div className="flex gap-1.5 overflow-x-auto px-4 pb-2 no-scrollbar">
                {SAMPLE_PROMPTS.map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => sendMessage(p)}
                    className="shrink-0 rounded-full border border-white/15 bg-white/5 px-2.5 py-1 text-[11px] text-zinc-300 hover:bg-white/10 transition"
                  >
                    {p}
                  </button>
                ))}
              </div>
            )}

            {/* Input */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                sendMessage(input);
              }}
              className="flex items-center gap-2 border-t border-white/10 p-3"
            >
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Ask for showtimes or seats..."
                aria-label="Message booking assistant"
                className="flex-1 rounded-full border border-white/15 bg-black/60 px-4 py-2 text-xs text-white placeholder:text-zinc-500 focus:border-white/40 focus:outline-none"
              />
              <button
                type="submit"
                disabled={loading || !input.trim()}
                aria-label="Send message"
                className="flex h-9 w-9 items-center justify-center rounded-full bg-amber-400 text-black hover:bg-amber-300 transition disabled:opacity-40"
              >
                <Send className="h-4 w-4" />
              </button>
            </form>
          </motion.div>
        )}
      </AnimatePresence>

      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-label="Toggle AI booking assistant"
        className="cineva-btn-glass rounded-full border-[var(--cineva-accent)]/40 px-4 py-3 text-xs font-semibold shadow-2xl"
      >
        <Bot className="h-4 w-4" style={{ color: "var(--cineva-accent)" }} />
        <span>AI Concierge</span>
      </button>
    </div>
  );
}
