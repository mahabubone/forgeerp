CREATE TABLE "sms_deliveries" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"organization_id" uuid NOT NULL,
	"provider" text DEFAULT 'none' NOT NULL,
	"invoice_id" uuid,
	"payment_request_id" uuid,
	"recipient" text NOT NULL,
	"template" text NOT NULL,
	"message" text NOT NULL,
	"status" text DEFAULT 'PENDING' NOT NULL,
	"provider_reference" text,
	"idempotency_key" text NOT NULL,
	"attempts" integer DEFAULT 0 NOT NULL,
	"last_error" text,
	"response_meta" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "sms_deliveries_status_check" CHECK ("sms_deliveries"."status" in ('PENDING', 'SENT', 'FAILED', 'SKIPPED'))
);
--> statement-breakpoint
ALTER TABLE "payment_requests" DROP CONSTRAINT "payment_requests_scenario_check";--> statement-breakpoint
ALTER TABLE "payment_requests" ADD COLUMN "provider" text DEFAULT 'mock_payment' NOT NULL;--> statement-breakpoint
ALTER TABLE "payment_requests" ADD COLUMN "provider_trx_id" text;--> statement-breakpoint
ALTER TABLE "payment_requests" ADD COLUMN "checkout_url" text;--> statement-breakpoint
ALTER TABLE "payment_requests" ADD COLUMN "callback_token_hash" text;--> statement-breakpoint
ALTER TABLE "payment_requests" ADD COLUMN "created_by" uuid;--> statement-breakpoint
ALTER TABLE "sms_deliveries" ADD CONSTRAINT "sms_deliveries_organization_id_organizations_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sms_deliveries" ADD CONSTRAINT "sms_deliveries_invoice_id_sales_invoices_id_fk" FOREIGN KEY ("invoice_id") REFERENCES "public"."sales_invoices"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sms_deliveries" ADD CONSTRAINT "sms_deliveries_payment_request_id_payment_requests_id_fk" FOREIGN KEY ("payment_request_id") REFERENCES "public"."payment_requests"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "sms_deliveries_org_idempotency_unique" ON "sms_deliveries" USING btree ("organization_id","idempotency_key");--> statement-breakpoint
CREATE INDEX "sms_deliveries_org_created_idx" ON "sms_deliveries" USING btree ("organization_id","created_at");--> statement-breakpoint
ALTER TABLE "payment_requests" ADD CONSTRAINT "payment_requests_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "payment_requests_callback_token_idx" ON "payment_requests" USING btree ("callback_token_hash");--> statement-breakpoint
ALTER TABLE "payment_requests" ADD CONSTRAINT "payment_requests_provider_check" CHECK ("payment_requests"."provider" in ('mock_payment', 'paystation_sim'));--> statement-breakpoint
ALTER TABLE "payment_requests" ADD CONSTRAINT "payment_requests_scenario_check" CHECK ("payment_requests"."scenario" in ('success', 'pending', 'failure', 'timeout', 'hosted'));