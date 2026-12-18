import { env } from '../config/env.js';
import { logger } from '../config/logger.js';

export class AppError extends Error {
  constructor(statusCode, code, message, meta = null) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
    this.meta = meta;
  }
}

export function notFoundHandler(_req, res) {
  res.status(404).json({
    error: {
      code: 'NOT_FOUND',
      message: 'The requested API endpoint does not exist.',
    },
  });
}

export function errorHandler(err, req, res, _next) {
  let statusCode = err.statusCode || 500;
  let code = err.code || (statusCode === 400 ? 'BAD_REQUEST' : 'INTERNAL_ERROR');
  let message =
    statusCode >= 500 && !err.statusCode
      ? 'Something went wrong on our server. Please try again.'
      : err.message || 'Request failed.';

  if (err.type === 'entity.parse.failed') {
    statusCode = 400;
    code = 'INVALID_JSON';
    message = 'Request body contains malformed JSON.';
  } else if (err.type === 'entity.too.large') {
    statusCode = 413;
    code = 'PAYLOAD_TOO_LARGE';
    message = 'Request payload exceeds the 100KB limit.';
  }

  logger.error('Request error', {
    requestId: req.requestId,
    method: req.method,
    path: req.originalUrl,
    statusCode,
    code,
    ...(err.meta?.upstreamCode ? { upstreamCode: err.meta.upstreamCode } : {}),
  });

  const errorBody = {
    code,
    message,
  };

  if (err.meta) {
    if (err.meta.upstreamCode) errorBody.upstreamCode = err.meta.upstreamCode;
    if (err.meta.hint) errorBody.hint = err.meta.hint;
    if (env.nodeEnv !== 'production') {
      errorBody.details = {
        provider: err.meta.provider,
        model: err.meta.model,
        ...(err.meta.endpointMode ? { endpointMode: err.meta.endpointMode } : {}),
        upstreamStatus: err.meta.upstreamStatus,
        upstreamMessage: err.meta.sanitizedMessage,
      };
    }
  }

  res.status(statusCode).json({ error: errorBody });
}
