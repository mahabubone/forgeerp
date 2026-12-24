import { Badge, Button, cn, Select } from '@forgerp/ui';
import {
  Boxes,
  Building2,
  ChevronDown,
  ClipboardList,
  History,
  LayoutDashboard,
  LogOut,
  Menu,
  Package,
  PackageCheck,
  PackageMinus,
  PlusCircle,
  ReceiptText,
  Ruler,
  ShoppingCart,
  FileText,
  Factory,
  PackagePlus,
  ShieldCheck,
  Tags,
  Truck,
  Users,
  Wallet,
  BookOpen,
  BarChart3,
  Bell,
  ScrollText,
  Warehouse,
  ArrowLeftRight,
  PlugZap,
  type LucideIcon,
} from 'lucide-react';
import { useEffect, useState, type ChangeEvent, type ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link, useNavigate, useRouterState } from '@tanstack/react-router';
import { api, getErrorMessage } from '../api/client';
import { isActiveStatus, statusLabel } from '../api/types';
import { useAuth } from '../auth/AuthProvider';
import { filterByPermission, PERMISSION } from '../auth/permissions';
import type { AppRoutePath } from '../routes';

interface NavItem {
  label: string;
  to: AppRoutePath;
  icon: LucideIcon;
  permission?: string | readonly string[];
}

interface NavGroup {
  label?: string;
  items: NavItem[];
}

const NAV_GROUPS: NavGroup[] = [
  {
    items: [{ label: 'Overview', to: '/', icon: LayoutDashboard }],
  },
  {
    label: 'Catalog',
    items: [
      {
        label: 'Products',
        to: '/catalog/products',
        icon: Package,
        permission: [PERMISSION.productView, PERMISSION.productManage],
      },
      {
        label: 'Categories',
        to: '/catalog/categories',
        icon: Tags,
        permission: [PERMISSION.productView, PERMISSION.productManage],
      },
    ],
  },
  {
    label: 'Business Partners',
    items: [
      {
        label: 'Customers',
        to: '/partners/customers',
        icon: Users,
        permission: [PERMISSION.partnerView, PERMISSION.partnerManage],
      },
      {
        label: 'Suppliers',
        to: '/partners/suppliers',
        icon: Truck,
        permission: [PERMISSION.partnerView, PERMISSION.partnerManage],
      },
    ],
  },
  {
    label: 'Inventory',
    items: [
      {
        label: 'Stock Overview',
        to: '/inventory/stock',
        icon: Boxes,
        permission: PERMISSION.inventoryView,
      },
      {
        label: 'Stock Movements',
        to: '/inventory/movements',
        icon: History,
        permission: PERMISSION.inventoryView,
      },
      {
        label: 'Reservations',
        to: '/inventory/reservations',
        icon: ClipboardList,
        permission: PERMISSION.inventoryView,
      },
    ],
  },
  {
    label: 'Procurement',
    items: [
      {
        label: 'Requisitions',
        to: '/procurement/requisitions',
        icon: FileText,
        permission: PERMISSION.procurementView,
      },
      {
        label: 'Purchase Orders',
        to: '/procurement/purchase-orders',
        icon: ShoppingCart,
        permission: PERMISSION.procurementView,
      },
      {
        label: 'Goods Receipts',
        to: '/procurement/goods-receipts',
        icon: PackageCheck,
        permission: PERMISSION.inventoryView,
      },
      {
        label: 'Goods Issues',
        to: '/procurement/goods-issues',
        icon: PackageMinus,
        permission: PERMISSION.inventoryView,
      },
      {
        label: 'Supplier Bills',
        to: '/procurement/supplier-bills',
        icon: ReceiptText,
        permission: PERMISSION.procurementView,
      },
      {
        label: 'Supplier Returns',
        to: '/procurement/supplier-returns',
        icon: PackageMinus,
        permission: PERMISSION.procurementView,
      },
    ],
  },
  {
    label: 'Sales',
    items: [
      {
        label: 'Quotations',
        to: '/sales/quotations',
        icon: FileText,
        permission: PERMISSION.salesView,
      },
      {
        label: 'Sales Orders',
        to: '/sales/orders',
        icon: ShoppingCart,
        permission: PERMISSION.salesView,
      },
      {
        label: 'Deliveries',
        to: '/sales/deliveries',
        icon: PackageCheck,
        permission: PERMISSION.salesView,
      },
      {
        label: 'Customer Returns',
        to: '/sales/returns',
        icon: PackageMinus,
        permission: PERMISSION.salesView,
      },
    ],
  },
  {
    label: 'Manufacturing',
    items: [
      {
        label: 'Bills of Materials',
        to: '/manufacturing/boms',
        icon: FileText,
        permission: PERMISSION.productionView,
      },
      {
        label: 'Work Orders',
        to: '/manufacturing/work-orders',
        icon: Factory,
        permission: PERMISSION.productionView,
      },
      {
        label: 'Material Issues',
        to: '/manufacturing/material-issues',
        icon: PackageMinus,
        permission: PERMISSION.productionView,
      },
      {
        label: 'Production Outputs',
        to: '/manufacturing/outputs',
        icon: PackagePlus,
        permission: PERMISSION.productionView,
      },
    ],
  },
  {
    label: 'Finance',
    items: [
      {
        label: 'Chart of Accounts',
        to: '/finance/accounts',
        icon: Wallet,
        permission: PERMISSION.financeView,
      },
      {
        label: 'Journals',
        to: '/finance/journals',
        icon: BookOpen,
        permission: PERMISSION.financeView,
      },
      {
        label: 'Invoices & Payments',
        to: '/finance/documents',
        icon: ReceiptText,
        permission: PERMISSION.financeView,
      },
      {
        label: 'Reports',
        to: '/finance/reports',
        icon: BarChart3,
        permission: PERMISSION.financeView,
      },
      {
        label: 'Cash Flow',
        to: '/finance/cash-flow',
        icon: BarChart3,
        permission: PERMISSION.financeView,
      },
      {
        label: 'Reconciliations',
        to: '/finance/reconciliations',
        icon: BookOpen,
        permission: PERMISSION.financeView,
      },
      {
        label: 'Exchange Rates',
        to: '/finance/exchange-rates',
        icon: ArrowLeftRight,
        permission: PERMISSION.financeView,
      },
    ],
  },
  {
    label: 'CRM',
    items: [
      {
        label: 'Customer 360',
        to: '/crm/customers',
        icon: Users,
        permission: ['crm.view', 'crm.manage'],
      },
    ],
  },
  {
    label: 'HRM',
    items: [
      {
        label: 'Employees',
        to: '/hrm/employees',
        icon: ClipboardList,
        permission: ['hrm.view', 'hrm.manage'],
      },
    ],
  },
  {
    label: 'Assets',
    items: [
      {
        label: 'Fixed Assets',
        to: '/assets/fixed-assets',
        icon: Package,
        permission: ['assets.view', 'assets.manage'],
      },
    ],
  },
  {
    label: 'Treasury',
    items: [
      {
        label: 'Consolidation',
        to: '/treasury/consolidation',
        icon: Boxes,
        permission: ['consol.view', 'consol.manage'],
      },
    ],
  },
  {
    label: 'Compliance',
    items: [
      {
        label: 'Statutory Drafts',
        to: '/compliance/statutory',
        icon: ScrollText,
        permission: ['stat.view', 'stat.manage'],
      },
    ],
  },
  {
    label: 'System',
    items: [
      {
        label: 'Notifications',
        to: '/notifications',
        icon: Bell,
      },
      {
        label: 'Audit History',
        to: '/audit',
        icon: ScrollText,
        permission: PERMISSION.auditView,
      },
      {
        label: 'Integration Lab',
        to: '/integrations',
        icon: PlugZap,
        permission: PERMISSION.financeView,
      },
    ],
  },
  {
    label: 'Settings',
    items: [
      {
        label: 'Organization',
        to: '/settings/organization',
        icon: Building2,
        permission: ['org.view', 'org.manage'],
      },
      {
        label: 'Users',
        to: '/settings/users',
        icon: Users,
        permission: ['user.view', 'user.manage'],
      },
      {
        label: 'Roles',
        to: '/settings/roles',
        icon: ShieldCheck,
        permission: ['role.view', 'role.manage'],
      },
      {
        label: 'New organization',
        to: '/settings/organizations/new',
        icon: PlusCircle,
        permission: 'org.manage',
      },
      {
        label: 'Units of Measure',
        to: '/settings/units',
        icon: Ruler,
        permission: [PERMISSION.productView, PERMISSION.productManage],
      },
      {
        label: 'Warehouses and Locations',
        to: '/settings/warehouses',
        icon: Warehouse,
        permission: PERMISSION.inventoryView,
      },
      {
        label: 'Branches',
        to: '/settings/branches',
        icon: Building2,
        permission: ['org.view', 'org.manage'],
      },
      {
        label: 'Security',
        to: '/settings/security',
        icon: ShieldCheck,
      },
      {
        label: 'Email Settings',
        to: '/settings/email',
        icon: ReceiptText,
        permission: ['org.view', 'org.manage'],
      },
    ],
  },
];

function SidebarContent({
  pathname,
  onNavigate,
}: {
  pathname: string;
  onNavigate: () => void;
}) {
  const { permissions, me } = useAuth();
  const activeOrg = me?.organizations.find(
    (organization) => organization.id === me.activeOrganizationId,
  );
  const unreadCount = useQuery({
    queryKey: ['reporting', 'notifications', 'unread-count'],
    queryFn: () => api.get<number>('/notifications/unread-count'),
    enabled: Boolean(me),
    refetchInterval: 60000,
  });
  const unread = unreadCount.data ?? 0;

  return (
    <>
      <div className="flex h-14 items-center gap-2 border-b px-5">
        <span className="flex h-7 w-7 items-center justify-center rounded bg-primary text-xs font-bold text-primary-foreground">
          F
        </span>
        <span className="text-base font-semibold tracking-tight">ForgeERP</span>
      </div>

      <nav aria-label="Main navigation" className="flex-1 space-y-5 overflow-y-auto px-3 py-4">
        {NAV_GROUPS.map((group, groupIndex) => {
          const items = filterByPermission(group.items, permissions);
          if (items.length === 0) return null;
          return (
            <div key={group.label ?? `group-${groupIndex}`}>
              {group.label ? (
                <p className="mb-1 px-2 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  {group.label}
                </p>
              ) : null}
              <ul className="space-y-0.5">
                {items.map((item) => {
                  const isActive =
                    item.to === '/'
                      ? pathname === '/'
                      : pathname === item.to || pathname.startsWith(`${item.to}/`);
                  const Icon = item.icon;
                  return (
                    <li key={item.to}>
                      <Link
                        to={item.to}
                        onClick={onNavigate}
                        aria-current={isActive ? 'page' : undefined}
                        className={cn(
                          'flex items-center gap-2 rounded-md px-2 py-2 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                          isActive
                            ? 'bg-primary/10 font-medium text-primary'
                            : 'text-foreground/80 hover:bg-muted hover:text-foreground',
                        )}
                      >
                        <Icon aria-hidden="true" className="h-4 w-4 shrink-0" />
                        <span className="flex-1">{item.label}</span>
                        {item.to === '/notifications' && unread > 0 ? (
                          <span
                            aria-label={`${unread} unread notifications`}
                            className="ml-auto inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-destructive px-1.5 text-[11px] font-semibold text-destructive-foreground"
                          >
                            {unread > 99 ? '99+' : unread}
                          </span>
                        ) : null}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          );
        })}
      </nav>

      <div className="border-t px-4 py-3 text-xs text-muted-foreground">
        {activeOrg ? (
          <>
            <span className="block uppercase tracking-wide text-[10px]">Active organization</span>
            <span className="block truncate font-medium text-foreground">{activeOrg.name}</span>
          </>
        ) : (
          <span>No active organization</span>
        )}
      </div>
    </>
  );
}

function Breadcrumbs({ pathname }: { pathname: string }) {
  const allItems = NAV_GROUPS.flatMap((group) =>
    group.items.map((item) => ({ ...item, groupLabel: group.label })),
  );
  const match = allItems.find(
    (item) =>
      item.to === pathname || (item.to !== '/' && pathname.startsWith(`${item.to}/`)),
  );
  const crumbs = match?.groupLabel
    ? [match.groupLabel, match.label]
    : [match?.label ?? 'Overview'];

  return (
    <nav aria-label="Breadcrumb" className="text-xs text-muted-foreground">
      <ol className="flex flex-wrap items-center gap-1.5">
        {crumbs.map((crumb, index) => (
          <li key={`${crumb}-${index}`} className="flex items-center gap-1.5">
            {index > 0 ? <span aria-hidden="true">/</span> : null}
            <span
              className={index === crumbs.length - 1 ? 'font-medium text-foreground' : undefined}
              aria-current={index === crumbs.length - 1 ? 'page' : undefined}
            >
              {crumb}
            </span>
          </li>
        ))}
      </ol>
    </nav>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const { me, isLoading, activateOrganization, logout } = useAuth();
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [isSwitching, setIsSwitching] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: 'error' | 'success'; message: string } | null>(
    null,
  );
  const isDemoIdentity = me?.user.email.endsWith('@demo.invalid') ?? false;
  const demoSession = useQuery<{ role: string; expiresAt: string; notice: string } | null>({
    queryKey: ['demo', 'session'],
    queryFn: () => api.get('/demo/session'),
    enabled: isDemoIdentity,
    retry: false,
    refetchInterval: 60_000,
  });
  const demoMinutesLeft = demoSession.data
    ? Math.max(0, Math.ceil((new Date(demoSession.data.expiresAt).getTime() - Date.now()) / 60000))
    : null;

  useEffect(() => {
    if (!feedback || feedback.kind !== 'success') return;
    const timeout = window.setTimeout(() => setFeedback(null), 4000);
    return () => window.clearTimeout(timeout);
  }, [feedback]);

  const activeOrganizations =
    me?.organizations.filter((organization) => isActiveStatus(organization.status)) ?? [];
  const activeOrganizationId = me?.activeOrganizationId ?? '';

  async function handleOrganizationChange(event: ChangeEvent<HTMLSelectElement>) {
    const organizationId = event.target.value;
    if (!organizationId || organizationId === activeOrganizationId) return;
    setFeedback(null);
    setIsSwitching(true);
    try {
      const selected = activeOrganizations.find((item) => item.id === organizationId);
      await activateOrganization(organizationId);
      setFeedback({
        kind: 'success',
        message: `Active organization changed to ${selected?.name ?? 'the selected organization'}.`,
      });
    } catch (error) {
      setFeedback({ kind: 'error', message: getErrorMessage(error, 'Could not switch organization.') });
    } finally {
      setIsSwitching(false);
    }
  }

  async function handleLogout() {
    setFeedback(null);
    setIsLoggingOut(true);
    try {
      await logout();
      await navigate({ to: '/login', replace: true });
    } catch (error) {
      setFeedback({ kind: 'error', message: getErrorMessage(error, 'Could not sign out.') });
      setIsLoggingOut(false);
    }
  }

  return (
    <div className="flex min-h-screen bg-background">
      {mobileOpen ? (
        <button
          type="button"
          aria-label="Close navigation"
          className="fixed inset-0 z-30 bg-slate-950/40 lg:hidden"
          onClick={() => setMobileOpen(false)}
        />
      ) : null}

      <aside
        id="app-sidebar"
        className={cn(
          'fixed inset-y-0 left-0 z-40 flex w-64 flex-col border-r bg-card transition-transform lg:static lg:translate-x-0',
          mobileOpen ? 'translate-x-0' : '-translate-x-full',
        )}
      >
        <SidebarContent pathname={pathname} onNavigate={() => setMobileOpen(false)} />
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-14 shrink-0 items-center gap-3 border-b bg-card px-4 lg:px-6">
          <Button
            variant="ghost"
            size="sm"
            aria-label="Open navigation"
            aria-expanded={mobileOpen}
            aria-controls="app-sidebar"
            className="lg:hidden"
            onClick={() => setMobileOpen(true)}
          >
            <Menu aria-hidden="true" className="h-4 w-4" />
          </Button>

          <div className="min-w-0 max-w-sm flex-1">
            <label htmlFor="active-organization" className="sr-only">
              Active organization
            </label>
            <Select
              id="active-organization"
              value={activeOrganizationId}
              onChange={(event) => void handleOrganizationChange(event)}
              disabled={isLoading || isSwitching || activeOrganizations.length === 0}
            >
              {activeOrganizations.length === 0 ? (
                <option value="">No active organization</option>
              ) : null}
              {activeOrganizations.map((organization) => (
                <option key={organization.id} value={organization.id}>
                  {organization.name}
                </option>
              ))}
            </Select>
          </div>

          {activeOrganizationId ? (
            <Badge variant="outline" className="hidden shrink-0 sm:inline-flex">
              {statusLabel(
                me?.organizations.find((item) => item.id === activeOrganizationId)?.status,
              )}
            </Badge>
          ) : null}

          <div className="ml-auto">
            <details className="relative">
              <summary className="flex cursor-pointer list-none items-center gap-2 rounded-md px-2 py-1.5 text-sm hover:bg-muted [&::-webkit-details-marker]:hidden">
                <span className="hidden text-right sm:block">
                  <span className="block font-medium leading-tight">{me?.user.fullName}</span>
                  <span className="block text-xs leading-tight text-muted-foreground">
                    {me?.user.email}
                  </span>
                </span>
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-primary">
                  {(me?.user.fullName || '?').charAt(0).toUpperCase()}
                </span>
                <ChevronDown aria-hidden="true" className="h-3.5 w-3.5 text-muted-foreground" />
              </summary>
              <div className="absolute right-0 z-50 mt-2 w-56 rounded-md border bg-popover p-1 shadow-lg">
                <p className="border-b px-2 py-2 text-xs text-muted-foreground">
                  Signed in as {me?.user.email}
                </p>
                <button
                  type="button"
                  disabled={isLoggingOut}
                  onClick={() => void handleLogout()}
                  className="mt-1 flex w-full items-center gap-2 rounded px-2 py-2 text-left text-sm hover:bg-muted disabled:opacity-50"
                >
                  <LogOut aria-hidden="true" className="h-4 w-4" />
                  {isLoggingOut ? 'Signing out…' : 'Sign out'}
                </button>
              </div>
            </details>
          </div>
        </header>

        <div className="flex items-center justify-between gap-4 border-b bg-background px-4 py-2 lg:px-6">
          <Breadcrumbs pathname={pathname} />
          {feedback ? (
            <p
              role="status"
              className={cn(
                'text-xs',
                feedback.kind === 'error' ? 'text-destructive' : 'text-success',
              )}
            >
              {feedback.message}
            </p>
          ) : null}
        </div>

        {demoSession.data ? (
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-warning/40 bg-warning/10 px-4 py-2 text-xs text-foreground lg:px-6">
            <span>
              <strong>Portfolio demo</strong> — fictional data; no real transactions or messages. Role:{' '}
              <strong>{demoSession.data.role}</strong> ·{' '}
              {demoMinutesLeft !== null && demoMinutesLeft <= 5 ? (
                <strong className="text-destructive">Expires in {demoMinutesLeft} min</strong>
              ) : (
                <>Expires {new Date(demoSession.data.expiresAt).toLocaleTimeString()}</>
              )}
            </span>
            <Link to="/demo" className="font-medium text-primary hover:underline">
              Switch role / manage demo
            </Link>
          </div>
        ) : null}

        <main className="min-w-0 flex-1 px-4 py-5 lg:px-6">{children}</main>
      </div>
    </div>
  );
}
