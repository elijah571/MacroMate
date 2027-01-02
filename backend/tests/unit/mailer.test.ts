import { describe, expect, it } from 'vitest';
import { buildMail, parseSender } from '../../src/shared/email/mailer.js';

describe('parseSender', () => {
  it.each([
    ['Macro <me@example.com>', { name: 'Macro', email: 'me@example.com' }],
    ['"Macro <me@example.com>"', { name: 'Macro', email: 'me@example.com' }],
    ['me@example.com', { email: 'me@example.com' }],
  ])('reads %s', (input, expected) => {
    expect(parseSender(input)).toEqual(expected);
  });
});

describe('buildMail', () => {
  it('puts the code in the subject and both bodies, and escapes the name', () => {
    const mail = buildMail('reset_password', { email: 'a@b.co', name: '<b>Ada</b>' }, '012345');
    expect(mail.subject).toBe('012345 is your Macro code');
    expect(mail.text).toContain('012345');
    expect(mail.html).toContain('>012345<');
    expect(mail.html).not.toContain('<b>Ada');
  });
});
