import "server-only";
import { createRequire } from "node:module";

const req = createRequire(`${process.cwd()}/`);
const pino = req("pino") as typeof import("pino") & { default: typeof import("pino") };
const pretty = req("pino-pretty") as typeof import("pino-pretty") & {
  default: typeof import("pino-pretty");
};

const isDev = process.env.NODE_ENV !== "production";

// pino.transport() spawns a worker thread whose stdout Next.js dev server doesn't
// forward to the terminal. Passing a pino-pretty stream directly avoids this.
const logger = pino.default(
  { level: process.env.LOG_LEVEL ?? (isDev ? "debug" : "info") },
  isDev ? pretty.default({ colorize: true, ignore: "pid,hostname" }) : undefined,
);

export default logger;
