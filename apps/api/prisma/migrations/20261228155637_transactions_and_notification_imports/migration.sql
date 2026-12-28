-- CreateEnum
CREATE TYPE "TransactionType" AS ENUM ('INCOME', 'EXPENSE', 'TRANSFER');

-- CreateEnum
CREATE TYPE "TransactionSource" AS ENUM ('MANUAL', 'INSTANT_PHOTO', 'BANK_NOTIFICATION', 'GROUP_SPLIT', 'DEBT_LEND', 'DEBT_BORROW', 'DEBT_REPAYMENT');

-- CreateEnum
CREATE TYPE "NotificationImportStatus" AS ENUM ('PENDING', 'CONFIRMED', 'IGNORED');

-- CreateTable
CREATE TABLE "transactions" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "type" "TransactionType" NOT NULL,
    "amount_vnd" BIGINT NOT NULL,
    "title" VARCHAR(160) NOT NULL DEFAULT '',
    "note" TEXT,
    "occurred_at" TIMESTAMPTZ NOT NULL,
    "category_id" UUID,
    "account_id" UUID NOT NULL,
    "destination_account_id" UUID,
    "source" "TransactionSource" NOT NULL DEFAULT 'MANUAL',
    "exclude_from_ml" BOOLEAN NOT NULL DEFAULT false,
    "version" INTEGER NOT NULL DEFAULT 1,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deleted_at" TIMESTAMPTZ,

    CONSTRAINT "transactions_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "transactions_amount_vnd_check" CHECK ("amount_vnd" > 0)
);

-- CreateTable
CREATE TABLE "notification_imports" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "package_name" VARCHAR(120) NOT NULL,
    "raw_hash" CHAR(64) NOT NULL,
    "parsed_amount_vnd" BIGINT NOT NULL,
    "parsed_type" "CategoryType" NOT NULL,
    "parsed_merchant" VARCHAR(160),
    "occurred_at" TIMESTAMPTZ NOT NULL,
    "status" "NotificationImportStatus" NOT NULL DEFAULT 'PENDING',
    "transaction_id" UUID,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "notification_imports_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "notification_imports_parsed_amount_vnd_check" CHECK ("parsed_amount_vnd" > 0)
);

-- CreateIndex
CREATE INDEX "transactions_user_id_occurred_at_idx" ON "transactions"("user_id", "occurred_at" DESC);

-- CreateIndex
CREATE INDEX "transactions_user_id_category_id_occurred_at_idx" ON "transactions"("user_id", "category_id", "occurred_at");

-- CreateIndex
CREATE INDEX "transactions_user_id_updated_at_idx" ON "transactions"("user_id", "updated_at");

-- CreateIndex
CREATE INDEX "notification_imports_user_id_status_occurred_at_idx" ON "notification_imports"("user_id", "status", "occurred_at" DESC);

-- CreateIndex
CREATE UNIQUE INDEX "notification_imports_user_id_raw_hash_key" ON "notification_imports"("user_id", "raw_hash");

-- AddForeignKey
ALTER TABLE "transactions" ADD CONSTRAINT "transactions_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "transactions" ADD CONSTRAINT "transactions_category_id_fkey" FOREIGN KEY ("category_id") REFERENCES "categories"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "transactions" ADD CONSTRAINT "transactions_account_id_fkey" FOREIGN KEY ("account_id") REFERENCES "accounts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "transactions" ADD CONSTRAINT "transactions_destination_account_id_fkey" FOREIGN KEY ("destination_account_id") REFERENCES "accounts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notification_imports" ADD CONSTRAINT "notification_imports_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notification_imports" ADD CONSTRAINT "notification_imports_transaction_id_fkey" FOREIGN KEY ("transaction_id") REFERENCES "transactions"("id") ON DELETE SET NULL ON UPDATE CASCADE;
