/**
 * fix/ci-pipeline (login limits): the C4 login limiter's two per-window limits as install settings,
 * `OPENVERIFY_LOGIN_RATE_LIMIT_PER_IP` and `OPENVERIFY_LOGIN_RATE_LIMIT_PER_EMAIL`, defaulting to
 * C246.1's `LOGIN_LIMITS` (50 an address and 10 an email in 15 minutes) so nothing changes unless an
 * operator sets them. The window stays fixed. Raising either weakens the console's brute-force
 * protection, so production mode warns once at start (never refuses: an office NAT is a real need).
 * The disposable e2e stack raises the per-address limit (`e2e/src/env.ts`).
 */
import { LOGIN_LIMITS } from '@openverify/contracts';
import { describe, expect, it } from 'vitest';
import { CONFIG_REGISTRY } from './config-registry.js';
import { ConfigError, loadConfig, type LoadConfigOptions } from './config.js';
import { syntheticEnv } from './test-support/env.js';

function issuesOf(env: NodeJS.ProcessEnv): readonly string[] {
  try {
    loadConfig(syntheticEnv(env));
  } catch (error) {
    if (error instanceof ConfigError) {
      return error.issues;
    }
    throw error;
  }
  throw new Error('expected loadConfig to throw a ConfigError');
}

const configOf = (env: NodeJS.ProcessEnv = {}, options: LoadConfigOptions = {}) =>
  loadConfig(syntheticEnv(env), options);

const PER_IP = 'OPENVERIFY_LOGIN_RATE_LIMIT_PER_IP';
const PER_EMAIL = 'OPENVERIFY_LOGIN_RATE_LIMIT_PER_EMAIL';

const raisedWarnings = (env: NodeJS.ProcessEnv, options: LoadConfigOptions = {}) =>
  configOf(env, options).startupWarnings.filter((warning) => warning.code === 'login_limit_raised');

describe('the login limits (C4, C246.1) as install settings', () => {
  it.each(['api', 'worker'] as const)("keeps C246.1's limits by default in the %s", (process) => {
    expect(configOf({}, { process }).loginLimits).toEqual({
      perAddress: LOGIN_LIMITS.perAddress,
      perEmail: LOGIN_LIMITS.perEmail,
    });
    expect(LOGIN_LIMITS).toMatchObject({ perAddress: 50, perEmail: 10 });
  });

  it('reads both limits', () => {
    expect(configOf({ [PER_IP]: '1000', [PER_EMAIL]: '20' }).loginLimits).toEqual({
      perAddress: 1000,
      perEmail: 20,
    });
    expect(configOf({ [PER_IP]: '1', [PER_EMAIL]: '1' }).loginLimits).toEqual({
      perAddress: 1,
      perEmail: 1,
    });
    expect(configOf({ [PER_IP]: '100000', [PER_EMAIL]: '1000' }).loginLimits).toEqual({
      perAddress: 100_000,
      perEmail: 1000,
    });
  });

  it.each(['0', '-1', '100001', '1.5', 'many'])('refuses %s as the per-address limit', (value) => {
    expect(issuesOf({ [PER_IP]: value })).toEqual([
      `${PER_IP}: must be a whole number from 1 to 100000`,
    ]);
  });

  it.each(['0', '1001', 'ten'])('refuses %s as the per-email limit', (value) => {
    expect(issuesOf({ [PER_EMAIL]: value })).toEqual([
      `${PER_EMAIL}: must be a whole number from 1 to 1000`,
    ]);
  });

  it('warns once per raised limit in production, naming the variable and never its value', () => {
    const production = { OPENVERIFY_MODE: 'production', [PER_IP]: '1000', [PER_EMAIL]: '11' };
    const warnings = raisedWarnings(production);
    expect(warnings.map((warning) => warning.variable)).toEqual([PER_IP, PER_EMAIL]);
    for (const warning of warnings) {
      expect(warning.reason).toContain('brute-force');
      expect(warning.reason).not.toContain('1000');
      expect(warning.reason).not.toContain('11');
    }
  });

  it('says nothing at or below the defaults, outside production, or in the worker', () => {
    expect(raisedWarnings({ OPENVERIFY_MODE: 'production' })).toEqual([]);
    expect(
      raisedWarnings({ OPENVERIFY_MODE: 'production', [PER_IP]: '50', [PER_EMAIL]: '5' }),
    ).toEqual([]);
    expect(raisedWarnings({ [PER_IP]: '1000', [PER_EMAIL]: '20' })).toEqual([]);
    expect(
      raisedWarnings({ OPENVERIFY_MODE: 'production', [PER_IP]: '1000' }, { process: 'worker' }),
    ).toEqual([]);
  });

  it.each([
    [PER_IP, '50'],
    [PER_EMAIL, '10'],
  ])('registers %s for the API, not a secret, with its default (C277.2)', (name, fallback) => {
    const entry = CONFIG_REGISTRY.find((variable) => variable.name === name);
    expect(entry).toMatchObject({
      default: fallback,
      secret: false,
      fileForm: false,
      processes: ['api'],
    });
    expect(entry?.description).toContain('brute-force');
  });
});
