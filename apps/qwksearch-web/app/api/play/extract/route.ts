import { NextRequest, NextResponse } from "next/server";
import { withCors, corsPreflight } from "@/lib/cors";
import {
  isValidExtractUrl,
  playgroundExtractToArticleParams,
  type ExtractMode,
  type PlaygroundExtractRequestBody,
} from "@/lib/playground/extract-request";

function parseBody(raw: unknown): PlaygroundExtractRequestBody | null {
  if (!raw || typeof raw !== "object") return null;
  const o = raw as Record<string, unknown>;
  const url = typeof o.url === "string" ? o.url : "";
  const objective = typeof o.objective === "string" ? o.objective : undefined;
  const mode = (
    ["balanced", "full"].includes(o.mode as string) ? o.mode : "balanced"
  ) as ExtractMode;

  return {
    url,
    ...(objective ? { objective } : {}),
    mode,
  };
}

async function postExtract(request: Request): Promise<Response> {
  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const body = parseBody(raw);
  if (!body) {
    return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
  }

  if (!isValidExtractUrl(body.url)) {
    return NextResponse.json(
      { error: "A valid http(s) URL is required" },
      { status: 400 },
    );
  }

  const params = playgroundExtractToArticleParams(body);
  const url = new URL(request.url);
  url.pathname = "/api/doc/article";
  url.search = params.toString();

  // Forward to the article route (cache + Tractor / extract-webpage chain).
  // Article GET reads NextRequest.nextUrl, so construct a NextRequest.
  const { GET: articleGet } = await import("@/app/api/doc/article/route");
  const articleReq = new NextRequest(url.toString(), {
    method: "GET",
    headers: request.headers,
  });
  return articleGet(articleReq);
}

export const POST = withCors(postExtract);
export const OPTIONS = corsPreflight;
