import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
} from "@nestjs/common";
import { randomUUID } from "node:crypto";
import { StructuredLogger } from "./structured-logger";
import { redactLogValue } from "./structured-logger";

@Catch()
export class StructuredExceptionFilter implements ExceptionFilter {
  private readonly logger = new StructuredLogger();

  catch(exception: unknown, host: ArgumentsHost): void {
    const context = host.switchToHttp();
    const response = context.getResponse<{
      status: (code: number) => { json: (body: unknown) => void };
    }>();
    const request = context.getRequest<{
      method?: string;
      originalUrl?: string;
      url?: string;
      headers?: Record<string, string | string[] | undefined>;
    }>();
    const requestId = this.requestId(request.headers?.["x-request-id"]);
    const status =
      exception instanceof HttpException
        ? exception.getStatus()
        : HttpStatus.INTERNAL_SERVER_ERROR;
    const body =
      exception instanceof HttpException ? exception.getResponse() : undefined;
    const message =
      status >= 500 ? "Internal server error" : this.publicMessage(body);
    const rawPath = request.originalUrl ?? request.url ?? "/";
    const path = rawPath.split(/[?#]/, 1)[0] || "/";

    this.logger.error(
      {
        event: "http.request.error",
        requestId,
        status,
        method: request.method,
        path,
        error:
          redactLogValue(
            exception instanceof Error ? exception.message : String(exception),
          ),
      },
      exception instanceof Error ? exception.stack : undefined,
      "HttpException",
    );
    response.status(status).json({
      statusCode: status,
      message,
      timestamp: new Date().toISOString(),
      path,
      requestId,
    });
  }

  private requestId(value: string | string[] | undefined): string {
    const candidate = Array.isArray(value) ? value[0] : value;
    return candidate && /^[A-Za-z0-9][A-Za-z0-9._:-]{0,79}$/.test(candidate)
      ? candidate
      : randomUUID();
  }

  private publicMessage(body: unknown): string | string[] {
    if (typeof body === "string") return body;
    if (Array.isArray(body) && body.every((item) => typeof item === "string")) {
      return body;
    }
    if (body && typeof body === "object") {
      const nested = (body as { message?: unknown }).message;
      if (typeof nested === "string") return nested;
      if (
        Array.isArray(nested) &&
        nested.every((item) => typeof item === "string")
      ) {
        return nested;
      }
    }
    return "Request failed";
  }
}
