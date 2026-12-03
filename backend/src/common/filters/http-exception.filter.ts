import {
  ExceptionFilter,
  Catch,
  ArgumentsHost,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { randomUUID as uuidv4 } from 'crypto';

@Catch()
export class HttpExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(HttpExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();
    const correlationId = uuidv4();

    let statusCode = HttpStatus.INTERNAL_SERVER_ERROR;
    let message = 'Internal server error';
    let error = 'InternalServerError';

    if (exception instanceof HttpException) {
      statusCode = exception.getStatus();
      const exceptionResponse = exception.getResponse();
      if (typeof exceptionResponse === 'object' && exceptionResponse !== null) {
        const resp = exceptionResponse as Record<string, unknown>;
        message = Array.isArray(resp.message)
          ? (resp.message as string[]).join(', ')
          : (resp.message as string) || message;
        error = (resp.error as string) || error;
      } else {
        message = exceptionResponse as string;
      }
    }

    // Log the error — but NEVER log stack traces to users
    this.logger.error(
      `${request.method} ${request.url} → ${statusCode} [${correlationId}]`,
      exception instanceof Error ? exception.stack : String(exception),
    );

    // Never expose the raw backend URL or JSON error page on browser OAuth redirects
    if (request.url?.startsWith('/api/auth/github')) {
      const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:3000';
      response.redirect(`${frontendUrl}/?authError=1`);
      return;
    }

    response.status(statusCode).json({
      statusCode,
      error,
      message,
      correlationId,
      path: request.url,
      timestamp: new Date().toISOString(),
    });
  }
}
