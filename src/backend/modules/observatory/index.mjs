import { api } from '../../../contracts/api.mjs';
import {
  array,
  count,
  date,
  finite,
  nullable,
  object,
  oneOf,
  text
} from '../../../contracts/schema.mjs';
import { Fault } from '../../platform/fault.mjs';
const rawSeries = object({
  reflections: array(text(1, 300), 2),
  activityId: text(1, 64),
  unit: text(0, 80),
  aggregation: oneOf('SUM', 'LATEST', 'COUNT'),
  points: array(object({ date, value: nullable(finite), count }), 90)
});
/** @typedef {{read:(input:import('../../../contracts/api.mjs').Input<'observatory.get'>)=>unknown}} ObservatoryPort */
/** @param {ObservatoryPort} port */
export function observatoryRoutes(port) {
  return {
    'observatory.get': /** @param {unknown} raw */ (raw) => {
      const input = api['observatory.get'].input(raw);
      if (![7, 30, 90].includes(input.days)) throw new Fault('INVALID');
      const result = port.read(input);
      try {
        const series = rawSeries(result),
          end = Date.parse(input.end + 'T00:00:00Z');
        if (
          series.activityId !== input.activityId ||
          series.points.length !== input.days ||
          series.points.some(
            (p, i) =>
              p.date !==
                new Date(end - (input.days - 1 - i) * 86400000).toISOString().slice(0, 10) ||
              (p.count === 0 && p.value !== null)
          )
        )
          throw new Error();
        const values = series.points.flatMap((p) => (p.value === null ? [] : [p.value]));
        return api['observatory.get'].output({
          ...series,
          observedDays: values.length,
          mean: values.length ? values.reduce((a, b) => a + b, 0) / values.length : null,
          minimum: values.length ? Math.min(...values) : null,
          maximum: values.length ? Math.max(...values) : null
        });
      } catch (_) {
        throw new Error('Invalid evidence series');
      }
    }
  };
}
