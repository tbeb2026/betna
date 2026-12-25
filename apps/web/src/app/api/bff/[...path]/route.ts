import { cookies } from "next/headers";
import { NextRequest, NextResponse } from "next/server";
import { proxyUpstreamRequest } from "../bff-proxy";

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
