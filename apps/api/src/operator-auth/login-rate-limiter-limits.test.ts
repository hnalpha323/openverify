/**
 * fix/ci-pipeline (login limits): `createSharedLoginRateLimiter` hands the install's limits
 * (`OPENVERIFY_LOGIN_RATE_LIMIT_PER_IP`, `OPENVERIFY_LOGIN_RATE_LIMIT_PER_EMAIL`) to the Valkey
 * limiter, keeping C246.1's window, and leaves the Valkey limiter's defaults alone without them.
 */
import { LOGIN_LIMITS } from '@openverify/contracts';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { systemClock } from '../ports.js';
import { createSharedLoginRateLimiter } from './login-rate-limiter.js';
import * as valkey from './valkey-login-rate-limiter.js';

vi.mock('./valkey-login-rate-limiter.js', { spy: true });

afterEach(() => {
  vi.mocked(valkey.createValkeyLoginRateLimiter).mockClear();
});

// A synthetic blind-index key; the Valkey address is a port nothing listens on (never connected).
const options = {
  redisUrl: 'redis://127.0.0.1:1',
  blindIndexKey: new Uint8Array(32).fill(7),
  clock: systemClock,
  logger: { warn: () => undefined, info: () => undefined },
};

describe('createSharedLoginRateLimiter with the install limits', () => {
  it('passes both limits to the Valkey limiter with C246.1 window', async () => {
    const shared = createSharedLoginRateLimiter({
      ...options,
      limits: { perAddress: 1000, perEmail: 20 },
    });
    expect(valkey.createValkeyLoginRateLimiter).toHaveBeenCalledWith(
      expect.objectContaining({
        limits: {
          perAddress: 1000,
          perEmail: 20,
          windowMs: LOGIN_LIMITS.windowSeconds * 1000,
        },
      }),
    );
    await shared.close();
  });

  it("leaves the Valkey limiter's defaults when no limits are given", async () => {
    const shared = createSharedLoginRateLimiter(options);
    expect(valkey.createValkeyLoginRateLimiter).toHaveBeenCalledWith(
      expect.not.objectContaining({ limits: expect.anything() as unknown }),
    );
    await shared.close();
  });
});
