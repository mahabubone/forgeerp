CREATE TABLE "exchange_rates" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"organization_id" uuid NOT NULL,
	"from_currency" text NOT NULL,
	"to_currency" text NOT NULL,
	"rate" numeric(18, 6) NOT NULL,
	"effective_date" timestamp with time zone NOT NULL,
	"status" text DEFAULT 'active' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "exchange_rates_status_check" CHECK ("exchange_rates"."status" in ('active', 'inactive'))
);
--> statement-breakpoint
ALTER TABLE "sales_invoices" ADD COLUMN "currency" text;--> statement-breakpoint
ALTER TABLE "sales_invoices" ADD COLUMN "base_total" numeric(18, 6) DEFAULT '0' NOT NULL;--> statement-breakpoint
ALTER TABLE "supplier_bills" ADD COLUMN "currency" text;--> statement-breakpoint
ALTER TABLE "supplier_bills" ADD COLUMN "base_total" numeric(18, 6) DEFAULT '0' NOT NULL;--> statement-breakpoint
ALTER TABLE "exchange_rates" ADD CONSTRAINT "exchange_rates_organization_id_organizations_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "exchange_rates_org_pair_unique" ON "exchange_rates" USING btree ("organization_id","from_currency","to_currency");