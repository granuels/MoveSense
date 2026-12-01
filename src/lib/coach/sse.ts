/**
 * sse.ts — reads a Server-Sent Events (SSE) stream.
 *
 * WHAT IS SSE?
 * A simple way for a server to send many small messages over ONE HTTP
 * response, as they happen. It's plain text; each message ("event") is a few
 * lines followed by a blank line:
 *
 *   event: text
 *   data: {"text":"Your bishop"}
 *
 *   event: text
 *   data: {"text":" was left undefended"}
 *
 * Our /api/coach route sends a "text" event per chunk Claude writes, then
 * "done" (or "error"). That's how the explanation appears word by word.
 *
 * WHY A PARSER IS NEEDED
 * The network delivers bytes in arbitrary chunks: one chunk may hold half an
 * event, or three events and a bit. So we keep a buffer, and only hand over
 * an event once its blank line has arrived.
 *
 * Pure. Tested in sse.test.ts.
 */
export type SseEvent = { event: string; data: string };

export function createSseParser(onEvent: (e: SseEvent) => void) {
  let buffer = "";
  return {
    /** Feed the next piece of text from the stream. */
    push(chunk: string) {
      buffer += chunk.replace(/\r\n/g, "\n");
      let end: number;
      while ((end = buffer.indexOf("\n\n")) !== -1) {
        const block = buffer.slice(0, end);
        buffer = buffer.slice(end + 2);
        let event = "message"; // the SSE default when no "event:" line is given
        const data: string[] = [];
        for (const line of block.split("\n")) {
          if (line.startsWith("event:")) event = line.slice(6).trim();
          else if (line.startsWith("data:")) data.push(line.slice(5).replace(/^ /, ""));
        }
        if (data.length > 0) onEvent({ event, data: data.join("\n") });
      }
    },
  };
}

/** Format one SSE event (used by the server route). */
export function sseEvent(event: string, data: unknown): string {
  return `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
}
