-- AlterEnum
ALTER TYPE "PaymentAttemptStatus" ADD VALUE 'CREATING';

DROP INDEX IF EXISTS "payments_one_active_attempt_per_order";

CREATE UNIQUE INDEX "payments_one_active_attempt_per_order"
ON "payments" ("orderId")
WHERE "status" IN ('CREATING', 'CREATED', 'AUTHORIZED');
