/*
  Warnings:

  - A unique constraint covering the columns `[receipt]` on the table `payments` will be added. If there are existing duplicate values, this will fail.
  - Added the required column `receipt` to the `payments` table without a default value. This is not possible if the table is not empty.

*/
-- AlterTable
ALTER TABLE "payments" ADD COLUMN     "receipt" TEXT NOT NULL;

-- UpdateData
UPDATE "payments"
SET "receipt" = "id"::TEXT
WHERE "receipt" IS NULL;

-- AlterTable
ALTER TABLE "payments"
ALTER COLUMN "receipt" SET NOT NULL;

-- CreateIndex
CREATE UNIQUE INDEX "payments_receipt_key" ON "payments"("receipt");
