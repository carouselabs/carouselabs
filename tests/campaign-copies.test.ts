// One person's copy of a campaign's email (lib/campaignCopies.ts): what the
// campaign page previews before sending, and what "Send test to me" sends to
// the admin. Nobody on the list is emailed or marked.
import { beforeEach, describe, expect, it, vi } from "vitest"

const store = vi.hoisted(() => ({
  campaign: null as null | Record<string, unknown>,
  recipients: [] as { id: string; campaignId: string; email: string; name: string | null; userId: string | null }[],
  leads: [] as Record<string, unknown>[],
  sent: [] as Record<string, unknown>[],
  admin: null as null | { id: string; email: string },
  writes: 0,
}))

vi.mock("@/lib/db", () => {
  const wrote = vi.fn(async () => {
    store.writes++
    return { count: 0 }
  })
  return {
    db: {
      emailCampaign: { findUnique: vi.fn(async ({ where }: { where: { id: string } }) => (store.campaign?.id === where.id ? store.campaign : null)), update: wrote },
      emailCampaignRecipient: {
        findFirst: vi.fn(async ({ where }: { where: { id?: string; campaignId: string } }) => store.recipients.find((r) => r.campaignId === where.campaignId && (!where.id || r.id === where.id)) ?? null),
        update: wrote,
        updateMany: wrote,
      },
      lead: { findMany: vi.fn(async ({ where }: { where: { email: { in: string[] } } }) => store.leads.filter((l) => where.email.in.includes(l.email as string))) },
    },
  }
})
vi.mock("@/lib/broadcastVariables", () => ({
  resolveVariables: vi.fn(async () => ({ firstName: "Admin" })),
  resolveVariablesMany: vi.fn(async (ids: string[]) => new Map(ids.map((id) => [id, { firstName: `User ${id}` }]))),
}))
vi.mock("@/lib/adminAuth", () => ({ getAdminUser: vi.fn(async () => store.admin), adminForbidden: () => Response.json({ error: "Forbidden" }, { status: 403 }) }))
vi.mock("resend", () => ({
  Resend: class {
    emails = {
      send: async (email: Record<string, unknown>) => {
        store.sent.push(email)
        return { error: null }
      },
    }
  },
}))

import { campaignCopy } from "@/lib/campaignCopies"
import { readUnsubscribeToken } from "@/lib/leadUnsubscribe"
import { GET as preview } from "@/app/api/admin/campaigns/[id]/preview/route"
import { POST as test } from "@/app/api/admin/campaigns/[id]/test/route"

const READY = {
  kind: "ready",
  id: "personal-1",
  subject: "{{e1Subject}}",
  fromName: "Anant Goyal",
  html: '<html><head></head><body><p>Hi {{firstName}} at {{company}}</p><p>{{missing}}</p><a href="__REPLY_LINK__">Reply</a></body></html>',
}
const lead = (email: string, firstName: string, fields: Record<string, string>) => ({ id: `lead-${firstName}`, account: "anant", email, firstName, lastName: null, name: null, fields, unsubscribedAt: null })

beforeEach(() => {
  vi.stubEnv("CLERK_SECRET_KEY", "test-only-secret")
  store.campaign = { id: "c1", subject: "Two people", body: "Hi", design: READY, audience: "leads:anant:list:l1", sendVia: "brevo", sendFrom: "Anant Goyal <hello@anantgoyal.in>", replyTo: null }
  store.recipients = [
    { id: "r1", campaignId: "c1", email: "ana@example.test", name: "Ana", userId: null },
    { id: "r2", campaignId: "c1", email: "ben@example.test", name: "Ben", userId: null },
    { id: "r9", campaignId: "c2", email: "zoe@example.test", name: "Zoe", userId: null },
  ]
  store.leads = [lead("ana@example.test", "Ana", { e1Subject: "Ana's idea", company: "Fox & Co" }), lead("ben@example.test", "Ben", { e1Subject: "Ben's idea", company: "Bold" })]
  store.sent = []
  store.writes = 0
  store.admin = { id: "a1", email: "admin@carouselabs.com" }
})

const params = { params: Promise.resolve({ id: "c1" }) }
const get = (query = "") => preview(new Request(`https://x.test/api/admin/campaigns/c1/preview${query}`), params)
const post = (body?: unknown) => test(new Request("https://x.test", { method: "POST", ...(body ? { body: JSON.stringify(body) } : {}) }), params)

describe("a person's copy", () => {
  it("has their own fields in the subject and the email, escaped, and nothing left in braces", async () => {
    const ana = await campaignCopy("c1", "r1")
    expect(ana.subject).toBe("Ana's idea")
    expect(ana.html).toContain("Hi Ana at Fox &amp; Co")
    expect(ana.html).not.toContain("{{")
    expect(ana).toMatchObject({ from: "Anant Goyal <hello@anantgoyal.in>", replyTo: "hello@anantgoyal.in", to: { id: "r1", email: "ana@example.test", name: "Ana" } })
    expect((await campaignCopy("c1", "r2")).html).toContain("Hi Ben at Bold")
  })

  it("carries a lead's Unsubscribe line, pointing at no one, and isn't tracked", async () => {
    const { html } = await campaignCopy("c1", "r1")
    const token = /api\/unsubscribe\/([\w.-]+)"/.exec(html)![1]
    expect(readUnsubscribeToken(token)).toBe("preview")
    expect(html).not.toContain("/api/email-track")
    expect(html).toContain("mailto:hello@anantgoyal.in")
  })

  it("a user's copy has their account's fields and no Unsubscribe line; a hand-written email works too", async () => {
    store.campaign = { ...store.campaign, design: null, subject: "For {{firstName}}", body: "Hello {{firstName}}", audience: "all", sendVia: null, sendFrom: null }
    store.recipients = [{ id: "r1", campaignId: "c1", email: "u@example.test", name: null, userId: "7" }]
    const copy = await campaignCopy("c1", "r1")
    expect(copy.subject).toBe("For User 7")
    expect(copy.html).toContain("Hello User 7")
    expect(copy.html).not.toContain("unsubscribe")
    expect(copy.from).toBe("CarouseLabs <support@carouselabs.com>")
  })

  it("only someone on this campaign's list", async () => {
    await expect(campaignCopy("c1", "r9")).rejects.toMatchObject({ status: 404 })
    await expect(campaignCopy("nope", "r1")).rejects.toMatchObject({ status: 404 })
  })
})

describe("GET preview", () => {
  it("?recipient= answers their copy; without it, the email with its fields still in it", async () => {
    expect(await (await get("?recipient=r2")).json()).toMatchObject({ subject: "Ben's idea", to: { email: "ben@example.test" } })
    expect((await get("?recipient=r9")).status).toBe(404)
    expect((await (await get()).json()).html).toContain("{{firstName}}")
    store.admin = null
    expect((await get("?recipient=r1")).status).toBe(403)
  })
})

describe("POST test", () => {
  it("sends the admin that person's copy of a ready-made email; nobody on the list is emailed or marked", async () => {
    const res = await post({ recipientId: "r2" })
    expect(await res.json()).toEqual({ ok: true, sentTo: "admin@carouselabs.com" })
    expect(store.sent).toHaveLength(1)
    expect(store.sent[0]).toMatchObject({ to: "admin@carouselabs.com", from: "Anant Goyal <support@carouselabs.com>", subject: "[TEST] Ben's idea", replyTo: "hello@anantgoyal.in" })
    expect(store.sent[0].html).toContain("Hi Ben at Bold")
    expect(store.writes).toBe(0)
  })

  it("without one: the first lead's copy, or the admin's own for users", async () => {
    await post()
    expect(store.sent[0].subject).toBe("[TEST] Ana's idea")
    store.campaign = { ...store.campaign, audience: "all", design: { ...READY, subject: "Hello {{firstName}}" } }
    await post()
    expect(store.sent[1]).toMatchObject({ to: "admin@carouselabs.com", subject: "[TEST] Hello Admin" })
  })

  it("only an admin, and only a person on this list", async () => {
    expect((await post({ recipientId: "r9" })).status).toBe(404)
    expect((await post({ recipientId: "" })).status).toBe(400)
    store.admin = null
    expect((await post({ recipientId: "r1" })).status).toBe(403)
    expect(store.sent).toEqual([])
  })
})
