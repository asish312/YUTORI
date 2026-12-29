import { api } from '../../../contracts/api.mjs';
/** @typedef {{create:(input:import('../../../contracts/api.mjs').Input<'commitment.create'>)=>unknown, setStatus:(input:import('../../../contracts/api.mjs').Input<'commitment.status'>)=>unknown}} CommitmentsPort */
/** @param {CommitmentsPort} port */
export function commitmentRoutes(port) {
  return {
    'commitment.create': /** @param {unknown} raw */ (raw) => {
      const input = api['commitment.create'].input(raw);
      const result = port.create(input);
      try {
        return api['commitment.create'].output(result);
      } catch (_) {
        throw new Error('Invalid commitment receipt');
      }
    },
    'commitment.status': /** @param {unknown} raw */ (raw) => {
      const input = api['commitment.status'].input(raw);
      const result = port.setStatus(input);
      try {
        return api['commitment.status'].output(result);
      } catch (_) {
        throw new Error('Invalid status receipt');
      }
    }
  };
}
