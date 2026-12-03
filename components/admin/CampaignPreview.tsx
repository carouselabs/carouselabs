"use client"

// Preview on a campaign's page: each person's own copy of the email, as
// they'd get it, with Previous and Next (or the arrow keys) through the list,
// at desktop or phone width, and "Send this one to me". Nothing here emails
// anyone on the list. Links open in a new tab; the copy can't run scripts.
import { useEffect, useState } from "react"
import { ChevronLeft, ChevronRight, Mail, Monitor, Smartphone } from "lucide-react"
import { AdminButton, Modal, Spinner } from "@/components/admin/ui"
import { useToast } from "@/components/admin/Toast"
import { RECIPIENT_STATUS } from "./campaignLabels"

export type PreviewPerson = { id: string; email: string; name: string | null; status: string }
type Copy = { html: string; subject: string; from: string }

const WIDTHS = [
  { key: "desktop", label: "Desktop", icon: Monitor, className: "w-full" },
  { key: "phone", label: "Phone", icon: Smartphone, className: "w-[390px] max-w-full" },
] as const

// Links in the copy open beside the admin, not inside the preview.
const inNewTab = (html: string) => html.replace(/<head([^>]*)>/i, '<head$1><base target="_blank">')

export function CampaignPreview({ campaignId, people, startId, onClose }: { campaignId: string; people: PreviewPerson[]; startId: string; onClose: () => void }) {
  const { toast } = useToast()
  const [index, setIndex] = useState(() => Math.max(0, people.findIndex((p) => p.id === startId)))
  const [copies, setCopies] = useState<Record<string, Copy>>({})
  const [problem, setProblem] = useState<{ id: string; message: string } | null>(null)
  const [width, setWidth] = useState<(typeof WIDTHS)[number]["key"]>("desktop")
  const [testing, setTesting] = useState(false)

  const person = people[index]
  const copy = copies[person.id]
  const failed = problem?.id === person.id ? problem.message : null
  const needed = !copy && !failed
  const status = RECIPIENT_STATUS[person.status] ?? RECIPIENT_STATUS.pending

  useEffect(() => {
    if (!needed) return
    let open = true
    void (async () => {
      try {
        const res = await fetch(`/api/admin/campaigns/${campaignId}/preview?recipient=${encodeURIComponent(person.id)}`)
        const data = await res.json().catch(() => ({}))
        if (!res.ok) throw new Error(data.error ?? "Couldn't load this copy")
        if (open) setCopies((prev) => ({ ...prev, [person.id]: data as Copy }))
      } catch (e) {
        if (open) setProblem({ id: person.id, message: e instanceof Error ? e.message : "Couldn't load this copy" })
      }
    })()
    return () => {
      open = false
    }
  }, [campaignId, person.id, needed])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const step = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0
      if (step) setIndex((i) => Math.min(people.length - 1, Math.max(0, i + step)))
    }
    // Captured: the dialog keeps arrow keys to itself.
    window.addEventListener("keydown", onKey, true)
    return () => window.removeEventListener("keydown", onKey, true)
  }, [people.length])

  async function sendToMe() {
    setTesting(true)
    try {
      const res = await fetch(`/api/admin/campaigns/${campaignId}/test`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ recipientId: person.id }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data.error ?? "Test send failed")
      toast(`${person.name ?? person.email}'s copy sent to ${data.sentTo}`, "success")
    } catch (e) {
      toast(e instanceof Error ? e.message : "Test send failed", "error")
    } finally {
      setTesting(false)
    }
  }

  return (
    <Modal open onClose={onClose} title="Email preview" wide="xl">
      <div className="flex min-w-0 flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <AdminButton variant="secondary" onClick={() => setIndex(index - 1)} disabled={index === 0}>
              <ChevronLeft aria-hidden />
              Previous
            </AdminButton>
            <span className="text-caption tabular-nums text-muted-foreground">
              {index + 1} of {people.length}
            </span>
            <AdminButton variant="secondary" onClick={() => setIndex(index + 1)} disabled={index >= people.length - 1}>
              Next
              <ChevronRight aria-hidden />
            </AdminButton>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex w-fit rounded-control-sm border border-border bg-background p-1" role="group" aria-label="Width">
              {WIDTHS.map((w) => (
                <button
                  key={w.key}
                  type="button"
                  aria-pressed={width === w.key}
                  onClick={() => setWidth(w.key)}
                  className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-caption font-semibold transition-colors ${
                    width === w.key ? "bg-surface-raised text-foreground shadow-card" : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  <w.icon className="size-3.5" aria-hidden />
                  {w.label}
                </button>
              ))}
            </div>
            <AdminButton variant="secondary" onClick={() => void sendToMe()} loading={testing} disabled={!copy}>
              <Mail aria-hidden />
              Send this one to me
            </AdminButton>
          </div>
        </div>

        <div className="min-w-0 rounded-control-sm border border-border bg-background px-3 py-2.5">
          <div className="flex items-start justify-between gap-3">
            <p className="min-w-0 truncate text-label font-semibold text-foreground" aria-label="Subject">
              {copy?.subject ?? " "}
            </p>
            <span className={`inline-flex shrink-0 items-center rounded-full px-2 py-0.5 text-caption font-medium ${status.className}`}>{status.label}</span>
          </div>
          <p className="truncate text-caption text-muted-foreground">To {person.name ? `${person.name} <${person.email}>` : person.email}</p>
          <p className="truncate text-caption text-muted-foreground">From {copy?.from ?? "…"}</p>
        </div>

        <div className="flex h-[58vh] justify-center overflow-hidden rounded-control-sm bg-background">
          {failed ? (
            <div className="flex flex-col items-center justify-center gap-3 text-label text-danger">
              <p>{failed}</p>
              <AdminButton variant="secondary" onClick={() => setProblem(null)}>
                Try again
              </AdminButton>
            </div>
          ) : copy ? (
            <iframe
              key={person.id}
              title={`Email to ${person.name ?? person.email}`}
              srcDoc={inNewTab(copy.html)}
              className={`h-full border-0 bg-white ${WIDTHS.find((w) => w.key === width)!.className}`}
              sandbox="allow-popups allow-popups-to-escape-sandbox"
            />
          ) : (
            <Spinner label="Loading their copy…" />
          )}
        </div>
      </div>
    </Modal>
  )
}
