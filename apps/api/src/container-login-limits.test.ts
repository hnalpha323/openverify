/**
 * fix/ci-pipeline (login limits): the container builds the shared login limiter (C246.1) with the
 * install's limits from `config.loginLimits` (`OPENVERIFY_LOGIN_RATE_LIMIT_PER_IP`,
 * `OPENVERIFY_LOGIN_RATE_LIMIT_PER_EMAIL`), and C246.1's window.
 */
import { LOGIN_LIMITS } from '@openverify/contracts';
import { setDefaultKeyring } from '@openverify/db';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { loadConfig } from './config.js';
import { createContainer, type Container } from './container.js';
import * as loginLimiter from './operator-auth/login-rate-limiter.js';
import { createRecordingQueue } from './test-support/fakes.js';
import { syntheticEnv } from './test-support/env.js';

vi.mock('./operator-auth/login-rate-limiter.js', { spy: true });

const containers: Container[] = [];

function make(env: NodeJS.ProcessEnv = {}): Container {
  const container = createContainer(loadConfig(syntheticEnv(env)), {
    verificationQueue: { ...createRecordingQueue(), close: vi.fn(() => Promise.resolve()) },
    webhookDeliveries: {
      scheduleDelivery: vi.fn(() => Promise.resolve()),
      close: vi.fn(() => Promise.resolve()),
    },
  });
  containers.push(container);
  return container;
}

afterEach(async () => {
  await Promise.all(containers.splice(0).map((container) => container.close()));
  setDefaultKeyring(undefined);
  vi.mocked(loginLimiter.createSharedLoginRateLimiter).mockClear();
});

describe('the container’s login limiter', () => {
  it('uses the configured limits', () => {
    make({
      OPENVERIFY_LOGIN_RATE_LIMIT_PER_IP: '1000',
      OPENVERIFY_LOGIN_RATE_LIMIT_PER_EMAIL: '12',
    });
    expect(loginLimiter.createSharedLoginRateLimiter).toHaveBeenCalledWith(
      expect.objectContaining({ limits: { perAddress: 1000, perEmail: 12 } }),
    );
  });

  it("uses C246.1's limits by default", () => {
    make();
    expect(loginLimiter.createSharedLoginRateLimiter).toHaveBeenCalledWith(
      expect.objectContaining({
        limits: { perAddress: LOGIN_LIMITS.perAddress, perEmail: LOGIN_LIMITS.perEmail },
      }),
    );
  });
});
