import { describe, expect, it } from 'vitest';
import en from './messages/en.json';
import ka from './messages/ka.json';

/** { a: { b: 'x' } } -> ['a.b'] */
function keys(messages: object, prefix = ''): string[] {
  return Object.entries(messages)
    .flatMap(([key, value]) =>
      typeof value === 'object' ? keys(value, `${prefix}${key}.`) : [`${prefix}${key}`],
    )
    .sort();
}

describe('messages', () => {
  it('has the same keys in Georgian and English', () => {
    expect(keys(ka)).toEqual(keys(en));
  });
});
