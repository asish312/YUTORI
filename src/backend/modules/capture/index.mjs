import { api } from '../../../contracts/api.mjs';
/** @typedef {{append:(input:import('../../../contracts/api.mjs').Input<'capture.log'>)=>unknown, voidObservation:(input:import('../../../contracts/api.mjs').Input<'capture.void'>)=>unknown}} CapturePort */
/** @param {CapturePort} port */
export function captureRoutes(port) {
  return {
    'capture.log': /** @param {unknown} raw */ (raw) => {
      const input = api['capture.log'].input(raw),
        result = port.append(input);
      try {
        return api['capture.log'].output(result);
      } catch (_) {
        throw new Error('Invalid capture receipt');
      }
    },
    'capture.void': /** @param {unknown} raw */ (raw) => {
      const input = api['capture.void'].input(raw),
        result = port.voidObservation(input);
      try {
        return api['capture.void'].output(result);
      } catch (_) {
        throw new Error('Invalid correction receipt');
      }
    }
  };
}
