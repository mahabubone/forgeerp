import fs from 'node:fs';
import path from 'node:path';
import ts from 'typescript';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const webTypesPath = path.join(root, 'apps/web/src/api/types.ts');
const schemaPath = path.join(root, 'apps/api/src/db/schema.ts');

// Web interface -> Drizzle table variable. Only shared DTOs that mirror a table are checked.
const MAP: Record<string, string> = {
  Unit: 'units',
  UnitConversion: 'unitConversions',
  Category: 'categories',
  Product: 'products',
  Customer: 'customers',
  Supplier: 'suppliers',
  Warehouse: 'warehouses',
  WarehouseLocation: 'locations',
  StockBalance: 'stockBalances',
  StockMovement: 'stockMovements',
  Reservation: 'reservations',
  Requisition: 'purchaseRequisitions',
  PurchaseOrder: 'purchaseOrders',
  GoodsReceipt: 'goodsReceipts',
  GoodsIssue: 'goodsIssues',
  SupplierBill: 'supplierBills',
  Bom: 'boms',
  WorkOrder: 'workOrders',
  MaterialIssue: 'materialIssues',
  Quotation: 'quotations',
  SalesOrder: 'salesOrders',
  Delivery: 'deliveries',
  Account: 'accounts',
  AccountingPeriod: 'accountingPeriods',
  Journal: 'journals',
  SalesInvoice: 'salesInvoices',
  CustomerReceipt: 'customerReceipts',
  SupplierPayment: 'supplierPayments',
  Notification: 'notifications',
  AuditEntry: 'auditLogs',
  Role: 'roles',
};

// Fields intentionally added by API responses / UI, not stored on the table.
const COMPUTED: Record<string, string[]> = {
  Product: ['categoryName', 'baseUnitName'],
  StockBalance: ['available', 'incoming'],
  Requisition: ['lines'],
  PurchaseOrder: ['lines', 'receivables', 'receipts'],
  GoodsReceipt: ['lines'],
  GoodsIssue: ['lines'],
  SupplierBill: ['lines', 'variances'],
  Bom: ['components', 'activeRevision'],
  WorkOrder: ['lines', 'requirements', 'outputs', 'materialIssues', 'completedQuantity', 'remainingOutput'],
  MaterialIssue: ['lines'],
  Quotation: ['lines'],
  SalesOrder: ['lines', 'deliveries'],
  Delivery: ['lines'],
  Journal: ['lines'],
  SalesInvoice: ['lines'],
  CustomerReceipt: ['allocations'],
  SupplierPayment: ['allocations'],
};

function parse(file: string): ts.SourceFile {
  return ts.createSourceFile(file, fs.readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true);
}

function webInterfaces(source: ts.SourceFile): Map<string, Set<string>> {
  const result = new Map<string, Set<string>>();
  source.forEachChild((node) => {
    if (!ts.isInterfaceDeclaration(node)) return;
    const fields = new Set<string>();
    for (const member of node.members) {
      if (ts.isPropertySignature(member) && member.name && ts.isIdentifier(member.name)) {
        fields.add(member.name.text);
      }
    }
    result.set(node.name.text, fields);
  });
  return result;
}

function drizzleTables(source: ts.SourceFile): Map<string, Set<string>> {
  const result = new Map<string, Set<string>>();
  source.forEachChild((node) => {
    if (!ts.isVariableStatement(node)) return;
    for (const declaration of node.declarationList.declarations) {
      if (!ts.isIdentifier(declaration.name) || !declaration.initializer) continue;
      if (!ts.isCallExpression(declaration.initializer)) continue;
      const callee = declaration.initializer.expression;
      if (!ts.isIdentifier(callee) || callee.text !== 'pgTable') continue;
      const config = declaration.initializer.arguments[1];
      const columns = new Set<string>();
      if (config && ts.isObjectLiteralExpression(config)) {
        for (const property of config.properties) {
          if (ts.isPropertyAssignment(property) && ts.isIdentifier(property.name)) {
            columns.add(property.name.text);
          }
        }
      }
      result.set(declaration.name.text, columns);
    }
  });
  return result;
}

const web = webInterfaces(parse(webTypesPath));
const schema = drizzleTables(parse(schemaPath));
const errors: string[] = [];

for (const [webName, tableName] of Object.entries(MAP)) {
  const fields = web.get(webName);
  const columns = schema.get(tableName);
  if (!fields) {
    errors.push(`Web type ${webName} is missing from apps/web/src/api/types.ts`);
    continue;
  }
  if (!columns) {
    errors.push(`Drizzle table ${tableName} is missing from apps/api/src/db/schema.ts`);
    continue;
  }
  const allowed = new Set(COMPUTED[webName] ?? []);
  const drift = [...fields].filter((field) => !columns.has(field) && !allowed.has(field));
  if (drift.length > 0) {
    errors.push(`${webName} -> ${tableName}: fields not in schema or allowlist: ${drift.join(', ')}`);
  }
}

if (errors.length > 0) {
  console.error('API/web contract drift detected:');
  for (const error of errors) console.error(` - ${error}`);
  process.exit(1);
}
console.log(`Contract check passed: ${Object.keys(MAP).length} web types match Drizzle tables.`);
