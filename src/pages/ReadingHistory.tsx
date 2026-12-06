import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import DashboardLayout from '@/components/DashboardLayout';
import { NewsSkeleton } from '@/components/NewsResults';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/contexts/AuthContext';
import { api } from '@/lib/api';
import type { NewsRow, Pagination } from '@/lib/news';

type Read = NewsRow & { history_id: string; read_at: string };

export default function ReadingHistory() {
  const [page, setPage] = useState(1);
  const { user, token } = useAuth();
  const history = useQuery({
    queryKey: ['reading-history', user?.id, page],
    queryFn: () => api.get<{ readingHistory: Read[]; pagination: Pagination }>(`/users/reading-history?page=${page}`, token),
    enabled: Boolean(token), staleTime: 0,
  });
  const rows = history.data?.readingHistory ?? [];
  return <DashboardLayout title="Reading history">
    {history.isPending ? <NewsSkeleton /> : history.isError ? <div className="news-message" role="alert">
      <p>Reading history could not load.</p><Button variant="outline" onClick={() => void history.refetch()}>Retry</Button>
    </div> : <>
      {rows.length ? <ol className="news-timeline">{rows.map(row => <li key={row.history_id}>
        <time dateTime={row.read_at}>{new Date(row.read_at).toLocaleDateString('en-GB', { dateStyle: 'medium' })}</time>
        <Link to={`/articles/${row.slug}`}>{row.title}</Link><span>{row.source}</span>
      </li>)}</ol> : <div className="news-message">No articles viewed yet.</div>}
      {(page > 1 || page < (history.data?.pagination.totalPages ?? 0)) && <div className="news-more space-x-2">
        <Button variant="outline" disabled={page === 1} onClick={() => setPage(page - 1)}>Previous</Button>
        <Button variant="outline" disabled={page >= history.data.pagination.totalPages} onClick={() => setPage(page + 1)}>Next</Button>
      </div>}
    </>}
  </DashboardLayout>;
}
