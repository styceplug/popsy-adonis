import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { createAdminAuditLog } from "@/lib/admin-audit";
import { getAdminSessionFromRequest } from "@/lib/admin-auth";
import { prisma } from "@/lib/prisma";
import { SITE_NOTICE_ID } from "@/lib/site-notice";

const noticeSchema = z.object({
  enabled: z.boolean(),
  title: z.string().trim().max(200),
  message: z.string().trim().max(10000),
  linkLabel: z.string().trim().max(60).optional().nullable(),
  linkUrl: z.string().trim().max(500).optional().nullable(),
  // Show it again to people who already closed it, even if the text did not change.
  showAgain: z.boolean().optional(),
});

/** Save the homepage notification board. */
export async function POST(request: NextRequest) {
  const session = getAdminSessionFromRequest(request);
  if (!session) return NextResponse.json({ message: "Admin session required." }, { status: 401 });

  const parsed = noticeSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ message: "Check the notice fields and try again." }, { status: 400 });

  const { enabled, title, message, showAgain } = parsed.data;
  const linkLabel = parsed.data.linkLabel || null;
  const linkUrl = parsed.data.linkUrl || null;

  if (enabled && !title && !message) {
    return NextResponse.json({ message: "Add a title or a message before turning the notice on." }, { status: 400 });
  }
  if (linkUrl && !/^(https?:\/\/|\/)/.test(linkUrl)) {
    return NextResponse.json({ message: "The button link must start with https:// or /." }, { status: 400 });
  }
  if (linkUrl && !linkLabel) {
    return NextResponse.json({ message: "Add button text for the link." }, { status: 400 });
  }

  const current = await prisma.siteNotice.findUnique({ where: { id: SITE_NOTICE_ID } });
  const textChanged =
    !current ||
    current.title !== title ||
    current.message !== message ||
    (current.linkLabel ?? null) !== linkLabel ||
    (current.linkUrl ?? null) !== linkUrl;
  const version = (current?.version ?? 0) + (textChanged || showAgain ? 1 : 0);

  const notice = await prisma.siteNotice.upsert({
    where: { id: SITE_NOTICE_ID },
    update: { enabled, title, message, linkLabel, linkUrl, version },
    create: { id: SITE_NOTICE_ID, enabled, title, message, linkLabel, linkUrl, version: Math.max(version, 1) },
  });

  await createAdminAuditLog({
    actorName: session.name,
    action: "siteNotice.updated",
    entityType: "SiteNotice",
    entityId: notice.id,
    metadata: { enabled, title, version: notice.version },
    request,
  });

  return NextResponse.json({ notice, resetForEveryone: textChanged || Boolean(showAgain) });
}
