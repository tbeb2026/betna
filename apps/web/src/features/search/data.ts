import { ApiError, createApiClient } from "../../lib/api-client";
import type { PublicProperty } from "./property-card";

export type PublicSearchParams = Record<string, string | undefined>;

function queryString(params: PublicSearchParams) {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) if (value) query.set(key, value);
  return query.toString();
}

export async function getPublicProperties(params: PublicSearchParams = {}) {
  const query = queryString(params);
  return createApiClient().get<PublicProperty[]>(`/public/properties${query ? `?${query}` : ""}`);
}

export async function getPublicProperty(slug: string, locale: string) {
  try { return await createApiClient().get<PublicProperty>(`/public/properties/${encodeURIComponent(slug)}?locale=${encodeURIComponent(locale)}`); }
  catch (error) {
    if (error instanceof ApiError && error.status === 404) return null;
    throw error;
  }
}

/** Fetch every public page for build-independent sitemap generation. */
export async function getAllPublicProperties(params: PublicSearchParams = {}) {
  const pageSize = 100;
  const properties = [] as Awaited<ReturnType<typeof getPublicProperties>>;
  for (let page = 1; ; page += 1) {
    const batch = await getPublicProperties({ ...params, page: String(page), limit: String(pageSize) });
    properties.push(...batch);
    if (batch.length < pageSize) break;
  }
  return properties;
}
