import { describe, expect, it } from 'vitest';
import { directUrl } from '../../src/migrate.js';

describe('directUrl', () => {
  it('drops the pooler from a Neon address and keeps the rest', () => {
    expect(directUrl('postgresql://u:p%40ss@ep-a-1-pooler.c-11.us-east-2.aws.neon.tech/neondb?sslmode=require&channel_binding=require'))
      .toBe('postgresql://u:p%40ss@ep-a-1.c-11.us-east-2.aws.neon.tech/neondb?sslmode=require&channel_binding=require');
  });
  it('leaves other addresses alone', () => {
    for (const url of ['postgresql://u:p@ep-a-1.c-11.us-east-2.aws.neon.tech/neondb?sslmode=require', 'postgresql://macro:pw@postgres:5432/macromate', 'postgresql://u:p@my-pooler.example.com/db']) {
      expect(directUrl(url)).toBe(url);
    }
  });
});
