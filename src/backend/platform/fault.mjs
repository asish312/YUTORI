/** @typedef {'INVALID'|'UNAUTHORIZED'|'FORBIDDEN'|'CONFLICT'|'RATE_LIMITED'|'UNAVAILABLE'|'INTERNAL'} FaultCode */
export class Fault extends Error {
  /** @param {FaultCode} code */
  constructor(code) {
    super(code);
    this.code = code;
  }
}
