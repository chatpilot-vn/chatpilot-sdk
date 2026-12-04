const SENDER_COOKIE = "chatpilot_sender";

export function readSenderId(cookieHeader: string | null): string | undefined {
  if (!cookieHeader) return undefined;
  for (const part of cookieHeader.split(";")) {
    const separator = part.indexOf("=");
    if (separator === -1) continue;
    const name = part.slice(0, separator).trim();
    if (name !== SENDER_COOKIE) continue;
    const value = decodeURIComponent(part.slice(separator + 1).trim());
    if (value.length === 0 || value.length > 128 || !/^[\w.-]+$/.test(value)) return undefined;
    return value;
  }
  return undefined;
}

export function senderCookie(id: string, secure: boolean): string {
  const flags = ["Path=/", "HttpOnly", "SameSite=Lax", "Max-Age=31536000"];
  if (secure) flags.push("Secure");
  return `${SENDER_COOKIE}=${encodeURIComponent(id)}; ${flags.join("; ")}`;
}
