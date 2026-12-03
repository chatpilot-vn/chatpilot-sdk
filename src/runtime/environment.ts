/**
 * Cloudflare Workers and other edge runtimes set the `browser` export condition,
 * so the package cannot use `"browser": null` without breaking those targets.
 * A real browser is the only place both `window` and `document` exist.
 */
export function assertServerRuntime(): void {
  const scope = globalThis as { window?: unknown; document?: unknown };
  if (scope.window !== undefined && scope.document !== undefined) {
    throw new Error(
      "@chatpilot/sdk is server-only. Keep the API key and webhook secret off the browser.",
    );
  }
}
