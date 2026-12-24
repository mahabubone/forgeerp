-- Allow tenant-scoped teardown of disposable demo workspaces without leaving
-- dangling references or violating append-only audit history.
ALTER TABLE "journal_lines" DROP CONSTRAINT "journal_lines_account_id_accounts_id_fk";
ALTER TABLE "journal_lines" ADD CONSTRAINT "journal_lines_account_id_accounts_id_fk"
  FOREIGN KEY ("account_id") REFERENCES "public"."accounts"("id") ON DELETE cascade ON UPDATE no action;

ALTER TABLE "finance_settings" DROP CONSTRAINT "finance_settings_cash_account_id_accounts_id_fk";
ALTER TABLE "finance_settings" ADD CONSTRAINT "finance_settings_cash_account_id_accounts_id_fk"
  FOREIGN KEY ("cash_account_id") REFERENCES "public"."accounts"("id") ON DELETE set null ON UPDATE no action;
ALTER TABLE "finance_settings" DROP CONSTRAINT "finance_settings_ap_account_id_accounts_id_fk";
ALTER TABLE "finance_settings" ADD CONSTRAINT "finance_settings_ap_account_id_accounts_id_fk"
  FOREIGN KEY ("ap_account_id") REFERENCES "public"."accounts"("id") ON DELETE set null ON UPDATE no action;
ALTER TABLE "finance_settings" DROP CONSTRAINT "finance_settings_revenue_account_id_accounts_id_fk";
ALTER TABLE "finance_settings" ADD CONSTRAINT "finance_settings_revenue_account_id_accounts_id_fk"
  FOREIGN KEY ("revenue_account_id") REFERENCES "public"."accounts"("id") ON DELETE set null ON UPDATE no action;
ALTER TABLE "finance_settings" DROP CONSTRAINT "finance_settings_ar_account_id_accounts_id_fk";
ALTER TABLE "finance_settings" ADD CONSTRAINT "finance_settings_ar_account_id_accounts_id_fk"
  FOREIGN KEY ("ar_account_id") REFERENCES "public"."accounts"("id") ON DELETE set null ON UPDATE no action;
ALTER TABLE "finance_settings" DROP CONSTRAINT "finance_settings_tax_account_id_accounts_id_fk";
ALTER TABLE "finance_settings" ADD CONSTRAINT "finance_settings_tax_account_id_accounts_id_fk"
  FOREIGN KEY ("tax_account_id") REFERENCES "public"."accounts"("id") ON DELETE set null ON UPDATE no action;
ALTER TABLE "finance_settings" DROP CONSTRAINT "finance_settings_expense_account_id_accounts_id_fk";
ALTER TABLE "finance_settings" ADD CONSTRAINT "finance_settings_expense_account_id_accounts_id_fk"
  FOREIGN KEY ("expense_account_id") REFERENCES "public"."accounts"("id") ON DELETE set null ON UPDATE no action;
ALTER TABLE "finance_settings" DROP CONSTRAINT "finance_settings_inventory_account_id_accounts_id_fk";
ALTER TABLE "finance_settings" ADD CONSTRAINT "finance_settings_inventory_account_id_accounts_id_fk"
  FOREIGN KEY ("inventory_account_id") REFERENCES "public"."accounts"("id") ON DELETE set null ON UPDATE no action;

ALTER TABLE "customer_receipts" DROP CONSTRAINT "customer_receipts_cash_account_id_accounts_id_fk";
ALTER TABLE "customer_receipts" ADD CONSTRAINT "customer_receipts_cash_account_id_accounts_id_fk"
  FOREIGN KEY ("cash_account_id") REFERENCES "public"."accounts"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "supplier_payments" DROP CONSTRAINT "supplier_payments_cash_account_id_accounts_id_fk";
ALTER TABLE "supplier_payments" ADD CONSTRAINT "supplier_payments_cash_account_id_accounts_id_fk"
  FOREIGN KEY ("cash_account_id") REFERENCES "public"."accounts"("id") ON DELETE cascade ON UPDATE no action;

ALTER TABLE "customer_receipts" DROP CONSTRAINT "customer_receipts_journal_id_journals_id_fk";
ALTER TABLE "customer_receipts" ADD CONSTRAINT "customer_receipts_journal_id_journals_id_fk"
  FOREIGN KEY ("journal_id") REFERENCES "public"."journals"("id") ON DELETE set null ON UPDATE no action;
ALTER TABLE "sales_invoices" DROP CONSTRAINT "sales_invoices_journal_id_journals_id_fk";
ALTER TABLE "sales_invoices" ADD CONSTRAINT "sales_invoices_journal_id_journals_id_fk"
  FOREIGN KEY ("journal_id") REFERENCES "public"."journals"("id") ON DELETE set null ON UPDATE no action;
ALTER TABLE "supplier_payments" DROP CONSTRAINT "supplier_payments_journal_id_journals_id_fk";
ALTER TABLE "supplier_payments" ADD CONSTRAINT "supplier_payments_journal_id_journals_id_fk"
  FOREIGN KEY ("journal_id") REFERENCES "public"."journals"("id") ON DELETE set null ON UPDATE no action;
ALTER TABLE "credit_notes" DROP CONSTRAINT "credit_notes_journal_id_journals_id_fk";
ALTER TABLE "credit_notes" ADD CONSTRAINT "credit_notes_journal_id_journals_id_fk"
  FOREIGN KEY ("journal_id") REFERENCES "public"."journals"("id") ON DELETE set null ON UPDATE no action;
ALTER TABLE "bank_reconciliation_lines" DROP CONSTRAINT "bank_reconciliation_lines_journal_id_journals_id_fk";
ALTER TABLE "bank_reconciliation_lines" ADD CONSTRAINT "bank_reconciliation_lines_journal_id_journals_id_fk"
  FOREIGN KEY ("journal_id") REFERENCES "public"."journals"("id") ON DELETE set null ON UPDATE no action;
ALTER TABLE "journals" DROP CONSTRAINT "journals_reversal_of_id_journals_id_fk";
ALTER TABLE "journals" ADD CONSTRAINT "journals_reversal_of_id_journals_id_fk"
  FOREIGN KEY ("reversal_of_id") REFERENCES "public"."journals"("id") ON DELETE set null ON UPDATE no action;

ALTER TABLE "accounts" DROP CONSTRAINT "accounts_parent_id_accounts_id_fk";
ALTER TABLE "accounts" ADD CONSTRAINT "accounts_parent_id_accounts_id_fk"
  FOREIGN KEY ("parent_id") REFERENCES "public"."accounts"("id") ON DELETE set null ON UPDATE no action;
ALTER TABLE "sessions" DROP CONSTRAINT "sessions_active_organization_id_organizations_id_fk";
ALTER TABLE "sessions" ADD CONSTRAINT "sessions_active_organization_id_organizations_id_fk"
  FOREIGN KEY ("active_organization_id") REFERENCES "public"."organizations"("id") ON DELETE set null ON UPDATE no action;
