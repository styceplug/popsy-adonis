import { SiteNoticeForm } from "@/components/admin/site-notice-form";
import { getSiteNotice } from "@/lib/site-notice";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Notice board | Popsy Adonis Admin",
  robots: { index: false, follow: false },
};

export default async function AdminNoticePage() {
  const notice = await getSiteNotice();

  return (
    <div>
      <p className="text-xs font-black uppercase text-gold">Website</p>
      <h2 className="mt-2 font-display text-4xl font-black md:text-5xl">Notice board</h2>
      <p className="mt-3 max-w-2xl text-sm leading-6 text-paper/58">
        A pop-up on the homepage for announcements like venue changes or sales. Each device sees it once and can close
        it. When you change the text, everyone sees the new version.
      </p>
      <div className="mt-8 max-w-2xl">
        <SiteNoticeForm
          notice={{
            enabled: notice?.enabled ?? false,
            title: notice?.title ?? "",
            message: notice?.message ?? "",
            linkLabel: notice?.linkLabel ?? "",
            linkUrl: notice?.linkUrl ?? "",
          }}
        />
      </div>
    </div>
  );
}
