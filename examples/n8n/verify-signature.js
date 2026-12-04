function verifyChatPilotSignature(payload, signature, secret, nowSeconds) {
  if (typeof payload !== "string" || typeof signature !== "string" || typeof secret !== "string") {
    return false;
  }
  const match = /^t=(\d{1,15}),v1=([a-f0-9]+)$/i.exec(signature.trim());
  if (!match) return false;
  const timestamp = Number(match[1]);
  const now = Number.isFinite(nowSeconds) ? nowSeconds : Math.floor(Date.now() / 1000);
  if (Math.abs(now - timestamp) > 300) return false;
  const cryptoApi =
    typeof crypto !== "undefined" && typeof crypto.createHmac === "function"
      ? crypto
      : require("crypto");
  const expected = cryptoApi
    .createHmac("sha256", secret)
    .update(`${timestamp}.${payload}`)
    .digest("hex");
  const actual = match[2].toLowerCase();
  if (expected.length !== actual.length) return false;
  return cryptoApi.timingSafeEqual(Buffer.from(expected), Buffer.from(actual));
}
// end verifyChatPilotSignature
