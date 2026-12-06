import { useMutation, useQuery } from '@tanstack/react-query';
import { toast } from 'sonner';
import DashboardLayout from '@/components/DashboardLayout';
import SubscriptionComparison from '@/components/SubscriptionComparison';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/contexts/AuthContext';
import { api } from '@/lib/api';
import type { Tier } from '@/lib/types';

export default function Subscription() {
  const { user, token, refreshProfile } = useAuth();
  const status = useQuery({
    queryKey: ['subscription', user?.id], enabled: Boolean(token),
    queryFn: () => api.get<{ subscription: { tier: Tier; status: string; end_date?: string } | null }>('/users/subscription', token),
  });
  const cancel = useMutation({
    mutationFn: () => api.post('/subscriptions/cancel', undefined, token),
    onSuccess: async () => {
      await Promise.all([status.refetch(), refreshProfile()]);
      toast.success('Subscription cancelled');
    },
    onError: error => toast.error(error.message),
  });
  return <DashboardLayout title="Subscription">
    {status.isError && <p role="alert">Subscription status is unavailable. <button className="underline" type="button" onClick={() => void status.refetch()}>Retry</button></p>}
    <section className="mb-6">
      <p className="capitalize">Current plan: {user?.tier || 'Free'}</p>
      {status.data?.subscription?.status === 'active' && <Button variant="outline" className="mt-2" disabled={cancel.isPending} onClick={() => {
        if (window.confirm('Cancel your active subscription?')) cancel.mutate();
      }}>Cancel subscription</Button>}
    </section>
    <SubscriptionComparison currentTier={user?.tier} />
  </DashboardLayout>;
}
