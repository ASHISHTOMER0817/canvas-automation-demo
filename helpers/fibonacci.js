export const DEFAULT_FIBONACCI_SEED_MS = 1000;
export const DEFAULT_FIBONACCI_MAX_DELAY_MS = 8000;

export function getFibonacciDelayMs(index, options = {}) {
  const seedMs = options.seedMs ?? DEFAULT_FIBONACCI_SEED_MS;
  const maxDelayMs = options.maxDelayMs ?? DEFAULT_FIBONACCI_MAX_DELAY_MS;

  if (index <= 0) {
    return Math.min(seedMs, maxDelayMs);
  }

  if (index === 1) {
    return Math.min(seedMs, maxDelayMs);
  }

  let previous = seedMs;
  let current = seedMs;

  for (let step = 2; step <= index; step += 1) {
    const next = Math.min(previous + current, maxDelayMs);
    previous = current;
    current = next;
  }

  return current;
}

export function generateFibonacciDelaySequence(count, options = {}) {
  const delays = [];

  for (let index = 0; index < count; index += 1) {
    delays.push(getFibonacciDelayMs(index, options));
  }

  return delays;
}

export function createFibonacciDelayResolver(options = {}) {
  return ({ index }) => getFibonacciDelayMs(index, options);
}
