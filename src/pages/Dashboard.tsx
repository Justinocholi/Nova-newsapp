import { Link } from 'react-router-dom';
import { CreditCard, BookmarkCheck, TrendingUp, Users, Clock, ArrowRight, AlertCircle } from 'lucide-react';
import { format } from 'date-fns';
import { useAuth } from '@/contexts/AuthContext';
import { useBookmarks } from '@/contexts/BookmarkContext';
import { MOCK_ARTICLES } from '@/lib/mockData';
import DashboardLayout from '@/components/DashboardLayout';
import ArticleCard from '@/components/ArticleCard';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';

const TIER_LIMITS: Record<string, number> = { free: 5, bronze: 50, silver: 200, gold: 999 };

export default function Dashboard() {
  const { user } = useAuth();
  const { bookmarks } = useBookmarks();

  if (!user) return null;

  const articlesRead = 3; // demo
  const limit = TIER_LIMITS[user.tier];
  const progress = Math.min((articlesRead / limit) * 100, 100);
  const recommended = MOCK_ARTICLES.slice(5, 8);
  const expiryDate = user.subscriptionEndDate ? format(new Date(user.subscriptionEndDate), 'MMMM d, yyyy') : null;

  return (
    <DashboardLayout title="Dashboard">
      <div className="space-y-6">
        {/* Welcome Banner */}
        <div className="rounded-xl bg-gradient-to-r from-blue-600 to-blue-800 text-white p-5 flex items-center justify-between">
          <div>
            <h2 className="font-bold text-lg">Good {new Date().getHours() < 12 ? 'morning' : new Date().getHours() < 18 ? 'afternoon' : 'evening'}, {user.firstName}!</h2>
            <p className="text-blue-200 text-sm mt-0.5">
              {user.tier === 'free'
                ? 'You\'re on the free plan. Upgrade for unlimited access.'
                : `Your ${user.tier} subscription is active${expiryDate ? ` until ${expiryDate}` : ''}.`
              }
            </p>
          </div>
          {user.tier === 'free' && (
            <Button asChild size="sm" className="bg-white text-blue-700 hover:bg-blue-50 shrink-0">
              <Link to="/pricing">Upgrade</Link>
            </Button>
          )}
        </div>

        {/* Stats */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {[
            { label: 'Plan', value: user.tier, icon: CreditCard, sub: expiryDate ? `Renews ${expiryDate}` : 'No subscription', color: 'text-blue-600', bg: 'bg-blue-50 dark:bg-blue-900/20' },
            { label: 'Bookmarks', value: bookmarks.size, icon: BookmarkCheck, sub: 'Saved articles', color: 'text-green-600', bg: 'bg-green-50 dark:bg-green-900/20' },
            { label: 'Referrals', value: user.totalReferrals, icon: Users, sub: `₦${user.referralEarningsLifetime.toLocaleString()} earned`, color: 'text-purple-600', bg: 'bg-purple-50 dark:bg-purple-900/20' },
            { label: 'Articles Read', value: articlesRead, icon: Clock, sub: `of ${limit === 999 ? 'unlimited' : limit + '/day'}`, color: 'text-orange-600', bg: 'bg-orange-50 dark:bg-orange-900/20' },
          ].map(stat => (
            <Card key={stat.label}>
              <CardContent className="pt-4 pb-3">
                <div className={`w-8 h-8 rounded-lg ${stat.bg} flex items-center justify-center mb-2`}>
                  <stat.icon className={`h-4 w-4 ${stat.color}`} />
                </div>
                <p className="font-bold text-xl capitalize">{stat.value}</p>
                <p className="text-xs text-muted-foreground font-medium">{stat.label}</p>
                <p className="text-xs text-muted-foreground">{stat.sub}</p>
              </CardContent>
            </Card>
          ))}
        </div>

        {/* Daily Reading Progress */}
        {user.tier === 'free' && (
          <Card>
            <CardHeader className="pb-2">
              <div className="flex items-center justify-between">
                <CardTitle className="text-sm">Daily Reading Limit</CardTitle>
                <span className="text-sm font-semibold">{articlesRead}/{limit}</span>
              </div>
            </CardHeader>
            <CardContent>
              <Progress value={progress} className="h-2" />
              <div className="flex items-start gap-2 mt-3">
                <AlertCircle className="h-4 w-4 text-amber-500 shrink-0 mt-0.5" />
                <p className="text-xs text-muted-foreground">
                  You've read {articlesRead} of {limit} free articles today. <Link to="/pricing" className="text-blue-600 hover:underline font-medium">Upgrade to Bronze</Link> for 50 articles/day.
                </p>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Quick Links */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {[
            { href: '/dashboard/subscription', label: 'Manage Subscription', desc: 'View plan details, upgrade or cancel', icon: CreditCard },
            { href: '/dashboard/referrals', label: 'Referral Program', desc: `Earn 20% commission. ${user.totalReferrals} referrals so far.`, icon: TrendingUp },
            { href: '/dashboard/bookmarks', label: 'My Bookmarks', desc: `${bookmarks.size} saved articles`, icon: BookmarkCheck },
            { href: '/dashboard/billing', label: 'Billing History', desc: 'View invoices and payment history', icon: CreditCard },
          ].map(item => (
            <Link
              key={item.href}
              to={item.href}
              className="flex items-center gap-4 p-4 rounded-xl border bg-card hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors"
            >
              <div className="w-10 h-10 rounded-lg bg-blue-50 dark:bg-blue-900/20 flex items-center justify-center shrink-0">
                <item.icon className="h-5 w-5 text-blue-600" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="font-medium text-sm">{item.label}</p>
                <p className="text-xs text-muted-foreground truncate">{item.desc}</p>
              </div>
              <ArrowRight className="h-4 w-4 text-muted-foreground shrink-0" />
            </Link>
          ))}
        </div>

        {/* Recommended */}
        <div>
          <div className="flex items-center justify-between mb-3">
            <h3 className="font-semibold">Recommended For You</h3>
            <Link to="/" className="text-sm text-blue-600 hover:underline flex items-center gap-1">
              See all <ArrowRight className="h-3 w-3" />
            </Link>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {recommended.map(a => (
              <ArticleCard key={a.id} article={a} />
            ))}
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}
