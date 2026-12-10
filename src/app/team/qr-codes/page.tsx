import type { Metadata } from "next";
import QRCode from "qrcode";
import { team, teamProfileUrl } from "@/lib/team";

export const metadata: Metadata = {
  title: "Team QR codes | Popsy Adonis",
  robots: { index: false, follow: false },
};

/** Every team member's QR code on one page, ready to print or cut out for badges. */
export default async function TeamQrCodesPage() {
  const codes = await Promise.all(
    team.map(async (member) => ({
      member,
      svg: await QRCode.toString(teamProfileUrl(member.slug), { type: "svg", errorCorrectionLevel: "M", margin: 1 }),
    })),
  );

  return (
    <main className="bg-white pt-28 text-ink print:pt-0">
      <section className="mx-auto max-w-5xl px-4 pb-16">
        <h1 className="text-3xl font-black print:hidden">Team QR codes</h1>
        <p className="mt-2 text-sm text-ink/60 print:hidden">Each code opens that person&apos;s profile. Print this page for badges.</p>
        <div className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4">
          {codes.map(({ member, svg }) => (
            <div key={member.slug} className="break-inside-avoid rounded border border-ink/15 p-3 text-center">
              <div className="mx-auto w-36 [&>svg]:block [&>svg]:h-auto [&>svg]:w-full" dangerouslySetInnerHTML={{ __html: svg }} />
              <p className="mt-2 text-sm font-black leading-tight">{member.name}</p>
              <p className="text-xs text-ink/60">{member.role}</p>
            </div>
          ))}
        </div>
      </section>
    </main>
  );
}
