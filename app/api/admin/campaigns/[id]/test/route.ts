// POST /api/admin/campaigns/[id]/test { recipientId? } — sends the campaign's
// email to the signed-in admin only. With recipientId, that person's own copy
// (lib/campaignCopies.ts); without, the admin's own copy, or for leads (whose
// fields no admin has) the first person's on the list. Doesn't count as a
// send: nobody on the list is marked.
import { NextResponse } from "next/server"
import { Resend } from "resend"
import { z } from "zod"
import { getAdminUser, adminForbidden } from "@/lib/adminAuth"
import { db } from "@/lib/db"
import { parseFrom } from "@/lib/brevo"
import { campaignCopy } from "@/lib/campaignCopies"
import { CampaignError, campaignDesign, campaignSending } from "@/lib/campaigns"
import { personalizeDesignedEmail, renderDesignedEmail } from "@/lib/emailDesignRender"
import { applyVariables, renderBroadcastEmailHtml } from "@/lib/broadcastRender"
import { resolveVariables } from "@/lib/broadcastVariables"
import { isLeadAudience } from "@/lib/leadRules"
import { fixedHtmlOf } from "@/lib/postEmail"
import { readyFrom, readyHtml } from "@/lib/readyEmailSend"
import { fromHeader } from "@/lib/sendingRules"

const resend = new Resend(process.env.RESEND_API_KEY)
// Tests go out through Resend, which only has this address.
const FROM = "CarouseLabs <support@carouselabs.com>"

const testBody = z.object({ recipientId: z.string().min(1).max(64).optional() })

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const admin = await getAdminUser()
  if (!admin) return adminForbidden()
  const { id } = await params
  const parsed = testBody.safeParse(await req.json().catch(() => ({})))
  if (!parsed.success) return NextResponse.json({ error: "Expected { recipientId? }" }, { status: 400 })
  const campaign = await db.emailCampaign.findUnique({ where: { id }, select: { subject: true, body: true, design: true, audience: true } })
  if (!campaign) return NextResponse.json({ error: "Campaign not found" }, { status: 404 })

  try {
    const recipientId = parsed.data.recipientId ?? (isLeadAudience(campaign.audience) ? await firstRecipient(id) : undefined)
    const copy = recipientId ? await campaignCopy(id, recipientId) : await adminCopy(id, campaign, admin.id)
    const { error } = await resend.emails.send({
      from: fromHeader({ name: parseFrom(copy.from).name ?? "CarouseLabs", email: parseFrom(FROM).email }),
      to: admin.email,
      subject: `[TEST] ${copy.subject}`,
      html: copy.html,
      replyTo: copy.replyTo,
    })
    if (error) return NextResponse.json({ error: `Resend: ${error.message}` }, { status: 502 })
    return NextResponse.json({ ok: true, sentTo: admin.email })
  } catch (err) {
    if (err instanceof CampaignError) return NextResponse.json({ error: err.message }, { status: err.status })
    throw err
  }
}

async function firstRecipient(campaignId: string) {
  const first = await db.emailCampaignRecipient.findFirst({ where: { campaignId }, orderBy: [{ createdAt: "asc" }, { email: "asc" }], select: { id: true } })
  return first?.id
}

// Filled in with the admin's own account, like any user's copy.
async function adminCopy(id: string, campaign: { subject: string; body: string; design: unknown }, adminId: string) {
  const values = await resolveVariables(adminId)
  const sending = await campaignSending(id)
  const replyTo = sending.replyTo ?? parseFrom(sending.from).email
  const ready = fixedHtmlOf(campaign.design)
  if (ready) return { ...personalizeDesignedEmail(readyHtml(ready, sending.from, sending.replyTo), ready.subject, values), from: readyFrom(ready, sending.from), replyTo }
  const design = campaignDesign(campaign.design)
  if (design) return { ...personalizeDesignedEmail(await renderDesignedEmail(design), design.subject, values), from: sending.from, replyTo }
  const subject = applyVariables(campaign.subject, values)
  return { subject, html: renderBroadcastEmailHtml(subject, applyVariables(campaign.body, values)), from: sending.from, replyTo }
}
