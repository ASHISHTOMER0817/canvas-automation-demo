import { spawn } from "node:child_process";
import net from "node:net";
import { sleep } from "../../helpers/sleep.js";

export const SERVER_READY_POLL_MS = 100;
export const SERVER_READY_TIMEOUT_MS = 10_000;
export const SERVER_SHUTDOWN_TIMEOUT_MS = 5_000;

export function reserveAvailablePort() {
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => {
      const address = server.address();
      const port = typeof address === "object" && address ? address.port : null;

      if (port == null) {
        server.close(() => {
          reject(new Error("Failed to reserve an available test server port"));
        });
        return;
      }

      server.close((error) => {
        if (error) {
          reject(error);
          return;
        }

        resolve(port);
      });
    });
  });
}

export async function waitForServerReady(baseUrl, timeoutMs = SERVER_READY_TIMEOUT_MS) {
  const deadline = Date.now() + timeoutMs;

  while (Date.now() < deadline) {
    try {
      const response = await fetch(baseUrl);
      if (response.ok) {
        return;
      }
    } catch {
      // Server not ready yet.
    }

    await sleep(SERVER_READY_POLL_MS);
  }

  throw new Error(`Server at ${baseUrl} did not become ready within ${timeoutMs}ms`);
}

export function waitForProcessExit(childProcess, timeoutMs = SERVER_SHUTDOWN_TIMEOUT_MS) {
  return new Promise((resolve, reject) => {
    if (childProcess.exitCode !== null) {
      resolve();
      return;
    }

    const timer = setTimeout(() => {
      reject(new Error(`Server process did not exit within ${timeoutMs}ms`));
    }, timeoutMs);

    childProcess.once("exit", () => {
      clearTimeout(timer);
      resolve();
    });
  });
}

export async function startTestServer(projectRoot) {
  const port = await reserveAvailablePort();
  const baseUrl = `http://127.0.0.1:${port}`;
  const serverProcess = spawn(process.execPath, ["app/server.js"], {
    cwd: projectRoot,
    env: { ...process.env, PORT: String(port) },
    stdio: "pipe",
  });

  await waitForServerReady(baseUrl);

  return {
    port,
    baseUrl,
    process: serverProcess,
  };
}

export async function stopTestServer(testServer) {
  if (!testServer?.process || testServer.process.exitCode !== null) {
    return;
  }

  testServer.process.kill("SIGTERM");
  await waitForProcessExit(testServer.process);
}
