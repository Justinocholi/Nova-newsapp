import { useState } from 'react';
import { Search, Edit2, Shield } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';
import { useToast } from '@/hooks/use-toast';
import AdminLayout from '@/components/AdminLayout';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Tier } from '@/lib/types';

interface MockUser {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  tier: Tier;
  subscriptionStatus: string;
  createdAt: string;
  totalReferrals: number;
}

const DEMO_USERS: MockUser[] = [
  { id: '1', firstName: 'Chisom', lastName: 'Okafor', email: 'chisom@example.com', tier: 'silver', subscriptionStatus: 'active', createdAt: new Date(Date.now() - 90 * 864e5).toISOString(), totalReferrals: 17 },
  { id: '2', firstName: 'Tunde', lastName: 'Adeyemi', email: 'tunde@example.com', tier: 'gold', subscriptionStatus: 'active', createdAt: new Date(Date.now() - 45 * 864e5).toISOString(), totalReferrals: 4 },
  { id: '3', firstName: 'Amaka', lastName: 'Eze', email: 'amaka@example.com', tier: 'bronze', subscriptionStatus: 'active', createdAt: new Date(Date.now() - 30 * 864e5).toISOString(), totalReferrals: 1 },
  { id: '4', firstName: 'Kabiru', lastName: 'Suleiman', email: 'kabiru@example.com', tier: 'free', subscriptionStatus: 'inactive', createdAt: new Date(Date.now() - 15 * 864e5).toISOString(), totalReferrals: 0 },
  { id: '5', firstName: 'Blessing', lastName: 'Obi', email: 'blessing@example.com', tier: 'gold', subscriptionStatus: 'active', createdAt: new Date(Date.now() - 60 * 864e5).toISOString(), totalReferrals: 8 },
  { id: '6', firstName: 'Emeka', lastName: 'Nwosu', email: 'emeka@example.com', tier: 'silver', subscriptionStatus: 'cancelled', createdAt: new Date(Date.now() - 120 * 864e5).toISOString(), totalReferrals: 3 },
  { id: '7', firstName: 'Fatima', lastName: 'Bello', email: 'fatima@example.com', tier: 'free', subscriptionStatus: 'inactive', createdAt: new Date(Date.now() - 5 * 864e5).toISOString(), totalReferrals: 0 },
  { id: '8', firstName: 'Olumide', lastName: 'Akinola', email: 'olumide@example.com', tier: 'bronze', subscriptionStatus: 'active', createdAt: new Date(Date.now() - 22 * 864e5).toISOString(), totalReferrals: 2 },
];

const TIER_COLOR: Record<string, string> = {
  free: 'bg-gray-100 text-gray-600',
  bronze: 'bg-amber-100 text-amber-700',
  silver: 'bg-slate-100 text-slate-600',
  gold: 'bg-yellow-100 text-yellow-700',
};

const STATUS_COLOR: Record<string, string> = {
  active: 'bg-green-100 text-green-700',
  inactive: 'bg-gray-100 text-gray-600',
  cancelled: 'bg-red-100 text-red-700',
};

export default function AdminUsers() {
  const { toast } = useToast();
  const [users, setUsers] = useState(DEMO_USERS);
  const [search, setSearch] = useState('');
  const [tierFilter, setTierFilter] = useState<Tier | 'all'>('all');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [editUser, setEditUser] = useState<MockUser | null>(null);
  const [newTier, setNewTier] = useState<Tier>('free');

  const filtered = users.filter(u => {
    const matchesSearch = !search ||
      u.email.toLowerCase().includes(search.toLowerCase()) ||
      `${u.firstName} ${u.lastName}`.toLowerCase().includes(search.toLowerCase());
    const matchesTier = tierFilter === 'all' || u.tier === tierFilter;
    const matchesStatus = statusFilter === 'all' || u.subscriptionStatus === statusFilter;
    return matchesSearch && matchesTier && matchesStatus;
  });

  const openEdit = (user: MockUser) => {
    setEditUser(user);
    setNewTier(user.tier);
  };

  const saveTier = () => {
    if (!editUser) return;
    setUsers(prev => prev.map(u => u.id === editUser.id ? { ...u, tier: newTier, subscriptionStatus: newTier === 'free' ? 'inactive' : 'active' } : u));
    setEditUser(null);
    toast({ title: 'User tier updated', description: `${editUser.firstName}'s tier changed to ${newTier}.` });
  };

  return (
    <AdminLayout title="User Management">
      <div className="space-y-4">
        {/* Filters */}
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-48">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input placeholder="Search by name or email..." value={search} onChange={e => setSearch(e.target.value)} className="pl-9 h-9" />
          </div>
          <Select value={tierFilter} onValueChange={v => setTierFilter(v as Tier | 'all')}>
            <SelectTrigger className="w-36 h-9"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Tiers</SelectItem>
              {(['free', 'bronze', 'silver', 'gold'] as Tier[]).map(t => (
                <SelectItem key={t} value={t} className="capitalize">{t}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className="w-36 h-9"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Statuses</SelectItem>
              <SelectItem value="active">Active</SelectItem>
              <SelectItem value="inactive">Inactive</SelectItem>
              <SelectItem value="cancelled">Cancelled</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <p className="text-sm text-muted-foreground">{filtered.length} users</p>

        {/* Table */}
        <div className="rounded-xl border bg-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 dark:bg-gray-800">
                <tr>
                  {['User', 'Tier', 'Status', 'Referrals', 'Joined', 'Actions'].map(h => (
                    <th key={h} className={`text-left px-4 py-3 font-medium text-xs uppercase tracking-wide text-muted-foreground ${['Referrals', 'Joined'].includes(h) ? 'hidden md:table-cell' : ''}`}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y">
                {filtered.map(user => (
                  <tr key={user.id} className="hover:bg-gray-50 dark:hover:bg-gray-800/50">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2.5">
                        <div className="w-8 h-8 rounded-full bg-blue-100 dark:bg-blue-900/30 flex items-center justify-center text-xs font-bold text-blue-700 shrink-0">
                          {user.firstName[0]}{user.lastName[0]}
                        </div>
                        <div>
                          <p className="font-medium">{user.firstName} {user.lastName}</p>
                          <p className="text-xs text-muted-foreground">{user.email}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <Badge className={`capitalize text-xs ${TIER_COLOR[user.tier]}`}>{user.tier}</Badge>
                    </td>
                    <td className="px-4 py-3">
                      <Badge className={`capitalize text-xs ${STATUS_COLOR[user.subscriptionStatus]}`}>{user.subscriptionStatus}</Badge>
                    </td>
                    <td className="px-4 py-3 hidden md:table-cell text-muted-foreground">{user.totalReferrals}</td>
                    <td className="px-4 py-3 hidden md:table-cell text-muted-foreground text-xs">
                      {formatDistanceToNow(new Date(user.createdAt), { addSuffix: true })}
                    </td>
                    <td className="px-4 py-3">
                      <Button size="sm" variant="outline" className="gap-1.5 h-7 text-xs" onClick={() => openEdit(user)}>
                        <Shield className="h-3 w-3" /> Change Tier
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Edit Tier Dialog */}
      <Dialog open={!!editUser} onOpenChange={() => setEditUser(null)}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Change User Tier</DialogTitle>
          </DialogHeader>
          {editUser && (
            <div className="space-y-4 py-2">
              <div className="p-3 rounded-lg bg-gray-50 dark:bg-gray-800">
                <p className="font-medium">{editUser.firstName} {editUser.lastName}</p>
                <p className="text-sm text-muted-foreground">{editUser.email}</p>
              </div>
              <div>
                <Label>New Tier</Label>
                <Select value={newTier} onValueChange={v => setNewTier(v as Tier)}>
                  <SelectTrigger className="mt-1.5">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {(['free', 'bronze', 'silver', 'gold'] as Tier[]).map(t => (
                      <SelectItem key={t} value={t} className="capitalize">{t}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <p className="text-xs text-muted-foreground">
                This change takes effect immediately. Use for testing/support purposes only.
              </p>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditUser(null)}>Cancel</Button>
            <Button onClick={saveTier} className="bg-blue-600 hover:bg-blue-700">Save Change</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </AdminLayout>
  );
}
