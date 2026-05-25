import { useMemo } from 'react';
import { Users, TrendingUp, FileText, DollarSign, AlertCircle, UserCheck } from 'lucide-react';
import { MOCK_ARTICLES } from '@/lib/mockData';
import AdminLayout from '@/components/AdminLayout';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import {
  LineChart, Line, BarChart, Bar, PieChart, Pie, Cell,
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend,
} from 'recharts';

// Realistic KPI mock data
const KPI = {
  totalUsers: 12847,
  paidUsers: 3241,
  newUsersToday: 47,
  churnRate: 2.3,
  mrr: 1_623_900,
  arr: 19_486_800,
  conversionRate: 25.2,
  arpu: 500.7,
};

const userGrowthData = Array.from({ length: 30 }, (_, i) => ({
  day: `Day ${i + 1}`,
  users: Math.floor(12000 + i * 29 + Math.random() * 100),
}));

const revenueData = [
  { month: 'Jan', revenue: 980000 },
  { month: 'Feb', revenue: 1120000 },
  { month: 'Mar', revenue: 1250000 },
  { month: 'Apr', revenue: 1180000 },
  { month: 'May', revenue: 1400000 },
  { month: 'Jun', revenue: 1623900 },
];

const tierData = [
  { name: 'Free', value: 9606, color: '#6B7280' },
  { name: 'Bronze', value: 1821, color: '#D97706' },
  { name: 'Silver', value: 987, color: '#64748B' },
  { name: 'Gold', value: 433, color: '#EAB308' },
];

const topArticles = [...MOCK_ARTICLES]
  .sort((a, b) => b.viewCount - a.viewCount)
  .slice(0, 5);

export default function AdminDashboard() {
  const premiumCount = MOCK_ARTICLES.filter(a => a.isPremium).length;

  return (
    <AdminLayout title="Admin Dashboard">
      <div className="space-y-6">
        {/* Alert */}
        <div className="flex items-center gap-3 p-3 rounded-lg bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 text-amber-700 dark:text-amber-300 text-sm">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>2 payment failures in the last 24 hours. <a href="#" className="underline font-medium">View details</a></span>
        </div>

        {/* KPI Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {[
            { label: 'Total Users', value: KPI.totalUsers.toLocaleString(), icon: Users, change: '+12%', positive: true, color: 'text-blue-600 bg-blue-50 dark:bg-blue-900/20' },
            { label: 'Paid Users', value: KPI.paidUsers.toLocaleString(), icon: UserCheck, change: '+8%', positive: true, color: 'text-green-600 bg-green-50 dark:bg-green-900/20' },
            { label: 'New Today', value: KPI.newUsersToday.toString(), icon: TrendingUp, change: '+5', positive: true, color: 'text-purple-600 bg-purple-50 dark:bg-purple-900/20' },
            { label: 'MRR', value: `₦${(KPI.mrr / 1000).toFixed(0)}K`, icon: DollarSign, change: '+15%', positive: true, color: 'text-yellow-600 bg-yellow-50 dark:bg-yellow-900/20' },
          ].map(kpi => (
            <Card key={kpi.label}>
              <CardContent className="pt-4">
                <div className={`w-8 h-8 rounded-lg ${kpi.color} flex items-center justify-center mb-2`}>
                  <kpi.icon className="h-4 w-4" />
                </div>
                <p className="font-black text-xl">{kpi.value}</p>
                <p className="text-xs text-muted-foreground font-medium">{kpi.label}</p>
                <Badge variant="secondary" className={`text-[10px] mt-1 ${kpi.positive ? 'text-green-600' : 'text-red-600'}`}>
                  {kpi.change} vs last month
                </Badge>
              </CardContent>
            </Card>
          ))}
        </div>

        {/* Charts Row */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* Revenue Chart */}
          <Card>
            <CardHeader>
              <CardTitle className="text-sm">Monthly Revenue (₦)</CardTitle>
            </CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={200}>
                <BarChart data={revenueData}>
                  <CartesianGrid strokeDasharray="3 3" className="stroke-gray-200 dark:stroke-gray-700" />
                  <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} tickFormatter={v => `₦${(v / 1000).toFixed(0)}K`} />
                  <Tooltip formatter={(v: number) => [`₦${v.toLocaleString()}`, 'Revenue']} />
                  <Bar dataKey="revenue" fill="#3B82F6" radius={[3, 3, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>

          {/* Tier Breakdown */}
          <Card>
            <CardHeader>
              <CardTitle className="text-sm">Subscription Breakdown</CardTitle>
            </CardHeader>
            <CardContent className="flex items-center gap-4">
              <ResponsiveContainer width="60%" height={160}>
                <PieChart>
                  <Pie data={tierData} cx="50%" cy="50%" innerRadius={40} outerRadius={70} dataKey="value" paddingAngle={2}>
                    {tierData.map((entry, i) => (
                      <Cell key={i} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(v: number) => [v.toLocaleString(), 'Users']} />
                </PieChart>
              </ResponsiveContainer>
              <div className="space-y-2">
                {tierData.map(d => (
                  <div key={d.name} className="flex items-center gap-2 text-xs">
                    <div className="w-3 h-3 rounded-full shrink-0" style={{ backgroundColor: d.color }} />
                    <span className="text-muted-foreground">{d.name}</span>
                    <span className="font-semibold ml-auto">{d.value.toLocaleString()}</span>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>

        {/* More KPIs */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-sm">
          {[
            { label: 'ARR', value: `₦${(KPI.arr / 1_000_000).toFixed(1)}M` },
            { label: 'Conversion Rate', value: `${KPI.conversionRate}%` },
            { label: 'ARPU', value: `₦${KPI.arpu.toFixed(0)}` },
            { label: 'Churn Rate', value: `${KPI.churnRate}%` },
          ].map(m => (
            <div key={m.label} className="rounded-xl border bg-card p-3 text-center">
              <p className="font-bold text-lg">{m.value}</p>
              <p className="text-xs text-muted-foreground">{m.label}</p>
            </div>
          ))}
        </div>

        {/* Top Articles */}
        <Card>
          <CardHeader>
            <CardTitle className="text-sm flex items-center gap-2">
              <FileText className="h-4 w-4" /> Top Articles by Views
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="divide-y">
              {topArticles.map((article, i) => (
                <div key={article.id} className="flex items-center gap-3 py-2.5">
                  <span className="font-black text-xl text-muted-foreground/30 w-6 shrink-0">{i + 1}</span>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium truncate">{article.title}</p>
                    <p className="text-xs text-muted-foreground capitalize">{article.category} · {article.state}</p>
                  </div>
                  <Badge variant="secondary">{article.viewCount} views</Badge>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>
    </AdminLayout>
  );
}
