import { useAuth } from '@/contexts/AuthContext';
import { MOCK_REFERRALS } from '@/lib/mockData';
import DashboardLayout from '@/components/DashboardLayout';
import ReferralCard from '@/components/ReferralCard';

export default function Referrals() {
  const { user } = useAuth();
  if (!user) return null;

  return (
    <DashboardLayout title="Referral Program">
      <div className="mb-4 p-4 rounded-xl bg-green-50 dark:bg-green-900/20 text-green-700 dark:text-green-300 text-sm">
        <strong>Earn with every referral!</strong> Share your unique link and earn 20% commission on every friend's subscription — credited monthly to your account.
      </div>
      <ReferralCard user={user} referrals={MOCK_REFERRALS} />
    </DashboardLayout>
  );
}
