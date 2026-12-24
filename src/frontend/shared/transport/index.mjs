import { ApiError } from '../api/index.mjs';
/** @typedef {{withSuccessHandler:(fn:(result:unknown)=>void)=>GasRun,withFailureHandler:(fn:(error:unknown)=>void)=>GasRun,yutoriRpcJson:(request:unknown)=>void,checkNasaConnection:()=>void}} GasRun */
/** @returns {import('../api/index.mjs').Transport} */
export function privateTransport() {
  return (request) =>
    new Promise((resolve, reject) => {
      const w = /** @type {Window & {google?:{script?:{run?:GasRun}}}} */ (window);
      const run = w.google?.script?.run;
      if (!run) {
        reject(new ApiError('TRANSPORT_MISSING', 'unavailable'));
        return;
      }
      // Serialize across the Apps Script iframe boundary; decode in this browser realm.
      // A timeout is not proof of failure. Retain the same request ID for replay.
      const timer = window.setTimeout(
        () => reject(new ApiError('TRANSPORT_TIMEOUT', 'unavailable')),
        45000
      );
      try {
        run
          .withSuccessHandler((value) => {
            clearTimeout(timer);
            try {
              if (typeof value !== 'string') throw new Error('Expected JSON text');
              resolve(JSON.parse(value));
            } catch (_) {
              reject(new ApiError('INVALID_RESPONSE', 'unavailable'));
            }
          })
          .withFailureHandler(() => {
            clearTimeout(timer);
            reject(new ApiError('TRANSPORT_FAILED', 'unavailable'));
          })
          .yutoriRpcJson(request);
      } catch (_) {
        clearTimeout(timer);
        reject(new ApiError('TRANSPORT_FAILED', 'unavailable'));
      }
    });
}

/** @returns {Promise<string>} */
export function verifyAstronomy() {
  return new Promise((resolve) => {
    const w = /** @type {Window & {google?:{script?:{run?:GasRun}}}} */ (window);
    const unavailable =
      'Could not reach the private service. Check the deployed version and permissions.';
    const run = w.google?.script?.run;
    if (!run?.checkNasaConnection) return resolve(unavailable);
    const timer = setTimeout(() => resolve(unavailable), 30000);
    run
      .withFailureHandler(() => {
        clearTimeout(timer);
        resolve(unavailable);
      })
      .withSuccessHandler((value) => {
        clearTimeout(timer);
        const result =
          /** @type {{source:string,endpoint:string,status:number,verified:boolean}} */ (value);
        if (!result?.endpoint)
          return resolve('Check NASA_BASE_URL and NASA_ENDPOINT in Script Properties.');
        const message = result.verified
          ? 'Verified'
          : result.status === 429
            ? 'Rate limited'
            : [401, 403].includes(result.status)
              ? 'Key rejected'
              : 'No usable response';
        resolve(
          [
            result.source,
            result.endpoint,
            message,
            result.status ? 'HTTP ' + result.status : 'Network error'
          ].join(' · ')
        );
      })
      .checkNasaConnection();
  });
}
