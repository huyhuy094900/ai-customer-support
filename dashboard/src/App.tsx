import { useEffect, useState } from "react"
import {
  Activity,
  BookOpen,
  Headphones,
  LayoutDashboard,
  LogOut,
  MailSearch,
  MessagesSquare,
  Moon,
  RefreshCw,
  Sun,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { useTheme } from "@/components/theme-provider"
import { api, loginKey } from "@/lib/api"
import { Events, Tickets, KnowledgeBase, Overview } from "./pages"
import "./admin.css"

const nav = [
  ["Tổng quan", LayoutDashboard, "Theo dõi hoạt động chăm sóc khách hàng."],
  ["Hội thoại", MessagesSquare, "100 hội thoại cập nhật gần nhất."],
  ["Nhật ký", Activity, "100 sự kiện xử lý email gần nhất."],
  [
    "Kho kiến thức",
    BookOpen,
    "Cập nhật nội dung AI sử dụng để trả lời khách hàng.",
  ],
] as const
const brand = (
  <div className="brand">
    <span>
      <Headphones size={23} />
    </span>
    Relay<span className="font-normal text-muted-foreground">Desk</span>
  </div>
)
export default function App() {
  const [logged, setLogged] = useState(!!sessionStorage.getItem(loginKey))
  const [busy, setBusy] = useState(false)
  const [notice, notify] = useState("")
  const [revision, refresh] = useState(0)
  const [editorVersion, reloadEditor] = useState(0)
  const [page, setPage] = useState(0)
  const [ticket, select] = useState<number>()
  const [dirty, setDirty] = useState(false)
  const { setTheme } = useTheme()
  useEffect(() => {
    if (!dirty) return
    function warn(e: BeforeUnloadEvent) {
      e.preventDefault()
      e.returnValue = true
    }
    window.addEventListener("beforeunload", warn)
    return () => window.removeEventListener("beforeunload", warn)
  }, [dirty])
  function canLeave() {
    if (dirty && !confirm("Bỏ các thay đổi chưa lưu?")) return false
    setDirty(false)
    return true
  }
  function go(index: number, id?: number) {
    if (!canLeave()) return
    select(id)
    setPage(index)
    notify("")
    window.scrollTo(0, 0)
  }
  if (!logged)
    return (
      <main className="signin">
        <form
          className="panel grid gap-5 p-8"
          onSubmit={async (e) => {
            e.preventDefault()
            const form = new FormData(e.currentTarget)
            setBusy(true)
            try {
              const token = btoa(
                `${form.get("username")}:${form.get("password")}`
              )
              await api("login", "GET", undefined, token)
              sessionStorage.setItem(loginKey, token)
              notify("")
              setLogged(true)
            } catch (e) {
              notify((e as Error).message)
            } finally {
              setBusy(false)
            }
          }}
        >
          {brand}
          <div>
            <h1>Đăng nhập</h1>
            <p className="sub">Quản trị hỗ trợ khách hàng</p>
          </div>
          <Label htmlFor="username">Tên đăng nhập</Label>
          <Input
            id="username"
            name="username"
            autoComplete="username"
            required
            defaultValue="admin"
          />
          <Label htmlFor="password">Mật khẩu</Label>
          <Input
            id="password"
            name="password"
            type="password"
            autoComplete="current-password"
            required
          />
          {notice && <p role="alert">{notice}</p>}
          <Button size="lg" disabled={busy}>
            {busy ? "Đang xác thực…" : "Đăng nhập"}
          </Button>
        </form>
      </main>
    )
  return (
    <div className="shell">
      <aside>
        {brand}
        <nav aria-label="Quản trị">
          {nav.map(([name, Icon], i) => (
            <button
              key={name}
              aria-current={i === page ? "page" : undefined}
              onClick={() => {
                if (i !== page) go(i)
              }}
            >
              <Icon size={18} />
              {name}
            </button>
          ))}
        </nav>
        <div className="account">
          <span className="avatar">QT</span>
          <div className="flex-1">
            <strong>Quản trị viên</strong>
            <p className="sub">Hỗ trợ khách hàng</p>
          </div>
          <Button
            variant="ghost"
            size="icon"
            aria-label="Đăng xuất"
            title="Đăng xuất"
            onClick={() => {
              if (canLeave()) {
                sessionStorage.removeItem(loginKey)
                setLogged(false)
                setPage(0)
                notify("")
              }
            }}
          >
            <LogOut />
          </Button>
        </div>
      </aside>
      <main className="workspace">
        <div className="toolbar">
          <span className="sub mr-auto capitalize">
            {new Date().toLocaleDateString("vi-VN", {
              weekday: "long",
              day: "numeric",
              month: "long",
              year: "numeric",
            })}
          </span>
          <Button
            variant="ghost"
            size="icon"
            title="Đổi giao diện"
            aria-label="Đổi giao diện"
            onClick={() =>
              setTheme(
                document.documentElement.classList.contains("dark")
                  ? "light"
                  : "dark"
              )
            }
          >
            <Moon className="dark:hidden" />
            <Sun className="hidden dark:block" />
          </Button>
          <Button
            variant="outline"
            size="icon"
            title="Tải lại dữ liệu"
            aria-label="Tải lại dữ liệu"
            onClick={() => {
              if (canLeave()) {
                reloadEditor((n) => n + 1)
                refresh((n) => n + 1)
                notify("")
              }
            }}
          >
            <RefreshCw />
          </Button>
          <Button
            disabled={busy}
            onClick={async () => {
              setBusy(true)
              notify("")
              try {
                const { messages } = await api<{ messages: number }>(
                  "poll",
                  "POST"
                )
                notify(`Tìm thấy ${messages} email mới.`)
                refresh((n) => n + 1)
              } catch (e) {
                notify((e as Error).message)
              } finally {
                setBusy(false)
              }
            }}
          >
            <MailSearch />
            {busy ? "Đang kiểm tra…" : "Kiểm tra hộp thư"}
          </Button>
        </div>
        <div className="content">
          <header>
            <h1>{nav[page][0]}</h1>
            <p className="sub">{nav[page][2]}</p>
          </header>
          {notice && (
            <p role="status" className="panel p-3">
              {notice}
            </p>
          )}
          {page === 0 && (
            <Overview
              retry={() => refresh((n) => n + 1)}
              key={revision}
              go={go}
            />
          )}
          {page === 1 && <Tickets key={revision} initial={ticket} />}
          {page === 2 && <Events key={revision} />}
          {page === 3 && (
            <KnowledgeBase
              key={editorVersion}
              setDirty={setDirty}
              canLeave={canLeave}
            />
          )}
        </div>
      </main>
    </div>
  )
}
