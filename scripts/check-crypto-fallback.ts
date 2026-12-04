import { getWebCrypto, resetWebCryptoCache } from "../src/runtime/crypto.js";

const descriptor = Object.getOwnPropertyDescriptor(globalThis, "crypto");
if (descriptor && !descriptor.configurable) {
  throw new Error("crypto is not configurable");
}

const proc = process as NodeJS.Process & {
  getBuiltinModule?: ((id: string) => unknown) | undefined;
};
const builtin = proc.getBuiltinModule;
proc.getBuiltinModule = undefined;

resetWebCryptoCache();
Object.defineProperty(globalThis, "crypto", { value: undefined, configurable: true });
try {
  const crypto = await getWebCrypto();
  if (typeof crypto.subtle?.verify !== "function") {
    throw new Error("fallback crypto has no subtle.verify");
  }
  console.log("fallback-ok");
} finally {
  proc.getBuiltinModule = builtin;
  if (descriptor) Object.defineProperty(globalThis, "crypto", descriptor);
  else delete globalThis.crypto;
  resetWebCryptoCache();
}
