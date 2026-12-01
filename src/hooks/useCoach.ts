/**
 * useCoach.ts — asks the AI coach about your latest move, and remembers answers.
 *
 * WHEN IT ASKS
 * As soon as your move's fact sheet is ready (Stockfish has finished grading
 * it), it streams an explanation from /api/coach. Only YOUR moves are
 * explained, not the bot's: they're the ones you learn from, and it halves
 * the cost.
 *
 * CANCELLING (AbortController)
 * If the move changes before the explanation finishes (you play on, undo, or
 * start a new game), the effect's cleanup aborts the request. Without this,
 * a slow answer about an OLD move could land under the NEW one, and we'd keep
 * paying for words nobody reads.
 *
 * REMEMBERING
 * Finished explanations are kept by move (its position + notation). Undo back
 * to a move and its explanation shows again instantly, with no new request.
 *
 * WHY THE FACTS ARE COMPARED AS TEXT
 * The fact sheet object is rebuilt on every render, but React effects re-run
 * when a dependency is a NEW object, even with identical contents; that would
 * cancel and restart the stream constantly. A JSON string with the same
 * contents is equal (===), so the effect only re-runs when a fact really changes.
 */
"use client";

import { useEffect, useState } from "react";
import { streamCoach, type CoachStats } from "@/lib/coach/client";
import type { CoachFacts } from "@/lib/coach/facts";

export type CoachNote = {
  status: "streaming" | "done" | "error";
  text: string;
  error?: string;
  stats?: CoachStats | null;
};

export function useCoach(facts: CoachFacts | null, enabled: boolean) {
  const [notes, setNotes] = useState<ReadonlyMap<string, CoachNote>>(() => new Map());
  const factsJson = facts ? JSON.stringify(facts) : null;
  const key = factsJson; // identical facts = same move = same explanation
  const existing = key ? notes.get(key) : undefined;
  const alreadyDone = existing?.status === "done";

  useEffect(() => {
    if (!enabled || !factsJson || alreadyDone) return;
    const controller = new AbortController();
    const update = (note: CoachNote) => setNotes((prev) => new Map(prev).set(factsJson, note));

    streamCoach(JSON.parse(factsJson) as CoachFacts, {
      signal: controller.signal,
      onText: (text) => update({ status: "streaming", text }),
    })
      .then((stats) => {
        if (controller.signal.aborted) return;
        setNotes((prev) => new Map(prev).set(factsJson, { status: "done", text: prev.get(factsJson)?.text ?? "", stats }));
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return; // we cancelled it ourselves: not an error
        update({ status: "error", text: "", error: error instanceof Error ? error.message : "The coach is unavailable." });
      });

    return () => controller.abort();
  }, [factsJson, enabled, alreadyDone]);

  if (!enabled || !key) return null;
  return existing ?? { status: "streaming" as const, text: "" };
}
