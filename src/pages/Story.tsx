import { Link, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowUpRight } from 'lucide-react';
import PublicNewsLayout from '@/components/PublicNewsLayout';
import NewsCard from '@/components/NewsCard';
import { NewsSkeleton } from '@/components/NewsResults';
import { api } from '@/lib/api';
import { categories, externalUrl, toArticle, type Story as StoryResponse } from '@/lib/news';
import { Button } from '@/components/ui/button';

export default function Story() {
  const { id } = useParams();
  const query = useQuery({
    queryKey: ['story', id],
    queryFn: () => api.get<StoryResponse>(`/news/stories/${encodeURIComponent(id)}`),
    enabled: Boolean(id),
  });
  if (query.isPending) return <PublicNewsLayout><NewsSkeleton /></PublicNewsLayout>;
  if (!query.data) return <PublicNewsLayout title="Story unavailable"><div className="news-message" role="alert">
    <p>This story could not be loaded.</p><Button variant="outline" onClick={() => void query.refetch()}>Retry</Button>
  </div></PublicNewsLayout>;
  const { story, articles, perspectives, related } = query.data;
  const latest = articles[articles.length - 1];
  return <PublicNewsLayout title={story.headline} description={latest.excerpt?.slice(0, 160)}>
    <div className="news-page-heading"><p className="news-kicker">{categories[story.category]}</p><h1>{story.headline}</h1>
      {latest.excerpt && <p className="news-deck">{latest.excerpt} <span className="news-muted">— {latest.source}</span></p>}
    </div>
    {perspectives.length > 0 && <section className="news-section">
      <div className="news-section-head"><h2>What publishers reported</h2></div>
      <div className="news-grid">{perspectives.map(view => {
        const link = externalUrl(view.url);
        return <article className="news-perspective" key={view.url}><h3>{view.source}</h3><p>{view.title}</p>
          <ul>{view.takeaways.map((point, index) => <li key={index}>{point}</li>)}</ul>
          {link && <a href={link} target="_blank" rel="noopener noreferrer">Source coverage <ArrowUpRight size={14} /></a>}
        </article>;
      })}</div>
    </section>}
    <section className="news-section"><div className="news-section-head"><h2>Coverage timeline</h2></div>
      <ol className="news-timeline">{articles.map(row => <li key={row.id}>
        <time dateTime={row.published_at}>{new Date(row.published_at).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' })}</time>
        <Link to={`/articles/${row.slug}`}>{row.title}</Link><span>{row.source}</span>
      </li>)}</ol>
    </section>
    {!!related.length && <section className="news-section"><div className="news-section-head"><h2>Related stories</h2></div>
      <div className="news-grid">{related.map(row => <NewsCard key={row.id} article={toArticle(row)} />)}</div>
    </section>}
  </PublicNewsLayout>;
}
