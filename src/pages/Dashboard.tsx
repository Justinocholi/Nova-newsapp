import { Link } from 'react-router-dom';
import DashboardLayout from '@/components/DashboardLayout';
import NewsCard from '@/components/NewsCard';
import { useAuth } from '@/contexts/AuthContext';
import { toArticle, useRecommendations } from '@/lib/news';
import { NewsSkeleton } from '@/components/NewsResults';

export default function Dashboard() {
  const { user, token } = useAuth();
  const feed = useRecommendations(token);
  return <DashboardLayout title={user?.firstName ? `Welcome, ${user.firstName}` : 'Your newsroom'}>
    <div className="mb-6 flex flex-wrap gap-3 text-sm">
      <Link className="underline" to="/dashboard/interests">Manage interests</Link>
      <Link className="underline" to="/dashboard/bookmarks">Saved articles</Link>
      <Link className="underline" to="/dashboard/reading-history">Recently viewed</Link>
      <Link className="underline" to="/dashboard/alerts">Breaking news alerts</Link>
    </div>
    <section><div className="news-section-head"><h2>Recommended for you</h2></div>
      {feed.isPending ? <NewsSkeleton /> : feed.isError ? <div className="news-message" role="alert">
        Recommendations could not load. <button type="button" className="underline" onClick={() => void feed.refetch()}>Retry</button>
      </div> : feed.data.articles.length ? <div className="news-grid">{feed.data.articles.map(row => <NewsCard article={toArticle(row)} key={row.id} />)}</div>
        : <div className="news-message">Follow categories or read stories to get recommendations here.</div>}
    </section>
  </DashboardLayout>;
}
