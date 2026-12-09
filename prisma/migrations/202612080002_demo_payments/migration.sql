CREATE TYPE "PaymentMethod" AS ENUM ('CASH', 'QRIS', 'VIRTUAL_ACCOUNT', 'EWALLET');

ALTER TABLE "Order"
  ADD COLUMN "paymentMethod" "PaymentMethod" NOT NULL DEFAULT 'CASH',
  ADD COLUMN "paymentSimulatedAt" TIMESTAMP(3),
  ADD CONSTRAINT "Order_cash_has_no_simulated_payment"
    CHECK ("paymentMethod" <> 'CASH' OR "paymentSimulatedAt" IS NULL),
  ADD CONSTRAINT "Order_processing_requires_payment"
    CHECK ("paymentMethod" = 'CASH' OR "paymentSimulatedAt" IS NOT NULL OR "status" IN ('PENDING', 'CANCELLED'));
