-- AlterTable
ALTER TABLE "razorpay_webhook_events" ADD COLUMN     "amountPaise" INTEGER,
ADD COLUMN     "currency" TEXT,
ADD COLUMN     "gatewayOrderId" TEXT,
ADD COLUMN     "gatewayPaymentId" TEXT;

-- CreateIndex
CREATE INDEX "razorpay_webhook_events_gatewayPaymentId_idx" ON "razorpay_webhook_events"("gatewayPaymentId");
