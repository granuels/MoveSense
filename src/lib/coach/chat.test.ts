// Tests for chat.ts: the request contract and the prompt built from it.
import { describe, expect, it } from "vitest";
import { buildChatContext, buildChatMessages, CHAT_SYSTEM, ChatRequestSchema, formatMoveList, type ChatRequest } from "./chat";

const request: ChatRequest = {
  question: "why not Nf3?",
  history: [
    { role: "coach", text: "Welcome!" },
    { role: "user", text: "was Ba6 bad?" },
    { role: "coach", text: "Yes, the knight can take it." },
  ],
  context: {
    you: "w",
    moves: "1. e4 e5 2. Ba6",
    lastMove: {
      moveNumber: 2,
      color: "w",
      san: "Ba6",
      grade: "blunder",
      cpLoss: 710,
      evalBefore: "+0.30",
      evalAfter: "−6.80",
      bestSan: "Nf3",
      bestLine: ["Nf3"],
      opponentReply: ["Nxa6"],
      hanging: [{ piece: "b", square: "a6", defended: false, attacker: "n" }],
      checkmate: false,
    },
    options: [],
    whatIfs: [
      {
        san: "Nf3",
        when: "instead",
        grade: "best",
        evalForPlayer: "+0.30",
        bestSan: "Nf3",
        opponentReply: ["Nc6", "Bb5"],
        hanging: [],
        checkmate: false,
      },
    ],
    habits: [{ title: "Leaving pieces unprotected", times: 3 }],
    gameOver: null,
  },
};

describe("ChatRequestSchema", () => {
  it("accepts a real request", () => {
    expect(ChatRequestSchema.safeParse(request).success).toBe(true);
  });
  it("rejects an empty question and over-long history", () => {
    expect(ChatRequestSchema.safeParse({ ...request, question: "   " }).success).toBe(false);
    const long = Array.from({ length: 13 }, () => ({ role: "user" as const, text: "hi" }));
    expect(ChatRequestSchema.safeParse({ ...request, history: long }).success).toBe(false);
  });
});

describe("formatMoveList", () => {
  it("numbers the moves like a scoresheet", () => {
    expect(formatMoveList(["e4", "e5", "Nf3"])).toBe("1. e4 e5 2. Nf3");
  });
  it("keeps only the latest moves of a long game", () => {
    expect(formatMoveList(["e4", "e5", "Nf3", "Nc6"], 3)).toBe("1... e5 2. Nf3 Nc6");
  });
});

describe("buildChatMessages", () => {
  const messages = buildChatMessages(request);

  it("keeps the conversation (session memory), starting with the player", () => {
    expect(messages.map((m) => m.role)).toEqual(["user", "assistant", "user"]);
    expect(messages[0].content).toBe("was Ba6 bad?");
  });

  it("sends the facts and the question in the last message", () => {
    const last = messages.at(-1)!.content;
    expect(last).toContain("Player's last move: Ba6 (a blunder), better was Nf3");
    expect(last).toContain("What if Nf3 instead of the player's last move: the best move");
    expect(last).toContain("opponent's best reply: Nc6 Bb5");
    expect(last).toContain("Leaving pieces unprotected (3×)");
    expect(last).toMatch(/<player_question>\nwhy not Nf3\?\n<\/player_question>$/);
  });

  it("tells Claude to stick to the facts", () => {
    expect(CHAT_SYSTEM).toMatch(/Never invent moves/);
  });
});

describe("review context", () => {
  it("adds the game's turning points when given (review page)", () => {
    const req = ChatRequestSchema.parse({
      question: "What was my biggest mistake?",
      history: [],
      context: { you: "w", moves: "1. e4", lastMove: null, options: [], whatIfs: [], habits: [], gameOver: null, review: "Turning points of the game: move 12, you played Nf3?? (a blunder)" },
    });
    expect(buildChatContext(req.context)).toContain("- Turning points of the game: move 12");
  });
});
