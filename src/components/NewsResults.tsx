import { Button } from '@/components/ui/button';
import { NewsFilters, toArticle, useNewsFeed } from '@/lib/news';
import NewsCard from './NewsCard';

export function NewsSkeleton() {
  return <div className="news-grid" role="status" aria-label="Loading articles">
    {[0, 1, 2].map(index => <div className="news-skeleton" key={index} />)}
  </div>;
}

export default function NewsResults({ filters, empty = 'No articles match these filters.' }: { filters: NewsFilters; empty?: string }) {
  const query = useNewsFeed(filters);
  if (query.isPending) return <NewsSkeleton />;
  const articles = query.data?.pages.flatMap(page => page.articles) ?? [];
  if (query.isError && !articles.length) {
    return <div className="news-message" role="alert">
      <p>The news feed is temporarily unavailable.</p>
      <Button variant="outline" onClick={() => void query.refetch()}>Retry</Button>
    </div>;
  }
  if (!articles.length) return <div className="news-message">{empty}</div>;
  return <>
    <div className="news-grid">{articles.map(row => <NewsCard key={row.id} article={toArticle(row)} />)}</div>
    {query.hasNextPage && <div className="news-more">
      {query.isFetchNextPageError && <p role="alert">The next page couldn’t load.</p>}
      <Button variant="outline" disabled={query.isFetchingNextPage} onClick={() => void query.fetchNextPage()}>
        {query.isFetchingNextPage ? 'Loading…' : query.isFetchNextPageError ? 'Retry page' : 'Load more articles'}
      </Button>
    </div>}
  </>;
}
