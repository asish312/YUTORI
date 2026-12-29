import { api } from '../../../contracts/api.mjs';
/** @typedef {{readDay:(day:string|null)=>unknown}} TodayPort */
/** @param {TodayPort} port */
export function todayRoutes(port) {
  return {
    'today.get': /** @param {unknown} raw */ (raw) => {
      const input = api['today.get'].input(raw);
      // Invalid server payloads are internal failures, not client mistakes.
      const result = port.readDay(input.day);
      try {
        return api['today.get'].output(result);
      } catch (_) {
        throw new Error('Invalid snapshot');
      }
    }
  };
}
