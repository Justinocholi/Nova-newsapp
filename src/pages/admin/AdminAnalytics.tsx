import { useQuery } from '@tanstack/react-query';
import AdminLayout from '@/components/AdminLayout';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/contexts/AuthContext';
import { api } from '@/lib/api';

interface Users {
  totalUsers: number; paidUsers: number; freeUsers: number; newUsersToday: number; cancelledUsers: number; churnRate: string;
}
interface Revenue {
  mrr: { naira: number }; arr: { naira: number }; totalRevenue: { naira: number }; totalPayments: number;
  conversionRate: string; arpu: { naira: number };
}
const naira = (value: number) => new Intl.NumberFormat('en-NG', { style: 'currency', currency: 'NGN' }).format(value);

export default function AdminAnalytics({ overview = false }: { overview?: boolean }) {
  const { token, user, isAdmin } = useAuth();
  const query = useQuery({
    queryKey: ['admin-analytics', user?.id], enabled: Boolean(token) && isAdmin,
    queryFn: async () => {
      const [users, revenue] = await Promise.all([
        api.get<{ analytics: Users }>('/admin/analytics/users', token),
        api.get<{ analytics: Revenue }>('/admin/analytics/revenue', token),
      ]);
      return { users: users.analytics, revenue: revenue.analytics };
    },
  });
  const users = query.data?.users;
  const revenue = query.data?.revenue;
  const metrics = users && revenue ? [
    ['Registered users', users.totalUsers], ['Paid users', users.paidUsers], ['Free users', users.freeUsers],
    ['New users today', users.newUsersToday], ['Cancelled users', users.cancelledUsers],
    ['Churn rate', users.churnRate], ['Monthly recurring revenue', naira(revenue.mrr.naira)],
    ['Annual recurring revenue', naira(revenue.arr.naira)], ['Total revenue', naira(revenue.totalRevenue.naira)],
    ['Payments', revenue.totalPayments], ['Conversion rate', revenue.conversionRate], ['Revenue per user', naira(revenue.arpu.naira)],
  ] : [];
  const exportCSV = () => {
    const url = URL.createObjectURL(new Blob(['Metric,Value\n' + metrics.map(metric => metric.map(value =>
      '"' + String(value).replace(/"/g, '""') + '"').join(',')).join('\n')], { type: 'text/csv' }));
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = 'nova-news-analytics.csv';
    anchor.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  return <AdminLayout title={overview ? 'Admin overview' : 'Analytics'}>
    {query.isPending ? <p role="status">Loading analytics…</p> : query.isError ? <p role="alert">
      Analytics could not load. <Button variant="outline" onClick={() => void query.refetch()}>Retry</Button>
    </p> : <>
      {!overview && <Button variant="outline" className="mb-4" onClick={exportCSV}>Download CSV</Button>}
      <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{(overview ? metrics.slice(0, 6) : metrics).map(([label, value]) =>
        <div key={label} className="rounded border bg-card p-4"><dt className="text-sm text-muted-foreground">{label}</dt><dd className="text-xl font-semibold mt-1">{value}</dd></div>)}</dl>
    </>}
  </AdminLayout>;
}
