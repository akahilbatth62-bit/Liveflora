const { Prisma } = require('@prisma/client');
const AppError = require('../utils/AppError');
const env = require('../config/env');

function notFound(req, _res, next) {
  next(AppError.notFound(`Route ${req.method} ${req.originalUrl} not found`));
}

// Centralised error handler: Express recognises it by its 4 arguments.
// Every thrown/rejected error ends up here, so the API always answers with the
// same JSON shape: { error: { message, details? } }.
function errorHandler(err, _req, res, _next) {
  let status = 500;
  let message = 'Internal server error';
  let details;

  if (err instanceof AppError) {
    status = err.statusCode;
    message = err.message;
    details = err.details;
  } else if (err instanceof Prisma.PrismaClientKnownRequestError) {
    // Translate common database errors into meaningful HTTP codes.
    if (err.code === 'P2002') {
      status = 409;
      message = `A record with that ${err.meta?.target ?? 'value'} already exists`;
    } else if (err.code === 'P2025') {
      status = 404;
      message = 'Resource not found';
    } else if (err.code === 'P2003') {
      status = 409;
      message = 'Operation conflicts with related records';
    }
  } else if (err.type === 'entity.parse.failed') {
    status = 400; // malformed JSON body
    message = 'Malformed JSON in request body';
  } else if (err.status >= 400 && err.status < 500) {
    // Client errors raised by Express internals, e.g. 413 body too large or
    // 404 from the static file server for a missing /assets file.
    status = err.status;
    message = err.expose ? err.message : 'Bad request';
  }

  if (status === 500 && env.nodeEnv !== 'test') {
    // Log unexpected errors server-side, but never send stack traces to clients.
    console.error(err);
  }

  res.status(status).json({ error: { message, ...(details && { details }) } });
}

module.exports = { notFound, errorHandler };
