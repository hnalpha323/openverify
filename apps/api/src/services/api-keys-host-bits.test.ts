/**
 * `hasHostBits` reads a CIDR range the body schema already validated (`z.cidrv4`, `z.cidrv6`).
 * CodeQL js/polynomial-redos (alert 3): finding an embedded IPv4 tail must take linear time
 * whatever the address, so the check never depends on the schema's length bound.
 */
import { describe, expect, it } from 'vitest';
import { hasHostBits } from './api-keys.js';

describe('hasHostBits', () => {
  it('tells a network address from one with host bits set', () => {
    expect(hasHostBits('203.0.113.0/24')).toBe(false);
    expect(hasHostBits('203.0.113.5/24')).toBe(true);
    expect(hasHostBits('2001:db8::/32')).toBe(false);
    expect(hasHostBits('2001:db8::1/64')).toBe(true);
    expect(hasHostBits('::ffff:192.0.2.0/120')).toBe(false);
    expect(hasHostBits('::ffff:192.0.2.1/120')).toBe(true);
    expect(hasHostBits('64:ff9b::192.0.2.128/121')).toBe(false);
  });

  it('reads an address of many digits in linear time', () => {
    const started = performance.now();
    hasHostBits(`${'0'.repeat(40_000)}/64`);
    expect(performance.now() - started).toBeLessThan(250);
  });
});
