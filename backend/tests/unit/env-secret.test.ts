import { describe, it, expect } from 'vitest';
import { looksLikePlaceholder } from '../../src/config/env.js';

// Guards the production boot check that refuses an un-replaced JWT_SECRET. The
// check is fatal only in production; these tests cover the pure heuristic so it
// can evolve without standing up a whole environment.
describe('looksLikePlaceholder', () => {
  it('flags un-replaced placeholder secrets', () => {
    const placeholders = [
      'REPLACE_WITH_A_REAL_SECRET_0000000000000000',
      'change-me-change-me-change-me-aaaa',
      'your-secret-here-rotate-before-deploy',
      'PLACEHOLDER-PLACEHOLDER-PLACEHOLDER-1234',
      'example-jwt-secret-example-jwt-secret',
      'a-dummy-secret-value-for-now-123456789',
      'xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx',
      'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa',
      // The public values shipped in .env.example and docker-compose.yml.
      'local-dev-only-secret-change-before-deploy-0123456789',
      'local-docker-secret-change-me-at-least-32-chars',
    ];
    for (const secret of placeholders) {
      expect(looksLikePlaceholder(secret), secret).toBe(true);
    }
  });

  it('accepts real, high-entropy secrets', () => {
    const real = [
      '9f3b1c7e2a4d5f6081927384a5b6c7d8e9f0a1b2',
      'kZ2p9Qv7Lm4Rt8Wx1Yc6Nb3Df5Hg0Jk7Sp2Qr',
      'n7$Gq2!vB9^tW4&zR1#pK8*mC5@jH0%dF6',
    ];
    for (const secret of real) {
      expect(looksLikePlaceholder(secret), secret).toBe(false);
    }
  });
});
