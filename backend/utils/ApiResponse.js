// Every successful response has the same shape: { success, message, data, meta? }
class ApiResponse {
  static send(res, statusCode, message, data = null, meta) {
    const body = { success: true, message, data };
    if (meta) body.meta = meta;
    return res.status(statusCode).json(body);
  }
}

module.exports = ApiResponse;
