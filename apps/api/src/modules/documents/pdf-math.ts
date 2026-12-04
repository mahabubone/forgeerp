export interface PdfLine {
  label: string;
  value: string;
}

export function pdfFilename(type: string, number: string): string {
  const safeType = type.replace(/[^A-Za-z0-9-]/g, '-').toLowerCase();
  const safeNumber = number.replace(/[^A-Za-z0-9-]/g, '-');
  return `${safeType}-${safeNumber}.pdf`;
}

export function pdfSummary(lines: PdfLine[]): string {
  return lines.map((line) => `${line.label}: ${line.value}`).join('\n');
}