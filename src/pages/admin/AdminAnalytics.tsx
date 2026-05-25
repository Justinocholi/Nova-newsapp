import AdminLayout from '@/components/AdminLayout';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Download } from 'lucide-react';
import {
  LineChart, Line, AreaChart, Area, BarChart, Bar,
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend,
} from 'recharts';

// --- Mock data ---
const dauData = Array.from({ length: 30 }, (_, i) => ({
  day: `${i + 1}`,
  dau: Math.floor(2800 + Math.sin(i / 3) * 300 + Math.random() * 200),
  wau: Math.floor(8500 + i * 50 + Math.random() * 300),
}));

const engagementData = [
  { metric: 'Mon', articles: 4.2, timeMin: 12 },
  { metric: 'Tue', articles: 3.8, timeMin: 11 },
  { metric: 'Wed', articles: 5.1, timeMin: 15 },
  { metric: 'Thu', articles: 4.7, timeMin: 13 },
  { metric: 'Fri', articles: 6.3, timeMin: 18 },
  { metric: 'Sat', articles: 7.1, timeMin: 21 },
  { metric: 'Sun', articles: 6.8, timeMin: 20 },
];

const retentionData = [
  { week: 'Week 1', retention: 100 },
  { week: 'Week 2', retention: 72 },
  { week: 'Week 3', retention: 58 },
  { week: 'Week 4', retention: 51 },
  { week: 'Week 6', retention: 44 },
  { week: 'Week 8', retention: 39 },
  { week: 'Week 12', retention: 34 },
];

const revenueMonthly = [
  { month: 'Jan', mrr: 980000, new: 120000, churned: 45000 },
  { month: 'Feb', mrr: 1120000, new: 185000, churned: 45000 },
  { month: 'Mar', mrr: 1250000, new: 175000, churned: 45000 },
  { month: 'Apr', mrr: 1180000, new: 95000, churned: 165000 },
  { month: 'May', mrr: 1400000, new: 265000, churned: 45000 },
  { month: 'Jun', mrr: 1623900, new: 271000, churned: 47100 },
];

const KPI_METRICS = [
  { label: 'DAU', value: '2,934', change: '+4.2%', positive: true },
  { label: 'WAU', value: '9,182', change: '+8.1%', positive: true },
  { label: 'MAU', value: '12,847', change: '+12.3%', positive: true },
  { label: 'Avg. Articles/Day', value: '5.3', change: '+0.8', positive: true },
  { label: 'Avg. Session (min)', value: '14.2', change: '+2.1', positive: true },
  { label: 'Return Rate', value: '68%', change: '+3%', positive: true },
  { label: 'Churn Rate', value: '2.3%', change: '-0.4%', positive: true },
  { label: 'LTV (avg)', value: '₦8,640', change: '+₦420', positive: true },
];

export default function AdminAnalytics() {
  const exportCSV = () => {
    const rows = [
      ['Month', 'MRR', 'New Revenue', 'Churned Revenue'],
      ...revenueMonthly.map(r => [r.month, r.mrr, r.new, r.churned]),
    ];
    const csv = rows.map(r => r.join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'nova-news-revenue.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <AdminLayout title="Analytics">
      <div className="space-y-6">
        {/* Export */}
        <div className="flex justify-end">
          <Button variant="outline" size="sm" className="gap-2" onClick={exportCSV}>
            <Download className="h-4 w-4" /> Export CSV
          </Button>
        </div>

        {/* KPI Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {KPI_METRICS.map(m => (
            <div key={m.label} className="rounded-xl border bg-card p-3">
              <p className="text-xs text-muted-foreground mb-1">{m.label}</p>
              <p className="font-bold text-lg">{m.value}</p>
              <p className={`text-xs font-medium ${m.positive ? 'text-green-600' : 'text-red-600'}`}>
                {m.change} vs last period
              </p>
            </div>
          ))}
        </div>

        {/* DAU / WAU Chart */}
        <Card>
          <CardHeader>
            <CardTitle className="text-sm">Daily & Weekly Active Users (30 days)</CardTitle>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={220}>
              <AreaChart data={dauData}>
                <defs>
                  <linearGradient id="dauGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#3B82F6" stopOpacity={0.2} />
                    <stop offset="95%" stopColor="#3B82F6" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" className="stroke-gray-200 dark:stroke-gray-700" />
                <XAxis dataKey="day" tick={{ fontSize: 10 }} interval={4} />
                <YAxis tick={{ fontSize: 10 }} />
                <Tooltip />
                <Legend />
                <Area type="monotone" dataKey="dau" stroke="#3B82F6" fill="url(#dauGrad)" name="DAU" strokeWidth={2} />
                <Line type="monotone" dataKey="wau" stroke="#10B981" name="WAU" strokeWidth={2} dot={false} />
              </AreaChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* Engagement */}
          <Card>
            <CardHeader>
              <CardTitle className="text-sm">Weekly Engagement</CardTitle>
            </CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={200}>
                <BarChart data={engagementData}>
                  <CartesianGrid strokeDasharray="3 3" className="stroke-gray-200 dark:stroke-gray-700" />
                  <XAxis dataKey="metric" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Legend />
                  <Bar dataKey="articles" fill="#3B82F6" name="Avg. Articles" radius={[2, 2, 0, 0]} />
                  <Bar dataKey="timeMin" fill="#10B981" name="Avg. Time (min)" radius={[2, 2, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>

          {/* Retention */}
          <Card>
            <CardHeader>
              <CardTitle className="text-sm">Subscriber Retention Curve</CardTitle>
            </CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={200}>
                <LineChart data={retentionData}>
                  <CartesianGrid strokeDasharray="3 3" className="stroke-gray-200 dark:stroke-gray-700" />
                  <XAxis dataKey="week" tick={{ fontSize: 10 }} />
                  <YAxis tick={{ fontSize: 10 }} unit="%" domain={[0, 100]} />
                  <Tooltip formatter={(v: number) => [`${v}%`, 'Retention']} />
                  <Line type="monotone" dataKey="retention" stroke="#8B5CF6" strokeWidth={2} dot={{ r: 3 }} name="Retention %" />
                </LineChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        </div>

        {/* Revenue Detail */}
        <Card>
          <CardHeader>
            <CardTitle className="text-sm">Revenue Breakdown — MRR, New & Churned (₦)</CardTitle>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={revenueMonthly}>
                <CartesianGrid strokeDasharray="3 3" className="stroke-gray-200 dark:stroke-gray-700" />
                <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 10 }} tickFormatter={v => `₦${(v / 1000).toFixed(0)}K`} />
                <Tooltip formatter={(v: number) => [`₦${v.toLocaleString()}`, '']} />
                <Legend />
                <Bar dataKey="mrr" fill="#3B82F6" name="MRR" radius={[2, 2, 0, 0]} />
                <Bar dataKey="new" fill="#10B981" name="New Revenue" radius={[2, 2, 0, 0]} />
                <Bar dataKey="churned" fill="#EF4444" name="Churned" radius={[2, 2, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>
    </AdminLayout>
  );
}
