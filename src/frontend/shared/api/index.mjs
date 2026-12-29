import { contract, failure } from '../../../contracts/api.mjs';
import { record, requestId } from '../../../contracts/schema.mjs';
/** @typedef {(envelope:unknown)=>Promise<unknown>} Transport */
export class ApiError extends Error {
  /** @param {string} code @param {string} correlationId */
  constructor(code, correlationId) {
    super(code);
    this.code = code;
    this.correlationId = correlationId;
  }
}
/** @param {Transport} transport */
export function createClient(transport) {
  return {
    /** @template {import('../../../contracts/api.mjs').RouteName} K
     * @param {K} route @param {import('../../../contracts/api.mjs').Input<K>} input
     * @returns {Promise<import('../../../contracts/api.mjs').Output<K>>} */
    async call(route, input) {
      const schema = contract(route);
      const request = schema.input(input);
      const response = await transport({ version: '1', route, input: request });
      let correlationId = 'unavailable';
      try {
        const raw = record(response);
        correlationId = requestId(raw.correlationId);
        if (raw.ok === false) {
          const rejected = failure(raw);
          throw new ApiError(rejected.error.code, correlationId);
        }
        if (raw.ok !== true || Object.keys(raw).length !== 3)
          throw new ApiError('INVALID_RESPONSE', correlationId);
        return schema.output(raw.data);
      } catch (error) {
        if (error instanceof ApiError) throw error;
        throw new ApiError('INVALID_RESPONSE', correlationId);
      }
    }
  };
}
/** @typedef {ReturnType<typeof createClient>} Client */
