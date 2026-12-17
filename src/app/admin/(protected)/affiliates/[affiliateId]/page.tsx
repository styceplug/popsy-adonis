import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Download } from "lucide-react";
import { filtersToQuery, getAffiliateSales, parseReportFilters } from "@/lib/affiliate-report";
import { formatBps, getAffiliateBalance } from "@/lib/affiliates";
import { formatNaira } from "@/lib/format-money";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Affiliate report | Popsy Adonis Admin",
  robots: { index: false, follow: false },
};

function formatDate(value: Date) {
  return new Intl.DateTimeFormat("en-NG", { dateStyle: "medium", timeStyle: "short", timeZone: "Africa/Lagos" }).format(value);
}

const statusClass: Record<string, string> = {
  PENDING: "border-white/15 text-paper/68",
  APPROVED: "border-gold/40 bg-gold/10 text-gold",
  SUSPENDED: "border-lava/40 bg-lava/10 text-lava",
};

const withdrawalLabel: Record<string, { text: string; className: string }> = {
  QUEUED: { text: "Requested", className: "text-gold" },
  PROCESSING: { text: "In transit", className: "text-paper/68" },
  PAID: { text: "Paid", className: "text-gold" },
  FAILED: { text: "Cancelled / failed", className: "text-lava" },
};

/** Everything about one affiliate: who they are, what they sold, for which events, and what they were paid. */
export default async function AffiliateReportPage({
  params,
  searchParams,
}: {
  params: Promise<{ affiliateId: string }>;
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const { affiliateId } = await params;
  const filters = { ...parseReportFilters(await searchParams), affiliateId };

  const affiliate = await prisma.affiliate.findUnique({ where: { id: affiliateId } });
  if (!affiliate) notFound();

  const [sales, balance, linkStats, withdrawals, soldEvents] = await Promise.all([
    getAffiliateSales(filters),
    getAffiliateBalance(affiliate.id),
    prisma.affiliateLinkStat.findMany({
      where: { affiliateId: affiliate.id },
      include: { event: { select: { id: true, title: true } } },
    }),
    prisma.affiliateWithdrawal.findMany({ where: { affiliateId: affiliate.id }, orderBy: { createdAt: "desc" } }),
    prisma.affiliateCommission.findMany({
      where: { affiliateId: affiliate.id, status: "EARNED" },
      distinct: ["eventId"],
      select: { event: { select: { id: true, title: true } } },
    }),
  ]);

  const filtered = Boolean(filters.eventId || filters.from || filters.to);
  const totals = sales.reduce(
    (sum, sale) => ({
      tickets: sum.tickets + sale.ticketCount,
      valueKobo: sum.valueKobo + sale.ticketSubtotalKobo,
      commissionKobo: sum.commissionKobo + sale.commissionKobo,
    }),
    { tickets: 0, valueKobo: 0, commissionKobo: 0 },
  );
  const uniqueBuyers = new Set(sales.map((sale) => sale.buyerEmail.toLowerCase())).size;
  const clicks = linkStats
    .filter((stat) => !filters.eventId || stat.eventId === filters.eventId)
    .reduce((sum, stat) => sum + stat.clicks, 0);

  // Per-event breakdown, including events they have clicks on but no sales yet.
  const byEvent = new Map<string, { title: string; clicks: number; orders: number; tickets: number; valueKobo: number; commissionKobo: number }>();
  for (const stat of linkStats) {
    if (filters.eventId && stat.eventId !== filters.eventId) continue;
    byEvent.set(stat.eventId, { title: stat.event.title, clicks: stat.clicks, orders: 0, tickets: 0, valueKobo: 0, commissionKobo: 0 });
  }
  for (const sale of sales) {
    const row = byEvent.get(sale.eventId) ?? { title: sale.eventTitle, clicks: 0, orders: 0, tickets: 0, valueKobo: 0, commissionKobo: 0 };
    row.orders += 1;
    row.tickets += sale.ticketCount;
    row.valueKobo += sale.ticketSubtotalKobo;
    row.commissionKobo += sale.commissionKobo;
    byEvent.set(sale.eventId, row);
  }
  const eventRows = [...byEvent.values()].sort((a, b) => b.valueKobo - a.valueKobo);

  // Which ticket types they sold.
  const byTier = new Map<string, number>();
  for (const sale of sales) {
    for (const tier of sale.tiers) {
      const key = filters.eventId ? tier.name : `${sale.eventTitle}: ${tier.name}`;
      byTier.set(key, (byTier.get(key) ?? 0) + tier.quantity);
    }
  }
  const tierRows = [...byTier.entries()].sort((a, b) => b[1] - a[1]);

  const exportQuery = filtersToQuery(filters, { includeAffiliate: false });

  const stats = [
    { label: "Tickets sold", value: String(totals.tickets) },
    { label: "Ticket sales value", value: formatNaira(totals.valueKobo) },
    { label: "Commission earned", value: formatNaira(totals.commissionKobo), highlight: true },
    { label: "Orders", value: String(sales.length), hint: `${uniqueBuyers} different buyer${uniqueBuyers === 1 ? "" : "s"}` },
    {
      label: "Link clicks",
      value: String(clicks),
      hint: clicks > 0 ? `${Math.round((sales.length / clicks) * 100)}% became orders${filtered && (filters.from || filters.to) ? " (clicks are all-time)" : ""}` : "No clicks recorded",
    },
  ];

  return (
    <div>
      <div className="flex flex-wrap gap-x-5 gap-y-2">
        <Link href="/admin/affiliates" className="inline-flex items-center gap-2 text-sm font-bold text-paper/60 hover:text-paper">
          <ArrowLeft size={16} /> All affiliates
        </Link>
        <Link href={`/admin/affiliates/sales?affiliate=${affiliate.id}`} className="text-sm font-bold text-gold hover:text-paper">
          Open in Affiliate sales →
        </Link>
      </div>

      <div className="mt-5 flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="text-xs font-black uppercase text-gold">Affiliate report</p>
          <h2 className="mt-2 font-display text-4xl font-black md:text-5xl">{affiliate.fullName}</h2>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <span className={`rounded-full border px-3 py-1 text-[11px] font-black uppercase ${statusClass[affiliate.status]}`}>
              {affiliate.status}
            </span>
            <span className="rounded-full border border-white/12 px-3 py-1 font-mono text-xs text-paper/72">{affiliate.code}</span>
            <span className="text-xs text-paper/50">
              Personal rate: {affiliate.commissionBpsOverride === null ? "event rate" : formatBps(affiliate.commissionBpsOverride)}
            </span>
          </div>
        </div>
      </div>

      <div className="mt-6 grid gap-3 rounded-ui border border-white/10 bg-white/[0.035] p-4 text-sm sm:grid-cols-2 lg:grid-cols-4">
        <div className="min-w-0">
          <p className="text-[11px] font-black uppercase text-paper/45">Email</p>
          <a href={`mailto:${affiliate.email}`} className="mt-1 block break-all font-bold text-paper hover:text-gold">{affiliate.email}</a>
        </div>
        <div>
          <p className="text-[11px] font-black uppercase text-paper/45">Phone</p>
          {affiliate.phone ? (
            <a href={`tel:${affiliate.phone.replace(/[^\d+]/g, "")}`} className="mt-1 block font-bold text-paper hover:text-gold">{affiliate.phone}</a>
          ) : (
            <p className="mt-1 text-paper/50">Not given</p>
          )}
        </div>
        <div className="min-w-0">
          <p className="text-[11px] font-black uppercase text-paper/45">Bank account</p>
          <p className="mt-1 font-bold text-paper">
            {affiliate.accountName ? `${affiliate.accountName}` : "Not added yet"}
          </p>
          {affiliate.accountName ? (
            <p className="text-xs text-paper/55">{affiliate.bankName} · {affiliate.accountNumber}</p>
          ) : null}
        </div>
        <div>
          <p className="text-[11px] font-black uppercase text-paper/45">Joined</p>
          <p className="mt-1 font-bold text-paper">{formatDate(affiliate.createdAt)}</p>
          {affiliate.approvedAt ? (
            <p className="text-xs text-paper/55">Approved {formatDate(affiliate.approvedAt)}{affiliate.approvedBy ? ` by ${affiliate.approvedBy}` : ""}</p>
          ) : null}
        </div>
      </div>

      <form className="mt-6 grid gap-3 rounded-ui border border-white/10 bg-white/[0.035] p-4 md:grid-cols-[1.4fr_1fr_1fr_auto_auto] md:items-end">
        <label className="grid gap-1.5 text-xs font-black uppercase text-paper/45">
          Event
          <select name="event" defaultValue={filters.eventId ?? ""} className="h-11 rounded-ui border border-white/10 bg-ink px-3 text-sm font-normal normal-case text-paper">
            <option value="">All events</option>
            {soldEvents.map(({ event }) => (
              <option key={event.id} value={event.id}>{event.title}</option>
            ))}
          </select>
        </label>
        <label className="grid gap-1.5 text-xs font-black uppercase text-paper/45">
          From
          <input type="date" name="from" defaultValue={filters.from ?? ""} className="h-11 rounded-ui border border-white/10 bg-ink px-3 text-sm font-normal text-paper" />
        </label>
        <label className="grid gap-1.5 text-xs font-black uppercase text-paper/45">
          To
          <input type="date" name="to" defaultValue={filters.to ?? ""} className="h-11 rounded-ui border border-white/10 bg-ink px-3 text-sm font-normal text-paper" />
        </label>
        <button className="focus-ring h-11 rounded-ui bg-gold px-5 text-sm font-black text-ink hover:bg-paper">Apply</button>
        {filtered ? (
          <Link href={`/admin/affiliates/${affiliate.id}`} className="inline-flex h-11 items-center justify-center rounded-ui border border-white/12 px-4 text-sm font-bold text-paper/68 hover:text-paper">
            Clear
          </Link>
        ) : null}
      </form>

      <div className="mt-5 grid grid-cols-2 gap-3 xl:grid-cols-5">
        {stats.map((stat) => (
          <div key={stat.label} className={`rounded-ui border p-4 ${stat.highlight ? "border-gold/30 bg-gold/10" : "border-white/10 bg-white/[0.035]"}`}>
            <p className="text-xs font-black uppercase text-paper/45">{stat.label}</p>
            <p className={`mt-2 font-display text-2xl font-black md:text-3xl ${stat.highlight ? "text-gold" : ""}`}>{stat.value}</p>
            {stat.hint ? <p className="mt-1 text-xs text-paper/45">{stat.hint}</p> : null}
          </div>
        ))}
      </div>

      <div className="mt-3 flex flex-wrap gap-x-6 gap-y-1 rounded-ui border border-white/10 px-4 py-3 text-sm text-paper/68">
        <span className="text-xs font-black uppercase text-paper/45">All time</span>
        <span>Earned <b className="text-paper">{formatNaira(balance.earnedKobo)}</b></span>
        <span>Paid out <b className="text-paper">{formatNaira(balance.paidKobo)}</b></span>
        <span>Requested / in transit <b className="text-paper">{formatNaira(balance.processingKobo)}</b></span>
        <span>Balance owed <b className="text-gold">{formatNaira(balance.availableKobo + balance.processingKobo)}</b></span>
      </div>

      <div className="mt-10 grid gap-8 xl:grid-cols-[1.4fr_1fr]">
        <section>
          <h3 className="font-display text-2xl font-black">By event</h3>
          <div className="mt-3 overflow-hidden rounded-ui border border-white/10">
            <div className="hidden gap-4 border-b border-white/10 bg-white/[0.05] px-4 py-3 text-xs font-black uppercase text-paper/45 md:grid md:grid-cols-[1.4fr_.5fr_.5fr_.5fr_.8fr_.8fr]">
              <p>Event</p><p>Clicks</p><p>Orders</p><p>Tickets</p><p>Sales</p><p>Commission</p>
            </div>
            <div className="divide-y divide-white/10">
              {eventRows.map((row) => (
                <div key={row.title} className="grid grid-cols-2 gap-x-4 gap-y-1 px-4 py-3 text-sm [&>*:first-child]:col-span-2 md:grid-cols-[1.4fr_.5fr_.5fr_.5fr_.8fr_.8fr] md:[&>*:first-child]:col-span-1">
                  <p className="font-black text-paper">{row.title}</p>
                  <p className="text-paper/72"><span className="text-paper/45 md:hidden">Clicks: </span>{row.clicks}</p>
                  <p className="text-paper/72"><span className="text-paper/45 md:hidden">Orders: </span>{row.orders}</p>
                  <p className="text-paper/72"><span className="text-paper/45 md:hidden">Tickets: </span>{row.tickets}</p>
                  <p className="text-paper/72"><span className="text-paper/45 md:hidden">Sales: </span>{formatNaira(row.valueKobo)}</p>
                  <p className="font-black text-gold"><span className="font-normal text-paper/45 md:hidden">Commission: </span>{formatNaira(row.commissionKobo)}</p>
                </div>
              ))}
              {eventRows.length === 0 ? <p className="px-4 py-6 text-sm text-paper/50">No clicks or sales for this selection.</p> : null}
            </div>
          </div>
        </section>

        <section>
          <h3 className="font-display text-2xl font-black">Ticket types sold</h3>
          <div className="mt-3 divide-y divide-white/10 rounded-ui border border-white/10">
            {tierRows.map(([name, quantity]) => (
              <div key={name} className="flex items-center justify-between gap-4 px-4 py-3 text-sm">
                <p className="text-paper/80">{name}</p>
                <p className="font-black text-paper">{quantity}</p>
              </div>
            ))}
            {tierRows.length === 0 ? <p className="px-4 py-6 text-sm text-paper/50">Nothing sold for this selection.</p> : null}
          </div>
        </section>
      </div>

      <section className="mt-10">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="font-display text-2xl font-black">Every sale ({sales.length})</h3>
          <a
            href={`/api/admin/affiliates/${affiliate.id}/export${exportQuery ? `?${exportQuery}` : ""}`}
            className="focus-ring inline-flex h-10 items-center gap-2 rounded-ui border border-white/12 px-4 text-sm font-black text-paper/72 hover:border-gold hover:text-gold"
          >
            <Download size={15} /> Download CSV
          </a>
        </div>
        <div className="mt-3 overflow-hidden rounded-ui border border-white/10">
          <div className="hidden gap-4 border-b border-white/10 bg-white/[0.05] px-4 py-3 text-xs font-black uppercase text-paper/45 md:grid md:grid-cols-[.8fr_1.2fr_1.1fr_.7fr]">
            <p>Date</p><p>Event and tickets</p><p>Buyer</p><p>Value</p>
          </div>
          <div className="divide-y divide-white/10">
            {sales.map((sale) => (
              <div key={sale.id} className="grid gap-2 px-4 py-3 text-sm md:grid-cols-[.8fr_1.2fr_1.1fr_.7fr] md:gap-4">
                <div>
                  <p className="text-paper/80">{formatDate(sale.soldAt)}</p>
                  <p className="mt-1 break-all font-mono text-[11px] text-paper/40">{sale.reference ?? "No reference"}</p>
                </div>
                <div>
                  <p className="font-black text-paper">{sale.eventTitle}</p>
                  <p className="mt-1 text-xs text-paper/55">
                    {sale.tiers.length > 0
                      ? sale.tiers.map((tier) => `${tier.name} ×${tier.quantity}`).join(", ")
                      : `${sale.ticketCount} ticket${sale.ticketCount === 1 ? "" : "s"}`}
                  </p>
                </div>
                <div className="min-w-0">
                  <p className="break-all text-paper/80">{sale.buyerEmail}</p>
                  <p className="mt-1 text-xs text-paper/45">{sale.buyerPhone || "No phone"}</p>
                </div>
                <div>
                  <p className="font-black text-paper">{formatNaira(sale.ticketSubtotalKobo)}</p>
                  <p className="mt-1 text-xs text-gold">{formatNaira(sale.commissionKobo)} at {formatBps(sale.rateBps)}</p>
                </div>
              </div>
            ))}
            {sales.length === 0 ? <p className="px-4 py-6 text-sm text-paper/50">No paid sales for this selection.</p> : null}
          </div>
        </div>
      </section>

      <section className="mt-10">
        <h3 className="font-display text-2xl font-black">Payouts</h3>
        <div className="mt-3 divide-y divide-white/10 rounded-ui border border-white/10">
          {withdrawals.map((withdrawal) => (
            <div key={withdrawal.id} className="flex flex-wrap items-start justify-between gap-3 px-4 py-3 text-sm">
              <div>
                <p className="font-black text-paper">{formatNaira(withdrawal.amountKobo)}</p>
                <p className="mt-1 text-xs text-paper/45">
                  Requested {formatDate(withdrawal.createdAt)}
                  {withdrawal.paidAt ? ` · paid ${formatDate(withdrawal.paidAt)}` : ""}
                </p>
                {withdrawal.failureReason ? <p className="mt-1 text-xs text-paper/50">{withdrawal.failureReason}</p> : null}
              </div>
              <p className={`text-xs font-black uppercase ${withdrawalLabel[withdrawal.status]?.className ?? ""}`}>
                {withdrawalLabel[withdrawal.status]?.text ?? withdrawal.status}
              </p>
            </div>
          ))}
          {withdrawals.length === 0 ? <p className="px-4 py-6 text-sm text-paper/50">No payout requests yet.</p> : null}
        </div>
        <p className="mt-2 text-xs text-paper/45">Send, mark as paid or cancel requests from the main Affiliates page.</p>
      </section>
    </div>
  );
}
