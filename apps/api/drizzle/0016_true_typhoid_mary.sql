ALTER TABLE "customer_receipts" ADD COLUMN "currency" text DEFAULT 'BDT' NOT NULL;--> statement-breakpoint
ALTER TABLE "customer_receipts" ADD COLUMN "base_amount" numeric(18, 6) DEFAULT '0' NOT NULL;--> statement-breakpoint
ALTER TABLE "supplier_payments" ADD COLUMN "currency" text DEFAULT 'BDT' NOT NULL;--> statement-breakpoint
ALTER TABLE "supplier_payments" ADD COLUMN "base_amount" numeric(18, 6) DEFAULT '0' NOT NULL;