CREATE TABLE "demo_sessions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"workspace_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"role_preset" text NOT NULL,
	"session_token_hash" text NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"revoked_at" timestamp with time zone,
	CONSTRAINT "demo_sessions_session_token_hash_unique" UNIQUE("session_token_hash")
);
--> statement-breakpoint
CREATE TABLE "demo_workspaces" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"organization_id" uuid NOT NULL,
	"status" text DEFAULT 'ACTIVE' NOT NULL,
	"created_ip_hash" text NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"cleaned_at" timestamp with time zone,
	CONSTRAINT "demo_workspaces_organization_id_unique" UNIQUE("organization_id"),
	CONSTRAINT "demo_workspaces_status_check" CHECK ("demo_workspaces"."status" in ('ACTIVE', 'EXPIRED', 'CLEANED'))
);
--> statement-breakpoint
CREATE TABLE "integration_events" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"organization_id" uuid NOT NULL,
	"event_id" text NOT NULL,
	"provider" text DEFAULT 'mock_payment' NOT NULL,
	"provider_reference" text NOT NULL,
	"event_type" text NOT NULL,
	"signature_valid" boolean DEFAULT false NOT NULL,
	"processing_status" text NOT NULL,
	"attempts" integer DEFAULT 0 NOT NULL,
	"payload" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"result" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"processed_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "integration_events_event_id_unique" UNIQUE("event_id"),
	CONSTRAINT "integration_events_status_check" CHECK ("integration_events"."processing_status" in ('ACCEPTED', 'DUPLICATE_IGNORED', 'REJECTED_INVALID_SIGNATURE', 'REJECTED_UNKNOWN_REFERENCE', 'REJECTED_STATE', 'REJECTED_MISMATCH'))
);
--> statement-breakpoint
CREATE TABLE "payment_requests" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"organization_id" uuid NOT NULL,
	"invoice_id" uuid NOT NULL,
	"amount" numeric(18, 6) NOT NULL,
	"currency" varchar(3) NOT NULL,
	"status" text DEFAULT 'PENDING' NOT NULL,
	"scenario" text DEFAULT 'success' NOT NULL,
	"provider_reference" text NOT NULL,
	"idempotency_key" text NOT NULL,
	"receipt_id" uuid,
	"journal_id" uuid,
	"meta" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"succeeded_at" timestamp with time zone,
	"failed_at" timestamp with time zone,
	CONSTRAINT "payment_requests_provider_reference_unique" UNIQUE("provider_reference"),
	CONSTRAINT "payment_requests_status_check" CHECK ("payment_requests"."status" in ('PENDING', 'AWAITING_CONFIRMATION', 'SUCCEEDED', 'FAILED', 'TIMED_OUT')),
	CONSTRAINT "payment_requests_scenario_check" CHECK ("payment_requests"."scenario" in ('success', 'pending', 'failure', 'timeout'))
);
--> statement-breakpoint
ALTER TABLE "demo_sessions" ADD CONSTRAINT "demo_sessions_workspace_id_demo_workspaces_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."demo_workspaces"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "demo_sessions" ADD CONSTRAINT "demo_sessions_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "demo_workspaces" ADD CONSTRAINT "demo_workspaces_organization_id_organizations_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "integration_events" ADD CONSTRAINT "integration_events_organization_id_organizations_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "payment_requests" ADD CONSTRAINT "payment_requests_organization_id_organizations_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "payment_requests" ADD CONSTRAINT "payment_requests_invoice_id_sales_invoices_id_fk" FOREIGN KEY ("invoice_id") REFERENCES "public"."sales_invoices"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "demo_sessions_workspace_idx" ON "demo_sessions" USING btree ("workspace_id");--> statement-breakpoint
CREATE INDEX "integration_events_org_created_idx" ON "integration_events" USING btree ("organization_id","created_at");--> statement-breakpoint
CREATE UNIQUE INDEX "payment_requests_org_idempotency_unique" ON "payment_requests" USING btree ("organization_id","idempotency_key");--> statement-breakpoint
CREATE INDEX "payment_requests_org_created_idx" ON "payment_requests" USING btree ("organization_id","created_at");
