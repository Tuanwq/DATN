CREATE TYPE "IncomeMode" AS ENUM ('MONTHLY', 'DAILY');

CREATE TYPE "ThemePreference" AS ENUM ('SYSTEM', 'LIGHT', 'DARK');

CREATE TABLE "user_profiles" (
    "user_id" UUID NOT NULL,
    "display_name" VARCHAR(100) NOT NULL DEFAULT '',
    "phone" VARCHAR(20),
    "income_mode" "IncomeMode" NOT NULL DEFAULT 'MONTHLY',
    "payday_of_month" SMALLINT NOT NULL DEFAULT 1,
    "daily_net_target_vnd" BIGINT,
    "default_account_id" UUID,
    "bank_bin" VARCHAR(16),
    "bank_account_no" VARCHAR(32),
    "bank_account_name" VARCHAR(120),
    "theme_preference" "ThemePreference" NOT NULL DEFAULT 'SYSTEM',
    "version" INTEGER NOT NULL DEFAULT 1,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "user_profiles_pkey" PRIMARY KEY ("user_id"),
    CONSTRAINT "user_profiles_payday_of_month_check" CHECK ("payday_of_month" >= 1 AND "payday_of_month" <= 31),
    CONSTRAINT "user_profiles_daily_net_target_vnd_check" CHECK ("daily_net_target_vnd" IS NULL OR "daily_net_target_vnd" >= 0)
);

ALTER TABLE "user_profiles" ADD CONSTRAINT "user_profiles_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
