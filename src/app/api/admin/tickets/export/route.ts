import { NextResponse, type NextRequest } from "next/server";
import type { Prisma } from "@prisma/client";
import { getAdminSessionFromRequest } from "@/lib/admin-auth";
import { prisma } from "@/lib/prisma";

function csvCell(value: string | number | null | undefined) {
  const text = value === null || value === undefined ? "" : String(value);
  const safe = /^[=+\-@]/.test(text) ? `'${text}` : text;
  return `"${safe.replace(/"/g, '""')}"`;
}

function slugify(value: string) {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "tickets";
}

/**
 * CSV of attendees for the Tickets page, using the same filters (event, status, q).
 * format=emails gives one unique email per row; format=full gives every ticket.
 */
export async function GET(request: NextRequest) {
  const session = getAdminSessionFromRequest(request);
  if (!session) return NextResponse.json({ message: "Admin session required." }, { status: 401 });

  const params = request.nextUrl.searchParams;
  const eventId = params.get("event") ?? "all";
  const status = params.get("status") ?? "all";
  const query = params.get("q")?.trim() ?? "";
  const format = params.get("format") === "full" ? "full" : "emails";

  const where: Prisma.TicketWhereInput = {
    ...(eventId !== "all" ? { eventId } : {}),
    ...(status === "checked-in" ? { checkedInAt: { not: null } } : {}),
    ...(status === "not-checked-in" ? { checkedInAt: null } : {}),
    ...(query
      ? {
          OR: [
            { qrCode: { contains: query, mode: "insensitive" } },
            { attendeeName: { contains: query, mode: "insensitive" } },
            { attendeeEmail: { contains: query, mode: "insensitive" } },
            { event: { title: { contains: query, mode: "insensitive" } } },
            { order: { email: { contains: query, mode: "insensitive" } } },
            { order: { phone: { contains: query, mode: "insensitive" } } },
            { order: { transaction: { reference: { contains: query, mode: "insensitive" } } } },
          ],
        }
      : {}),
  };

  const tickets = await prisma.ticket.findMany({
    where,
    include: { event: true, order: { include: { transaction: true } } },
    orderBy: { createdAt: "asc" },
  });

  const event = eventId !== "all" ? tickets[0]?.event ?? (await prisma.event.findUnique({ where: { id: eventId } })) : null;
  const baseName = `${event ? slugify(event.title) : "all-events"}-${format === "emails" ? "emails" : "attendees"}`;

  let csv: string;
  if (format === "emails") {
    const seen = new Map<string, string>();
    for (const ticket of tickets) {
      for (const raw of [ticket.attendeeEmail, ticket.order.email]) {
        const email = raw?.trim().toLowerCase();
        if (email && email.includes("@") && !seen.has(email)) {
          seen.set(email, ticket.attendeeName ?? "");
        }
      }
    }
    const rows = [...seen].map(([email, name]) => [csvCell(email), csvCell(name)].join(","));
    csv = ["email,name", ...rows].join("\r\n");
  } else {
    const tierIds = [...new Set(tickets.map((ticket) => ticket.tierId))];
    const tiers = await prisma.ticketTier.findMany({ where: { id: { in: tierIds } }, select: { id: true, name: true } });
    const tierNames = new Map(tiers.map((tier) => [tier.id, tier.name]));
    const header = ["Attendee name", "Attendee email", "Buyer email", "Buyer phone", "Event", "Ticket type", "Checked in", "Check-in days", "Reference", "Bought at"];
    const rows = tickets.map((ticket) =>
      [
        ticket.attendeeName,
        ticket.attendeeEmail,
        ticket.order.email,
        ticket.order.phone,
        ticket.event.title,
        tierNames.get(ticket.tierId) ?? "",
        ticket.checkedInAt ? ticket.checkedInAt.toISOString() : "",
        ticket.checkInDays.join(" "),
        ticket.order.transaction?.reference,
        ticket.createdAt.toISOString(),
      ]
        .map(csvCell)
        .join(","),
    );
    csv = [header.map(csvCell).join(","), ...rows].join("\r\n");
  }

  return new NextResponse(`\uFEFF${csv}\r\n`, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${baseName}-${new Date().toISOString().slice(0, 10)}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
