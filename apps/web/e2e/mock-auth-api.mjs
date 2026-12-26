/* global Buffer, URL, fetch, process */

import http from "node:http";

const port = Number(process.env.MOCK_API_PORT ?? 4400);
const upstream = process.env.BETNA_E2E_UPSTREAM_API ?? "http://127.0.0.1:4000";
const staffInvitations = Array.from({ length: 101 }, (_, index) => ({
  id: `00000000-0000-4000-8000-${String(index + 1).padStart(12, "0")}`,
  email: index === 100 ? "old-pending@example.test" : `staff-${index}@example.test`,
  role: "ADMIN", territoryIds: [], expiresAt: new Date(Date.now() + 86400000).toISOString(),
}));

function testSessionToken() {
  const payload = Buffer.from(JSON.stringify({
    user: { id: "owner-e2e", roles: ["OWNER"] },
    session: { userId: "owner-e2e", roles: ["OWNER"] },
  })).toString("base64url");
  return `test.${payload}`;
}

const ownerDraft = {
  id: "property-1",
  status: "DRAFT",
  title: "E2E draft",
  category: "residential",
  subcategory: "apartment",
  cityId: "city-ke-nairobi",
  publicArea: "Kilimani",
  approximateLatitude: -1.2921,
  approximateLongitude: 36.7875,
  exactLatitude: -1.2901,
  exactLongitude: 36.7895,
  exactAddress: "E2E private address",
  shortStayPrice: 10000,
  longTermPrice: 120000,
};

let adminReviewDraft = {
  id: "inspection-admin-e2e",
  propertyId: "property-1",
  status: "DRAFT",
  verifierId: null,
  property: { id: "property-1", title: "Admin review home", category: "residential" },
};

function json(response, status, body) {
  response.writeHead(status, { "content-type": "application/json" });
  response.end(JSON.stringify(body));
}

async function readBody(request) {
  let raw = "";
  for await (const chunk of request) raw += chunk;
  if (!raw) return {};
  try {
    return JSON.parse(raw);
  } catch {
    return {};
  }
}

const server = http.createServer(async (request, response) => {
  const url = new URL(request.url ?? "/", `http://${request.headers.host ?? "127.0.0.1"}`);
  if (url.pathname === "/health/live") {
    json(response, 200, { status: "ok" });
    return;
  }

  if (request.method === "POST" && url.pathname === "/auth/password/change") {
    const body = await readBody(request);
    json(response, body.currentPassword === "Temporary-test-password-42" && body.newPassword.length >= 12 ? 200 : 400, { success: true });
    return;
  }
  if (request.method === "POST" && url.pathname === "/auth/password/sign-in") {
    await readBody(request);
    json(response, 401, { message: "Invalid email or password" });
    return;
  }
  if (request.method === "POST" && url.pathname === "/auth/staff/accept-invitation") {
    const body = await readBody(request);
    json(response, body.token === "a".repeat(43) && body.password.length >= 12 && !body.role ? 200 : 400, { success: true });
    return;
  }
  if (url.pathname === "/admin/staff/territories") {
    json(response, 200, [{ id: "11111111-1111-4111-8111-111111111111", name: "Nairobi", country: { name: "Kenya" } }]);
    return;
  }
  if (url.pathname === "/admin/staff/invitations") {
    if (request.method === "POST") {
      const body = await readBody(request);
      if (body.role === "VERIFIER" && !body.territoryIds?.length) { json(response, 400, { message: "Territory required" }); return; }
      const invitation = { ...body, id: `invite-${staffInvitations.length}`, expiresAt: new Date(Date.now() + 86400000).toISOString() };
      staffInvitations.unshift(invitation);
      json(response, 201, invitation);
    } else {
      const cursor = url.searchParams.get("cursor");
      const start = cursor ? staffInvitations.findIndex((item) => item.id === cursor) + 1 : 0;
      const items = staffInvitations.slice(start, start + 100);
      json(response, 200, { items, nextCursor: staffInvitations.length > start + 100 ? items.at(-1).id : null });
    }
    return;
  }
  if (request.method === "POST" && /^\/admin\/staff\/invitations\/[^/]+\/revoke$/.test(url.pathname)) {
    const invitation = staffInvitations.find((item) => item.id === url.pathname.split("/")[4]);
    if (invitation) invitation.revokedAt = new Date().toISOString();
    json(response, invitation ? 200 : 404, { success: Boolean(invitation) });
    return;
  }

  // Explicit UI-only mode; the critical-flow suite continues to use the real API.
  if (process.env.BETNA_E2E_PUBLIC_FIXTURES === "1" && process.env.BETNA_CRITICAL_FLOW_E2E !== "1" && request.method === "GET" && url.pathname.startsWith("/public/properties")) {
    const property = {
      id: "11111111-1111-4111-8111-111111111111",
      slug: "verified-kilimani-home", title: "Verified Kilimani home", description: "A verified place in Nairobi",
      category: "residential", status: "PUBLISHED", locale: "en", availableLocales: ["en"],
      location: { country: "KE", city: "Nairobi", label: "Kilimani", latitude: -1.29, longitude: 36.78 },
      offerings: [
        { id: "22222222-2222-4222-8222-222222222222", mode: "SHORT_STAY", currency: "KES", basePrice: 5000 },
        { id: "33333333-3333-4333-8333-333333333333", mode: "LONG_TERM", currency: "KES", basePrice: 100000 },
      ], media: [], verification: { badge: "VERIFIED_BY_BETNA" },
    };
    if (url.pathname === "/public/properties") json(response, 200, [property]);
    else if (url.pathname === `/public/properties/${property.slug}`) json(response, 200, property);
    else json(response, 404, { message: "Property not found" });
    return;
  }

  if (request.method === "POST" && url.pathname === "/auth/owner/phone-otp/request") {
    await readBody(request);
    json(response, 200, { expiresAt: new Date(Date.now() + 300_000).toISOString() });
    return;
  }
  if (request.method === "POST" && url.pathname === "/auth/session/revoke") {
    json(response, 200, { revoked: true });
    return;
  }
  if (request.method === "POST" && url.pathname === "/auth/owner/email-verification/request") {
    await readBody(request);
    json(response, 200, { expiresAt: new Date(Date.now() + 600_000).toISOString() });
    return;
  }
  if (request.method === "POST" && url.pathname === "/auth/owner/onboarding") {
    const body = await readBody(request);
    if (body.authorizationAttested !== true) {
      json(response, 400, { message: "Owner authorization attestation is required" });
      return;
    }
    if (body.emailVerificationCode !== "654321") {
      json(response, 400, { message: "Email verification code is invalid or expired" });
      return;
    }
    json(response, 201, {
      user: { id: "owner-e2e", roles: ["OWNER"] },
      session: { token: testSessionToken() },
    });
    return;
  }
  if (request.method === "POST" && url.pathname === "/public/inquiries") {
    const body = await readBody(request);
    if (!String(body.email ?? "").startsWith("critical-")) {
      json(response, 201, { inquiry: { id: "inquiry-e2e" }, message: "Reference inquiry-e2e" });
      return;
    }
  }

  if (request.method === "GET" && url.pathname === "/owner/properties") {
    json(response, 200, [ownerDraft]);
    return;
  }
  if (request.method === "GET" && url.pathname === "/owner/properties/property-1") {
    json(response, 200, ownerDraft);
    return;
  }
  if (request.method === "GET" && /^\/verification\/inspections\/(?!review$)[^/]+$/.test(url.pathname)) {
    json(response, 200, {
      id: url.pathname.split("/").pop(),
      propertyId: "property-1",
      status: "ASSIGNED",
      property: { id: "property-1", category: "residential" },
    });
    return;
  }
  if (request.method === "GET" && url.pathname === "/verification/inspections/review") {
    json(response, 200, adminReviewDraft ? [adminReviewDraft] : []);
    return;
  }
  if (request.method === "GET" && url.pathname === "/verification/verifiers") {
    json(response, 200, []);
    return;
  }
  if (request.method === "POST" && /^\/verification\/inspections\/[^/]+\/direct-approve$/.test(url.pathname)) {
    const body = await readBody(request);
    if (!String(body.reason ?? "").trim()) {
      json(response, 400, { message: "Reason is required" });
      return;
    }
    adminReviewDraft = null;
    json(response, 200, {
      inspectionId: "inspection-1",
      propertyId: "property-1",
      inspectionStatus: "APPROVED",
      propertyStatus: "VERIFIED",
      notificationStatus: "QUEUED",
    });
    return;
  }
  if (request.method === "GET" && url.pathname === "/owner/properties/taxonomy") {
    json(response, 200, [
      { category: "residential", label: "Residential", subcategories: [{ value: "apartment", label: "Apartment" }] },
      { category: "land", label: "Land", subcategories: [{ value: "land", label: "Land" }] },
    ]);
    return;
  }
  if (request.method === "GET" && url.pathname === "/owner/properties/geography") {
    json(response, 200, [{ code: "KE", cities: [{ id: "city-ke-nairobi", name: "Nairobi", slug: "nairobi" }] }]);
    return;
  }
  if (request.method === "POST" && url.pathname === "/media/upload-target") {
    json(response, 200, {
      mediaId: "media-e2e",
      uploadUrl: "http://storage.local/upload/media-e2e",
      headers: { "Content-Type": "image/jpeg" },
      maxBytes: 10 * 1024 * 1024,
    });
    return;
  }
  if (request.method === "POST" && /^\/verification\/inspections\/[^/]+\/submit$/.test(url.pathname)) {
    json(response, 200, { status: "PENDING_UPLOAD" });
    return;
  }
  if (request.method === "POST" && /^\/verification\/inspections\/[^/]+\/evidence\/[^/]+\/sync$/.test(url.pathname)) {
    json(response, 200, { status: "READY_FOR_REVIEW" });
    return;
  }
  if (request.method === "POST" && /^\/media\/[^/]+\/complete$/.test(url.pathname)) {
    json(response, 200, { mediaId: url.pathname.split("/")[2], status: "CLEAN" });
    return;
  }

  try {
    const body = ["GET", "HEAD"].includes(request.method ?? "GET") ? undefined : await readBody(request);
    const proxyResponse = await fetch(`${upstream}${url.pathname}${url.search}`, {
      method: request.method,
      headers: { "content-type": request.headers["content-type"] ?? "", accept: request.headers.accept ?? "*/*" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    response.writeHead(proxyResponse.status, { "content-type": proxyResponse.headers.get("content-type") ?? "application/json" });
    response.end(Buffer.from(await proxyResponse.arrayBuffer()));
  } catch (error) {
    json(response, 502, { message: error instanceof Error ? error.message : "Upstream API unavailable" });
  }
});

server.listen(port, "127.0.0.1");
process.once("SIGTERM", () => server.close(() => process.exit(0)));
process.once("SIGINT", () => server.close(() => process.exit(0)));
