import type { Metadata } from "next";
import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import QRCode from "qrcode";
import { ArrowLeft, BadgeCheck, Download } from "lucide-react";
import { openGraphFor } from "@/lib/seo";
import { getTeamMember, getTeamMemberByAlias, team, teamProfileUrl } from "@/lib/team";

export function generateStaticParams() {
  return team.flatMap((member) => [member.slug, ...(member.aliases ?? [])].map((slug) => ({ slug })));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const member = getTeamMember(slug);
  if (!member) return { title: "Team member not found | Popsy Adonis" };

  const title = `${member.name}, ${member.role} | Popsy Adonis`;
  const description = `${member.name}, ${member.role} at Popsy Adonis.`;
  return {
    title,
    description,
    alternates: { canonical: `/team/${member.slug}` },
    openGraph: openGraphFor({
      title,
      description,
      path: `/team/${member.slug}`,
      image: { url: member.photo, alt: member.name },
    }),
  };
}

export default async function TeamMemberPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const member = getTeamMember(slug);
  if (!member) {
    const renamed = getTeamMemberByAlias(slug);
    if (renamed) permanentRedirect(`/team/${renamed.slug}`);
    notFound();
  }

  const profileUrl = teamProfileUrl(member.slug);
  const qrSvg = await QRCode.toString(profileUrl, { type: "svg", errorCorrectionLevel: "M", margin: 1, width: 240 });

  return (
    <main className="bg-ink pt-28 text-paper">
      <section className="section-shell pb-20">
        <Link href="/team" className="inline-flex items-center gap-2 text-sm font-bold text-paper/60 hover:text-paper">
          <ArrowLeft size={16} /> All team members
        </Link>

        <div className="mt-8 grid gap-8 md:grid-cols-[minmax(0,420px)_1fr] md:items-start">
          <div
            className={`aspect-[4/5] rounded-ui border border-white/10 bg-no-repeat ${
              member.photoIsLogo ? "bg-contain bg-center bg-white" : "bg-cover"
            }`}
            style={{
              backgroundImage: `url(${member.photo})`,
              ...(member.photoIsLogo ? {} : { backgroundPosition: "center 25%" }),
            }}
            role="img"
            aria-label={member.name}
          />

          <div>
            <p className="inline-flex items-center gap-2 rounded-full border border-gold/40 bg-gold/10 px-3 py-1.5 text-xs font-black uppercase text-gold">
              <BadgeCheck size={14} /> Verified Popsy Adonis staff
            </p>
            <h1 className="display-title mt-5 text-5xl md:text-7xl">{member.name}</h1>
            <p className="mt-4 text-xl font-black text-gold">{member.role}</p>
            <p className="mt-5 max-w-xl text-base leading-7 text-paper/64">
              {member.role}, Popsy Adonis event staff.
              {member.photoIsLogo ? null : " If you scanned this from a staff badge, the person wearing it should match this photo."}
            </p>

            <div className="mt-8 inline-flex flex-col items-start gap-4 rounded-ui border border-white/10 bg-white/[0.035] p-5">
              <p className="text-xs font-black uppercase text-paper/55">Profile QR code</p>
              <div
                className="rounded-ui bg-white p-3 [&>svg]:block [&>svg]:size-48"
                dangerouslySetInnerHTML={{ __html: qrSvg }}
              />
              <a
                href={`/team/${member.slug}/qr`}
                download={`${member.slug}-qr.png`}
                className="focus-ring inline-flex h-10 items-center gap-2 rounded-ui bg-gold px-4 text-sm font-black text-ink hover:bg-paper"
              >
                <Download size={15} /> Download QR code
              </a>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
