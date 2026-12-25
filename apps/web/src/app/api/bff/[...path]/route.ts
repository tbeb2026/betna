import { cookies } from "next/headers";
import { NextRequest, NextResponse } from "next/server";

const HOP_BY_HOP_HEADERS = [
  "connection",
  "content-length",
  "cookie",
  "host",
  "keep-alive",
  "proxy-authenticate",
  "proxy-authorization",
  "te",
  "trailer",
  "transfer-encoding",
  "upgrade",
] as const;

export function buildProxyHeaders(input: Headers, token: string) {
  const headers = new Headers(input);
  headers.set("Authorization", `Bearer ${token}`);
  for (const name of HOP_BY_HOP_HEADERS) headers.delete(name);
  return headers;
}

type ProxyRequestOptions = {
  request: Request;
  token: string;
  upstreamUrls: string[];
  fetcher?: typeof fetch;
  failureMessage?: string;
};

export async function proxyUpstreamRequest({
  request,
  token,
  upstreamUrls,
  fetcher = globalThis.fetch,
  failureMessage = "Betna service is temporarily unavailable. Try again in a moment.",
}: ProxyRequestOptions) {
  const headers = buildProxyHeaders(request.headers, token);
  const body =
    request.method === "GET" || request.method === "HEAD"
      ? undefined
      : await request.arrayBuffer();
  let lastError: unknown;
  for (const upstream of upstreamUrls) {
    try {
      const response = await fetcher(upstream, {
        method: request.method,
        headers,
        body,
        cache: "no-store",
      });
      const responseHeaders = new Headers(response.headers);
      responseHeaders.delete("set-cookie");
      return new NextResponse(response.body, {
        status: response.status,
        headers: responseHeaders,
      });
    } catch (error) {
      lastError = error;
    }
  }
  console.error("bff_upstream_unreachable", {
    originsAttempted: upstreamUrls.length,
    error: lastError instanceof Error ? lastError.message : String(lastError),
  });
  return NextResponse.json(
    {
      statusCode: 503,
      message: failureMessage,
    },
    { status: 503 },
  );
}

async function proxy(
  request: NextRequest,
  context: { params: Promise<{ path: string[] }> },
) {
  const token = (await cookies()).get("betna_session")?.value;
  if (!token)
    return NextResponse.json(
      { message: "Authentication required" },
      { status: 401 },
    );
  const { path } = await context.params;
  const internalBase =
    process.env.API_INTERNAL_URL ??
    process.env.NEXT_PUBLIC_API_URL ??
    "http://localhost:4000";
  const publicBase = process.env.NEXT_PUBLIC_API_URL;
  const suffix = `/${path.map(encodeURIComponent).join("/")}${request.nextUrl.search}`;
  const upstreamUrls = [internalBase, publicBase]
    .filter((base): base is string => Boolean(base?.trim()))
    .map((base) => `${base.replace(/\/$/, "")}${suffix}`)
    .filter((url, index, all) => all.indexOf(url) === index);
  return proxyUpstreamRequest({
    request,
    token,
    upstreamUrls,
    failureMessage:
      path[0] === "media"
        ? "Betna could not reach the upload service. Try again in a moment."
        : undefined,
  });
}

export const GET = proxy;
export const POST = proxy;
export const PATCH = proxy;
export const PUT = proxy;
export const DELETE = proxy;
