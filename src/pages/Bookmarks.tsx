import { useState } from 'react';
import { Link } from 'react-router-dom';
import DashboardLayout from '@/components/DashboardLayout';
import NewsCard from '@/components/NewsCard';
import { NewsSkeleton } from '@/components/NewsResults';
import { Button } from '@/components/ui/button';
import { useBookmarkPage } from '@/contexts/BookmarkContext';
import { toArticle } from '@/lib/news';

export default function Bookmarks() {
  const [page, setPage] = useState(1);
  const bookmarks = useBookmarkPage(page);
  const rows = bookmarks.data?.bookmarks ?? [];
  return <DashboardLayout title="Saved articles">
    {bookmarks.isPending ? <NewsSkeleton /> : bookmarks.isError ? <div className="news-message" role="alert">
      <p>Saved articles could not load.</p><Button variant="outline" onClick={() => void bookmarks.refetch()}>Retry</Button>
    </div> : <>
      {rows.length ? <div className="news-grid">{rows.map(row => <NewsCard key={row.id} article={toArticle(row)} />)}</div>
        : <div className="news-message">{page === 1 ? <>No saved articles yet. <Link to="/">Browse the news</Link></> : 'No articles on this page.'}</div>}
      {(page > 1 || page < (bookmarks.data?.pagination.totalPages ?? 0)) && <div className="news-more space-x-2">
        <Button variant="outline" disabled={page === 1} onClick={() => setPage(page - 1)}>Previous</Button>
        <Button variant="outline" disabled={page >= bookmarks.data.pagination.totalPages} onClick={() => setPage(page + 1)}>Next</Button>
      </div>}
    </>}
  </DashboardLayout>;
}
