import { useState } from 'react';
import { format } from 'date-fns';
import { CreditCard, RefreshCw, XCircle, ArrowUpCircle } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { Tier } from '@/lib/types';
import { TIER_PRICING } from '@/lib/mockData';
import DashboardLayout from '@/components/DashboardLayout';
import SubscriptionComparison from '@/components/SubscriptionComparison';
import PaymentModal from '@/components/PaymentModal';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { useToast } from '@/hooks/use-toast';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';

const TIER_COLOR: Record<string, string> = {
  free: 'bg-gray-100 text-gray-600',
  bronze: 'bg-amber-100 text-amber-700',
  silver: 'bg-slate-100 text-slate-600',
  gold: 'bg-yellow-100 text-yellow-700',
};

export default function Subscription() {
  const { user, updateUser } = useAuth();
  const { toast } = useToast();
  const [autoRenew, setAutoRenew] = useState(true);
  const [paymentOpen, setPaymentOpen] = useState(false);
  const [selectedTier, setSelectedTier] = useState<Tier | null>(null);

  if (!user) return null;

  const currentPlan = TIER_PRICING.find(p => p.tier === user.tier);
  const expiryDate = user.subscriptionEndDate ? format(new Date(user.subscriptionEndDate), 'MMMM d, yyyy') : null;

  const handleSelectTier = (tier: Tier) => {
    setSelectedTier(tier);
    setPaymentOpen(true);
  };

  const handleCancel = () => {
    updateUser({ subscriptionStatus: 'cancelled', tier: 'free' });
    toast({
      title: 'Subscription cancelled',
      description: 'Your subscription has been cancelled. You\'ll retain access until the end of the billing period.',
    });
  };

  return (
    <DashboardLayout title="Subscription">
      <div className="space-y-6">
        {/* Current Plan */}
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="text-base">Current Plan</CardTitle>
                <CardDescription>Your subscription details</CardDescription>
              </div>
              <Badge className={`capitalize ${TIER_COLOR[user.tier]}`}>{user.tier}</Badge>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 text-sm">
              <div>
                <p className="text-muted-foreground text-xs mb-0.5">Plan</p>
                <p className="font-semibold capitalize">{currentPlan?.name}</p>
              </div>
              <div>
                <p className="text-muted-foreground text-xs mb-0.5">Price</p>
                <p className="font-semibold">
                  {currentPlan?.priceNaira === 0 ? 'Free' : `₦${currentPlan?.priceNaira.toLocaleString()}/month`}
                </p>
              </div>
              <div>
                <p className="text-muted-foreground text-xs mb-0.5">Status</p>
                <Badge variant={user.subscriptionStatus === 'active' ? 'default' : 'secondary'} className="text-xs capitalize">
                  {user.subscriptionStatus}
                </Badge>
              </div>
              {expiryDate && (
                <div>
                  <p className="text-muted-foreground text-xs mb-0.5">Renews</p>
                  <p className="font-semibold">{expiryDate}</p>
                </div>
              )}
              <div>
                <p className="text-muted-foreground text-xs mb-0.5">Articles/day</p>
                <p className="font-semibold">{currentPlan?.features.articlesPerDay === 999 ? 'Unlimited' : currentPlan?.features.articlesPerDay}</p>
              </div>
            </div>

            {/* Auto-renew toggle */}
            {user.tier !== 'free' && (
              <div className="flex items-center justify-between pt-2 border-t">
                <div>
                  <Label htmlFor="auto-renew" className="font-medium text-sm flex items-center gap-2">
                    <RefreshCw className="h-4 w-4 text-blue-600" />
                    Auto-renewal
                  </Label>
                  <p className="text-xs text-muted-foreground mt-0.5">Automatically renew each month</p>
                </div>
                <Switch id="auto-renew" checked={autoRenew} onCheckedChange={setAutoRenew} />
              </div>
            )}

            {/* Actions */}
            <div className="flex flex-wrap gap-2 pt-2 border-t">
              {user.tier !== 'gold' && (
                <Button size="sm" className="gap-2 bg-blue-600 hover:bg-blue-700" onClick={() => setPaymentOpen(true)}>
                  <ArrowUpCircle className="h-4 w-4" /> Upgrade Plan
                </Button>
              )}
              {user.tier !== 'free' && (
                <AlertDialog>
                  <AlertDialogTrigger asChild>
                    <Button size="sm" variant="outline" className="gap-2 text-red-600 border-red-200 hover:bg-red-50">
                      <XCircle className="h-4 w-4" /> Cancel Subscription
                    </Button>
                  </AlertDialogTrigger>
                  <AlertDialogContent>
                    <AlertDialogHeader>
                      <AlertDialogTitle>Cancel your subscription?</AlertDialogTitle>
                      <AlertDialogDescription>
                        You'll lose access to premium features at the end of your current billing period{expiryDate ? ` (${expiryDate})` : ''}. You can resubscribe anytime.
                      </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                      <AlertDialogCancel>Keep Subscription</AlertDialogCancel>
                      <AlertDialogAction onClick={handleCancel} className="bg-red-600 hover:bg-red-700">
                        Cancel Subscription
                      </AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Plan Comparison */}
        <div>
          <h3 className="font-semibold mb-4">Available Plans</h3>
          <SubscriptionComparison onSelectTier={handleSelectTier} currentTier={user.tier} />
        </div>
      </div>

      <PaymentModal
        open={paymentOpen}
        onClose={() => setPaymentOpen(false)}
        selectedTier={selectedTier}
        onSuccess={() => setPaymentOpen(false)}
      />
    </DashboardLayout>
  );
}
