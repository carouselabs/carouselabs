// @vitest-environment jsdom
// The Preview on a campaign's page (components/admin/CampaignPreview.tsx):
// each person's own copy, Previous and Next through the list, desktop or
// phone width, and a copy sent to the admin.
import { afterEach, describe, expect, it, vi } from "vitest"
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react"
import { CampaignPreview } from "@/components/admin/CampaignPreview"
import { ToastProvider } from "@/components/admin/Toast"

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

const PEOPLE = [
  { id: "r1", email: "ana@example.test", name: "Ana", status: "pending" },
  { id: "r2", email: "ben@example.test", name: "Ben", status: "sent" },
  { id: "r3", email: "cat@example.test", name: null, status: "pending" },
]

function open(startId = "r1", fail: string[] = []) {
  const calls: { url: string; body: unknown }[] = []
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init?: RequestInit) => {
      calls.push({ url, body: init?.body ? JSON.parse(String(init.body)) : null })
      if (url.endsWith("/test")) return Response.json({ ok: true, sentTo: "admin@carouselabs.com" })
      const id = new URL(url, "https://x.test").searchParams.get("recipient")!
      if (fail.includes(id)) return Response.json({ error: "That person isn't on this campaign's list" }, { status: 404 })
      return Response.json({ subject: `Subject for ${id}`, html: `<html><head><title>x</title></head><body>Copy of ${id}</body></html>`, from: "Anant Goyal <hello@anantgoyal.in>" })
    }),
  )
  const onClose = vi.fn()
  render(
    <ToastProvider>
      <CampaignPreview campaignId="c1" people={PEOPLE} startId={startId} onClose={onClose} />
    </ToastProvider>,
  )
  return { calls, onClose }
}

const frame = (who: string) => screen.findByTitle(`Email to ${who}`) as Promise<HTMLIFrameElement>
const previews = (calls: { url: string }[]) => calls.filter((c) => c.url.includes("/preview")).length

describe("the campaign preview", () => {
  it("opens on the person asked for, with their subject, sender and email", async () => {
    const { calls } = open("r2")
    const f = await frame("Ben")
    expect(calls[0].url).toBe("/api/admin/campaigns/c1/preview?recipient=r2")
    expect(f.srcdoc).toContain("Copy of r2")
    // Links open in a new tab, and the copy can't run scripts.
    expect(f.srcdoc).toContain('<base target="_blank">')
    expect(f.getAttribute("sandbox")).not.toContain("allow-scripts")
    expect(screen.getByLabelText("Subject").textContent).toBe("Subject for r2")
    expect(screen.getByText("To Ben <ben@example.test>")).toBeTruthy()
    expect(screen.getByText("From Anant Goyal <hello@anantgoyal.in>")).toBeTruthy()
    expect(screen.getByText("2 of 3")).toBeTruthy()
  })

  it("Previous, Next and the arrow keys go through the list, and a copy seen isn't asked for again", async () => {
    const { calls } = open()
    await frame("Ana")
    expect((screen.getByRole("button", { name: "Previous" }) as HTMLButtonElement).disabled).toBe(true)
    fireEvent.click(screen.getByRole("button", { name: "Next" }))
    await frame("Ben")
    // From a button inside the dialog, which keeps arrow keys to itself.
    fireEvent.keyDown(screen.getByRole("button", { name: "Next" }), { key: "ArrowRight" })
    await frame("cat@example.test")
    expect((screen.getByRole("button", { name: "Next" }) as HTMLButtonElement).disabled).toBe(true)
    fireEvent.keyDown(window, { key: "ArrowRight" })
    expect(screen.getByText("3 of 3")).toBeTruthy()
    fireEvent.keyDown(window, { key: "ArrowLeft" })
    await frame("Ben")
    expect(previews(calls)).toBe(3)
  })

  it("shows the phone width", async () => {
    open()
    const f = await frame("Ana")
    expect(f.className).toContain("w-full")
    fireEvent.click(screen.getByRole("button", { name: "Phone" }))
    expect((await frame("Ana")).className).toContain("w-[390px]")
  })

  it("sends this person's copy to the admin, and nothing to the list", async () => {
    const { calls } = open("r3")
    await frame("cat@example.test")
    fireEvent.click(screen.getByRole("button", { name: "Send this one to me" }))
    expect(await screen.findByText("cat@example.test's copy sent to admin@carouselabs.com")).toBeTruthy()
    expect(calls.at(-1)).toEqual({ url: "/api/admin/campaigns/c1/test", body: { recipientId: "r3" } })
  })

  it("says why a copy can't be shown, and tries again", async () => {
    const fail = ["r1"]
    open("r1", fail)
    await screen.findByText("That person isn't on this campaign's list")
    fail.pop()
    fireEvent.click(screen.getByRole("button", { name: "Try again" }))
    await waitFor(async () => expect((await frame("Ana")).srcdoc).toContain("Copy of r1"))
  })
})
