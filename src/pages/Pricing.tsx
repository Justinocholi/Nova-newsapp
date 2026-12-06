import PublicNewsLayout from '@/components/PublicNewsLayout';
import SubscriptionComparison from '@/components/SubscriptionComparison';
import { useAuth } from '@/contexts/AuthContext';

export default function Pricing() {
  const { user } = useAuth();
  return <PublicNewsLayout title="Subscriptions">
    <div className="news-page-heading"><h1>Subscriptions</h1></div>
    <section className="news-section"><SubscriptionComparison currentTier={user?.tier} /></section>
  </PublicNewsLayout>;
}
