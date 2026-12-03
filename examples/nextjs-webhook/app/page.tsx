export default function Page() {
  return (
    <main>
      <h1>ChatPilot webhook example</h1>
      <p>POST raw JSON to /api/chatpilot/webhook. The route reads the body with request.text().</p>
    </main>
  );
}
