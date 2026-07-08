import { ingestAllSources } from "@/lib/sources/ingest";

export async function POST() {
  const results = await ingestAllSources();
  return Response.json({ results });
}

export async function GET(request: Request) {
  const authHeader = request.headers.get("authorization");
  const expected = `Bearer ${process.env.CRON_SECRET}`;

  if (!process.env.CRON_SECRET || authHeader !== expected) {
    return Response.json({ error: "Brak autoryzacji" }, { status: 401 });
  }

  const results = await ingestAllSources();
  return Response.json({ results });
}
