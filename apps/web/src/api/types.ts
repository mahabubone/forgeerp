export interface AuthenticatedUser {
  id: string;
  email: string;
  fullName: string;
  emailVerified: boolean;
}

export interface OrganizationSummary {
  id: string;
  name: string;
  businessIdentifier: string;
  status: string;
  /** Optional in list responses; settings forms omit the field when it is absent. */
  baseCurrency?: string;
  timezone?: string;
}

export interface Organization extends OrganizationSummary {
  baseCurrency: string;
  timezone: string;
}

export interface AuthMe {
  user: AuthenticatedUser;
  activeOrganizationId: string | null;
  organizations: OrganizationSummary[];
  permissions: string[];
}

export interface RoleSummary {
  id: string;
  name: string;
}

export interface Member {
  userId: string;
  email: string;
  fullName: string;
  status: string;
  roles: RoleSummary[];
  createdAt: string;
}

export interface Role {
  id: string;
  name: string;
  description: string | null;
  permissions: string[];
  status: string;
}

export interface Unit {
  id: string;
  code: string;
  name: string;
  description: string | null;
  status: string;
  createdAt: string;
}

/** Factors are transported as decimal strings, never JSON numbers. */
export interface UnitConversion {
  id: string;
  fromUnitId: string;
  toUnitId: string;
  factor: string;
  createdAt: string;
}

export interface Category {
  id: string;
  code: string;
  name: string;
  description: string | null;
  status: string;
  createdAt: string;
}

export interface Product {
  id: string;
  sku: string;
  name: string;
  description: string | null;
  productType: string;
  categoryId: string | null;
  baseUnitId: string;
  purchasePrice: string | null;
  salesPrice: string | null;
  currency: string;
  inventoryTracking: boolean;
  barcode: string | null;
  reorderPoint: string | null;
  purchaseUnitId: string | null;
  salesUnitId: string | null;
  status: string;
  createdAt: string;
  /** Display names are included by the detail endpoint where useful. */
  categoryName?: string;
  baseUnitName?: string;
}

export interface ProductTracking {
  inventoryTracking: boolean;
  barcode: string | null;
  reorderPoint: string | null;
  purchaseUnitId: string | null;
  salesUnitId: string | null;
}

export interface Contact {
  name: string;
  email?: string;
  phone?: string;
}

export interface Address {
  line1?: string;
  line2?: string;
  city?: string;
  state?: string;
  postalCode?: string;
  country?: string;
}

export interface BankDetails {
  bankName?: string;
  accountName?: string;
  accountNumber?: string;
  routingNumber?: string;
}

export interface Customer {
  id: string;
  code: string;
  name: string;
  status: string;
  contacts: Contact[];
  billingAddress: Address | null;
  shippingAddress: Address | null;
  paymentTerms: string | null;
  taxReference: string | null;
  /** Absent entirely without partner.credit.view. */
  creditLimit?: string | null;
  createdAt: string;
}

export interface Supplier {
  id: string;
  code: string;
  name: string;
  status: string;
  contacts: Contact[];
  address: Address | null;
  paymentTerms: string | null;
  leadTimeNotes: string | null;
  /** Absent entirely without bank.view. */
  bankDetails?: BankDetails | null;
  createdAt: string;
}

export interface Warehouse {
  id: string;
  code: string;
  name: string;
  address: string | null;
  notes: string | null;
  status: string;
  createdAt: string;
}

export interface WarehouseLocation {
  id: string;
  warehouseId: string;
  code: string;
  name: string;
  status: string;
  createdAt: string;
}

export interface StockBalance {
  id: string;
  productId: string;
  warehouseId: string;
  /** Decimal strings. Available is derived by the backend as on-hand minus reserved. */
  onHand: string;
  reserved: string;
  available: string;
  incoming: string;
  averageCost: string;
  updatedAt: string;
}

export interface StockMovement {
  id: string;
  productId: string;
  warehouseId: string;
  movementType: string;
  direction: string;
  quantity: string;
  unitCost: string | null;
  balanceAfter: string;
  movementDate: string;
  sourceType: string | null;
  sourceReference: string | null;
  createdAt: string;
}

export interface ProductStockDetail {
  balances: StockBalance[];
  movements: StockMovement[];
}

export interface Reconciliation {
  balanceId: string;
  stored: string;
  computed: string;
  difference: string;
}

export interface Reservation {
  id: string;
  productId: string;
  warehouseId: string;
  quantity: string;
  status: string;
  sourceType: string;
  sourceReference: string | null;
  requestId: string | null;
  createdAt: string;
  releasedAt: string | null;
  releaseReason: string | null;
}

export interface OkResponse {
  ok: true;
}

export type EntityStatus = 'active' | 'inactive';

/** Statuses come from the API as strings; keep presentation tolerant of casing. */
export function isActiveStatus(status: string | null | undefined): boolean {
  return typeof status === 'string' && status.toLowerCase() === 'active';
}

export function statusLabel(status: string | null | undefined): string {
  if (isActiveStatus(status)) return 'Active';
  if (typeof status === 'string' && status.toLowerCase() === 'inactive') return 'Inactive';
  return status || 'Unknown';
}

export interface RequisitionLine {
  id: string;
  productId: string;
  quantity: string;
  unitId: string;
  note: string | null;
}

export interface Requisition {
  id: string;
  number: string;
  warehouseId: string;
  neededDate: string | null;
  notes: string | null;
  status: string;
  purchaseOrderId: string | null;
  createdAt: string;
  lines?: RequisitionLine[];
}

export interface PurchaseOrderLine {
  id: string;
  productId: string;
  quantity: string;
  unitId: string;
  unitPrice: string;
  lineTotal: string;
  receivedQuantity: string;
  rejectedQuantity: string;
  remainingQuantity?: string;
}

export interface PurchaseOrder {
  id: string;
  number: string;
  supplierId: string;
  warehouseId: string;
  orderDate: string;
  expectedDate: string | null;
  currency: string;
  status: string;
  lines?: PurchaseOrderLine[];
  createdAt: string;
}

export interface GoodsReceiptLine {
  id: string;
  productId: string;
  purchaseOrderLineId: string | null;
  receivedQuantity: string;
  acceptedQuantity: string;
  rejectedQuantity: string;
  unitCost: string | null;
}

export interface GoodsReceipt {
  id: string;
  number: string;
  warehouseId: string;
  receiptDate: string;
  sourceType: string;
  purchaseOrderId: string | null;
  status: string;
  lines?: GoodsReceiptLine[];
  createdAt: string;
}

export interface GoodsIssueLine {
  id: string;
  productId: string;
  quantity: string;
  note: string | null;
}

export interface GoodsIssue {
  id: string;
  number: string;
  warehouseId: string;
  issueDate: string;
  purpose: string;
  sourceType: string;
  sourceReference: string | null;
  status: string;
  lines?: GoodsIssueLine[];
  createdAt: string;
}

export interface SupplierBillLine {
  id: string;
  productId: string;
  quantity: string;
  unitPrice: string;
  lineTotal: string;
  receiptLineId: string | null;
}

export interface SupplierBill {
  id: string;
  number: string;
  supplierId: string;
  purchaseOrderId: string | null;
  billDate: string;
  reference: string | null;
  status: string;
  acknowledgedVariance: boolean;
  total: string;
  lines?: SupplierBillLine[];
  createdAt: string;
}

export interface BillMatchingLine {
  billLineId: string;
  productId: string;
  billedQuantity: string;
  billedUnitPrice: string;
  receivedQuantity: string;
  orderedUnitPrice: string;
  quantityVariance: string;
  priceVariance: string;
  hasVariance: boolean;
}

export interface BillMatching {
  billId: string;
  hasVariance: boolean;
  lines: BillMatchingLine[];
}

export interface BomComponent {
  id: string;
  componentProductId: string;
  quantity: string;
  unitId: string;
  scrapPercent: string;
  note: string | null;
}

export interface Bom {
  id: string;
  productId: string;
  revision: string;
  status: string;
  effectiveDate: string | null;
  notes: string | null;
  createdAt: string;
  components?: BomComponent[];
}

export interface WorkOrderRequirement {
  id: string;
  componentProductId: string;
  unitId: string;
  quantity: string;
  issuedQuantity: string;
  consumedQuantity: string;
  scrapQuantity: string;
  scrapReason: string | null;
  available?: string;
  shortage?: string;
}

export interface ProductionOutput {
  id: string;
  workOrderId: string;
  quantity: string;
  outputWarehouseId: string;
  outputDate: string;
  reference: string | null;
  createdAt: string;
}

export interface WorkOrder {
  id: string;
  number: string;
  productId: string;
  bomId: string;
  plannedQuantity: string;
  status: string;
  sourceWarehouseId: string;
  outputWarehouseId: string;
  shortagesAcknowledged: boolean;
  createdAt: string;
  requirements?: WorkOrderRequirement[];
  outputs?: ProductionOutput[];
  completedQuantity?: string;
  remainingOutput?: string;
}

export interface MaterialIssue {
  id: string;
  number: string;
  workOrderId: string;
  warehouseId: string;
  issueDate: string;
  reference: string | null;
  status: string;
  createdAt: string;
}

export interface QuotationLine {
  id: string;
  productId: string;
  quantity: string;
  unitId: string;
  unitPrice: string;
  lineTotal: string;
}

export interface Quotation {
  id: string;
  number: string;
  customerId: string;
  warehouseId: string;
  quotationDate: string;
  validUntil: string | null;
  status: string;
  salesOrderId: string | null;
  createdAt: string;
  lines?: QuotationLine[];
}

export interface SalesOrderLine {
  id: string;
  productId: string;
  quantity: string;
  unitId: string;
  unitPrice: string;
  lineTotal: string;
  deliveredQuantity: string;
  remainingQuantity?: string;
}

export interface SalesOrder {
  id: string;
  number: string;
  customerId: string;
  warehouseId: string;
  orderDate: string;
  requestedDate: string | null;
  status: string;
  createdAt: string;
  lines?: SalesOrderLine[];
}

export interface DeliveryLine {
  id: string;
  salesOrderLineId: string;
  productId: string;
  quantity: string;
  unitId: string;
}

export interface Delivery {
  id: string;
  number: string;
  salesOrderId: string;
  warehouseId: string;
  deliveryDate: string;
  status: string;
  createdAt: string;
  lines?: DeliveryLine[];
}

export interface Account {
  id: string;
  code: string;
  name: string;
  accountType: string;
  parentId: string | null;
  cashBank: boolean;
  status: string;
}

export interface AccountingPeriod {
  id: string;
  code: string;
  startDate: string;
  endDate: string;
  status: string;
}

export interface JournalLine {
  id: string;
  accountId: string;
  debit: string;
  credit: string;
  memo: string | null;
}

export interface Journal {
  id: string;
  number: string;
  postingDate: string;
  description: string | null;
  status: string;
  sourceType: string | null;
  sourceId: string | null;
  reversalOfId: string | null;
  postedAt: string | null;
  lines?: JournalLine[];
}

export interface SalesInvoice {
  id: string;
  number: string;
  customerId: string;
  deliveryId: string | null;
  invoiceDate: string;
  dueDate: string | null;
  status: string;
  total: string;
  journalId: string | null;
}

export interface CustomerReceipt {
  id: string;
  number: string;
  customerId: string;
  receiptDate: string;
  amount: string;
  unallocatedAmount: string;
  status: string;
  journalId: string | null;
}

export interface SupplierPayment {
  id: string;
  number: string;
  supplierId: string;
  paymentDate: string;
  amount: string;
  unallocatedAmount: string;
  status: string;
  journalId: string | null;
}

export interface LedgerLine {
  journalId: string;
  journalNumber: string;
  postingDate: string;
  accountId: string;
  debit: string;
  credit: string;
  memo: string | null;
}

export interface TrialBalanceRow {
  accountId: string;
  debit: string;
  credit: string;
}

export interface ProfitAndLoss {
  revenue: string;
  expense: string;
  net: string;
}

export interface BalanceSheet {
  assets: string;
  liabilities: string;
  equity: string;
  currentResult: string;
  balanced: boolean;
}

export interface InventoryValuationLine {
  productId: string;
  sku: string;
  name: string;
  warehouseId: string;
  onHand: string;
  averageCost: string;
  value: string;
}

export interface InventoryValuation {
  asOf: string;
  basis?: 'current' | 'historical';
  lines: InventoryValuationLine[];
  total: string;
}

export interface Kpi {
  key: string;
  label: string;
  value: string;
  period: string;
  scope: string;
  link: string;
  empty: boolean;
}

export interface DashboardOverview {
  period: string;
  scope: string;
  kpis: Kpi[];
}

export interface Notification {
  id: string;
  type: string;
  title: string;
  message: string;
  entityType: string;
  entityId: string | null;
  readAt: string | null;
  createdAt: string;
}

export interface AuditEntry {
  id: string;
  organizationId: string;
  actorId: string | null;
  action: string;
  entityType: string;
  entityId: string | null;
  summary: string | null;
  createdAt: string;
}
