import QRCode from "qrcode";
import { NextResponse } from "next/server";
import { getTeamMember, getTeamMemberByAlias, teamProfileUrl } from "@/lib/team";

/** Print-quality PNG of a team member's QR code, for badges and ID cards. */
export async function GET(_request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const member = getTeamMember(slug) ?? getTeamMemberByAlias(slug);
  if (!member) return NextResponse.json({ message: "Team member not found." }, { status: 404 });

  const png = await QRCode.toBuffer(teamProfileUrl(member.slug), { errorCorrectionLevel: "M", margin: 2, width: 1024 });

  return new NextResponse(new Uint8Array(png), {
    headers: {
      "Content-Type": "image/png",
      "Content-Disposition": `inline; filename="${member.slug}-qr.png"`,
      "Cache-Control": "public, max-age=86400",
    },
  });
}
