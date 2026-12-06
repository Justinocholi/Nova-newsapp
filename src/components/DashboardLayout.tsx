import { Link, useLocation, Navigate } from 'react-router-dom';
import { User, CreditCard, Bookmark, Clock, Users, LayoutDashboard, ChevronRight, Receipt, Bell, SlidersHorizontal } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import Header from './Header';
import Footer from './Footer';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';

const NAV_ITEMS = [
  { href: '/dashboard', label: 'Overview', icon: LayoutDashboard, exact: true },
  { href: '/dashboard/profile', label: 'Profile', icon: User },
  { href: '/dashboard/interests', label: 'News interests', icon: SlidersHorizontal },
  { href: '/dashboard/alerts', label: 'News alerts', icon: Bell },
  { href: '/dashboard/subscription', label: 'Subscription', icon: CreditCard },
  { href: '/dashboard/billing', label: 'Billing', icon: Receipt },
  { href: '/dashboard/bookmarks', label: 'Bookmarks', icon: Bookmark },
  { href: '/dashboard/reading-history', label: 'Reading History', icon: Clock },
  { href: '/dashboard/referrals', label: 'Referrals', icon: Users },
];

const TIER_COLORS: Record<string, string> = {
  free: 'bg-gray-100 text-gray-600',
  bronze: 'bg-amber-100 text-amber-700',
  silver: 'bg-slate-100 text-slate-600',
  gold: 'bg-yellow-100 text-yellow-700',
};

interface DashboardLayoutProps {
  children: React.ReactNode;
  title: string;
}

export default function DashboardLayout({ children, title }: DashboardLayoutProps) {
  const { user, isLoggedIn, isInitializing } = useAuth();
  const location = useLocation();

  if (isInitializing) return null;
  if (!isLoggedIn) {
    return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  }

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <Header />

      <div className="flex-1 container py-6">
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
          {/* Sidebar */}
          <aside className="lg:col-span-1">
            {/* User Card */}
            <div className="rounded-xl border bg-card p-4 mb-4">
              <div className="flex items-center gap-3 mb-3">
                <div className="w-10 h-10 rounded-full bg-blue-100 dark:bg-blue-900/40 flex items-center justify-center font-bold text-blue-700 text-sm shrink-0">
                  {user?.firstName[0]}{user?.lastName[0]}
                </div>
                <div className="min-w-0">
                  <p className="font-semibold text-sm truncate">{user?.firstName} {user?.lastName}</p>
                  <Badge className={cn('text-[10px] capitalize', TIER_COLORS[user?.tier || 'free'])}>
                    {user?.tier} plan
                  </Badge>
                </div>
              </div>
            </div>

            {/* Nav */}
            <nav className="rounded-xl border bg-card overflow-hidden">
              {NAV_ITEMS.map(item => {
                const active = item.exact
                  ? location.pathname === item.href
                  : location.pathname.startsWith(item.href);
                return (
                  <Link
                    key={item.href}
                    to={item.href}
                    className={cn(
                      'flex items-center justify-between px-4 py-3 text-sm transition-colors border-b last:border-0',
                      active
                        ? 'bg-blue-50 dark:bg-blue-900/20 text-blue-600 font-medium'
                        : 'text-muted-foreground hover:bg-gray-50 dark:hover:bg-gray-800'
                    )}
                  >
                    <span className="flex items-center gap-2.5">
                      <item.icon className="h-4 w-4" />
                      {item.label}
                    </span>
                    {active && <ChevronRight className="h-3.5 w-3.5" />}
                  </Link>
                );
              })}
            </nav>
          </aside>

          {/* Main */}
          <main className="lg:col-span-3">
            <h1 className="text-xl font-bold mb-5">{title}</h1>
            {children}
          </main>
        </div>
      </div>

      <Footer />
    </div>
  );
}
