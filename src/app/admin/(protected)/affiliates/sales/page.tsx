import Link from "next/link";
import { ArrowLeft, Download } from "lucide-react";
import { filtersToQuery, getAffiliateSales, parseReportFilters } from "@/lib/affiliate-report";
import { formatBps } from "@/lib/affiliates";
import { formatNaira } from "@/lib/format-money";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Affiliate sales | Popsy Adonis Admin",
  robots: { index: false, follow: false },
};

const SALES_SHOWN = 300;

function formatDate(value: Date) {
  return new Intl.DateTimeFormat("en-NG", { dateStyle: "medium", timeStyle: "short", timeZone: "Africa/Lagos" }).format(value);
}

function lagosDay(value: Date) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Lagos" }).format(value);
}

type Bucket = { orders: number; tickets: number; valueKobo: number; commissionKobo: number };
const emptyBucket = (): Bucket => ({ orders: 0, tickets: 0, valueKobo: 0, commissionKobo: 0 });

/** All affiliate sales, filterable by affiliate, event and date, broken down every useful way. */
export default async function AffiliateSalesPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const filters = parseReportFilters(await searchParams);

  const [sales, affiliates, events, linkStats] = await Promise.all([
    getAffiliateSales(filters),
    prisma.affiliate.findMany({ select: { id: true, fullName: true, code: true }, orderBy: { fullName: "asc" } }),
    prisma.event.findMany({
      where: { affiliateCommissions: { some: {} } },
      select: { id: true, title: true },
      orderBy: { startsAt: "desc" },
    }),
    prisma.affiliateLinkStat.findMany({
      where: {
        ...(filters.affiliateId ? { affiliateId: filters.affiliateId } : {}),
        ...(filters.eventId ? { eventId: filters.eventId } : {}),
      },
      select: { affiliateId: true, eventId: true, clicks: true },
    }),
  ]);

  const filtered = Boolean(filters.affiliateId || filters.eventId || filters.from || filters.to);
  const query = filtersToQuery(filters);

  const totals = emptyBucket();
  const byAffiliate = new Map<string, Bucket & { name: string; code: string; buyers: Set<string> }>();
  const byEvent = new Map<string, Bucket & { title: string }>();
  const byTier = new Map<string, number>();
  const byDay = new Map<string, Bucket>();

  for (const sale of sales) {
    const add = (bucket: Bucket) => {
      bucket.orders += 1;
      bucket.tickets += sale.ticketCount;
      bucket.valueKobo += sale.ticketSubtotalKobo;
      bucket.commissionKobo += sale.commissionKobo;
    };
    add(totals);

    const affiliateRow = byAffiliate.get(sale.affiliateId) ?? { ...emptyBucket(), name: sale.affiliateName, code: sale.affiliateCode, buyers: new Set<string>() };
    add(affiliateRow);
    affiliateRow.buyers.add(sale.buyerEmail.toLowerCase());
    byAffiliate.set(sale.affiliateId, affiliateRow);

    const eventRow = byEvent.get(sale.eventId) ?? { ...emptyBucket(), title: sale.eventTitle };
    add(eventRow);
    byEvent.set(sale.eventId, eventRow);

    const dayRow = byDay.get(lagosDay(sale.soldAt)) ?? emptyBucket();
    add(dayRow);
    byDay.set(lagosDay(sale.soldAt), dayRow);

    for (const tier of sale.tiers) {
      const key = filters.eventId ? tier.name : `${sale.eventTitle}: ${tier.name}`;
      byTier.set(key, (byTier.get(key) ?? 0) + tier.quantity);
    }
  }

  const clicksByAffiliate = new Map<string, number>();
  const clicksByEvent = new Map<string, number>();
  for (const stat of linkStats) {
    clicksByAffiliate.set(stat.affiliateId, (clicksByAffiliate.get(stat.affiliateId) ?? 0) + stat.clicks);
    clicksByEvent.set(stat.eventId, (clicksByEvent.get(stat.eventId) ?? 0) + stat.clicks);
  }
  const totalClicks = linkStats.reduce((sum, stat) => sum + stat.clicks, 0);

  const leaderboard = [...byAffiliate.entries()].sort((a, b) => b[1].valueKobo - a[1].valueKobo);
  const eventRows = [...byEvent.entries()].sort((a, b) => b[1].valueKobo - a[1].valueKobo);
  const tierRows = [...byTier.entries()].sort((a, b) => b[1] - a[1]);
  const dayRows = [...byDay.entries()].sort((a, b) => (a[0] < b[0] ? 1 : -1));
  const bestDayValue = Math.max(1, ...dayRows.map(([, row]) => row.valueKobo));

  const stats = [
    { label: "Ticket sales value", value: formatNaira(totals.valueKobo) },
    { label: "Commission earned", value: formatNaira(totals.commissionKobo), highlight: true },
    { label: "Tickets sold", value: String(totals.tickets), hint: `${totals.orders} order${totals.orders === 1 ? "" : "s"}` },
    { label: "Selling affiliates", value: String(byAffiliate.size), hint: `of ${affiliates.length} signed up` },
    {
      label: "Link clicks",
      value: String(totalClicks),
      hint: totalClicks > 0 ? `${Math.round((totals.orders / totalClicks) * 100)}% became orders${filters.from || filters.to ? " (clicks are all-time)" : ""}` : "No clicks recorded",
    },
  ];

  const selectStyles = "h-11 rounded-ui border border-white/10 bg-ink px-3 text-sm font-normal normal-case text-paper";

  return (
    <div>
      <Link href="/admin/affiliates" className="inline-flex items-center gap-2 text-sm font-bold text-paper/60 hover:text-paper">
        <ArrowLeft size={16} /> Affiliates
      </Link>
      <p className="mt-5 text-xs font-black uppercase text-gold">People</p>
      <h2 className="mt-2 font-display text-4xl font-black md:text-5xl">Affiliate sales</h2>
      <p className="mt-3 max-w-2xl text-sm leading-6 text-paper/58">
        Every paid ticket sale that came through an affiliate link. Filter by affiliate, event and dates; every number on
        the page follows the filters.
      </p>

      <form className="mt-6 grid gap-3 rounded-ui border border-white/10 bg-white/[0.035] p-4 md:grid-cols-2 xl:grid-cols-[1.2fr_1.2fr_.8fr_.8fr_auto_auto] xl:items-end">
        <label className="grid gap-1.5 text-xs font-black uppercase text-paper/45">
          Affiliate
          <select name="affiliate" defaultValue={filters.affiliateId ?? ""} className={selectStyles}>
            <option value="">All affiliates</option>
            {affiliates.map((affiliate) => (
              <option key={affiliate.id} value={affiliate.id}>
                {affiliate.fullName} ({affiliate.code})
              </option>
            ))}
          </select>
        </label>
        <label className="grid gap-1.5 text-xs font-black uppercase text-paper/45">
          Event
          <select name="event" defaultValue={filters.eventId ?? ""} className={selectStyles}>
            <option value="">All events</option>
            {events.map((event) => (
              <option key={event.id} value={event.id}>{event.title}</option>
            ))}
          </select>
        </label>
        <label className="grid gap-1.5 text-xs font-black uppercase text-paper/45">
          From
          <input type="date" name="from" defaultValue={filters.from ?? ""} className={selectStyles} />
        </label>
        <label className="grid gap-1.5 text-xs font-black uppercase text-paper/45">
          To
          <input type="date" name="to" defaultValue={filters.to ?? ""} className={selectStyles} />
        </label>
        <button className="focus-ring h-11 rounded-ui bg-gold px-5 text-sm font-black text-ink hover:bg-paper">Apply</button>
        {filtered ? (
          <Link href="/admin/affiliates/sales" className="inline-flex h-11 items-center justify-center rounded-ui border border-white/12 px-4 text-sm font-bold text-paper/68 hover:text-paper">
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

      <section className="mt-10">
        <h3 className="font-display text-2xl font-black">Affiliate leaderboard</h3>
        <div className="mt-3 overflow-hidden rounded-ui border border-white/10">
          <div className="hidden gap-4 border-b border-white/10 bg-white/[0.05] px-4 py-3 text-xs font-black uppercase text-paper/45 md:grid md:grid-cols-[.3fr_1.4fr_.5fr_.5fr_.5fr_.8fr_.8fr_.5fr]">
            <p>#</p><p>Affiliate</p><p>Clicks</p><p>Orders</p><p>Tickets</p><p>Sales</p><p>Commission</p><p>Share</p>
          </div>
          <div className="divide-y divide-white/10">
            {leaderboard.map(([id, row], index) => (
              <div key={id} className="grid grid-cols-2 gap-x-4 gap-y-1 px-4 py-3 text-sm md:grid-cols-[.3fr_1.4fr_.5fr_.5fr_.5fr_.8fr_.8fr_.5fr] md:items-center">
                <p className="font-display text-xl font-black text-paper/50">{index + 1}</p>
                <div className="min-w-0">
                  <Link href={`/admin/affiliates/${id}${filtersToQuery(filters, { includeAffiliate: false }) ? `?${filtersToQuery(filters, { includeAffiliate: false })}` : ""}`} className="font-black text-paper hover:text-gold">
                    {row.name}
                  </Link>
                  <p className="font-mono text-[11px] text-paper/45">{row.code} · {row.buyers.size} buyer{row.buyers.size === 1 ? "" : "s"}</p>
                </div>
                <p className="text-paper/72"><span className="text-paper/45 md:hidden">Clicks: </span>{clicksByAffiliate.get(id) ?? 0}</p>
                <p className="text-paper/72"><span className="text-paper/45 md:hidden">Orders: </span>{row.orders}</p>
                <p className="text-paper/72"><span className="text-paper/45 md:hidden">Tickets: </span>{row.tickets}</p>
                <p className="text-paper/72"><span className="text-paper/45 md:hidden">Sales: </span>{formatNaira(row.valueKobo)}</p>
                <p className="font-black text-gold"><span className="font-normal text-paper/45 md:hidden">Commission: </span>{formatNaira(row.commissionKobo)}</p>
                <p className="text-paper/72"><span className="text-paper/45 md:hidden">Share: </span>{totals.valueKobo > 0 ? `${Math.round((row.valueKobo / totals.valueKobo) * 100)}%` : "0%"}</p>
              </div>
            ))}
            {leaderboard.length === 0 ? <p className="px-4 py-6 text-sm text-paper/50">No affiliate sales for this selection.</p> : null}
          </div>
        </div>
      </section>

      <div className="mt-10 grid gap-8 xl:grid-cols-2">
        <section>
          <h3 className="font-display text-2xl font-black">By event</h3>
          <div className="mt-3 divide-y divide-white/10 rounded-ui border border-white/10">
            {eventRows.map(([id, row]) => (
              <div key={id} className="px-4 py-3 text-sm">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <Link href={`/admin/affiliates/sales?${filtersToQuery({ ...filters, eventId: id })}`} className="font-black text-paper hover:text-gold">
                    {row.title}
                  </Link>
                  <p className="font-black text-gold">{formatNaira(row.commissionKobo)}</p>
                </div>
                <p className="mt-1 text-xs text-paper/55">
                  {row.tickets} tickets · {row.orders} orders · {formatNaira(row.valueKobo)} sales · {clicksByEvent.get(id) ?? 0} clicks
                </p>
              </div>
            ))}
            {eventRows.length === 0 ? <p className="px-4 py-6 text-sm text-paper/50">Nothing for this selection.</p> : null}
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
            {tierRows.length === 0 ? <p className="px-4 py-6 text-sm text-paper/50">Nothing for this selection.</p> : null}
          </div>
        </section>
      </div>

      <section className="mt-10">
        <h3 className="font-display text-2xl font-black">By day</h3>
        <div className="mt-3 divide-y divide-white/10 rounded-ui border border-white/10">
          {dayRows.map(([day, row]) => (
            <div key={day} className="grid grid-cols-[6.5rem_1fr] items-center gap-3 px-4 py-2.5 text-sm sm:grid-cols-[7rem_1fr_14rem]">
              <p className="text-paper/72">{new Intl.DateTimeFormat("en-NG", { dateStyle: "medium", timeZone: "UTC" }).format(new Date(`${day}T00:00:00Z`))}</p>
              <div className="h-2 rounded-full bg-white/[0.06]">
                <div className="h-2 rounded-full bg-gold" style={{ width: `${Math.max(3, (row.valueKobo / bestDayValue) * 100)}%` }} />
              </div>
              <p className="col-span-2 text-xs text-paper/55 sm:col-span-1 sm:text-right">
                {row.tickets} tickets · {formatNaira(row.valueKobo)} · <span className="text-gold">{formatNaira(row.commissionKobo)}</span>
              </p>
            </div>
          ))}
          {dayRows.length === 0 ? <p className="px-4 py-6 text-sm text-paper/50">Nothing for this selection.</p> : null}
        </div>
      </section>

      <section className="mt-10">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="font-display text-2xl font-black">Every sale ({sales.length})</h3>
          <a
            href={`/api/admin/affiliates/sales/export${query ? `?${query}` : ""}`}
            className="focus-ring inline-flex h-10 items-center gap-2 rounded-ui border border-white/12 px-4 text-sm font-black text-paper/72 hover:border-gold hover:text-gold"
          >
            <Download size={15} /> Download CSV
          </a>
        </div>
        <div className="mt-3 overflow-hidden rounded-ui border border-white/10">
          <div className="hidden gap-4 border-b border-white/10 bg-white/[0.05] px-4 py-3 text-xs font-black uppercase text-paper/45 md:grid md:grid-cols-[.8fr_.9fr_1.2fr_1.1fr_.7fr]">
            <p>Date</p><p>Affiliate</p><p>Event and tickets</p><p>Buyer</p><p>Value</p>
          </div>
          <div className="divide-y divide-white/10">
            {sales.slice(0, SALES_SHOWN).map((sale) => (
              <div key={sale.id} className="grid gap-2 px-4 py-3 text-sm md:grid-cols-[.8fr_.9fr_1.2fr_1.1fr_.7fr] md:gap-4">
                <div>
                  <p className="text-paper/80">{formatDate(sale.soldAt)}</p>
                  <p className="mt-1 break-all font-mono text-[11px] text-paper/40">{sale.reference ?? "No reference"}</p>
                </div>
                <div>
                  <Link href={`/admin/affiliates/${sale.affiliateId}`} className="font-black text-paper hover:text-gold">{sale.affiliateName}</Link>
                  <p className="font-mono text-[11px] text-paper/45">{sale.affiliateCode}</p>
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
            {sales.length === 0 ? <p className="px-4 py-6 text-sm text-paper/50">No affiliate sales for this selection.</p> : null}
          </div>
        </div>
        {sales.length > SALES_SHOWN ? (
          <p className="mt-2 text-xs text-paper/45">Showing the latest {SALES_SHOWN}. Download the CSV for all {sales.length}.</p>
        ) : null}
      </section>
    </div>
  );
}
