import { NextResponse, type NextRequest } from "next/server";
import { getAdminSessionFromRequest } from "@/lib/admin-auth";
import { getAffiliateSales, parseReportFilters, salesToCsv } from "@/lib/affiliate-report";
import { prisma } from "@/lib/prisma";

/** CSV of one affiliate's sales, using the same filters as their report page. */
export async function GET(request: NextRequest, { params }: { params: Promise<{ affiliateId: string }> }) {
  const session = getAdminSessionFromRequest(request);
  if (!session) return NextResponse.json({ message: "Admin session required." }, { status: 401 });

  const { affiliateId } = await params;
  const affiliate = await prisma.affiliate.findUnique({ where: { id: affiliateId }, select: { code: true } });
  if (!affiliate) return NextResponse.json({ message: "Affiliate not found." }, { status: 404 });

  const filters = { ...parseReportFilters(Object.fromEntries(request.nextUrl.searchParams)), affiliateId };
  const csv = salesToCsv(await getAffiliateSales(filters));

  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="affiliate-${affiliate.code}-sales.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
