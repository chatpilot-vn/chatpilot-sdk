import ChatPilot from "@chatpilot/sdk";
import { handleChat } from "../../../lib/handle-chat";
import { readSenderId, senderCookie } from "../../../lib/session";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function POST(request: Request): Promise<Response> {
  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return Response.json({ error: "Send a JSON body." }, { status: 400 });
  }

  const message =
    typeof payload === "object" && payload !== null && "message" in payload
      ? payload.message
      : undefined;
  const existing = readSenderId(request.headers.get("cookie"));
  const senderId = existing ?? crypto.randomUUID();

  let client: ChatPilot;
  try {
    client = new ChatPilot({
      apiKey: process.env.CHATPILOT_API_KEY,
      baseUrl: process.env.CHATPILOT_BASE_URL,
    });
  } catch {
    return Response.json({ error: "Chat is not configured." }, { status: 500 });
  }

  const result = await handleChat({ message, senderId, client });
  const response = Response.json(result.body, { status: result.status });
  if (!existing) {
    const secure = new URL(request.url).protocol === "https:";
    response.headers.append("set-cookie", senderCookie(senderId, secure));
  }
  return response;
}
