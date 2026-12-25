import { NextResponse } from "next/server";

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
    { statusCode: 503, message: failureMessage },
    { status: 503 },
  );
}
