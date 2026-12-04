"use client";

import { useState, type FormEvent } from "react";

interface Bubble {
  role: "user" | "assistant";
  content: string;
}

export function Chat() {
  const [draft, setDraft] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [messages, setMessages] = useState<Bubble[]>([]);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const message = draft.trim();
    if (!message || pending) return;
    setDraft("");
    setError(null);
    setPending(true);
    setMessages((current) => [...current, { role: "user", content: message }]);
    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ message }),
      });
      const body = (await response.json()) as { error?: string; messages?: { content?: string }[] };
      if (!response.ok) {
        setError(body.error ?? "Something went wrong.");
        return;
      }
      const replies = (body.messages ?? [])
        .map((item) => item.content)
        .filter((content): content is string => typeof content === "string" && content.length > 0)
        .map((content) => ({ role: "assistant" as const, content }));
      if (replies.length > 0) setMessages((current) => [...current, ...replies]);
    } catch {
      setError("Network error. Try again.");
    } finally {
      setPending(false);
    }
  }

  return (
    <section className="chat">
      <ol>
        {messages.map((item, index) => (
          <li key={`${item.role}-${index}`} className={item.role}>
            {item.content}
          </li>
        ))}
      </ol>
      {pending ? <p className="status">The assistant is writing…</p> : null}
      {error ? <p className="error">{error}</p> : null}
      <form onSubmit={onSubmit}>
        <label htmlFor="message">Message</label>
        <textarea
          id="message"
          name="message"
          rows={3}
          value={draft}
          disabled={pending}
          onChange={(event) => setDraft(event.target.value)}
        />
        <button type="submit" disabled={pending || draft.trim().length === 0}>
          Send
        </button>
      </form>
    </section>
  );
}
