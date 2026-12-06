import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import DashboardLayout from '@/components/DashboardLayout';
import { NewsSkeleton } from '@/components/NewsResults';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/contexts/AuthContext';
import { api } from '@/lib/api';
import type { NewsAlert } from '@/lib/news';

export default function NewsAlerts() {
  const { token, user } = useAuth();
  const cache = useQueryClient();
  const key = ['news-account', 'alerts', user?.id];
  const query = useQuery({
    queryKey: key, enabled: Boolean(token),
    queryFn: () => api.get<{ alerts: NewsAlert[] }>('/news-account/alerts', token),
    refetchInterval: 60_000,
  });
  const read = useMutation({
    mutationFn: () => api.post('/news-account/alerts/read', undefined, token),
    onSuccess: () => cache.invalidateQueries({ queryKey: key }),
    onError: error => toast.error(error.message),
  });
  return <DashboardLayout title="Breaking news alerts">
    <div className="mb-4 flex flex-wrap justify-between items-center gap-3">
      <Link to="/dashboard/interests" className="underline">Manage notification preferences</Link>
      {query.data?.alerts.some(alert => !alert.read_at) && <Button variant="outline" disabled={read.isPending} onClick={() => read.mutate()}>Mark all as read</Button>}
    </div>
    {query.isPending ? <NewsSkeleton /> : query.isError ? <div className="news-message" role="alert">
      Alerts could not load. <Button variant="outline" onClick={() => void query.refetch()}>Retry</Button>
    </div> : query.data.alerts.length ? <ol className="news-timeline">{query.data.alerts.map(alert => <li key={alert.story_id}>
      <time dateTime={alert.created_at}>{new Date(alert.created_at).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' })}</time>
      <Link to={`/stories/${alert.story_id}`}>{alert.headline}</Link><span>{alert.read_at ? 'Read' : 'New'}</span>
    </li>)}</ol> : <div className="news-message">No alerts yet. Follow topics or categories and enable breaking alerts to receive coverage here.</div>}
  </DashboardLayout>;
}
