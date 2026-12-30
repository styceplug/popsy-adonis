import type { Metadata } from "next";
import { cookies } from "next/headers";
import { SiteNoticeBoard } from "@/components/home/site-notice-board";
import { HeroShowcase } from "@/components/home/hero-showcase";
import { MerchFeature } from "@/components/home/merch-feature";
import { PaFluxGalleryTeaser } from "@/components/home/paflux-gallery-teaser";
import { MixRoomFeature } from "@/components/mix-room/mix-room-feature";
import { PastEventStrip } from "@/components/home/past-event-strip";
import { TrendRail } from "@/components/home/trend-rail";
import { UpcomingEvents } from "@/components/home/upcoming-events";
import { HOME_DESCRIPTION, HOME_TITLE, openGraphFor } from "@/lib/seo";
import { NOTICE_DISMISS_COOKIE, getSiteNotice } from "@/lib/site-notice";

export const metadata: Metadata = {
  openGraph: openGraphFor({ title: HOME_TITLE, description: HOME_DESCRIPTION, path: "/" }),
};

// Read merch and other content on every visit, so admin changes show without a rebuild.
export const dynamic = "force-dynamic";

export default async function Home() {
  const [notice, cookieStore] = await Promise.all([getSiteNotice(), cookies()]);
  const dismissedVersion = Number(cookieStore.get(NOTICE_DISMISS_COOKIE)?.value ?? 0);
  const showNotice = Boolean(notice?.enabled && (notice.title || notice.message) && dismissedVersion !== notice.version);

  return (
    <main>
      {showNotice && notice ? (
        <SiteNoticeBoard
          version={notice.version}
          title={notice.title}
          message={notice.message}
          linkLabel={notice.linkLabel}
          linkUrl={notice.linkUrl}
        />
      ) : null}
      <HeroShowcase />
      <TrendRail />
      <UpcomingEvents />
      <MixRoomFeature />
      <PastEventStrip />
      <MerchFeature />
      <PaFluxGalleryTeaser />
    </main>
  );
}
