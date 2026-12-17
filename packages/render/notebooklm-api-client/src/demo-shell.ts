/**
 * Workers-only demo surface for `notebooklm-api-demo`.
 *
 * Full product entry: `src/index.ts` (Container + Browser).
 * This shell keeps a dedicated `*.workers.dev` URL live with GET info,
 * `/admin` login UI, and `/docs` pointers until Containers can be attached.
 */

import {
  DOCS_ADMIN_GUIDE,
  DOCS_DEPLOY,
  DOCS_HELP,
  LIVE_ORIGIN,
  adminPageHtml,
  docsPageHtml,
} from "./ui-pages";

export interface Env {
  API_TOKEN?: string;
}

const ACTIONS = [
  "login",
  "list",
  "create",
  "ask",
  "summarize",
  "delete",
] as const;

const CORS = {
  "access-control-allow-origin": "*",
  "access-control-allow-methods": "GET, POST, OPTIONS",
  "access-control-allow-headers": "content-type, authorization",
};

function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data, null, 2), {
    status,
    headers: { "content-type": "application/json", ...CORS },
  });
}

function html(body: string, status = 200): Response {
  return new Response(body, {
    status,
    headers: {
      "content-type": "text/html; charset=utf-8",
      "access-control-allow-origin": "*",
    },
  });
}

function info(env: Env) {
  return {
    service: "notebooklm-api-demo",
    package: "notebooklm-api-client",
    mode: "workers-shell",
    status: "live",
    note:
      "Workers shell is live. Full Container + Browser needs `bunx wrangler deploy` (Docker). Admin: /admin. Fumadocs: " +
      DOCS_HELP,
    admin: `${LIVE_ORIGIN}/admin`,
    docs: {
      fumadocs: DOCS_HELP,
      admin_login_guide: DOCS_ADMIN_GUIDE,
      deploy_secrets: DOCS_DEPLOY,
      local_path: "/docs",
    },
    auth: {
      required: true,
      header: "Authorization: Bearer <API_TOKEN>",
      configured: Boolean(env.API_TOKEN),
    },
    actions: [...ACTIONS],
    bindings_expected: {
      NOTEBOOK_RUNNER: "Durable Object / Container (NotebookRunner)",
      BROWSER: "Cloudflare Browser Rendering",
      API_TOKEN: "secret",
      GOOGLE_EMAIL: "secret (login)",
      GOOGLE_PASSWORD: "secret (login)",
    },
    secret_names: ["API_TOKEN", "GOOGLE_EMAIL", "GOOGLE_PASSWORD"],
  };
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    if (request.method === "OPTIONS") {
      return new Response(null, { headers: CORS });
    }

    const url = new URL(request.url);
    const path = url.pathname.replace(/\/+$/, "") || "/";

    if (request.method === "GET") {
      if (path === "/admin") return html(adminPageHtml());
      if (path === "/docs" || path === "/docs/index") return html(docsPageHtml());
      if (path === "/" || path === "/api" || path === "/health") {
        return json(info(env));
      }
      return json({ error: "Not found", paths: ["/", "/admin", "/docs"] }, 404);
    }

    if (request.method !== "POST") {
      return json({ error: "Method not allowed" }, 405);
    }

    if (!env.API_TOKEN) {
      return json(
        {
          error: "API_TOKEN secret not set",
          detail:
            "bunx wrangler secret put API_TOKEN  (see /docs → deploy guide)",
        },
        503,
      );
    }

    const authHeader = request.headers.get("authorization");
    if (authHeader !== `Bearer ${env.API_TOKEN}`) {
      return json({ error: "Unauthorized" }, 401);
    }

    let body: { action?: string };
    try {
      body = await request.json();
    } catch {
      return json({ error: "Invalid JSON body" }, 400);
    }

    if (!body.action) {
      return json({ error: "Missing action field", actions: [...ACTIONS] }, 400);
    }

    if (!(ACTIONS as readonly string[]).includes(body.action)) {
      return json(
        { error: `Unknown action: ${body.action}`, actions: [...ACTIONS] },
        400,
      );
    }

    return json(
      {
        error: "Container not provisioned on this demo instance",
        action: body.action,
        detail:
          "notebooklm-api-demo is the Workers shell. Redeploy with `bunx wrangler deploy` (Docker) to attach NotebookRunner + BROWSER. Admin UI: /admin. Guide: " +
          DOCS_ADMIN_GUIDE,
        mode: "workers-shell",
        docs: DOCS_HELP,
      },
      501,
    );
  },
};
