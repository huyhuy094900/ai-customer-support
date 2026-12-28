import { useState } from "react"
import { Inbox, LogOut, RefreshCw } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs"
import { api, loginKey } from "@/lib/api"
import { Events, Tickets, KnowledgeBase } from "./pages"

export default function App() {
  const [loggedIn, setLoggedIn] = useState(!!sessionStorage.getItem(loginKey))
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState("")
  const [revision, setRevision] = useState(0)
  const [dirty, setDirty] = useState(false)
  function canLeave() {
    if (dirty && !confirm("Discard unsaved changes?")) return false
    setDirty(false)
    return true
  }
  if (!loggedIn)
    return (
      <main className="grid min-h-svh place-items-center bg-muted/40 p-4">
        <Card className="w-full max-w-sm p-7">
          <Inbox size={30} />
          <h1 className="text-2xl font-semibold tracking-tight">
            Support dashboard
          </h1>
          <form
            className="grid gap-4"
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
                setNotice("")
                setLoggedIn(true)
              } catch (e) {
                setNotice((e as Error).message)
              } finally {
                setBusy(false)
              }
            }}
          >
            <Label htmlFor="username">Username</Label>
            <Input
              id="username"
              name="username"
              autoComplete="username"
              required
              defaultValue="admin"
            />
            <Label htmlFor="password">Password</Label>
            <Input
              id="password"
              name="password"
              type="password"
              autoComplete="current-password"
              required
            />
            {notice && <p role="alert">{notice}</p>}
            <Button disabled={busy}>Sign in</Button>
          </form>
        </Card>
      </main>
    )
  return (
    <main className="mx-auto max-w-6xl space-y-6 px-4 py-8 text-sm">
      <header className="flex flex-wrap items-center gap-3 border-b pb-5">
        <h1 className="mr-auto flex items-center gap-2 text-xl font-semibold tracking-tight">
          <Inbox /> Support dashboard
        </h1>
        <Button
          disabled={busy}
          onClick={async () => {
            setBusy(true)
            setNotice("")
            try {
              const { messages } = await api<{ messages: number }>(
                "poll",
                "POST"
              )
              setNotice(`New messages found: ${messages}`)
              setRevision((n) => n + 1)
            } catch (e) {
              setNotice((e as Error).message)
            } finally {
              setBusy(false)
            }
          }}
        >
          <RefreshCw className={busy ? "animate-spin" : ""} />
          {busy ? "Checking…" : "Check inbox now"}
        </Button>
        <Button
          variant="ghost"
          onClick={() => {
            if (canLeave()) {
              sessionStorage.removeItem(loginKey)
              location.reload()
            }
          }}
        >
          <LogOut /> Sign out
        </Button>
      </header>
      {notice && <p role="status">{notice}</p>}
      <Tabs defaultValue="events" className="gap-5">
        <TabsList>
          <TabsTrigger value="events">Events</TabsTrigger>
          <TabsTrigger value="tickets">Tickets</TabsTrigger>
          <TabsTrigger value="kb">Knowledge base</TabsTrigger>
        </TabsList>
        <TabsContent value="events">
          <Events key={revision} />
        </TabsContent>
        <TabsContent value="tickets">
          <Tickets key={revision} />
        </TabsContent>
        <TabsContent
          value="kb"
          forceMount
          className="data-[state=inactive]:hidden"
        >
          <KnowledgeBase setDirty={setDirty} canLeave={canLeave} />
        </TabsContent>
      </Tabs>
    </main>
  )
}
