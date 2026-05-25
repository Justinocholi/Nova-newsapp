import { Check, X } from 'lucide-react';
import { TIER_PRICING } from '@/lib/mockData';
import { Tier } from '@/lib/types';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { useAuth } from '@/contexts/AuthContext';
import { useNavigate } from 'react-router-dom';
import { cn } from '@/lib/utils';

interface SubscriptionComparisonProps {
  onSelectTier?: (tier: Tier) => void;
  currentTier?: Tier;
}

const ALL_FEATURES = [
  { key: 'articles_per_day', label: 'Articles per day' },
  { key: 'ad_free', label: 'Ad-free experience' },
  { key: 'offline', label: 'Offline reading' },
  { key: 'creator', label: 'Creator tools' },
  { key: 'newsletter', label: 'Exclusive newsletters' },
  { key: 'priority', label: 'Priority stories' },
  { key: 'editor', label: 'Editor access' },
  { key: 'early', label: 'Early access' },
  { key: 'badge', label: 'Subscriber badge' },
];

const TIER_FEATURES: Record<Tier, Record<string, boolean | string>> = {
  free: { articles_per_day: '5/day', ad_free: false, offline: false, creator: false, newsletter: false, priority: false, editor: false, early: false, badge: false },
  bronze: { articles_per_day: '50/day', ad_free: true, offline: true, creator: false, newsletter: false, priority: false, editor: false, early: false, badge: false },
  silver: { articles_per_day: '200/day', ad_free: true, offline: true, creator: true, newsletter: true, priority: false, editor: false, early: false, badge: false },
  gold: { articles_per_day: 'Unlimited', ad_free: true, offline: true, creator: true, newsletter: true, priority: true, editor: true, early: true, badge: true },
};

const TIER_HIGHLIGHT: Record<Tier, string> = {
  free: '',
  bronze: '',
  silver: 'ring-2 ring-blue-600',
  gold: 'ring-2 ring-yellow-500',
};

export default function SubscriptionComparison({ onSelectTier, currentTier }: SubscriptionComparisonProps) {
  const { isLoggedIn } = useAuth();
  const navigate = useNavigate();

  const handleSelect = (tier: Tier) => {
    if (tier === 'free') return;
    if (!isLoggedIn) { navigate('/register'); return; }
    if (onSelectTier) onSelectTier(tier);
  };

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      {TIER_PRICING.map(plan => {
        const isCurrent = currentTier === plan.tier;
        const features = TIER_FEATURES[plan.tier];

        return (
          <div
            key={plan.tier}
            className={cn(
              'relative flex flex-col rounded-2xl border bg-card p-6',
              TIER_HIGHLIGHT[plan.tier],
              plan.tier === 'silver' && 'shadow-lg',
            )}
          >
            {plan.tier === 'silver' && (
              <Badge className="absolute -top-3 left-1/2 -translate-x-1/2 bg-blue-600 text-white text-xs">Most Popular</Badge>
            )}
            {plan.tier === 'gold' && (
              <Badge className="absolute -top-3 left-1/2 -translate-x-1/2 bg-yellow-500 text-white text-xs">Best Value</Badge>
            )}

            <div className="mb-4">
              <h3 className={cn(
                'font-bold text-lg capitalize',
                plan.tier === 'gold' && 'text-yellow-600',
                plan.tier === 'silver' && 'text-blue-600',
              )}>
                {plan.name}
              </h3>
              <div className="mt-2 flex items-end gap-1">
                <span className="text-3xl font-black">
                  {plan.priceNaira === 0 ? 'Free' : `₦${plan.priceNaira.toLocaleString()}`}
                </span>
                {plan.priceNaira > 0 && <span className="text-muted-foreground text-sm mb-1">/month</span>}
              </div>
            </div>

            <ul className="space-y-2.5 flex-1 mb-6">
              {ALL_FEATURES.map(feat => {
                const val = features[feat.key];
                const enabled = val !== false;
                return (
                  <li key={feat.key} className="flex items-center gap-2 text-sm">
                    {typeof val === 'string' ? (
                      <>
                        <Check className="h-4 w-4 text-green-500 shrink-0" />
                        <span><span className="font-medium">{val}</span> {feat.key !== 'articles_per_day' ? feat.label : 'articles'}</span>
                      </>
                    ) : enabled ? (
                      <>
                        <Check className="h-4 w-4 text-green-500 shrink-0" />
                        <span>{feat.label}</span>
                      </>
                    ) : (
                      <>
                        <X className="h-4 w-4 text-gray-300 shrink-0" />
                        <span className="text-muted-foreground">{feat.label}</span>
                      </>
                    )}
                  </li>
                );
              })}
            </ul>

            {isCurrent ? (
              <Button variant="outline" disabled className="w-full">Current Plan</Button>
            ) : plan.tier === 'free' ? (
              <Button variant="outline" className="w-full" disabled={isLoggedIn}>
                {isLoggedIn ? 'Free Tier' : 'Get Started Free'}
              </Button>
            ) : (
              <Button
                className={cn(
                  'w-full',
                  plan.tier === 'gold' ? 'bg-yellow-500 hover:bg-yellow-600 text-white' : 'bg-blue-600 hover:bg-blue-700 text-white',
                )}
                onClick={() => handleSelect(plan.tier)}
              >
                {currentTier && currentTier !== 'free'
                  ? TIER_PRICING.findIndex(t => t.tier === plan.tier) > TIER_PRICING.findIndex(t => t.tier === currentTier)
                    ? 'Upgrade'
                    : 'Downgrade'
                  : 'Subscribe'
                }
              </Button>
            )}
          </div>
        );
      })}
    </div>
  );
}
