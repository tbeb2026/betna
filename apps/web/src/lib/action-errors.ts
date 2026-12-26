/** Read a safe, actionable message from a failed application action. */
export async function readActionError(
  response: Response,
  fallback: string,
): Promise<string> {
  const contentType = response.headers.get("content-type") ?? "";
  if (contentType.includes("application/json")) {
    try {
      const body = (await response.json()) as {
        message?: unknown;
        error?: unknown;
        requestId?: unknown;
      };
      const message = readMessage(body.message) ?? readMessage(body.error);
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

function readMessage(value: unknown): string | undefined {
  if (typeof value === "string") return value;
  if (Array.isArray(value) && value.every((item) => typeof item === "string")) {
    return value.join(" ");
  }
  if (value && typeof value === "object") {
    return readMessage((value as { message?: unknown }).message);
  }
  return undefined;
}
