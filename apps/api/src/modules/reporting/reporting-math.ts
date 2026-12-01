export function csvRow(values: readonly string[]): string {
  return values
    .map((value) => {
      const needsQuotes = value.includes(',') || value.includes('"') || value.includes('\n');
      return needsQuotes ? `"${value.replace(/"/g, '""')}"` : value;
    })
    .join(',');
}

const NOTIFICATION_LABELS: Record<string, string> = {
  approval_required: 'Approval required',
  low_stock: 'Low stock',
  material_shortage: 'Material shortage',
  invoice_due: 'Invoice due',
  document_reversed: 'Document reversed',
  document_posted: 'Document posted',
};

export function notificationTypeLabel(type: string): string {
  return NOTIFICATION_LABELS[type] ?? type.replace(/_/g, ' ').replace(/^./, (char) => char.toUpperCase());
}

export function unreadNotifications<T extends { readAt: Date | string | null | undefined }>(
  notifications: readonly T[],
): T[] {
  return notifications.filter((notification) => notification.readAt === null || notification.readAt === undefined);
}

export function auditSummarySanitize(summary: string): string {
  return summary.replace(/(?:password|token)=\S+/gi, '[redacted]');
}
