import { useEffect, useState } from "react"

export const loginKey = "dashboard-login"

export async function api<T>(
  path: string,
  method = "GET",
  data?: unknown,
  token = sessionStorage.getItem(loginKey)
): Promise<T> {
  const res = await fetch("/api/" + path, {
    method,
    cache: "no-store",
    headers: {
      Authorization: `Basic ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(data),
  })
  if (res.status === 401) {
    sessionStorage.removeItem(loginKey)
    if (path !== "login") location.reload()
    throw Error("Tên đăng nhập hoặc mật khẩu không đúng.")
  }
  if (!res.ok) {
    const detail = (await res.json().catch(() => null))?.detail
    throw Error(
      typeof detail === "string"
        ? detail
        : `Không thể tải dữ liệu (${res.status}). Hãy thử tải lại.`
    )
  }
  return res.json()
}

export function useRows<T>(path: string) {
  const [rows, setRows] = useState<T[]>()
  const [error, setError] = useState("")
  useEffect(() => {
    let active = true
    api<T[]>(path)
      .then((data) => {
        if (active) setRows(data)
      })
      .catch((e) => {
        if (active) setError(e.message)
      })
    return () => {
      active = false
    }
  }, [path])
  return {
    rows,
    setRows,
    error,
    notice:
      error || (!rows ? "Đang tải…" : !rows.length ? "Chưa có dữ liệu." : ""),
  }
}
