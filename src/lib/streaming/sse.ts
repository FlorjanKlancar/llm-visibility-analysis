import type { AnalysisEvent } from "./events";

const encoder = new TextEncoder();

export function encodeSseEvent(event: string, data: unknown): Uint8Array {
  const payload = JSON.stringify(data);
  return encoder.encode(`event: ${event}\ndata: ${payload}\n\n`);
}

export function encodeSseComment(text: string): Uint8Array {
  return encoder.encode(`: ${text}\n\n`);
}

export type SseFrame = { event: string; data: string };

export function parseSseFrames(buffer: string): { frames: SseFrame[]; rest: string } {
  const frames: SseFrame[] = [];
  let rest = buffer;
  while (true) {
    const idx = rest.indexOf("\n\n");
    if (idx === -1) break;
    const raw = rest.slice(0, idx);
    rest = rest.slice(idx + 2);
    let event = "message";
    const dataLines: string[] = [];
    let isComment = true;
    for (const line of raw.split("\n")) {
      if (line.startsWith(":")) continue;
      isComment = false;
      if (line.startsWith("event:")) event = line.slice(6).trim();
      else if (line.startsWith("data:")) dataLines.push(line.slice(5).trim());
    }
    if (!isComment && dataLines.length > 0) frames.push({ event, data: dataLines.join("\n") });
  }
  return { frames, rest };
}

export type Emitter = {
  emit: <E extends AnalysisEvent>(event: E["event"], data: E["data"]) => void;
  comment: (text: string) => void;
  close: () => void;
};

export function createSseStream(): { stream: ReadableStream<Uint8Array>; emitter: Emitter } {
  let controller: ReadableStreamDefaultController<Uint8Array> | null = null;
  const stream = new ReadableStream<Uint8Array>({
    start(c) {
      controller = c;
    },
    cancel() {
      controller = null;
    },
  });
  const emitter: Emitter = {
    emit: (event, data) => {
      if (!controller) return;
      try {
        controller.enqueue(encodeSseEvent(event, data));
      } catch {
        // controller closed
      }
    },
    comment: (text) => {
      if (!controller) return;
      try {
        controller.enqueue(encodeSseComment(text));
      } catch {
        // controller closed
      }
    },
    close: () => {
      try {
        controller?.close();
      } catch {
        // already closed
      }
      controller = null;
    },
  };
  return { stream, emitter };
}
