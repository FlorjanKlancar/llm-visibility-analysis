import "server-only";
import pino from "pino";
import pretty from "pino-pretty";

const isDev = process.env.NODE_ENV !== "production";

// pino.transport() spawns a worker thread whose stdout Next.js dev server doesn't
// forward to the terminal. Passing a pino-pretty stream directly avoids this.
const logger = pino(
  { level: process.env.LOG_LEVEL ?? (isDev ? "debug" : "info") },
  isDev ? pretty({ colorize: true, ignore: "pid,hostname" }) : undefined,
);

export default logger;
