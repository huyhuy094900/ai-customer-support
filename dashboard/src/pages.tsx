import { useState } from "react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Label } from "@/components/ui/label"
import {
  Table,
  TableHeader,
  TableHead,
  TableRow,
  TableBody,
  TableCell,
} from "@/components/ui/table"
import { api, useRows } from "@/lib/api"

type EventRow = {
  id: number
  created_at: string
  gmail_message_id: string
  attempts: number
  status: string
  error: string | null
  result: { action?: string; reason?: string; section?: string } | null
}
type Ticket = {
  id: number
  subject: string
  customer_email: string
  status: string
  category: string | null
  updated_at: string
  proposed_action: string | null
}
type Message = {
  id: number
  direction: "in" | "out"
  from_address: string
  created_at: string
  body: string
}
type Entry = { id: number; section: string; title: string; content: string }
const date = (value: string) => new Date(value).toLocaleString()
function Status({ value }: { value: string }) {
  return (
    <Badge
      variant={["failed", "escalated"].includes(value) ? "default" : "outline"}
    >
      {value}
    </Badge>
  )
}

export function Events() {
  const { rows, notice } = useRows<EventRow>("events")
  if (notice) return <p role="status">{notice}</p>
  return (
    <div className="rounded-xl border">
      <Table>
        <TableHeader>
          <TableRow>
            {["Received", "Gmail ID", "Status", "Attempts", "Decision"].map(
              (h) => (
                <TableHead key={h}>{h}</TableHead>
              )
            )}
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows?.map((row) => (
            <TableRow key={row.id}>
              <TableCell>{date(row.created_at)}</TableCell>
              <TableCell className="font-mono text-xs">
                {row.gmail_message_id}
              </TableCell>
              <TableCell>
                <Status value={row.status} />
              </TableCell>
              <TableCell>{row.attempts}</TableCell>
              <TableCell className="min-w-52 wrap-anywhere whitespace-normal">
                {row.error ||
                  [row.result?.action, row.result?.section, row.result?.reason]
                    .filter(Boolean)
                    .join(" · ") ||
                  "—"}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  )
}

function Conversation({ ticket }: { ticket: Ticket }) {
  const { rows, notice } = useRows<Message>(`tickets/${ticket.id}/messages`)
  return (
    <section className="min-w-0 space-y-4 wrap-anywhere">
      <h2 className="text-lg font-semibold">
        {ticket.subject || "(No subject)"}
      </h2>
      {ticket.proposed_action && (
        <p className="rounded-lg border p-3">
          <strong>Proposed action: </strong>
          {ticket.proposed_action}
        </p>
      )}
      {notice && <p role="status">{notice}</p>}
      {rows?.map((m) => (
        <article
          key={m.id}
          className={`max-w-[90%] rounded-xl border p-4 ${m.direction === "out" ? "ml-auto bg-primary text-primary-foreground" : ""}`}
        >
          <header className="mb-2 text-xs font-medium">
            {m.direction === "out" ? "Support" : m.from_address} ·{" "}
            {date(m.created_at)}
          </header>
          <p className="whitespace-pre-wrap">{m.body}</p>
        </article>
      ))}
    </section>
  )
}

const layout = "grid gap-6 md:grid-cols-[minmax(16rem,34%)_1fr]"
const list = "max-h-64 divide-y overflow-auto rounded-xl border md:max-h-[70vh]"
const item =
  "grid w-full gap-1 p-4 text-left wrap-anywhere hover:bg-muted/60 aria-pressed:bg-muted"
export function Tickets() {
  const { rows, notice } = useRows<Ticket>("tickets")
  const [selected, select] = useState<Ticket>()
  const ticket = selected ?? rows?.[0]
  if (!ticket) return <p role="status">{notice}</p>
  return (
    <div className={layout}>
      <div className={list}>
        {rows?.map((t) => (
          <button
            key={t.id}
            className={item}
            aria-pressed={ticket.id === t.id}
            onClick={() => select(t)}
          >
            <span className="font-medium">{t.subject || "(No subject)"}</span>
            <span>{t.customer_email}</span>
            <span className="text-xs text-muted-foreground">
              {date(t.updated_at)} · {t.category || "Uncategorized"}
            </span>
            <Status value={t.status} />
          </button>
        ))}
      </div>
      <Conversation key={ticket.id} ticket={ticket} />
    </div>
  )
}

export function KnowledgeBase({
  setDirty,
  canLeave,
}: {
  setDirty: (dirty: boolean) => void
  canLeave: () => boolean
}) {
  const { rows, setRows, notice } = useRows<Entry>("knowledge-base")
  const [id, select] = useState<number>()
  const [saving, setSaving] = useState(false)
  const [feedback, show] = useState("")
  const entry = rows?.find((row) => row.id === id) ?? rows?.[0]
  if (!entry || !rows) return <p role="status">{notice}</p>
  return (
    <div className={layout}>
      <div className={list}>
        {rows.map((row) => (
          <button
            key={row.id}
            disabled={saving}
            className={item}
            aria-pressed={entry.id === row.id}
            onClick={() => {
              if (row.id !== entry.id && canLeave()) {
                select(row.id)
                show("")
              }
            }}
          >
            <span className="text-xs text-muted-foreground">{row.section}</span>
            <span className="font-medium">{row.title}</span>
          </button>
        ))}
      </div>
      <form
        key={entry.id}
        className="min-w-0"
        onChange={() => {
          setDirty(true)
          show("")
        }}
        onSubmit={async (e) => {
          e.preventDefault()
          const data = Object.fromEntries(new FormData(e.currentTarget))
          setSaving(true)
          try {
            const saved = await api<Entry>(
              `knowledge-base/${entry.id}`,
              "PUT",
              data
            )
            setRows(rows.map((r) => (r.id === saved.id ? saved : r)))
            setDirty(false)
            show("Saved.")
          } catch (e) {
            show((e as Error).message)
          } finally {
            setSaving(false)
          }
        }}
      >
        <fieldset disabled={saving} className="grid min-w-0 gap-3">
          <Label htmlFor="title">Title</Label>
          <Input
            id="title"
            name="title"
            defaultValue={entry.title}
            required
            maxLength={500}
          />
          <Label htmlFor="content">Content</Label>
          <Textarea
            id="content"
            name="content"
            className="field-sizing-fixed min-h-72 leading-relaxed"
            defaultValue={entry.content}
            required
            maxLength={100000}
          />
          <div className="flex items-center gap-3">
            <Button>{saving ? "Saving…" : "Save changes"}</Button>
            <span role="status">{feedback}</span>
          </div>
        </fieldset>
      </form>
    </div>
  )
}
