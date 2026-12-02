/**
 * CodeQL js/unvalidated-dynamic-method-call (alert 45): `filter[list-match]` picks its condition
 * from a fixed table. A value that names an inherited member of a plain object (`constructor`,
 * `toString`, `hasOwnProperty`, `__proto__`) must add no condition, as an unknown value does,
 * rather than dispatch to that member. The query schemas refuse such values today; this holds the
 * table itself to it.
 */
import type { Db } from '@openverify/db';
import { describe, expect, it } from 'vitest';
import { inquiryListFilters } from './inquiries.js';

const filtersOf = (listMatch: string) =>
  inquiryListFilters({} as Db, {
    environmentId: 'env_01JZ0000000000000000000000',
    query: { 'filter[list-match]': listMatch } as never,
    piiVisible: true,
  });

describe('filter[list-match] (C165.3)', () => {
  it('adds one condition for each known value', async () => {
    for (const value of ['matched', 'not-matched', 'unscreened']) {
      expect((await filtersOf(value)).where).toHaveLength(1);
    }
  });

  it('dispatches only to its own conditions, never to an inherited member', async () => {
    for (const value of ['constructor', 'toString', 'hasOwnProperty', 'valueOf', '__proto__']) {
      const filters = await filtersOf(value);
      expect(filters.where, value).toHaveLength(0);
      expect(filters.links['filter[list-match]']).toBe(value);
    }
  });
});
