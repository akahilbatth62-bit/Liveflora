// A custom error type that carries an HTTP status code. Throwing
// `new AppError(404, 'Product not found')` anywhere lets the central error
// handler turn it into the right HTTP response - no try/catch in every route.
class AppError extends Error {
  constructor(statusCode, message, details) {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.details = details;
  }

  static badRequest(msg, details) { return new AppError(400, msg, details); }
  static unauthorized(msg = 'Authentication required') { return new AppError(401, msg); }
  static forbidden(msg = 'You do not have permission to do that') { return new AppError(403, msg); }
  static notFound(msg = 'Resource not found') { return new AppError(404, msg); }
  static conflict(msg, details) { return new AppError(409, msg, details); }
}

module.exports = AppError;
