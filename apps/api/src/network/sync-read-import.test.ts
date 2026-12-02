/**
 * CodeQL js/file-system-race (alert 48): an import file is sized and read through one open handle,
 * so a file replaced, grown or shrunk between a size check and the read cannot make the buffer
 * disagree with the bytes read (uninitialised memory past a shrunk file, or a cap checked against
 * another file). `stat` by path is made to answer a stale size here; the read must not use it.
 * Every byte is synthetic.
 */
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

const staleSize = vi.hoisted(() => ({ bytes: undefined as number | undefined }));

vi.mock('node:fs/promises', async (importOriginal) => {
  const actual = await importOriginal<typeof import('node:fs/promises')>();
  return {
    ...actual,
    stat: async (...args: Parameters<typeof actual.stat>) => {
      const stats = await actual.stat(...args);
      if (staleSize.bytes !== undefined) {
        stats.size = staleSize.bytes;
      }
      return stats;
    },
  };
});

const { readImport } = await import('./sync.js');

let dir: string;

beforeAll(async () => {
  dir = await mkdtemp(join(tmpdir(), 'ov-network-import-'));
});

afterAll(async () => {
  await rm(dir, { recursive: true, force: true });
});

describe('readImport (C92.2 imports)', () => {
  it('reads the whole file under the cap, and refuses one over it', async () => {
    staleSize.bytes = undefined;
    const path = join(dir, 'whole.txt');
    await writeFile(path, 'synthetic-import\n');
    expect((await readImport(path, 1024)).toString('utf8')).toBe('synthetic-import\n');
    await expect(readImport(path, 4)).rejects.toMatchObject({ outcome: 'refused_size' });
  });

  it('answers the bytes of the file it opened, whatever size a path stat answered', async () => {
    const path = join(dir, 'changed.txt');
    await writeFile(path, 'short\n');
    // The file "was" 64 bytes when sized by path, and is 6 when read.
    staleSize.bytes = 64;
    const read = await readImport(path, 1024);
    expect(read.byteLength).toBe(6);
    expect(read.toString('utf8')).toBe('short\n');
    // And a file that "was" small by path cannot pass the cap once it is larger.
    staleSize.bytes = 1;
    await writeFile(path, 'x'.repeat(100));
    await expect(readImport(path, 10)).rejects.toMatchObject({ outcome: 'refused_size' });
    staleSize.bytes = undefined;
  });
});
