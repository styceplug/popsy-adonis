import { prisma } from "@/lib/prisma";

export const SITE_NOTICE_ID = "homepage";
export const NOTICE_DISMISS_COOKIE = "pa_notice_dismissed";

export async function getSiteNotice() {
  return prisma.siteNotice.findUnique({ where: { id: SITE_NOTICE_ID } }).catch(() => null);
}
