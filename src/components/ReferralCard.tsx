import { useState } from 'react';
import { Copy, Check, Share2, Twitter, MessageCircle, TrendingUp, Users, DollarSign } from 'lucide-react';
import { User, Referral } from '@/lib/types';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { formatDistanceToNow } from 'date-fns';

interface ReferralCardProps {
  user: User;
  referrals: Referral[];
}

const COMMISSION_RATES: Record<string, number> = {
  bronze: 20,
  silver: 20,
  gold: 20,
};

export default function ReferralCard({ user, referrals }: ReferralCardProps) {
  const [copied, setCopied] = useState(false);
  const referralLink = `https://novanews.ng/register?ref=${user.referralCode}`;

  const copyLink = async () => {
    await navigator.clipboard.writeText(referralLink);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const shareWhatsApp = () => {
    const text = encodeURIComponent(`Read Nigerian news without limits! Join Nova News and get premium access: ${referralLink}`);
    window.open(`https://wa.me/?text=${text}`, '_blank');
  };

  const shareTwitter = () => {
    const text = encodeURIComponent(`Get premium Nigerian news coverage with Nova News! Use my referral link: ${referralLink} #NovaNews #Nigeria`);
    window.open(`https://twitter.com/intent/tweet?text=${text}`, '_blank');
  };

  const tierColor: Record<string, string> = {
    bronze: 'bg-amber-100 text-amber-700',
    silver: 'bg-slate-100 text-slate-600',
    gold: 'bg-yellow-100 text-yellow-700',
  };

  return (
    <div className="space-y-6">
      {/* Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-blue-100 dark:bg-blue-900/30 flex items-center justify-center">
                <Users className="h-5 w-5 text-blue-600" />
              </div>
              <div>
                <p className="text-2xl font-bold">{user.totalReferrals}</p>
                <p className="text-sm text-muted-foreground">Total Referrals</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-green-100 dark:bg-green-900/30 flex items-center justify-center">
                <TrendingUp className="h-5 w-5 text-green-600" />
              </div>
              <div>
                <p className="text-2xl font-bold">₦{user.referralEarningsThisMonth.toLocaleString()}</p>
                <p className="text-sm text-muted-foreground">This Month</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-purple-100 dark:bg-purple-900/30 flex items-center justify-center">
                <DollarSign className="h-5 w-5 text-purple-600" />
              </div>
              <div>
                <p className="text-2xl font-bold">₦{user.referralEarningsLifetime.toLocaleString()}</p>
                <p className="text-sm text-muted-foreground">Lifetime Earnings</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Referral Link */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Your Referral Link</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex gap-2">
            <div className="flex-1 bg-gray-50 dark:bg-gray-800 rounded-lg px-3 py-2 text-sm font-mono text-muted-foreground truncate border">
              {referralLink}
            </div>
            <Button onClick={copyLink} variant="outline" size="icon" className="shrink-0">
              {copied ? <Check className="h-4 w-4 text-green-600" /> : <Copy className="h-4 w-4" />}
            </Button>
          </div>
          <div className="flex gap-2">
            <Button onClick={shareWhatsApp} variant="outline" size="sm" className="flex-1 gap-2 text-green-600 border-green-200 hover:bg-green-50">
              <MessageCircle className="h-4 w-4" /> WhatsApp
            </Button>
            <Button onClick={shareTwitter} variant="outline" size="sm" className="flex-1 gap-2 text-sky-600 border-sky-200 hover:bg-sky-50">
              <Twitter className="h-4 w-4" /> Twitter/X
            </Button>
            <Button variant="outline" size="sm" className="flex-1 gap-2" onClick={copyLink}>
              <Share2 className="h-4 w-4" /> Copy
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Commission Info */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Commission Structure</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-3 gap-3">
            {(['bronze', 'silver', 'gold'] as const).map(tier => (
              <div key={tier} className="text-center p-3 rounded-lg border">
                <Badge className={`capitalize mb-2 ${tierColor[tier]}`}>{tier}</Badge>
                <p className="text-lg font-bold">20%</p>
                <p className="text-xs text-muted-foreground">commission</p>
                <p className="text-sm font-medium text-green-600 mt-1">
                  ₦{Math.round({ bronze: 299, silver: 699, gold: 1499 }[tier] * 0.2)} / referral
                </p>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Referral Table */}
      {referrals.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Referral History</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {referrals.map(ref => (
                <div key={ref.id} className="flex items-center justify-between py-2 border-b last:border-0">
                  <div>
                    <p className="font-medium text-sm">{ref.referredUser.firstName} {ref.referredUser.lastName}</p>
                    <div className="flex items-center gap-2 mt-0.5">
                      <Badge className={`text-[10px] capitalize ${tierColor[ref.referralTier]}`}>{ref.referralTier}</Badge>
                      <span className="text-xs text-muted-foreground">
                        {formatDistanceToNow(new Date(ref.createdAt), { addSuffix: true })}
                      </span>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="font-semibold text-green-600">+₦{ref.commissionAmount}</p>
                    <p className="text-xs text-muted-foreground capitalize">{ref.status}</p>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
