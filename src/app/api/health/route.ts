/** For hosting health checks: answers as long as the portal's own server is running (it does not call the API). */
export function GET() {
  return Response.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
}
