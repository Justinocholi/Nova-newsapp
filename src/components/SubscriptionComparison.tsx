import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Check } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { NewsSkeleton } from '@/components/NewsResults';
import { useAuth } from '@/contexts/AuthContext';
import { api } from '@/lib/api';
import type { Tier } from '@/lib/types';

interface Plan { tier: Tier; name: string; price_naira: string | number; features: string[]; }

export default function SubscriptionComparison({ currentTier }: { currentTier?: Tier }) {
  const { token } = useAuth();
  const navigate = useNavigate();
  const [checkout, setCheckout] = useState<Tier>();
  const query = useQuery({
    queryKey: ['subscription-tiers'],
    queryFn: () => api.get<{ tiers: Plan[]; checkoutAvailable: boolean }>('/subscriptions/tiers'),
  });

  async function select(tier: Tier) {
    if (!token) return navigate('/register');
    setCheckout(tier);
    try {
      const { checkoutUrl } = await api.post<{ checkoutUrl: string }>('/subscriptions/checkout', { tier }, token);
      if (new URL(checkoutUrl).protocol !== 'https:') throw new Error('Checkout URL is invalid.');
      window.location.assign(checkoutUrl);
    } catch (error) {
      toast.error(error.message);
      setCheckout(undefined);
    }
  }

  if (query.isPending) return <NewsSkeleton />;
  if (query.isError) return <div className="news-message" role="alert">Plans could not load. <Button variant="outline" onClick={() => void query.refetch()}>Retry</Button></div>;
  return <>
    {!query.data.checkoutAvailable && <p className="news-status">Online checkout is currently unavailable.</p>}
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{query.data.tiers.map(plan => <article className="rounded border bg-card p-4 flex flex-col gap-3" key={plan.tier}>
      <h2 className="font-semibold text-xl">{plan.name}</h2>
      <p>{Number(plan.price_naira) === 0 ? 'Free' : `₦${Number(plan.price_naira).toLocaleString()} / month`}</p>
      <ul className="space-y-2 flex-1">{(Array.isArray(plan.features) ? plan.features : []).map(feature => <li key={feature} className="flex gap-2 text-sm"><Check size={16} className="shrink-0" /> {feature}</li>)}</ul>
      {currentTier === plan.tier ? <p className="text-sm font-semibold">Current plan</p> : plan.tier === 'free'
        ? !token && <Button asChild variant="outline"><Link to="/register">Create account</Link></Button>
        : query.data.checkoutAvailable && <Button disabled={Boolean(checkout)} onClick={() => void select(plan.tier)}>{checkout === plan.tier ? 'Opening checkout…' : 'Choose plan'}</Button>}
    </article>)}</div>
  </>;
}
