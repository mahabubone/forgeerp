const MONEY_KPIS = new Set([
  'sales_value',
  'purchase_value',
  'receivables',
  'payables',
  'inventory_valuation',
]);

export function formatKpiValue(
  kpi: { key: string; value: string },
  currency = 'BDT',
): string {
  return MONEY_KPIS.has(kpi.key) ? `${kpi.value} ${currency}` : kpi.value;
}

const NOTIFICATION_LABELS: Record<string, string> = {
  approval_required: 'Approval required',
  low_stock: 'Low stock',
  material_shortage: 'Material shortage',
  invoice_due: 'Invoice due',
  document_reversed: 'Document reversed',
  document_posted: 'Document posted',
};

export function notificationLabel(type: string): string {
  return NOTIFICATION_LABELS[type] ?? type.replace(/_/g, ' ').replace(/^./, (char) => char.toUpperCase());
}

export function reportFilename(title: string): string {
  return `${title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}.csv`;
}

export function kpiScopeLabel(scope: string, organizationName?: string): string {
  if (/^organization [0-9a-f-]{36}$/i.test(scope)) {
    return organizationName ?? 'Current organization';
  }
  return scope;
}
