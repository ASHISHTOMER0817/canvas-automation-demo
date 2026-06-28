import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const LOG_DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "logs");

export const LOG_FILE_PATH = path.join(LOG_DIR, "app.log");

function ensureLogDir() {
  if (!fs.existsSync(LOG_DIR)) {
    fs.mkdirSync(LOG_DIR, { recursive: true });
  }
}

function formatEntry(level, scope, message) {
  const timestamp = new Date().toISOString();
  return `[${timestamp}] [${level.toUpperCase()}] [${scope}] ${message}`;
}

export function createLogger(scope) {
  ensureLogDir();

  const logFilePath = LOG_FILE_PATH;

  function write(level, message) {
    const entry = formatEntry(level, scope, message);
    console[level === "error" ? "error" : "log"](entry);

    fs.appendFile(logFilePath, `${entry}\n`, (error) => {
      if (error) {
        console.error(formatEntry("error", scope, `Failed to write log: ${error.message}`));
      }
    });
  }

  return {
    info(message) {
      write("info", message);
    },
    warn(message) {
      write("warn", message);
    },
    error(message) {
      write("error", message);
    },
  };
}
