import { api } from '../../../contracts/api.mjs';
import { Fault } from '../../platform/fault.mjs';
/** @typedef {{propose:(input:import('../../../contracts/api.mjs').Input<'intelligence.propose'>)=>unknown, confirm:(ids:string[])=>unknown}} IntelligencePort */
/** @param {IntelligencePort} port */
export function intelligenceRoutes(port) {
  return {
    'intelligence.propose': /** @param {unknown} raw */ (raw) => {
      const input = api['intelligence.propose'].input(raw);
      const result = port.propose(input);
      try {
        return api['intelligence.propose'].output(result);
      } catch (_) {
        throw new Error('Invalid proposal');
      }
    },
    'intelligence.confirm': /** @param {unknown} raw */ (raw) => {
      const { ids } = api['intelligence.confirm'].input(raw);
      if (!ids.length || new Set(ids).size !== ids.length) throw new Fault('INVALID');
      const result = port.confirm(ids);
      try {
        const response = api['intelligence.confirm'].output(result);
        if (
          response.results.length !== ids.length ||
          response.results.some(
            (r, i) =>
              r.id !== ids[i] ||
              (r.ok ? !r.receipt || r.code !== null : r.receipt !== null || !r.code)
          )
        )
          throw new Error();
        return response;
      } catch (_) {
        throw new Error('Invalid confirmation receipts');
      }
    }
  };
}
