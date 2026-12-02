/*
  Warnings:

  - A unique constraint covering the columns `[receipt]` on the table `payment_refunds` will be added. If there are existing duplicate values, this will fail.
  - Added the required column `receipt` to the `payment_refunds` table without a default value. This is not possible if the table is not empty.

*/
-- AlterTable
ALTER TABLE "payment_refunds" ADD COLUMN     "receipt" TEXT NOT NULL;

-- CreateIndex
CREATE UNIQUE INDEX "payment_refunds_receipt_key" ON "payment_refunds"("receipt");
