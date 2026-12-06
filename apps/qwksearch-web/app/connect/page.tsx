"use client"

/**
 * @fileoverview Consent screen for "Sign in with QwkSearch" — where a partner
 * site embedding the research agent (e.g. debate-ai.com) sends a visitor to
 * link their QwkSearch account. Signs the visitor in first when needed, then
 * asks them to approve sharing — with checkboxes for each requested scope
 * (profile, research, chat history, and which credentials / API key access).
 * The flow itself is described in lib/auth/connect.ts.
 */
import { useEffect, useState } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader } from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import { Label } from "@/components/ui/label"
import { config } from "@/lib/config/site"

interface ScopeOption {
  id: string
  label: string
  description: string
  required: boolean
  available: boolean
}

interface Pending {
  client: { origin: string; name: string }
  user: { name: string; email: string; image: string | null } | null
  scopes: ScopeOption[]
  scope: string
}

type Status = { kind: "loading" } | { kind: "invalid" } | { kind: "ready"; pending: Pending }

export default function ConnectPage() {
  const [status, setStatus] = useState<Status>({ kind: "loading" })
  const [params, setParams] = useState<URLSearchParams | null>(null)
  const [checked, setChecked] = useState<Record<string, boolean>>({})

  useEffect(() => {
    const search = new URLSearchParams(window.location.search)
    setParams(search)
    const redirectUri = search.get("redirect_uri")
    if (!redirectUri || !search.get("code_challenge")) {
      setStatus({ kind: "invalid" })
      return
    }
    const scopeQs = search.get("scope")
    const qs = new URLSearchParams({ redirect_uri: redirectUri })
    if (scopeQs) qs.set("scope", scopeQs)

    fetch(`/api/connect/authorize?${qs.toString()}`, { credentials: "same-origin" })
      .then(async (res) => (res.ok ? ((await res.json()) as Pending) : null))
      .then((pending) => {
        if (!pending) return setStatus({ kind: "invalid" })
        if (!pending.user) {
          // Sign in here first, then come straight back to this screen.
          const back = `/connect?${search.toString()}`
          window.location.replace(`/login?callbackURL=${encodeURIComponent(back)}`)
          return
        }
        const initial: Record<string, boolean> = {}
        for (const scope of pending.scopes ?? []) {
          if (scope.available) initial[scope.id] = true
        }
        setChecked(initial)
        setStatus({ kind: "ready", pending })
      })
      .catch(() => setStatus({ kind: "invalid" }))
  }, [])

  if (status.kind === "loading") {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-background to-muted">
        <div className="animate-pulse">Loading...</div>
      </div>
    )
  }

  if (status.kind === "invalid" || !params) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-background to-muted p-4">
        <Card className="w-full max-w-md">
          <CardContent className="p-6 text-center text-sm text-muted-foreground">
            This sign-in link is invalid or comes from a site that can&apos;t connect to {config.appName}.
          </CardContent>
        </Card>
      </div>
    )
  }

  const { client, user, scopes } = status.pending
  const hidden = (name: string) => <input type="hidden" name={name} value={params.get(name) ?? ""} />
  const visibleScopes = (scopes ?? []).filter((scope) => scope.available)

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-background to-muted p-4">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          <h1 className="text-lg font-semibold">
            Sign in to {client.name} with {config.appName}
          </h1>
          <p className="text-xs text-muted-foreground">{client.origin}</p>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <div className="flex items-center gap-3 rounded-lg border p-3">
            {user?.image ? (
              <img src={user.image} alt="" className="h-10 w-10 rounded-full object-cover" />
            ) : (
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-muted font-medium">
                {user?.name?.[0]?.toUpperCase() ?? "?"}
              </div>
            )}
            <div className="min-w-0 text-sm">
              <div className="truncate font-medium">{user?.name}</div>
              <div className="truncate text-muted-foreground">{user?.email}</div>
            </div>
          </div>

          <div className="text-sm">
            <p className="text-muted-foreground mb-3">
              Choose what {client.name} may use from your {config.appName} account:
            </p>
            <ul className="flex flex-col gap-3">
              {visibleScopes.map((scope) => (
                <li key={scope.id} className="flex items-start gap-3">
                  <Checkbox
                    id={`scope-${scope.id}`}
                    checked={Boolean(checked[scope.id])}
                    disabled={scope.required}
                    onCheckedChange={(value) => {
                      if (scope.required) return
                      setChecked((prev) => ({ ...prev, [scope.id]: value === true }))
                    }}
                    className="mt-0.5"
                  />
                  <div className="min-w-0">
                    <Label htmlFor={`scope-${scope.id}`} className="font-medium leading-none">
                      {scope.label}
                      {scope.required ? (
                        <span className="ml-1 text-xs font-normal text-muted-foreground">(required)</span>
                      ) : null}
                    </Label>
                    <p className="mt-1 text-xs text-muted-foreground">{scope.description}</p>
                  </div>
                </li>
              ))}
            </ul>
          </div>

          <form method="POST" action="/api/connect/authorize" className="flex flex-col gap-3">
            {hidden("redirect_uri")}
            {hidden("state")}
            {hidden("code_challenge")}
            {hidden("code_challenge_method")}
            <input type="hidden" name="scope" value={status.pending.scope || params.get("scope") || ""} />
            {visibleScopes
              .filter((scope) => checked[scope.id])
              .map((scope) => (
                <input key={scope.id} type="hidden" name="scope_grant" value={scope.id} />
              ))}
            <div className="flex gap-2">
              <Button type="submit" name="decision" value="deny" variant="outline" className="flex-1">
                Cancel
              </Button>
              <Button type="submit" name="decision" value="approve" className="flex-1">
                Allow
              </Button>
            </div>
          </form>

          <p className="text-center text-xs text-muted-foreground">
            Not you?{" "}
            <a
              className="underline"
              href={`/login?callbackURL=${encodeURIComponent(`/connect?${params.toString()}`)}`}
            >
              Use another account
            </a>
            . You can revoke a partner&apos;s key later by regenerating your API key in Settings
            (personal key) or by disconnecting on the partner site (scoped grant).
          </p>
        </CardContent>
      </Card>
    </div>
  )
}
