export class EngineError extends Error {
  constructor(code, message) {
    super(message || code);
    this.name = "EngineError";
    this.code = code;
  }
}
