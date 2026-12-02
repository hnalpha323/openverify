import { describe, expect, it } from 'vitest';
import { withoutMembers } from './step-members.js';

describe('withoutMembers', () => {
  it('drops the named members and keeps every other member in its order', () => {
    expect(withoutMembers({ id: 's', onFallback: 'x', type: 'document' }, ['onFallback'])).toEqual({
      id: 's',
      type: 'document',
    });
  });

  it('copies a member named __proto__ as a plain member, never as the prototype (CodeQL js/remote-property-injection #64)', () => {
    const step: object = JSON.parse('{"id":"s","__proto__":{"type":"completion"}}') as object;
    const kept = withoutMembers(step, ['onFallback']);
    expect(Object.getPrototypeOf(kept)).toBe(Object.prototype);
    expect(Object.keys(kept)).toEqual(['id', '__proto__']);
    expect(kept.type).toBeUndefined();
  });
});
