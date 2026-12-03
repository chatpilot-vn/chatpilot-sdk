import { ChatPilotError } from "./errors.js";

export function pathId(id: string, label: string): string {
  if (typeof id !== "string" || id.length === 0) {
    throw new ChatPilotError(`${label} is required.`);
  }
  return encodeURIComponent(id);
}
