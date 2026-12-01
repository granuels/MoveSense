/**
 * boardTheme.tsx — how the board LOOKS: square colours and piece artwork.
 *
 * WHY A SEPARATE FILE
 * ChessBoard.tsx handles behaviour (passing drops to the hook). Keeping the
 * look here means restyling the board never touches game code, and swapping
 * the whole theme is a change to this one file.
 *
 * THE PIECES
 * "Fantasy" by Maurizio Monge, as used by Lichess (MIT license, credit in
 * public/pieces/fantasy/LICENSE.md): medieval-styled pieces (brick towers,
 * crowned kings, bishops with staffs) that suit the lavender-court theme
 * while staying easy to read. (The earlier "staunty" set was removed before
 * launch: its license, CC BY-NC-SA, forbids commercial use. Any other set
 * can be dropped into public/pieces/<name>/ and chosen with PIECE_SET.)
 * The SVG files live in /public, which Next.js serves as plain static files,
 * so the browser downloads and caches each one once.
 *
 * HOW CUSTOM PIECES WORK IN react-chessboard
 * It takes an object mapping a piece code ("wK" = white king, "bN" = black
 * knight, ...) to a function that returns what to draw for that piece.
 * We return a small <svg> wrapper that displays the artwork file via <image>.
 * Why this shape?
 *  - An <svg> with a viewBox keeps its square shape inside the library's
 *    flex-box square, just like the library's own default pieces. (A plain
 *    <div> with height: 100% collapsed to zero height and was invisible.)
 *  - Unlike an <img> tag, an SVG <image> can't be dragged natively by the
 *    browser, which would fight with the board's own drag-and-drop.
 */
import type { CSSProperties } from "react";
import type { PieceRenderObject } from "react-chessboard";

// Lavender & indigo: the page's colours, deep enough that both the light
// and dark pieces stand out on every square.
const LIGHT = "#ECE8F8";
const DARK = "#8378C6";

/** Which folder under /public/pieces the artwork comes from. */
export const PIECE_SET = "fantasy";
/** URL of one piece image, e.g. pieceUrl("wN") → "/pieces/fantasy/wN.svg". */
export const pieceUrl = (code: string) => `/pieces/${PIECE_SET}/${code}.svg`;

const PIECE_CODES = ["wK", "wQ", "wR", "wB", "wN", "wP", "bK", "bQ", "bR", "bB", "bN", "bP"];

// Build { wK: () => <div …/>, wQ: … } for all 12 pieces in one loop.
export const pieces: PieceRenderObject = Object.fromEntries(
  PIECE_CODES.map((code) => [
    code,
    // svgStyle is passed in by the library (e.g. while dragging); we forward it.
    (props?: { svgStyle?: CSSProperties }) => (
      <svg viewBox="0 0 50 50" width="100%" height="100%" style={props?.svgStyle} role="img" aria-label={code}>
        <image href={pieceUrl(code)} width="50" height="50" />
      </svg>
    ),
  ]),
);

export const lightSquareStyle: CSSProperties = { backgroundColor: LIGHT };
export const darkSquareStyle: CSSProperties = { backgroundColor: DARK };

// Coordinates (a–h, 1–8) use the OPPOSITE square's colour so they stay readable.
export const lightSquareNotationStyle: CSSProperties = { color: DARK, fontWeight: 500 };
export const darkSquareNotationStyle: CSSProperties = { color: LIGHT, fontWeight: 500 };

// Soft glow on the square a dragged piece is hovering over (the default is a thin black line).
export const dropSquareStyle: CSSProperties = { boxShadow: "inset 0 0 0 4px rgba(255, 255, 255, 0.55)" };

// ---- Square highlights (layered on top of the square colour) ----
// Tints use backgroundColor and markers use backgroundImage, so a square can
// show both at once (e.g. a capture ring on the square the opponent just moved to).
export const highlight = {
  // Old gold, faint: "this just moved" / "this is picked up" (reads on both square colours).
  lastMove: { backgroundColor: "rgba(246, 205, 98, 0.62)" },
  selected: { backgroundColor: "rgba(246, 205, 98, 0.85)" },
  // Small dark dot in the middle: "you can move here".
  target: { backgroundImage: "radial-gradient(circle, rgba(20, 20, 20, 0.28) 17%, transparent 19%)", cursor: "pointer" },
  // Ring around the edge: "you can capture here" (a dot would hide under the piece).
  capture: { backgroundImage: "radial-gradient(circle, transparent 66%, rgba(20, 20, 20, 0.28) 68%)", cursor: "pointer" },
  // Red glow under a king that's in check.
  check: { backgroundImage: "radial-gradient(circle, rgba(230, 40, 40, 0.95) 0%, rgba(230, 40, 40, 0.5) 45%, transparent 72%)" },
} satisfies Record<string, CSSProperties>;

// Colour of the engine's best-move arrow.
// Colour of the "your best moves" arrows: royal violet.
export const bestMoveArrowColor = "rgba(90, 63, 200, 0.8)";

// The default scales a dragged piece to 120%; 110% feels less jumpy.
export const draggingPieceStyle: CSSProperties = { transform: "scale(1.1)" };
