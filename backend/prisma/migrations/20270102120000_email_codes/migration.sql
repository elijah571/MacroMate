-- One-time codes sent by email. One row per user and purpose.
CREATE TABLE "email_codes" (
    "user_id" UUID NOT NULL,
    "purpose" TEXT NOT NULL,
    "code_hash" TEXT,
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "expires_at" TIMESTAMPTZ(6) NOT NULL,
    "sent_at" TIMESTAMPTZ(6) NOT NULL,
    "window_started_at" TIMESTAMPTZ(6) NOT NULL,
    "window_count" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "email_codes_pkey" PRIMARY KEY ("user_id", "purpose"),
    CONSTRAINT "email_codes_purpose_check" CHECK ("purpose" IN ('verify_email', 'reset_password', 'change_password')),
    CONSTRAINT "email_codes_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION
);
