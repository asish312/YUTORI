/** Runtime decoders are the only wire-schema authority. No dependencies. */
/** @template T @typedef {(input: unknown) => T} Decoder */
export class ContractError extends Error {
  constructor() {
    super('Payload does not match the contract');
    this.name = 'ContractError';
  }
}
/** @param {unknown} value @returns {Record<string, unknown>} */
export function record(value) {
  if (value === null || typeof value !== 'object' || Array.isArray(value))
    throw new ContractError();
  const proto = Object.getPrototypeOf(value);
  if (proto !== Object.prototype && proto !== null) throw new ContractError();
  return /** @type {Record<string, unknown>} */ (value);
}
/** @param {number} min @param {number} max @returns {Decoder<string>} */
export function text(min, max) {
  return (value) => {
    if (typeof value !== 'string' || value.length < min || value.length > max)
      throw new ContractError();
    return value;
  };
}
/** @param {unknown} value @returns {string} */
export function date(value) {
  const day = text(10, 10)(value);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) throw new ContractError();
  const time = new Date(day + 'T00:00:00Z');
  if (!Number.isFinite(+time) || time.toISOString().slice(0, 10) !== day) throw new ContractError();
  return day;
}
/** @param {unknown} value @returns {boolean} */
export function boolean(value) {
  if (typeof value !== 'boolean') throw new ContractError();
  return value;
}
/** @param {unknown} value @returns {number} */
export function finite(value) {
  if (typeof value !== 'number' || !Number.isFinite(value)) throw new ContractError();
  return value;
}
/** @param {unknown} value @returns {number} */
export function count(value) {
  const number = finite(value);
  if (!Number.isSafeInteger(number) || number < 0) throw new ContractError();
  return number;
}
/** @template {string} T @param {...T} allowed @returns {Decoder<T>} */
export function oneOf(...allowed) {
  return (value) => {
    if (typeof value !== 'string' || !allowed.some((x) => x === value)) throw new ContractError();
    return /** @type {T} */ (value);
  };
}
/** @template T @param {Decoder<T>} decode @returns {Decoder<T|null>} */
export function nullable(decode) {
  return (value) => (value === null ? null : decode(value));
}
/** @template T @param {Decoder<T>} decode @param {number} max @returns {Decoder<T[]>} */
export function array(decode, max) {
  return (value) => {
    if (!Array.isArray(value) || value.length > max) throw new ContractError();
    return Array.from(value, decode);
  };
}
/** @template {Record<string, Decoder<unknown>>} S
 * @param {S} shape
 * @returns {Decoder<{[K in keyof S]: ReturnType<S[K]>}>} */
export function object(shape) {
  return (value) => {
    const input = record(value);
    const keys = Object.keys(shape);
    if (
      Object.keys(input).length !== keys.length ||
      keys.some((key) => !Object.prototype.hasOwnProperty.call(input, key))
    )
      throw new ContractError();
    return /** @type {{[K in keyof S]: ReturnType<S[K]>}} */ (
      Object.fromEntries(keys.map((key) => [key, shape[key](input[key])]))
    );
  };
}
/** @param {unknown} value @returns {string|number} */
export function scalar(value) {
  return typeof value === 'string' ? text(0, 2000)(value) : finite(value);
}
/** @param {unknown} value @returns {string} */
export function requestId(value) {
  const id = text(8, 150)(value);
  if (!/^[A-Za-z0-9_.:-]+$/.test(id)) throw new ContractError();
  return id;
}
