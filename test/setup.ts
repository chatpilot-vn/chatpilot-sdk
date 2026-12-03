import { webcrypto } from "node:crypto";
import { afterAll, afterEach, beforeAll } from "vitest";
import { server } from "./server.js";

// Node 18 does not put Web Crypto on globalThis. Vitest evaluates tests in a VM,
// where the SDK's lazy Node fallback cannot call import(). Install it for the suite.
if (!globalThis.crypto?.subtle) {
  Object.defineProperty(globalThis, "crypto", { value: webcrypto, configurable: true });
}

beforeAll(() => {
  server.listen({ onUnhandledRequest: "error" });
});

afterEach(() => {
  server.resetHandlers();
});

afterAll(() => {
  server.close();
});
