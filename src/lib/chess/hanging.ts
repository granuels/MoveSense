/**
 * hanging.ts — finds "hanging" pieces: pieces the opponent can win.
 *
 * THE RULE (a simple heuristic, the same one club coaches teach)
 * A piece is hanging if an enemy piece attacks it AND either
 *   1. nothing defends it (a free piece), or
 *   2. the cheapest attacker is worth LESS than it (e.g. a pawn attacking a
 *      knight: even if the knight is defended, pawn-takes-knight wins material).
 * Kings are skipped (they can't be captured).
 *
 * HOW WE KNOW WHO ATTACKS WHAT
 * chess.js's `attackers(square, color)` lists the squares of all `color`
 * pieces that hit `square`. Asking it for the piece's OWN colour gives its
 * defenders (it counts pieces "attacking" a square their own side occupies).
 *
 * WHAT IT DOESN'T DO (on purpose, it's a heuristic)
 * It doesn't play out long capture sequences, pins, or tactics; Stockfish's
 * score already covers the real truth. This exists to give the AI coach a
 * concrete, human-sized fact: "your bishop on c4 was left undefended".
 *
 * Pure function. Tested in hanging.test.ts.
 */
import { Chess, type Color, type PieceSymbol, type Square } from "chess.js";
import { PIECE_VALUES } from "./material";

export type HangingPiece = {
  square: Square;
  piece: PieceSymbol;
  color: Color;
  defended: boolean; // false = completely free; true = attacked by a cheaper piece
  cheapestAttacker: PieceSymbol;
};

// As an ATTACKER the king is the "most expensive" piece: it can only take
// undefended pieces, so it should never count as "cheaper than the target".
const attackerValue = (type: PieceSymbol) => (type === "k" ? Infinity : PIECE_VALUES[type]);

/** Pieces of `color` that are hanging in the position `fen`. */
export function findHangingPieces(fen: string, color: Color): HangingPiece[] {
  const chess = new Chess(fen);
  const enemy: Color = color === "w" ? "b" : "w";
  const result: HangingPiece[] = [];

  for (const square of chess.board().flat()) {
    if (!square || square.color !== color || square.type === "k") continue;

    const attackers = chess.attackers(square.square, enemy).map((sq) => chess.get(sq)!.type);
    if (attackers.length === 0) continue;
    const cheapest = attackers.reduce((a, b) => (attackerValue(b) < attackerValue(a) ? b : a));
    const defended = chess.attackers(square.square, color).length > 0;

    if (!defended || attackerValue(cheapest) < PIECE_VALUES[square.type]) {
      result.push({ square: square.square, piece: square.type, color, defended, cheapestAttacker: cheapest });
    }
  }
  // Most valuable first: "your queen is hanging" matters more than a pawn.
  return result.sort((a, b) => PIECE_VALUES[b.piece] - PIECE_VALUES[a.piece]);
}
