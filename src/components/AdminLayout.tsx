import { Link, useLocation, Navigate } from 'react-router-dom';
import { LayoutDashboard, FileText, Users, BarChart2, ChevronRight, Shield } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import Header from './Header';
import { cn } from '@/lib/utils';

const NAV_ITEMS = [
  { href: '/admin/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { href: '/admin/articles', label: 'Articles', icon: FileText },
  { href: '/admin/users', label: 'Users', icon: Users },
  { href: '/admin/analytics', label: 'Analytics', icon: BarChart2 },
];

interface AdminLayoutProps {
  children: React.ReactNode;
  title: string;
}

export default function AdminLayout({ children, title }: AdminLayoutProps) {
  const { isLoggedIn, isAdmin, isInitializing } = useAuth();
  const location = useLocation();

  if (isInitializing) return null;
  if (!isLoggedIn) return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  if (!isAdmin) return <Navigate to="/" replace />;

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <Header />

      <div className="flex-1 container py-6">
        <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
          {/* Sidebar */}
          <aside className="lg:col-span-1">
            <div className="rounded-xl border bg-card overflow-hidden">
              <div className="p-3 bg-blue-600 text-white flex items-center gap-2">
                <Shield className="h-4 w-4" />
                <span className="font-bold text-sm">Admin Panel</span>
              </div>
              {NAV_ITEMS.map(item => {
                const active = location.pathname === item.href;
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
            </div>
          </aside>

          {/* Main */}
          <main className="lg:col-span-4">
            <h1 className="text-xl font-bold mb-5">{title}</h1>
            {children}
          </main>
        </div>
      </div>
    </div>
  );
}
