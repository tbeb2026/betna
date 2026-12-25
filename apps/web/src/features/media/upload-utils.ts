/** Read a safe, user-facing message from an API or storage response. */
export async function readUploadError(
  response: Response,
  fallback: string,
): Promise<string> {
  if (!response.ok) {
    const contentType = response.headers.get("content-type") ?? "";
    if (contentType.includes("application/json")) {
      try {
        const body = (await response.json()) as {
          message?: string | string[];
          error?: string;
        };
        const message = Array.isArray(body.message)
          ? body.message.join(" ")
          : (body.message ?? body.error);
        if (typeof message === "string" && message.trim()) {
          if (/internal server error|internal error/i.test(message))
            return fallback;
          return message.trim();
        }
      } catch {
        // Use the translated fallback below when the upstream body is malformed.
      }
    }
  }
  return fallback;
}
