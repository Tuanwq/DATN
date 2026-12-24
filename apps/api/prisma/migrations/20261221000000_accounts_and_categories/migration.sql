CREATE TYPE "AccountType" AS ENUM ('CASH', 'BANK', 'E_WALLET', 'SAVINGS');

CREATE TYPE "CategoryType" AS ENUM ('INCOME', 'EXPENSE');

CREATE TABLE "accounts" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "name" VARCHAR(80) NOT NULL,
    "type" "AccountType" NOT NULL,
    "reference" VARCHAR(64),
    "initial_balance_vnd" BIGINT NOT NULL DEFAULT 0,
    "current_balance_vnd" BIGINT NOT NULL DEFAULT 0,
    "is_archived" BOOLEAN NOT NULL DEFAULT false,
    "version" INTEGER NOT NULL DEFAULT 1,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deleted_at" TIMESTAMPTZ,

    CONSTRAINT "accounts_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "accounts_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE "categories" (
    "id" UUID NOT NULL,
    "user_id" UUID,
    "code" VARCHAR(40) NOT NULL,
    "name" VARCHAR(80) NOT NULL,
    "type" "CategoryType" NOT NULL,
    "icon" VARCHAR(40) NOT NULL,
    "color" VARCHAR(16) NOT NULL,
    "is_system" BOOLEAN NOT NULL DEFAULT false,
    "sort_order" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "categories_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "categories_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

ALTER TABLE "user_profiles"
    ADD CONSTRAINT "user_profiles_default_account_id_fkey"
    FOREIGN KEY ("default_account_id") REFERENCES "accounts"("id")
    ON DELETE SET NULL ON UPDATE CASCADE;

CREATE INDEX "accounts_user_id_deleted_at_idx" ON "accounts"("user_id", "deleted_at");

CREATE INDEX "categories_user_id_sort_order_idx" ON "categories"("user_id", "sort_order");

CREATE UNIQUE INDEX "categories_system_code_uidx" ON "categories"("code") WHERE "user_id" IS NULL;

CREATE UNIQUE INDEX "categories_user_code_uidx" ON "categories"("user_id", "code") WHERE "user_id" IS NOT NULL;
