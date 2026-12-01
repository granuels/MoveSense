/**
 * ChatBox.tsx — "Ask the coach": a small chat under the coach's note.
 *
 * Shows the conversation (your questions on the right, the coach's answers
 * on the left in its handwriting), a few one-click suggested questions, and
 * a text box. Any move you type (Nf3, exd5, O-O…) is checked by Stockfish
 * before the coach answers, so it explains facts rather than guessing.
 *
 * LAYOUT: on wide screens the conversation scrolls INSIDE its box (the
 * absolute-layer trick, as in MoveList), so a long chat never pushes the
 * page taller. The newest message scrolls into view automatically.
 *
 * "Dumb": messages and the ask() function come from useChat via props.
 */
"use client";

import { useEffect, useRef, useState } from "react";
import type { ChatMessage } from "@/hooks/useChat";

type Props = {
  messages: ChatMessage[];
  busy: boolean;
  suggestions: string[]; // one-click questions, e.g. "Why not d4?"
  onAsk: (question: string) => void;
};

export function ChatBox({ messages, busy, suggestions, onAsk }: Props) {
  const [draft, setDraft] = useState("");
  const listRef = useRef<HTMLDivElement>(null);
  const last = messages.at(-1);

  // Keep the newest message in view as it streams in.
  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight });
  }, [messages.length, last?.text]);

  function send(question: string) {
    if (!question.trim() || busy) return;
    onAsk(question);
    setDraft("");
  }

  return (
    <div className="flex min-h-32 flex-1 flex-col gap-2">
      <p className="text-[11px] font-semibold tracking-[0.16em] text-muted uppercase">Ask the coach</p>

      <div className="relative min-h-16 flex-1">
        <div ref={listRef} className="flex max-h-72 flex-col gap-2 overflow-y-auto pr-1 lg:absolute lg:inset-0 lg:max-h-none">
          {messages.length === 0 ? (
            <div className="flex flex-wrap gap-1.5">
              {suggestions.map((s) => (
                <button
                  key={s}
                  onClick={() => send(s)}
                  className="rounded-full border border-gilt/50 bg-card px-3 py-1 text-xs font-semibold text-ink transition hover:bg-wash"
                >
                  {s}
                </button>
              ))}
            </div>
          ) : (
            messages.map((m) => (
              <p
                key={m.id}
                data-chat-role={m.role}
                data-chat-status={m.status}
                className={
                  m.role === "user"
                    ? "ml-6 self-end rounded-lg rounded-br-sm bg-accent px-3 py-1.5 text-sm text-white"
                    : `mr-4 self-start rounded-lg rounded-bl-sm border border-dashed border-gilt/50 bg-[#fffdf7] px-3 py-1.5 font-hand text-[15px] leading-snug ${
                        m.status === "error" ? "text-muted" : "text-ink"
                      }`
                }
              >
                {m.text || (m.status === "streaming" ? <span className="animate-pulse text-muted">checking the board…</span> : "")}
                {m.role === "coach" && m.status === "streaming" && m.text && <span className="ml-1 animate-pulse text-accent">✒</span>}
              </p>
            ))
          )}
        </div>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          send(draft);
        }}
        className="flex gap-2"
      >
        <input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          maxLength={400}
          placeholder="e.g. Why not Nf3?"
          aria-label="Ask the coach a question"
          className="min-w-0 flex-1 rounded-md border border-gilt/50 bg-card px-3 py-1.5 text-sm outline-none placeholder:text-muted/70 focus:border-accent"
        />
        <button
          type="submit"
          disabled={busy || !draft.trim()}
          className="rounded-md bg-accent px-3 py-1.5 text-sm font-semibold text-white transition hover:brightness-110 disabled:opacity-40"
        >
          Ask
        </button>
      </form>
    </div>
  );
}
