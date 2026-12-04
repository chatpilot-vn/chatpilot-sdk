import { Chat } from "./Chat";

export default function Page() {
  return (
    <main>
      <h1>Shop assistant</h1>
      <p>
        Messages go to a route handler on this server. The ChatPilot API key stays in the server
        environment.
      </p>
      <Chat />
    </main>
  );
}
