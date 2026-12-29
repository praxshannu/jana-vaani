export default function HomePage() {
  return (
    <main style={{ maxWidth: 640, margin: "0 auto", lineHeight: 1.6 }}>
      <h1 style={{ color: "#0B5D3B" }}>జనవాణి · Jana Vaani API</h1>
      <p>
        Backend service (`PART = BACKEND`) is running. Use the REST endpoints below:
      </p>
      <ul>
        <li>
          <code>GET /api/health</code>
        </li>
        <li>
          <code>POST /api/ask</code>
        </li>
        <li>
          <code>POST /api/transcribe</code>
        </li>
        <li>
          <code>POST /api/speak</code>
        </li>
      </ul>
    </main>
  );
}
