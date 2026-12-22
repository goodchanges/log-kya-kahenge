import { generateReply } from "../../../lib/llm";
import { validRequest } from "../../../lib/reply";

export const runtime = "nodejs";
export const maxDuration = 25;

const maxBytes = 8192;
const windowMs = 60_000;
const visitors = new Map<string, number[]>();
let lastSweep = 0;

// Per warm Node instance. Vercel supplies the forwarding header at its edge.
function admitted(headers: Headers) {
  const forwarded = headers.get("x-vercel-forwarded-for") ?? headers.get("x-forwarded-for");
  const ip = forwarded?.split(",")[0].trim() || "local";
  const now = Date.now();
  if (now - lastSweep >= windowMs) {
    for (const [key, hits] of visitors) {
      if (hits[hits.length - 1] <= now - windowMs) visitors.delete(key);
    }
    lastSweep = now;
  }
  const recent = (visitors.get(ip) ?? []).filter(time => time > now - windowMs);
  if (recent.length >= 15) return false;
  visitors.set(ip, [...recent, now]);
  return true;
}

function fallback(status: number) {
  return Response.json({ mode: "scripted" }, { status, headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: Request) {
  if (Number(request.headers.get("content-length")) > maxBytes) return fallback(413);
  if (!admitted(request.headers)) return fallback(429);
  if (request.headers.get("content-type")?.split(";")[0].trim() !== "application/json") return fallback(415);
  const reader = request.body?.getReader();
  if (!reader) return fallback(400);
  const bytes = new Uint8Array(maxBytes);
  let length = 0;
  let input: unknown;
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      if (length + value.byteLength > maxBytes) {
        void reader.cancel().catch(() => {});
        return fallback(413);
      }
      bytes.set(value, length);
      length += value.byteLength;
    }
    input = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes.subarray(0, length)));
  } catch {
    return fallback(400);
  }
  if (!validRequest(input)) return fallback(400);
  const result = await generateReply(input);
  return Response.json(result, { headers: { "Cache-Control": "no-store" } });
}
