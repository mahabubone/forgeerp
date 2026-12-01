export interface ParsedStatementLine {
  lineDate: string;
  description: string;
  amount: string;
}

export interface StatementParseResult {
  rows: ParsedStatementLine[];
  errors: string[];
}

const AMOUNT = /^-?\d+(\.\d{1,6})?$/;

function isHeader(cells: string[]): boolean {
  const joined = cells.join(' ').toLowerCase();
  return joined.includes('amount') || joined.includes('date') || joined.includes('description');
}

export function parseStatementCsv(text: string): StatementParseResult {
  const rows: ParsedStatementLine[] = [];
  const errors: string[] = [];
  const lines = text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0);

  lines.forEach((line, index) => {
    const cells = line.split(',').map((cell) => cell.trim());
    if (cells.length < 3) {
      errors.push(`Line ${index + 1}: expected date,description,amount`);
      return;
    }
    if (index === 0 && isHeader(cells)) return;

    const [lineDate, description, amount] = cells;
    if (!lineDate || Number.isNaN(Date.parse(lineDate))) {
      errors.push(`Line ${index + 1}: invalid date`);
      return;
    }
    if (!description) {
      errors.push(`Line ${index + 1}: empty description`);
      return;
    }
    if (!AMOUNT.test(amount)) {
      errors.push(`Line ${index + 1}: invalid amount`);
      return;
    }
    rows.push({ lineDate, description, amount });
  });

  return { rows, errors };
}

export function statementLineKey(line: ParsedStatementLine): string {
  const [whole, fraction = ''] = line.amount.split('.');
  const amount = `${whole}.${(fraction + '000000').slice(0, 6)}`;
  return `${line.lineDate}|${line.description.trim()}|${amount}`;
}