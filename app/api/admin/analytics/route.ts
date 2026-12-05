import { NextResponse } from "next/server";
import { adminServiceClient } from "@/lib/shipping-admin";

// Admin-only: the analytics report for one date range (?from=&to=, ISO dates,
// "to" exclusive).
export async function GET(req: Request) {
  const auth = await adminServiceClient(req);
  if ("error" in auth) return NextResponse.json({ error: auth.error }, { status: auth.status });
  const params = new URL(req.url).searchParams;
  const from = new Date(params.get("from") ?? "");
  const to = new Date(params.get("to") ?? "");
  if (isNaN(+from) || isNaN(+to) || to <= from) return NextResponse.json({ error: "Invalid date range." }, { status: 400 });
  const { data, error } = await auth.db.rpc("analytics_report", { p_from: from.toISOString(), p_to: to.toISOString() });
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json(data, { headers: { "Cache-Control": "no-store" } });
}
