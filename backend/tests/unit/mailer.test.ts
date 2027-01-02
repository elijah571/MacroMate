import { describe, expect, it } from 'vitest';
import { parseSender } from '../../src/shared/email/mailer.js';

describe('parseSender', () => {
  it.each([
    ['Macro <me@example.com>', { name: 'Macro', email: 'me@example.com' }],
    ['"Macro <me@example.com>"', { name: 'Macro', email: 'me@example.com' }],
    ['me@example.com', { email: 'me@example.com' }],
  ])('reads %s', (input, expected) => {
    expect(parseSender(input)).toEqual(expected);
  });
});
