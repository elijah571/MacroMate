-- When a token was replaced by a refresh (not by a logout). Lets a client that
-- lost the reply retry for a few seconds without looking like a token thief.
ALTER TABLE "refresh_tokens" ADD COLUMN "rotated_at" TIMESTAMPTZ(6);
