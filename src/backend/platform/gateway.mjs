import { envelope } from '../../contracts/api.mjs';
import { ContractError } from '../../contracts/schema.mjs';
import { Fault } from './fault.mjs';
/** @typedef {(input: unknown) => unknown} Handler */
/** @typedef {{authorize:()=>void, consume:(route:string)=>void, id:()=>string, now:()=>number, log:(entry:{event:string, route:string, correlationId:string, outcome:string, durationMs:number})=>void}} Guard */
/** @param {Record<string,Handler>} handlers @param {Guard} guard */
export function createGateway(handlers, guard) {
  const allowed = Object.freeze(Object.assign(Object.create(null), handlers));
  return /** @param {unknown} raw */ (raw) => {
    const start = guard.now();
    const correlationId = guard.id();
    let route = 'unresolved';
    let outcome = 'INTERNAL';
    try {
      guard.authorize();
      const request = envelope(raw);
      if (!Object.prototype.hasOwnProperty.call(allowed, request.route)) throw new ContractError();
      route = request.route;
      guard.consume(route);
      const data = allowed[route](request.input);
      outcome = 'OK';
      return { ok: true, correlationId, data };
    } catch (error) {
      outcome =
        error instanceof Fault
          ? error.code
          : error instanceof ContractError
            ? 'INVALID'
            : 'INTERNAL';
      return { ok: false, correlationId, error: { code: outcome } };
    } finally {
      try {
        guard.log({
          event: 'yutori.rpc',
          route,
          correlationId,
          outcome,
          durationMs: Math.max(0, guard.now() - start)
        });
      } catch (_) {
        /* Logging cannot turn a committed mutation into a failed response. */
      }
    }
  };
}
