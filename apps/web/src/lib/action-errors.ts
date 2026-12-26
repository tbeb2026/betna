/** Read a safe, actionable message from a failed application action. */
export async function readActionError(
  response: Response,
  fallback: string,
): Promise<string> {
  const contentType = response.headers.get("content-type") ?? "";
  if (contentType.includes("application/json")) {
    try {
      const body = (await response.json()) as {
        message?: string | string[];
        error?: string;
        requestId?: string;
      };
      const message = Array.isArray(body.message)
        ? body.message.join(" ")
        : (body.message ?? body.error);
      if (typeof message === "string" && message.trim()) {
        const normalized = message.trim();
        if (
          !/internal(?: server)? error|stack trace/i.test(normalized) &&
          !/^(?:unauthorized|forbidden(?: resource)?|bad request|not found)$/i.test(
            normalized,
          )
        )
          return normalized;
      }
      const requestId = typeof body.requestId === "string" && /^[A-Za-z0-9][A-Za-z0-9._:-]{0,79}$/.test(body.requestId)
        ? body.requestId
        : undefined;
      return requestId ? `${fallback} (Reference: ${requestId})` : fallback;
    } catch {
      // The translated fallback is safer when an upstream response is malformed.
    }
  }
  return fallback;
}
