import type { Metadata } from "next";
import Link from "next/link";
import { BadgeCheck } from "lucide-react";
import { openGraphFor } from "@/lib/seo";
import { team } from "@/lib/team";

const pageTitle = "Our Team | Popsy Adonis";
const pageDescription = "Meet the Popsy Adonis event staff: the people behind the tickets, the stage, welfare and every experience.";

export const metadata: Metadata = {
  title: pageTitle,
  description: pageDescription,
  alternates: { canonical: "/team" },
  openGraph: openGraphFor({ title: pageTitle, description: pageDescription, path: "/team" }),
};

export default function TeamPage() {
  return (
    <main className="bg-ink pt-28 text-paper">
      <section className="section-shell pb-10">
        <p className="inline-flex items-center gap-2 text-xs font-black uppercase text-gold">
          <BadgeCheck size={14} /> Popsy Adonis event staff
        </p>
        <h1 className="display-title mt-4 max-w-4xl text-6xl md:text-8xl">Our Team</h1>
        <p className="mt-6 max-w-2xl text-lg leading-8 text-paper/64">
          The people who make every Popsy Adonis experience happen. Every staff member at our events has a profile here,
          so you can always confirm who you are dealing with.
        </p>
      </section>

      <section className="section-shell pb-20">
        <div className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4">
          {team.map((member) => (
            <Link
              key={member.slug}
              href={`/team/${member.slug}`}
              className="group overflow-hidden rounded-ui border border-white/10 bg-white/[0.035] transition hover:border-gold"
            >
              <div
                className={`aspect-[4/5] bg-no-repeat ${member.photoIsLogo ? "bg-contain bg-center bg-white" : "bg-cover"}`}
                style={{
                  backgroundImage: `url(${member.photo})`,
                  ...(member.photoIsLogo ? {} : { backgroundPosition: "center 25%" }),
                }}
              />
              <div className="p-4">
                <h2 className="font-display text-lg font-black leading-tight group-hover:text-gold">{member.name}</h2>
                <p className="mt-1 text-xs font-bold uppercase text-gold">{member.role}</p>
              </div>
            </Link>
          ))}
        </div>
      </section>
    </main>
  );
}
