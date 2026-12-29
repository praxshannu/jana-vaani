import { getPhoneAudio } from "@/lib/phoneSession";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  if (!id || !/^[a-f0-9]{16,64}$/i.test(id)) {
    return new Response("Not Found", { status: 404 });
  }

  const clip = getPhoneAudio(id);
  if (!clip) {
    return new Response("Audio clip expired", { status: 404 });
  }

  return new Response(new Uint8Array(clip.buffer), {
    status: 200,
    headers: {
      "Content-Type": clip.mimeType,
      "Content-Length": String(clip.buffer.byteLength),
      "Cache-Control": "no-store",
    },
  });
}
