import { useState } from "react"
import {
  CircleCheck,
  CircleAlert,
  Clock3,
  CircleMinus,
  ArrowRight,
  MessagesSquare,
  Send,
  UserRoundCheck,
  Inbox,
  DatabaseZap,
} from "lucide-react"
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
const date = (value: string) =>
  new Date(value).toLocaleString("vi-VN", {
    hour: "2-digit",
    minute: "2-digit",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  })
const labels: Record<string, string> = {
  processed: "Đã xử lý",
  skipped: "Bỏ qua",
  processing: "Đang xử lý",
  failed: "Thất bại",
  open: "Đang mở",
  answered: "Đã trả lời",
  escalated: "Cần hỗ trợ",
}
export function Overview({
  go,
  retry,
}: {
  retry: () => void
  go: (page: number, id?: number) => void
}) {
  const { rows, notice, error } = useRows<Ticket>("tickets")
  const events = useRows<EventRow>("events")
  const counts = new Map<string, number>()
  for (const t of rows ?? []) {
    const name = t.category || "Chưa phân loại"
    counts.set(name, (counts.get(name) ?? 0) + 1)
  }
  const groups = [...counts].sort((a, b) => b[1] - a[1]).slice(0, 5)
  const metrics = [
    ["Hội thoại", MessagesSquare, rows?.length],
    ["Đã trả lời", Send, rows?.filter((t) => t.status === "answered").length],
    [
      "Cần hỗ trợ",
      UserRoundCheck,
      rows?.filter((t) => t.status === "escalated").length,
    ],
    ["Đang mở", Inbox, rows?.filter((t) => t.status === "open").length],
  ] as const
  return (
    <>
      {(error || events.error) && (
        <div className="warning" role="alert">
          <DatabaseZap />
          <span>{error || events.error}</span>
          <Button variant="outline" onClick={retry}>
            Thử lại
          </Button>
        </div>
      )}
      <div className="metrics">
        {metrics.map(([label, Icon, count]) => (
          <div className="panel metric" key={label}>
            <span>
              <Icon size={20} />
            </span>
            <div>
              <p className="sub">{label}</p>
              <strong>{count ?? "—"}</strong>
            </div>
          </div>
        ))}
      </div>
      <p className="sub">
        Thống kê trên tối đa 100 hội thoại cập nhật gần nhất.
      </p>
      <div className="overview">
        <section className="panel">
          <header>
            <h2>Hội thoại gần đây</h2>
            <button onClick={() => go(1)}>
              Xem tất cả <ArrowRight size={15} />
            </button>
          </header>
          {notice ? (
            <p className="empty">
              {error ? "Chưa tải được hội thoại." : notice}
            </p>
          ) : (
            rows?.slice(0, 6).map((t) => (
              <button className="recent" key={t.id} onClick={() => go(1, t.id)}>
                <span className="avatar">
                  {t.customer_email.slice(0, 2).toUpperCase()}
                </span>
                <span className="min-w-0">
                  <strong className="block truncate">
                    {t.subject || "(Không có tiêu đề)"}
                  </strong>
                  <span className="sub block truncate">{t.customer_email}</span>
                </span>
                <Status value={t.status} />
                <span className="sub">{date(t.updated_at)}</span>
              </button>
            ))
          )}
        </section>
        <div className="grid content-start gap-5">
          <section className="panel">
            <header>
              <h2>Chủ đề phổ biến</h2>
            </header>
            {!groups.length ? (
              <p className="empty">
                {error ? "Chưa tải được chủ đề." : notice}
              </p>
            ) : (
              <table
                className="topics"
                aria-label="5 chủ đề có nhiều hội thoại nhất"
              >
                <tbody>
                  {groups.map(([name, items]) => (
                    <tr key={name}>
                      <th scope="row">
                        {name}
                        <div>
                          <div
                            style={{
                              width: `${(items / rows!.length) * 100}%`,
                            }}
                          />
                        </div>
                      </th>
                      <td>{items}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </section>
          <section className="panel">
            <header>
              <h2>Nhật ký mới nhất</h2>
              <button aria-label="Mở nhật ký" onClick={() => go(2)}>
                <ArrowRight size={18} />
              </button>
            </header>
            {events.notice ? (
              <p className="empty">
                {events.error ? "Chưa tải được nhật ký." : events.notice}
              </p>
            ) : (
              events.rows?.slice(0, 4).map((e) => (
                <div
                  key={e.id}
                  className="flex flex-wrap items-center justify-between gap-2 px-5 py-2 last:pb-5"
                >
                  <Status value={e.status} />
                  <span className="sub">{date(e.created_at)}</span>
                </div>
              ))
            )}
          </section>
        </div>
      </div>
    </>
  )
}
function Status({ value }: { value: string }) {
  const Icon = ["failed", "escalated"].includes(value)
    ? CircleAlert
    : ["answered", "processed"].includes(value)
      ? CircleCheck
      : value === "skipped"
        ? CircleMinus
        : Clock3
  return (
    <span className={"status " + value}>
      <Icon size={14} />
      {labels[value] ?? value}
    </span>
  )
}
function matches(text: string, q: string) {
  return text.toLowerCase().includes(q.trim().toLowerCase())
}
function useFilter(options: string[], placeholder: string) {
  const [q, search] = useState("")
  const [state, filter] = useState("")
  return {
    controls: (
      <div className="filters">
        <Input
          type="search"
          placeholder={placeholder}
          aria-label={placeholder}
          value={q}
          onChange={(e) => search(e.target.value)}
        />
        <select
          aria-label="Trạng thái"
          value={state}
          onChange={(e) => filter(e.target.value)}
        >
          <option value="">Tất cả trạng thái</option>
          {options.map((o) => (
            <option key={o} value={o}>
              {labels[o]}
            </option>
          ))}
        </select>
      </div>
    ),
    accept: (status: string, text: string) =>
      (!state || status === state) && matches(text, q),
  }
}
export function Events() {
  const { rows, notice } = useRows<EventRow>("events")
  const { controls, accept } = useFilter(
    ["processing", "processed", "skipped", "failed"],
    "Tìm mã Gmail, nội dung xử lý…"
  )
  const filtered = rows?.filter((r) =>
    accept(
      r.status,
      [
        r.gmail_message_id,
        r.error,
        r.result?.reason,
        r.result?.section,
        r.result?.action,
      ].join(" ")
    )
  )
  return (
    <div className="panel">
      {controls}
      {!filtered?.length ? (
        <p className="empty" role="status">
          {notice || "Không có kết quả."}
        </p>
      ) : (
        <>
          {" "}
          <Table>
            <TableHeader>
              <TableRow>
                {[
                  "Thời gian",
                  "Mã Gmail",
                  "Trạng thái",
                  "Số lần",
                  "Kết quả",
                ].map((h) => (
                  <TableHead key={h}>{h}</TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map((row) => (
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
                      [
                        row.result?.action,
                        row.result?.section,
                        row.result?.reason,
                      ]
                        .filter(Boolean)
                        .join(" · ") ||
                      "—"}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </>
      )}
    </div>
  )
}

function Conversation({ ticket }: { ticket: Ticket }) {
  const { rows, notice } = useRows<Message>(`tickets/${ticket.id}/messages`)
  return (
    <section className="panel min-w-0 space-y-4 p-5 wrap-anywhere">
      <h2 className="text-lg font-semibold">
        {ticket.subject || "(Không có tiêu đề)"}
      </h2>
      {ticket.proposed_action && (
        <p className="rounded-lg border p-3">
          <strong>Đề xuất xử lý: </strong>
          {ticket.proposed_action}
        </p>
      )}
      {notice && (
        <p className="panel empty" role="status">
          {notice}
        </p>
      )}
      {rows?.map((m) => (
        <article
          key={m.id}
          className={`max-w-[90%] rounded-xl border p-4 ${m.direction === "out" ? "ml-auto bg-primary text-primary-foreground" : ""}`}
        >
          <header className="mb-2 text-xs font-medium">
            {m.direction === "out" ? "Hỗ trợ" : m.from_address} ·{" "}
            {date(m.created_at)}
          </header>
          <p className="whitespace-pre-wrap">{m.body}</p>
        </article>
      ))}
    </section>
  )
}

const layout = "grid gap-6 md:grid-cols-[minmax(16rem,34%)_1fr]"
const list = "panel max-h-64 divide-y overflow-auto md:max-h-[70vh]"
const item =
  "grid w-full gap-1 p-4 text-left wrap-anywhere hover:bg-muted/60 aria-pressed:bg-primary/10 aria-pressed:shadow-[inset_3px_0_var(--primary)]"
export function Tickets({ initial }: { initial?: number }) {
  const { rows, notice } = useRows<Ticket>("tickets")
  const [selected, select] = useState(initial)
  const { controls, accept } = useFilter(
    ["open", "answered", "escalated"],
    "Tìm tiêu đề, email, chủ đề…"
  )
  const filtered = rows?.filter((t) =>
    accept(t.status, [t.subject, t.customer_email, t.category].join(" "))
  )
  const ticket = filtered?.find((t) => t.id === selected) ?? filtered?.[0]
  return (
    <section className="grid gap-4">
      <div className="panel">{controls}</div>
      {!ticket ? (
        <p className="panel empty" role="status">
          {notice || "Không có kết quả."}
        </p>
      ) : (
        <div className={layout}>
          <div className={list}>
            {filtered?.map((t) => (
              <button
                key={t.id}
                className={item}
                aria-pressed={ticket.id === t.id}
                onClick={() => select(t.id)}
              >
                <span className="font-medium">
                  {t.subject || "(Không có tiêu đề)"}
                </span>
                <span>{t.customer_email}</span>
                <span className="text-xs text-muted-foreground">
                  {date(t.updated_at)} · {t.category || "Chưa phân loại"}
                </span>
                <Status value={t.status} />
              </button>
            ))}
          </div>
          <Conversation key={ticket.id} ticket={ticket} />
        </div>
      )}
    </section>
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
  const [q, search] = useState("")
  const [id, select] = useState<number>()
  const [saving, setSaving] = useState(false)
  const [feedback, show] = useState("")
  const entry = rows?.find((row) => row.id === id) ?? rows?.[0]
  if (!entry || !rows)
    return (
      <p className="panel empty" role="status">
        {notice}
      </p>
    )
  return (
    <div className={layout}>
      <div className={list}>
        <div className="sticky top-0 bg-card p-3">
          <Input
            type="search"
            aria-label="Tìm tài liệu"
            placeholder="Tìm tài liệu…"
            value={q}
            onChange={(e) => search(e.target.value)}
          />
        </div>
        {!rows.some((r) => matches(r.section + " " + r.title, q)) && (
          <p className="empty">Không có kết quả.</p>
        )}
        {rows
          .filter((r) => matches(r.section + " " + r.title, q))
          .map((row) => (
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
              <span className="text-xs text-muted-foreground">
                {row.section}
              </span>
              <span className="font-medium">{row.title}</span>
            </button>
          ))}
      </div>
      <form
        key={entry.id}
        className="panel min-w-0 p-5"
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
            show("Đã lưu.")
          } catch (e) {
            show((e as Error).message)
          } finally {
            setSaving(false)
          }
        }}
      >
        <fieldset disabled={saving} className="grid min-w-0 gap-3">
          <Label htmlFor="title">Tiêu đề</Label>
          <Input
            id="title"
            name="title"
            defaultValue={entry.title}
            required
            maxLength={500}
          />
          <Label htmlFor="content">Nội dung</Label>
          <Textarea
            id="content"
            name="content"
            className="field-sizing-fixed min-h-72 leading-relaxed"
            defaultValue={entry.content}
            required
            maxLength={100000}
          />
          <div className="flex items-center gap-3">
            <Button>{saving ? "Đang lưu…" : "Lưu thay đổi"}</Button>
            <span role="status">{feedback}</span>
          </div>
        </fieldset>
      </form>
    </div>
  )
}
