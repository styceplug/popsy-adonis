// Popsy Adonis event staff, from the ADONIS EVENT STAFF list. Only people with a photo in
// public/team are listed. Order follows the staff list.

export type TeamMember = {
  slug: string;
  name: string;
  role: string;
  photo: string;
  // The photo is a logo rather than a portrait, so show it whole instead of cropping.
  photoIsLogo?: boolean;
  // Old profile addresses that should still open this profile (e.g. QR codes already printed).
  aliases?: string[];
};

const members: Array<Omit<TeamMember, "slug" | "photo">> = [
  { name: "Popsy Adonis", role: "Founder & Chief Executive Officer", photoIsLogo: true, aliases: ["omolewa-bright-emmanuel"] },
  { name: "Oladapo Oyindamola Hasifat", role: "Welfare Director" },
  { name: "Okwuolise Chioma Praise", role: "Ticketing & Access Coordinator" },
  { name: "Ese Sylvester Osasunme", role: "Committee Member" },
  { name: "Adewunmi Margaret Olamiposi", role: "Ticketing & Access Coordinator Manager" },
  { name: "Oluwafemi Ikeoluwa Heritage", role: "Ticketing & Access Coordinator" },
  { name: "Ajayi Oluwatunmise Rosemary", role: "Welfare" },
  { name: "Ojo Muhuzeenat Nsima", role: "Stage Manager" },
  { name: "Olonilua Wuraola Anita", role: "Social Media Manager" },
  { name: "Alao Rukayat Moromoke", role: "Welfare" },
  { name: "Adebayo Glory Afolashade", role: "Commercial Operations Manager" },
  { name: "Abbas Aishat Habsat", role: "Stage Manager" },
  { name: "Adeyemi Samuel Oluwasegun", role: "Videography", photoIsLogo: true },
  { name: "Orundaunsi Funto David", role: "Protocol" },
  { name: "Abioye Peace Oluwashindara", role: "Sales Executive" },
  { name: "Odubakin Daniel Pelumi", role: "Ticketing & Access Coordinator" },
  { name: "Ogunyemi Victor Joshua", role: "Ticketing & Access Coordinator" },
  { name: "Olamide Abdulmujeeb", role: "PR Officer & Logistics Manager" },
  { name: "Olaonipekun Mercy Omotola", role: "Ticketing & Access Coordinator" },
  { name: "Olowu Oluwaseyifunmi Mercy", role: "Sales Executive" },
  { name: "Oso Peace Moradeke", role: "Brand Manager" },
  { name: "Taiwo Damilola David", role: "Welfare" },
  { name: "Odibo Adebare Alimat", role: "Commercial Operations Manager" },
  { name: "Rotoluwa Inioluwa Priscilla", role: "Ticketing & Access Coordinator" },
];

function slugify(name: string) {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
}

export const team: TeamMember[] = members.map((member) => {
  const slug = slugify(member.name);
  return { ...member, slug, photo: `/team/${slug}.jpg` };
});

export function getTeamMember(slug: string) {
  return team.find((member) => member.slug === slug);
}

/** A member whose old address this is, so the page can redirect to the current one. */
export function getTeamMemberByAlias(slug: string) {
  return team.find((member) => member.aliases?.includes(slug));
}

/** What a team member's QR code opens. */
export function teamProfileUrl(slug: string) {
  const base = (process.env.NEXT_PUBLIC_APP_URL?.trim() || "https://popsyadonis.com").replace(/\/$/, "");
  return `${base}/team/${slug}`;
}
