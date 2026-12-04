const AppError = require('../utils/AppError');

// Generic validation middleware built on zod schemas.
// Usage: router.post('/', validate({ body: createProductSchema }), handler)
// Validating at the edge means controllers can trust their input, and bad
// requests get a clear 400 instead of a confusing 500 from the database.
function validate(schemas) {
  return (req, _res, next) => {
    req.validated = {};
    for (const part of ['params', 'query', 'body']) {
      if (!schemas[part]) continue;
      const result = schemas[part].safeParse(req[part] ?? {});
      if (!result.success) {
        const details = result.error.issues.map((issue) => ({
          field: issue.path.join('.') || part,
          message: issue.message,
        }));
        throw AppError.badRequest('Validation failed', details);
      }
      // Store the parsed (type-coerced, stripped) data. Unknown fields are
      // dropped, which stops "mass assignment" (e.g. a user sending role=ADMIN).
      req.validated[part] = result.data;
    }
    next();
  };
}

module.exports = validate;
