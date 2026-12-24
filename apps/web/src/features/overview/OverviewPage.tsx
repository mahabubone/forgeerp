import { Badge, Card, CardContent, CardHeader, CardTitle } from '@forgerp/ui';
import { useQuery } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import { api, getErrorMessage } from '../../api/client';
import type { DashboardOverview } from '../../api/types';
import { formatKpiValue, kpiScopeLabel } from '../../lib/reporting-ui';
import {
  ArrowUpRight,
  Building2,
  PlusCircle,
  ShieldCheck,
  Users,
  type LucideIcon,
} from 'lucide-react';
import { useAuth } from '../../auth/AuthProvider';
import { EmptyState, ErrorState, LoadingState, PageHeader } from '../../components/StateViews';
import type { AppRoutePath } from '../../routes';

const KPI_LINKS: Record<string, AppRoutePath> = {
  sales_value: '/sales/orders',
  purchase_value: '/procurement/purchase-orders',
  receivables: '/finance/reports',
  payables: '/procurement/supplier-bills',
  inventory_valuation: '/inventory/stock',
  open_sales_orders: '/sales/orders',
  open_purchase_orders: '/procurement/purchase-orders',
  active_work_orders: '/manufacturing/work-orders',
  low_stock: '/inventory/stock',
  pending_approvals: '/procurement/requisitions',
};


interface AreaCard {
  title: string;
  description: string;
  to: AppRoutePath;
  icon: LucideIcon;
  permission: string | readonly string[];
}

const AREAS: AreaCard[] = [
  {
    title: 'Organization profile',
    description: 'Review business identity, currency, timezone and status.',
    to: '/settings/organization',
    icon: Building2,
    permission: ['org.view', 'org.manage'],
  },
  {
    title: 'Users and memberships',
    description: 'Invite existing users, assign roles and control access.',
    to: '/settings/users',
    icon: Users,
    permission: ['user.view', 'user.manage'],
  },
  {
    title: 'Roles and permissions',
    description: 'Define permission sets and configure starter roles.',
    to: '/settings/roles',
    icon: ShieldCheck,
    permission: ['role.view', 'role.manage'],
  },
  {
    title: 'Create an organization',
    description: 'Add another organization with its own business context.',
    to: '/settings/organizations/new',
    icon: PlusCircle,
    permission: 'org.manage',
  },
];

export function OverviewPage() {
  const { me, hasPermission } = useAuth();
  const overview = useQuery({
    queryKey: ['reporting', 'overview'],
    queryFn: () => api.get<DashboardOverview>('/dashboard/overview'),
    enabled: Boolean(me?.activeOrganizationId),
  });
  const areas = AREAS.filter((area) => hasPermission(area.permission));
  const activeOrganization = me?.organizations.find(
    (organization) => organization.id === me.activeOrganizationId,
  );
  const isDemoVisitor = me?.user.email.endsWith('@demo.invalid') ?? false;

  return (
    <div>
      <PageHeader
        title="Overview"
        description={`Welcome back${me?.user.fullName ? `, ${me.user.fullName}` : ''}. Review live operational KPIs and jump into a workflow.`}
      />

      {isDemoVisitor ? (
        <Card className="mb-5 border-brand/30 bg-brand-soft/40">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm">Start here: demo scenario guide</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-2 text-xs text-muted-foreground sm:grid-cols-2 lg:grid-cols-3">
            <Link to="/procurement/purchase-orders" className="hover:text-foreground hover:underline">1. Procurement → create/approve a purchase order</Link>
            <Link to="/procurement/goods-receipts" className="hover:text-foreground hover:underline">2. Receive stock and check Stock Overview</Link>
            <Link to="/manufacturing/work-orders" className="hover:text-foreground hover:underline">3. Manufacturing → issue materials and record output</Link>
            <Link to="/sales/orders" className="hover:text-foreground hover:underline">4. Sales → confirm, deliver and invoice</Link>
            <Link to="/integrations" className="hover:text-foreground hover:underline">5. Integration Lab → run a simulated payment</Link>
            <Link to="/finance/reports" className="hover:text-foreground hover:underline">6. Finance → inspect reports and Audit History</Link>
          </CardContent>
        </Card>
      ) : null}

      {!activeOrganization ? (
        <div className="mb-5">
          <EmptyState
            title="No active organization"
            description="You need an active organization before you can work with business records."
            action={
              hasPermission('org.manage') ? (
                <Link
                  to="/settings/organizations/new"
                  className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90"
                >
                  Create an organization
                </Link>
              ) : (
                <span className="text-sm text-muted-foreground">
                  Contact an administrator for membership.
                </span>
              )
            }
          />
        </div>
      ) : null}

      <div className="mb-5">
        <div className="mb-3 flex items-center gap-2">
          <h2 className="text-sm font-semibold">Business overview</h2>
          {overview.data ? <Badge variant="secondary">{overview.data.period}</Badge> : null}
        </div>
        {overview.isPending ? (
          <LoadingState label="Loading KPIs" />
        ) : overview.error ? (
          <ErrorState
            message={getErrorMessage(overview.error)}
            onRetry={() => void overview.refetch()}
          />
        ) : overview.data ? (
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
            {overview.data.kpis.map((kpi) => (
              <Link key={kpi.key} to={KPI_LINKS[kpi.key] ?? '/finance/reports'} className="group block">
                <Card className="h-full transition-colors group-hover:border-primary/50 group-hover:bg-accent/30">
                  <CardContent className="space-y-1">
                    <div className="text-xs text-muted-foreground">{kpi.label}</div>
                    <div className="text-lg font-semibold">
                      {kpi.empty
                        ? '—'
                        : formatKpiValue(
                            { key: kpi.key, value: kpi.value },
                            activeOrganization?.baseCurrency ?? 'BDT',
                          )}
                    </div>
                    <div className="text-xs text-muted-foreground">
                      {kpiScopeLabel(kpi.scope, activeOrganization?.name)}
                    </div>
                  </CardContent>
                </Card>
              </Link>
            ))}
          </div>
        ) : null}
      </div>

      <div className="mb-3 flex items-center gap-2">
        <h2 className="text-sm font-semibold">Available work areas</h2>
        <Badge variant="secondary">Based on your permissions</Badge>
      </div>

      {areas.length === 0 ? (
        <EmptyState
          title="No work areas available"
          description="Your current roles do not grant access to any configured area. Contact an administrator."
        />
      ) : (
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {areas.map((area) => {
            const Icon = area.icon;
            return (
              <Link key={area.to} to={area.to} className="group block">
                <Card className="h-full transition-colors group-hover:border-primary/50 group-hover:bg-accent/30">
                  <CardHeader className="flex-row items-start justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Icon aria-hidden="true" className="h-4 w-4 text-primary" />
                      <CardTitle>{area.title}</CardTitle>
                    </div>
                    <ArrowUpRight
                      aria-hidden="true"
                      className="h-4 w-4 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                    />
                  </CardHeader>
                  <CardContent className="pt-0 text-sm text-muted-foreground">
                    {area.description}
                  </CardContent>
                </Card>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
