export class ApiResponse {
  constructor(statusCode, data = null, message = 'Success', meta = null) {
    this.success = statusCode >= 200 && statusCode < 300;
    this.message = message;
    this.data = data;
    this.meta = meta;
    this.timestamp = new Date().toISOString();
  }

  static send(res, statusCode, data = null, message = 'Success', meta = null) {
    return res.status(statusCode).json(new ApiResponse(statusCode, data, message, meta));
  }
}
