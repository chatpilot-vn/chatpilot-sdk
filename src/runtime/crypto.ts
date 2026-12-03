let cached: Crypto | undefined;

interface NodeProcess {
  versions?: { node?: string } | undefined;
  getBuiltinModule?: ((id: string) => { webcrypto?: Crypto } | undefined) | undefined;
}

/**
 * Resolve Web Crypto without a static `node:` import.
 *
 * Node 20+, Bun, Deno, and edge runtimes expose `globalThis.crypto`.
 * Node 18 keeps it on `node:crypto`.webcrypto. The builtin is loaded lazily, and the
 * specifier is hidden from edge bundlers, which already have global Web Crypto.
 */
export async function getWebCrypto(): Promise<Crypto> {
  if (cached) return cached;
  const resolved = await resolveWebCrypto();
  cached = resolved;
  return resolved;
}

export function resetWebCryptoCache(): void {
  cached = undefined;
}

async function resolveWebCrypto(): Promise<Crypto> {
  const current = globalThis.crypto;
  if (current && typeof current.subtle !== "undefined") return current;

  const builtin = readBuiltinWebCrypto();
  if (builtin) return builtin;

  try {
    const loaded = await importNodeCrypto();
    if (loaded?.subtle) return loaded;
  } catch {
    // Edge runtimes reject Node builtins. They also provide global Web Crypto.
  }

  throw new Error(
    "Web Crypto is not available in this runtime. Use Node.js 18 or newer, Bun, Deno, or an edge runtime.",
  );
}

function nodeSpecifier(name: string): string {
  // Joined at runtime so the bundle does not contain a static `node:` specifier.
  // Edge bundlers follow those strings; `String.fromCharCode` stays unfolded.
  return ["node", name].join(String.fromCharCode(58));
}

function readBuiltinWebCrypto(): Crypto | undefined {
  const getBuiltin = (globalThis as { process?: NodeProcess }).process?.getBuiltinModule;
  if (typeof getBuiltin !== "function") return undefined;
  try {
    const loaded = getBuiltin(nodeSpecifier("crypto"));
    if (loaded?.webcrypto && typeof loaded.webcrypto.subtle !== "undefined") {
      return loaded.webcrypto;
    }
  } catch {
    return undefined;
  }
  return undefined;
}

async function importNodeCrypto(): Promise<Crypto | undefined> {
  // A direct import() is rewritten by bundlers and breaks edge builds.
  // Constructing the call keeps the Node 18 fallback out of that analysis.
  const load = new Function("specifier", "return import(specifier)") as (
    specifier: string,
  ) => Promise<{ webcrypto?: Crypto }>;
  const loaded = await load(nodeSpecifier("crypto"));
  return loaded.webcrypto;
}

export async function randomUUID(): Promise<string> {
  const crypto = await getWebCrypto();
  if (typeof crypto.randomUUID !== "function") {
    throw new Error("crypto.randomUUID() is not available in this runtime.");
  }
  return crypto.randomUUID();
}
