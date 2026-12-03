// GET /api/admin/campaigns/[id]/preview → { html } — the campaign's email as
// people get it (an AI-written design, a ready-made email or shared post, or
// a hand-written one in the broadcast layout), with {{variables}} still in it.
// ?recipient=<id> → { html, subject, from, replyTo, to } — one person's own
// copy, with everything filled in (lib/campaignCopies.ts).
import { NextResponse } from "next/server"
import { getAdminUser, adminForbidden } from "@/lib/adminAuth"
import { db } from "@/lib/db"
import { emailDesignSchema } from "@/lib/emailDesign"
import { renderDesignedEmail } from "@/lib/emailDesignRender"
import { renderBroadcastEmailHtml } from "@/lib/broadcastRender"
import { campaignCopy } from "@/lib/campaignCopies"
import { CampaignError, campaignSending } from "@/lib/campaigns"
import { fixedHtmlOf } from "@/lib/postEmail"
import { readyHtml } from "@/lib/readyEmailSend"

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const admin = await getAdminUser()
  if (!admin) return adminForbidden()
  const { id } = await params
  const recipient = new URL(req.url).searchParams.get("recipient")
  if (recipient) {
    try {
      return NextResponse.json(await campaignCopy(id, recipient))
    } catch (err) {
      if (err instanceof CampaignError) return NextResponse.json({ error: err.message }, { status: err.status })
      throw err
    }
  }
  const campaign = await db.emailCampaign.findUnique({ where: { id }, select: { subject: true, body: true, design: true } })
  if (!campaign) return NextResponse.json({ error: "Campaign not found" }, { status: 404 })
  // A ready-made email (its button replying to where this campaign's replies
  // go) or a shared post.
  const ready = fixedHtmlOf(campaign.design)
  if (ready) {
    const sending = await campaignSending(id)
    return NextResponse.json({ html: readyHtml(ready, sending.from, sending.replyTo) })
  }
  const design = campaign.design ? emailDesignSchema.safeParse(campaign.design) : null
  if (design && !design.success) return NextResponse.json({ error: "This campaign's email can't be read" }, { status: 400 })
  const html = design?.success
    ? await renderDesignedEmail(design.data)
    : `<!doctype html><html><head><meta charset="utf-8"></head><body style="margin:0">${renderBroadcastEmailHtml(campaign.subject, campaign.body)}</body></html>`
  return NextResponse.json({ html })
}
