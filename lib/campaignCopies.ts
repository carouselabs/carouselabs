// lib/campaignCopies.ts — one person's copy of a campaign's email, made the
// way Send makes it (their {{variables}}, the sender, a lead's Unsubscribe
// line), so it can be read before it's sent: the Preview on the campaign page
// and "Send test to me". Nothing is sent or marked here, the copy isn't
// tracked, and its Unsubscribe link points at no one.
import { parseFrom } from "@/lib/brevo"
import { applyVariables, renderBroadcastEmailHtml } from "@/lib/broadcastRender"
import { resolveVariablesMany } from "@/lib/broadcastVariables"
import { CampaignError, campaignAccount, campaignSending } from "@/lib/campaigns"
import { db } from "@/lib/db"
import { emailDesignSchema } from "@/lib/emailDesign"
import { personalizeDesignedEmail, renderDesignedEmail } from "@/lib/emailDesignRender"
import { leadSendInfo } from "@/lib/leads"
import { unsubscribeToken, unsubscribeUrl, withUnsubscribe } from "@/lib/leadUnsubscribe"
import { fixedHtmlOf } from "@/lib/postEmail"
import { readyFrom, readyHtml } from "@/lib/readyEmailSend"

export type CampaignCopy = {
  subject: string
  html: string
  // "Name <email>" it comes from, and where its replies go.
  from: string
  replyTo: string
  to: { id: string; email: string; name: string | null }
}

// The id in a preview's Unsubscribe link: nobody's.
const NOBODY = "preview"

export async function campaignCopy(campaignId: string, recipientId: string): Promise<CampaignCopy> {
  const [campaign, to] = await Promise.all([
    db.emailCampaign.findUnique({ where: { id: campaignId }, select: { subject: true, body: true, design: true, audience: true } }),
    db.emailCampaignRecipient.findFirst({ where: { id: recipientId, campaignId }, select: { id: true, email: true, name: true, userId: true } }),
  ])
  if (!campaign) throw new CampaignError("Campaign not found", 404)
  if (!to) throw new CampaignError("That person isn't on this campaign's list", 404)

  const sending = await campaignSending(campaignId)
  const lead = to.userId ? undefined : (await leadSendInfo([to.email], campaignAccount(campaign.audience))).get(to.email.toLowerCase())
  const values = to.userId ? (await resolveVariablesMany([to.userId])).get(to.userId) : lead?.values
  const blankMissing = !to.userId && !!values

  let from = sending.from
  let copy: { subject: string; html: string }
  const ready = fixedHtmlOf(campaign.design)
  if (ready) {
    from = readyFrom(ready, sending.from)
    copy = personalizeDesignedEmail(readyHtml(ready, sending.from, sending.replyTo), ready.subject, values, { blankMissing })
  } else if (campaign.design) {
    const design = emailDesignSchema.safeParse(campaign.design)
    if (!design.success) throw new CampaignError("This campaign's email can't be read")
    copy = personalizeDesignedEmail(await renderDesignedEmail(design.data), design.data.subject, values, { blankMissing })
  } else {
    const fill = (text: string) => (values ? applyVariables(text, values, { blankMissing }) : text)
    const subject = fill(campaign.subject)
    copy = { subject, html: `<!doctype html><html><head><meta charset="utf-8"></head><body style="margin:0">${renderBroadcastEmailHtml(subject, fill(campaign.body))}</body></html>` }
  }

  const token = lead ? unsubscribeToken(NOBODY) : null
  return {
    subject: copy.subject,
    html: token ? withUnsubscribe(copy.html, unsubscribeUrl(token)) : copy.html,
    from,
    replyTo: sending.replyTo ?? parseFrom(sending.from).email,
    to: { id: to.id, email: to.email, name: to.name },
  }
}
