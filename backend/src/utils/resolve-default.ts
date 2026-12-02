/**
 * Unwraps dual ESM/CJS default exports across NodeNext and Vercel's TypeScript bundler.
 */
export function resolveModuleDefault<T>(mod: { default: T }): T {
  const candidate = mod as unknown;
  if (typeof candidate === 'function') {
    return candidate as T;
  }
  if (mod.default && typeof mod.default === 'object' && 'default' in mod.default) {
    return (mod.default as { default: T }).default;
  }
  return mod.default;
}
