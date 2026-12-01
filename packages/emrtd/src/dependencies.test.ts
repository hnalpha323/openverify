/**
 * C62.1, decision 37: the parsers run over `asn1js@4.0.0` and `pkijs@4.0.1` (Dependabot, pull
 * request #26; both past the 14-day rule); the test chips sign through `@noble/curves` (C65.3).
 * pkijs 4 takes asn1js as a peer and checks `instanceof` against its classes, so emrtd and pkijs
 * must share one asn1js copy: a second one would fail every block pkijs builds and every reader in
 * `asn1.ts`. The lockfile keeps `asn1js@3.1.0` only for the `@peculiar/asn1-*` 2.x schemas that
 * `@simplewebauthn/server` parses attestation certificates with (they ask for asn1js ^3; their 3.x
 * line, on asn1js 4, would need a new @simplewebauthn/server); no chip parser reaches it.
 * `@openverify/emrtd` reaches the API, the checks and the e2e run as a workspace dependency.
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const repoRoot = path.resolve(import.meta.dirname, '../../..');

interface Manifest {
  dependencies?: Record<string, string>;
  devDependencies?: Record<string, string>;
}

function manifest(folder: string): Manifest {
  return JSON.parse(readFileSync(path.join(repoRoot, folder, 'package.json'), 'utf8')) as Manifest;
}

/**
 * The versions `pnpm-lock.yaml` resolves `name` to: the `name@version` keys of the `packages:`
 * section of its last document (the first one locks pnpm itself).
 */
function lockedVersions(name: string): string[] {
  const lock = readFileSync(path.join(repoRoot, 'pnpm-lock.yaml'), 'utf8');
  const packages = lock.slice(
    lock.lastIndexOf('\npackages:\n'),
    lock.lastIndexOf('\nsnapshots:\n'),
  );
  const key = name.startsWith('@') ? `'${name}@` : `${name}@`;
  return packages
    .split('\n')
    .filter((line) => line.startsWith(`  ${key}`))
    .map((line) =>
      line
        .trim()
        .replace(/:$/, '')
        .replaceAll("'", '')
        .slice(name.length + 1),
    );
}

/**
 * The `snapshots:` entries of `pnpm-lock.yaml` (their `name@version(peers)` keys) that resolve
 * the dependency `name` to `version`.
 */
function dependentsOf(name: string, version: string): string[] {
  const lock = readFileSync(path.join(repoRoot, 'pnpm-lock.yaml'), 'utf8');
  const snapshots = lock.slice(lock.lastIndexOf('\nsnapshots:\n') + '\nsnapshots:\n'.length);
  const line = `      ${name.startsWith('@') ? `'${name}'` : name}: ${version}`;
  return snapshots
    .split('\n\n')
    .filter((entry) => entry.split('\n').includes(line))
    .map((entry) => (entry.trim().split('\n')[0] ?? '').replace(/:$/, '').replaceAll("'", ''));
}

describe('the emrtd dependencies (C62.1, decision 37)', () => {
  it('pins asn1js and pkijs exactly, takes @noble/curves from the catalog and core from the workspace', () => {
    expect(manifest('packages/emrtd').dependencies).toEqual({
      '@noble/curves': 'catalog:',
      '@openverify/core': 'workspace:*',
      asn1js: '4.0.0',
      pkijs: '4.0.1',
    });
  });

  it('gives pkijs the asn1js copy emrtd parses with', () => {
    expect(lockedVersions('pkijs')).toEqual(['4.0.1']);
    expect(dependentsOf('asn1js', '4.0.0')).toEqual(['pkijs@4.0.1(asn1js@4.0.0)']);
  });

  it('keeps asn1js 3.1.0 only under the @peculiar/asn1-* 2.x schemas of @simplewebauthn/server', () => {
    expect(lockedVersions('asn1js')).toEqual(['3.1.0', '4.0.0']);
    const dependents = dependentsOf('asn1js', '3.1.0');
    expect(dependents.length).toBeGreaterThan(0);
    for (const dependent of dependents) {
      expect(dependent).toMatch(/^@peculiar\/asn1-[a-z0-9-]+@2\.11\.0$/);
    }
  });

  it('locks the helpers pkijs 4 brings, with no nested @noble/hashes', () => {
    expect(lockedVersions('bytestreamjs')).toEqual(['3.0.0']);
    expect(lockedVersions('@noble/hashes')).toEqual(['2.4.0']);
    expect(lockedVersions('@noble/curves')).toEqual(['2.4.0']);
  });

  it.each([
    ['apps/api', 'dependencies'],
    ['packages/checks', 'dependencies'],
    ['e2e', 'devDependencies'],
  ] as const)('is a workspace dependency of %s', (folder, group) => {
    expect(manifest(folder)[group]?.['@openverify/emrtd']).toBe('workspace:*');
  });
});
