/**
 * useChat.ts — the "Ask the coach" conversation for the current game.
 *
 * SESSION MEMORY
 * Claude remembers nothing between requests, so THIS hook is the memory:
 * it keeps the messages, and each question is sent together with the recent
 * conversation (last 12 messages). A new game (new gameId) starts a fresh
 * conversation.
 *
 * WHAT HAPPENS WHEN YOU ASK
 *   1. Your question and an empty coach bubble appear straight away.
 *   2. `prepare(question)` builds the fact sheet. This may take a moment:
 *      any move you named is checked by Stockfish first (whatif.ts).
 *   3. The question + memory + facts go to /api/chat; the answer streams
 *      into the coach bubble word by word.
 * Asking again (or starting a new game) cancels an unfinished answer with
 * an AbortController, like the coach note does. Every message has an id, so
 * a late update from a cancelled answer can only touch ITS bubble.
 */
"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { ChatRequest } from "@/lib/coach/chat";
import { streamFromApi } from "@/lib/coach/client";

export type ChatMessage = { id: number; role: "user" | "coach"; text: string; status: "streaming" | "done" | "error" };

const MEMORY = 12; // how many earlier messages travel with each question

export function useChat(gameId: string, prepare: (question: string) => Promise<ChatRequest["context"]>) {
  const [state, setState] = useState<{ gameId: string; messages: ChatMessage[] }>({ gameId, messages: [] });
  const messages = useMemo(() => (state.gameId === gameId ? state.messages : []), [state, gameId]); // a new game → empty chat
  const controllerRef = useRef<AbortController | null>(null);
  const nextId = useRef(1);

  // New game or leaving the page: stop any answer still streaming.
  useEffect(() => () => controllerRef.current?.abort(), [gameId]);

  const ask = useCallback(
    async (question: string) => {
      const q = question.trim();
      if (!q) return;
      controllerRef.current?.abort();
      const controller = new AbortController();
      controllerRef.current = controller;

      const history = messages
        .filter((m) => m.status === "done" && m.text)
        .slice(-MEMORY)
        .map(({ role, text }) => ({ role, text }));
      const replyId = nextId.current + 1;
      nextId.current += 2;
      setState({
        gameId,
        messages: [
          ...messages,
          { id: replyId - 1, role: "user", text: q, status: "done" },
          { id: replyId, role: "coach", text: "", status: "streaming" },
        ],
      });
      // Update THIS answer's bubble (if we're still on the same game).
      const setReply = (text: string, status: ChatMessage["status"]) =>
        setState((s) =>
          s.gameId !== gameId ? s : { gameId, messages: s.messages.map((m) => (m.id === replyId ? { ...m, text, status } : m)) },
        );

      let text = "";
      try {
        const context = await prepare(q);
        if (controller.signal.aborted) throw new DOMException("Aborted", "AbortError");
        await streamFromApi(
          "/api/chat",
          { question: q, history, context },
          {
            signal: controller.signal,
            onText: (t) => {
              text = t;
              setReply(text, "streaming");
            },
          },
        );
        setReply(text, "done");
      } catch (error) {
        if (controller.signal.aborted) setReply(text || "(stopped)", "done");
        else setReply(error instanceof Error ? error.message : "The coach is unavailable.", "error");
      }
    },
    [gameId, messages, prepare],
  );

  const busy = messages.at(-1)?.status === "streaming";
  return { messages, ask, busy };
}
