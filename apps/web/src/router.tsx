import {
  createRootRoute,
  createRoute,
  createRouter,
  Outlet,
} from '@tanstack/react-router';
import { AppShell } from './components/AppShell';
import { RequireAuth } from './components/RequireAuth';
import { LoginPage } from './features/auth/LoginPage';
import { ForgotPasswordPage } from './features/auth/ForgotPasswordPage';
import { ResetPasswordPage } from './features/auth/ResetPasswordPage';
import { VerifyEmailPage } from './features/auth/VerifyEmailPage';
import { SecurityPage } from './features/auth/SecurityPage';
import { EmailSettingsPage } from './features/settings/EmailSettingsPage';
import { CategoriesPage } from './features/catalog/CategoriesPage';
import { ProductDetailPage } from './features/catalog/ProductDetailPage';
import { ProductsPage, validateProductsSearch } from './features/catalog/ProductsPage';
import { UnitsPage } from './features/catalog/UnitsPage';
import { NewOrganizationPage } from './features/organizations/NewOrganizationPage';
import { OrganizationPage } from './features/organizations/OrganizationPage';
import { OverviewPage } from './features/overview/OverviewPage';
import { ProductStockDetailPage } from './features/inventory/ProductStockDetailPage';
import { ReservationsPage } from './features/inventory/ReservationsPage';
import { StockMovementsPage } from './features/inventory/StockMovementsPage';
import { StockOverviewPage } from './features/inventory/StockOverviewPage';
import { WarehousesPage } from './features/inventory/WarehousesPage';
import { BranchesPage } from './features/organizations/BranchesPage';
import { CustomersPage } from './features/partners/CustomersPage';
import { SuppliersPage } from './features/partners/SuppliersPage';
import { RolesPage } from './features/roles/RolesPage';
import { UsersPage } from './features/users/UsersPage';
import { RequisitionsPage } from './features/procurement/RequisitionsPage';
import { PurchaseOrdersPage } from './features/procurement/PurchaseOrdersPage';
import { GoodsReceiptsPage } from './features/procurement/GoodsReceiptsPage';
import { GoodsIssuesPage } from './features/procurement/GoodsIssuesPage';
import { SupplierBillsPage } from './features/procurement/SupplierBillsPage';
import { BomsPage } from './features/manufacturing/BomsPage';
import { WorkOrdersPage } from './features/manufacturing/WorkOrdersPage';
import { MaterialIssuesPage } from './features/manufacturing/MaterialIssuesPage';
import { ProductionOutputsPage } from './features/manufacturing/ProductionOutputsPage';
import { QuotationsPage } from './features/sales/QuotationsPage';
import { SalesOrdersPage } from './features/sales/SalesOrdersPage';
import { DeliveriesPage } from './features/sales/DeliveriesPage';
import { CustomerReturnsPage } from './features/sales/CustomerReturnsPage';
import { SupplierReturnsPage } from './features/procurement/SupplierReturnsPage';
import { AccountsPage } from './features/finance/AccountsPage';
import { JournalsPage } from './features/finance/JournalsPage';
import { FinanceDocumentsPage } from './features/finance/FinanceDocumentsPage';
import { ReportsPage } from './features/finance/ReportsPage';
import { PrintDocumentPage } from './features/print/PrintDocumentPage';
import { CashFlowPage } from './features/finance/CashFlowPage';
import { ReconciliationsPage } from './features/finance/ReconciliationsPage';
import { ExchangeRatesPage } from './features/finance/ExchangeRatesPage';
import { Customer360Page } from './features/crm/Customer360Page';
import { EmployeesPage } from './features/hrm/EmployeesPage';
import { FixedAssetsPage } from './features/assets/FixedAssetsPage';
import { ConsolidationPage } from './features/treasury/ConsolidationPage';
import { StatutoryFilingsPage } from './features/stat/StatutoryFilingsPage';
import { NotificationsPage } from './features/reporting/NotificationsPage';
import { AuditPage } from './features/reporting/AuditPage';
import { LandingPage } from './features/public/LandingPage';
import { useAuth } from './auth/AuthProvider';
import { Spinner } from '@forgerp/ui';
import { FeaturesPage } from './features/public/FeaturesPage';
import { ArchitecturePage } from './features/public/ArchitecturePage';
import { DemoPage } from './features/public/DemoPage';
import { IntegrationLabPage } from './features/integrations/IntegrationLabPage';

const rootRoute = createRootRoute({
  component: () => <Outlet />,
});

const loginRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/login',
  component: LoginPage,
});

const forgotPasswordRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/forgot-password',
  component: ForgotPasswordPage,
});

const resetPasswordRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/reset-password',
  component: ResetPasswordPage,
});

const verifyEmailRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/verify-email',
  component: VerifyEmailPage,
});

const authenticatedRoute = createRoute({
  getParentRoute: () => rootRoute,
  id: '_authenticated',
  component: () => (
    <RequireAuth>
      <AppShell>
        <Outlet />
      </AppShell>
    </RequireAuth>
  ),
});

const securityRoute = createRoute({
  getParentRoute: () => authenticatedRoute,
  path: '/settings/security',
  component: SecurityPage,
});

const emailSettingsRoute = createRoute({
  getParentRoute: () => authenticatedRoute,
  path: '/settings/email',
  component: EmailSettingsPage,
});

/** `/` shows the public landing page to anonymous visitors and the ERP overview once signed in. */
function HomeRoute() {
  const { isLoading, isAuthenticated } = useAuth();
  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center gap-2 text-sm text-muted-foreground">
        <Spinner label="Loading" /> Loading…
      </div>
    );
  }
  if (!isAuthenticated) return <LandingPage />;
  return (
    <RequireAuth>
      <AppShell>
        <OverviewPage />
      </AppShell>
    </RequireAuth>
  );
}

const indexRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/',
  component: HomeRoute,
});

const appRoute = createRoute({
  getParentRoute: () => authenticatedRoute,
  path: '/app',
  component: OverviewPage,
});

const featuresRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/features',
  component: FeaturesPage,
});

const architectureRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/architecture',
  component: ArchitecturePage,
});

const demoRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/demo',
  component: DemoPage,
});

const integrationsRoute = createRoute({
  getParentRoute: () => authenticatedRoute,
  path: '/integrations',
  component: IntegrationLabPage,
});

const productsRoute = createRoute({
  getParentRoute: () => authenticatedRoute,
  path: '/catalog/products',
  component: ProductsPage,
  validateSearch: validateProductsSearch,
});

const productDetailRoute = createRoute({
  getParentRoute: () => authenticatedRoute,
  path: '/catalog/products/$productId',
  component: ProductDetailPage,
});

const categoriesRoute = createRoute({
  getParentRoute: () => authenticatedRoute,
  path: '/catalog/categories',
  component: CategoriesPage,
});

const customersRoute = createRoute({
  getParentRoute: () => authenticatedRoute,
  path: '/partners/customers',
  component: CustomersPage,
});

const suppliersRoute = createRoute({
  getParentRoute: () => authenticatedRoute,
  path: '/partners/suppliers',
  component: SuppliersPage,
});

const unitsRoute = createRoute({
  getParentRoute: () => authenticatedRoute,
  path: '/settings/units',
  component: UnitsPage,
});

const warehousesRoute = createRoute({
  getParentRoute: () => authenticatedRoute,
  path: '/settings/warehouses',
  component: WarehousesPage,
});

const branchesRoute = createRoute({
  getParentRoute: () => authenticatedRoute,
  path: '/settings/branches',
  component: BranchesPage,
});

const stockRoute = createRoute({
  getParentRoute: () => authenticatedRoute,
  path: '/inventory/stock',
  component: StockOverviewPage,
});

const productStockRoute = createRoute({
  getParentRoute: () => authenticatedRoute,
  path: '/inventory/stock/products/$productId',
  component: ProductStockDetailPage,
});

const movementsRoute = createRoute({
  getParentRoute: () => authenticatedRoute,
  path: '/inventory/movements',
  component: StockMovementsPage,
});

const reservationsRoute = createRoute({
  getParentRoute: () => authenticatedRoute,
  path: '/inventory/reservations',
  component: ReservationsPage,
});

const organizationRoute = createRoute({
  getParentRoute: () => authenticatedRoute,
  path: '/settings/organization',
  component: OrganizationPage,
});

const newOrganizationRoute = createRoute({
  getParentRoute: () => authenticatedRoute,
  path: '/settings/organizations/new',
  component: NewOrganizationPage,
});

const usersRoute = createRoute({
  getParentRoute: () => authenticatedRoute,
  path: '/settings/users',
  component: UsersPage,
});

const requisitionsRoute = createRoute({
  getParentRoute: () => authenticatedRoute,
  path: '/procurement/requisitions',
  component: RequisitionsPage,
});

const purchaseOrdersRoute = createRoute({
  getParentRoute: () => authenticatedRoute,
  path: '/procurement/purchase-orders',
  component: PurchaseOrdersPage,
});

const goodsReceiptsRoute = createRoute({
  getParentRoute: () => authenticatedRoute,
  path: '/procurement/goods-receipts',
  component: GoodsReceiptsPage,
});

const goodsIssuesRoute = createRoute({
  getParentRoute: () => authenticatedRoute,
  path: '/procurement/goods-issues',
  component: GoodsIssuesPage,
});

const supplierBillsRoute = createRoute({
  getParentRoute: () => authenticatedRoute,
  path: '/procurement/supplier-bills',
  component: SupplierBillsPage,
});

const supplierReturnsRoute = createRoute({
  getParentRoute: () => authenticatedRoute,
  path: '/procurement/supplier-returns',
  component: SupplierReturnsPage,
});

const bomsRoute = createRoute({
  getParentRoute: () => authenticatedRoute,
  path: '/manufacturing/boms',
  component: BomsPage,
});

const workOrdersRoute = createRoute({
  getParentRoute: () => authenticatedRoute,
  path: '/manufacturing/work-orders',
  component: WorkOrdersPage,
});

const materialIssuesRoute = createRoute({
  getParentRoute: () => authenticatedRoute,
  path: '/manufacturing/material-issues',
  component: MaterialIssuesPage,
});

const productionOutputsRoute = createRoute({
  getParentRoute: () => authenticatedRoute,
  path: '/manufacturing/outputs',
  component: ProductionOutputsPage,
});

const quotationsRoute = createRoute({
  getParentRoute: () => authenticatedRoute,
  path: '/sales/quotations',
  component: QuotationsPage,
});

const salesOrdersRoute = createRoute({
  getParentRoute: () => authenticatedRoute,
  path: '/sales/orders',
  component: SalesOrdersPage,
});

const deliveriesRoute = createRoute({
  getParentRoute: () => authenticatedRoute,
  path: '/sales/deliveries',
  component: DeliveriesPage,
});

const customerReturnsRoute = createRoute({
  getParentRoute: () => authenticatedRoute,
  path: '/sales/returns',
  component: CustomerReturnsPage,
});

const financeAccountsRoute = createRoute({
  getParentRoute: () => authenticatedRoute,
  path: '/finance/accounts',
  component: AccountsPage,
});

const financeJournalsRoute = createRoute({
  getParentRoute: () => authenticatedRoute,
  path: '/finance/journals',
  component: JournalsPage,
});

const financeDocumentsRoute = createRoute({
  getParentRoute: () => authenticatedRoute,
  path: '/finance/documents',
  component: FinanceDocumentsPage,
});

const financeReportsRoute = createRoute({
  getParentRoute: () => authenticatedRoute,
  path: '/finance/reports',
  component: ReportsPage,
});

const financeCashFlowRoute = createRoute({
  getParentRoute: () => authenticatedRoute,
  path: '/finance/cash-flow',
  component: CashFlowPage,
});

const financeReconciliationsRoute = createRoute({
  getParentRoute: () => authenticatedRoute,
  path: '/finance/reconciliations',
  component: ReconciliationsPage,
});

const financeExchangeRatesRoute = createRoute({
  getParentRoute: () => authenticatedRoute,
  path: '/finance/exchange-rates',
  component: ExchangeRatesPage,
});

const crmCustomersRoute = createRoute({
  getParentRoute: () => authenticatedRoute,
  path: '/crm/customers',
  component: Customer360Page,
});

const hrmEmployeesRoute = createRoute({
  getParentRoute: () => authenticatedRoute,
  path: '/hrm/employees',
  component: EmployeesPage,
});

const assetsFixedAssetsRoute = createRoute({
  getParentRoute: () => authenticatedRoute,
  path: '/assets/fixed-assets',
  component: FixedAssetsPage,
});

const treasuryConsolidationRoute = createRoute({
  getParentRoute: () => authenticatedRoute,
  path: '/treasury/consolidation',
  component: ConsolidationPage,
});

const statutoryFilingsRoute = createRoute({
  getParentRoute: () => authenticatedRoute,
  path: '/compliance/statutory',
  component: StatutoryFilingsPage,
});

function PrintDocumentRoute() {
  const params = new URLSearchParams(window.location.search);
  return <PrintDocumentPage docType={params.get('docType') ?? ''} id={params.get('id') ?? ''} />;
}

const printDocumentRoute = createRoute({
  getParentRoute: () => authenticatedRoute,
  path: '/print',
  component: PrintDocumentRoute,
});

const notificationsRoute = createRoute({
  getParentRoute: () => authenticatedRoute,
  path: '/notifications',
  component: NotificationsPage,
});

const auditRoute = createRoute({
  getParentRoute: () => authenticatedRoute,
  path: '/audit',
  component: AuditPage,
});

const rolesRoute = createRoute({
  getParentRoute: () => authenticatedRoute,
  path: '/settings/roles',
  component: RolesPage,
});

const routeTree = rootRoute.addChildren([
  indexRoute,
  featuresRoute,
  architectureRoute,
  demoRoute,
  loginRoute,
  forgotPasswordRoute,
  resetPasswordRoute,
  verifyEmailRoute,
  authenticatedRoute.addChildren([
    appRoute,
    securityRoute,
    emailSettingsRoute,
    productsRoute,
    productDetailRoute,
    categoriesRoute,
    customersRoute,
    suppliersRoute,
    unitsRoute,
    warehousesRoute,
    branchesRoute,
    stockRoute,
    productStockRoute,
    movementsRoute,
    reservationsRoute,
    organizationRoute,
    newOrganizationRoute,
    usersRoute,
    rolesRoute,
    requisitionsRoute,
    purchaseOrdersRoute,
    goodsReceiptsRoute,
    goodsIssuesRoute,
    supplierBillsRoute,
    supplierReturnsRoute,
    bomsRoute,
    workOrdersRoute,
    materialIssuesRoute,
    productionOutputsRoute,
    quotationsRoute,
    salesOrdersRoute,
    deliveriesRoute,
    customerReturnsRoute,
    financeAccountsRoute,
    financeJournalsRoute,
    financeDocumentsRoute,
    financeReportsRoute,
    financeCashFlowRoute,
    financeReconciliationsRoute,
    financeExchangeRatesRoute,
    crmCustomersRoute,
    hrmEmployeesRoute,
    assetsFixedAssetsRoute,
    treasuryConsolidationRoute,
    statutoryFilingsRoute,
    printDocumentRoute,
    notificationsRoute,
    auditRoute,
    integrationsRoute,
  ]),
]);

export const router = createRouter({
  routeTree,
  defaultPreload: 'intent',
});

declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router;
  }
}
