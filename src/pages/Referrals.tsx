import { useQuery } from '@tanstack/react-query';
import DashboardLayout from '@/components/DashboardLayout';
import ReferralCard from '@/components/ReferralCard';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/contexts/AuthContext';
import { api } from '@/lib/api';
import type { Referral, Tier } from '@/lib/types';

interface ReferralRow {
  id: string; referred_email: string; referred_first_name: string; referred_last_name: string; referred_tier: Tier;
  status: Referral['status']; commission_amount: string | number; created_at: string;
}

export default function Referrals() {
  const { user, token } = useAuth();
  const referrals = useQuery({
    queryKey: ['referrals', user?.id], enabled: Boolean(token),
    queryFn: () => api.get<{ referrals: ReferralRow[] }>('/users/referrals', token),
  });
  return <DashboardLayout title="Referrals">
    {referrals.isPending ? <p role="status">Loading referrals…</p>
      : referrals.isError ? <p role="alert">Referrals could not load. <Button variant="outline" onClick={() => void referrals.refetch()}>Retry</Button></p>
      : user && <ReferralCard user={user} referrals={referrals.data.referrals.map(row => ({
        id: row.id, referredUser: { firstName: row.referred_first_name || '', lastName: row.referred_last_name || '', email: row.referred_email },
        referralTier: row.referred_tier, status: row.status, commissionAmount: Number(row.commission_amount), createdAt: row.created_at,
      }))} />}
  </DashboardLayout>;
}
