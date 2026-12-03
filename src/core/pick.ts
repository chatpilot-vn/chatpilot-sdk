/** Copy only known keys, dropping `undefined` and anything the caller attached. */
export function pickDefined<T extends object, K extends keyof T>(
  input: T,
  keys: readonly K[],
): Partial<Pick<T, K>> {
  const output: Partial<Pick<T, K>> = {};
  for (const key of keys) {
    if (!Object.prototype.hasOwnProperty.call(input, key)) continue;
    const value = input[key];
    if (value === undefined) continue;
    output[key] = (Array.isArray(value) ? [...value] : value) as T[K];
  }
  return output;
}
