/**
 * Workers-only demo surface for `notebooklm-api-demo`.
 *
 * The production entry (`src/index.ts`) needs a Cloudflare Container
 * (NotebookRunner) plus Browser Rendering. Until Containers can be
 * provisioned for this Worker, this shell documents the API and
 * validates Bearer auth so the dedicated `*.workers.dev` instance is live.
 *
 * Full deploy: `bunx wrangler deploy` (builds Dockerfile + binds BROWSER).
 */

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

function info(env: Env) {
  return {
    service: "notebooklm-api-demo",
    package: "notebooklm-api-client",
    mode: "workers-shell",
    status: "live",
    note:
      "This dedicated Worker is up. Container-backed actions (list/create/ask/summarize/delete) and Puppeteer login need the NotebookRunner container + BROWSER binding from `wrangler deploy` with Docker. See package readme.",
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
    docs: "https://github.com/OpenSourceAGI/qwksearch-research-agent/tree/master/packages/notebooklm-api-client",
  };
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    if (request.method === "OPTIONS") {
      return new Response(null, { headers: CORS });
    }

    if (request.method === "GET") {
      return json(info(env));
    }

    if (request.method !== "POST") {
      return json({ error: "Method not allowed" }, 405);
    }

    if (!env.API_TOKEN) {
      return json(
        {
          error: "API_TOKEN secret not set",
          detail:
            "Set with: bunx wrangler secret put API_TOKEN -c wrangler.jsonc",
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
          "notebooklm-api-demo is currently the Workers shell. Redeploy with `bunx wrangler deploy` from packages/notebooklm-api-client (Docker required) to attach NotebookRunner + BROWSER and enable this action.",
        mode: "workers-shell",
      },
      501,
    );
  },
};
