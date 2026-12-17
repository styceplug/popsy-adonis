import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";

export type AffiliateReportFilters = { affiliateId?: string; eventId?: string; from?: string; to?: string };

/** Lagos is UTC+1 all year, so a calendar day there starts at 23:00 UTC the day before. */
function lagosDayStart(date: string) {
  return new Date(`${date}T00:00:00+01:00`);
}

export function parseReportFilters(params: Record<string, string | undefined>): AffiliateReportFilters {
  const isDate = (value?: string) => (value && /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : undefined);
  return {
    affiliateId: params.affiliate || undefined,
    eventId: params.event || undefined,
    from: isDate(params.from),
    to: isDate(params.to),
  };
}

/** Paid affiliate sales (earned commission), newest first. Every filter is optional. */
export async function getAffiliateSales(filters: AffiliateReportFilters) {
  const createdAt: Prisma.DateTimeFilter = {};
  if (filters.from) createdAt.gte = lagosDayStart(filters.from);
  if (filters.to) createdAt.lt = new Date(lagosDayStart(filters.to).getTime() + 24 * 60 * 60 * 1000);

  const commissions = await prisma.affiliateCommission.findMany({
    where: {
      ...(filters.affiliateId ? { affiliateId: filters.affiliateId } : {}),
      status: "EARNED",
      ...(filters.eventId ? { eventId: filters.eventId } : {}),
      ...(filters.from || filters.to ? { createdAt } : {}),
    },
    include: {
      event: { select: { id: true, title: true } },
      affiliate: { select: { id: true, fullName: true, code: true } },
      order: {
        select: {
          email: true,
          phone: true,
          items: { select: { itemType: true, title: true, quantity: true, metadata: true } },
          transaction: { select: { reference: true, paidAt: true } },
        },
      },
    },
    orderBy: { createdAt: "desc" },
  });

  return commissions.map((commission) => {
    // The ticket lines in this order that belong to this commission's event, e.g. "Early Bird ×2".
    const tiers = commission.order.items
      .filter((item) => {
        const meta = item.metadata && typeof item.metadata === "object" && !Array.isArray(item.metadata)
          ? (item.metadata as Record<string, unknown>)
          : {};
        return item.itemType === "ticket" && meta.eventId === commission.eventId;
      })
      .map((item) => {
        const prefix = `${commission.event.title} - `;
        const name = item.title.startsWith(prefix) ? item.title.slice(prefix.length) : item.title;
        return { name, quantity: item.quantity };
      });

    return {
      id: commission.id,
      affiliateId: commission.affiliate.id,
      affiliateName: commission.affiliate.fullName,
      affiliateCode: commission.affiliate.code,
      soldAt: commission.order.transaction?.paidAt ?? commission.earnedAt ?? commission.createdAt,
      reference: commission.order.transaction?.reference ?? null,
      eventId: commission.event.id,
      eventTitle: commission.event.title,
      tiers,
      ticketCount: commission.ticketCount,
      ticketSubtotalKobo: commission.ticketSubtotalKobo,
      rateBps: commission.rateBps,
      commissionKobo: commission.amountKobo,
      buyerEmail: commission.order.email,
      buyerPhone: commission.order.phone,
    };
  });
}

export type AffiliateSale = Awaited<ReturnType<typeof getAffiliateSales>>[number];

export function filtersToQuery(filters: AffiliateReportFilters, options: { includeAffiliate?: boolean } = {}) {
  const entries: Array<[string, string | undefined]> = [
    ["affiliate", options.includeAffiliate === false ? undefined : filters.affiliateId],
    ["event", filters.eventId],
    ["from", filters.from],
    ["to", filters.to],
  ];
  return new URLSearchParams(entries.filter((entry): entry is [string, string] => Boolean(entry[1]))).toString();
}

function csvCell(value: string | number | null | undefined) {
  const text = value === null || value === undefined ? "" : String(value);
  // Quote everything, and stop spreadsheet apps treating a leading = + - @ as a formula.
  const safe = /^[=+\-@]/.test(text) ? `'${text}` : text;
  return `"${safe.replace(/"/g, '""')}"`;
}

export function salesToCsv(sales: AffiliateSale[]) {
  const header = [
    "Date (Lagos)", "Reference", "Affiliate", "Affiliate code", "Event", "Tickets bought", "Ticket count",
    "Ticket value (NGN)", "Rate (%)", "Commission (NGN)", "Buyer email", "Buyer phone",
  ];
  const rows = sales.map((sale) => [
    new Intl.DateTimeFormat("en-GB", { dateStyle: "short", timeStyle: "short", timeZone: "Africa/Lagos" }).format(sale.soldAt),
    sale.reference,
    sale.affiliateName,
    sale.affiliateCode,
    sale.eventTitle,
    sale.tiers.map((tier) => `${tier.name} x${tier.quantity}`).join("; "),
    sale.ticketCount,
    sale.ticketSubtotalKobo / 100,
    sale.rateBps / 100,
    sale.commissionKobo / 100,
    sale.buyerEmail,
    sale.buyerPhone,
  ]);
  // The BOM makes Excel read the naira sign and names correctly.
  return `\uFEFF${[header, ...rows].map((row) => row.map(csvCell).join(",")).join("\r\n")}`;
}
