const ApiError = require('../utils/ApiError');

// Usage: validate(schema)            -> checks req.body
//        validate(schema, 'query')   -> checks req.query
//        validate(schema, 'params')  -> checks req.params
// Unknown fields are REJECTED (so a client cannot sneak in "role": "admin").
const validate = (schema, source = 'body') => (req, res, next) => {
  const { error, value } = schema.validate(req[source], { abortEarly: false, allowUnknown: false, convert: true });
  if (error) {
    const details = error.details.map((d) => ({ field: d.path.join('.'), message: d.message.replace(/"/g, "'") }));
    return next(ApiError.badRequest('Validation failed', details));
  }
  req[source] = value; // validated + converted (numbers, booleans, dates)
  next();
};

module.exports = { validate };
