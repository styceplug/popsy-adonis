import { NextResponse, type NextRequest } from "next/server";
import { getAdminSessionFromRequest } from "@/lib/admin-auth";
import { getAffiliateSales, parseReportFilters, salesToCsv } from "@/lib/affiliate-report";

/** CSV of affiliate sales across everyone, with the Affiliate sales page filters (affiliate, event, dates). */
export async function GET(request: NextRequest) {
  const session = getAdminSessionFromRequest(request);
  if (!session) return NextResponse.json({ message: "Admin session required." }, { status: 401 });

  const filters = parseReportFilters(Object.fromEntries(request.nextUrl.searchParams));
  const csv = salesToCsv(await getAffiliateSales(filters));

  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="affiliate-sales-${new Date().toISOString().slice(0, 10)}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
