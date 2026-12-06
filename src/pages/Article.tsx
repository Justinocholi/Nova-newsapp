import { Link, useParams } from 'react-router-dom';
import { useMutation, useQuery } from '@tanstack/react-query';
import { ArrowLeft, ArrowUpRight, Bookmark, BookmarkCheck } from 'lucide-react';
import PublicNewsLayout from '@/components/PublicNewsLayout';
import { NewsImage } from '@/components/NewsCard';
import { NewsSkeleton } from '@/components/NewsResults';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/contexts/AuthContext';
import { useBookmarks } from '@/contexts/BookmarkContext';
import { api, ApiError } from '@/lib/api';
import { categories, toArticle, type NewsRow } from '@/lib/news';

export default function Article() {
  const { slug } = useParams();
  const { token, isLoggedIn, isInitializing, user } = useAuth();
  const { isBookmarked, toggleBookmark } = useBookmarks();
  const query = useQuery({
    queryKey: ['article', slug, user?.id, user?.tier],
    queryFn: () => api.get<{ article: NewsRow }>(`/articles/${encodeURIComponent(slug)}`, token),
    enabled: Boolean(slug) && !isInitializing,
    staleTime: 60_000,
    refetchOnWindowFocus: false,
    retry: (count, error) => !(error instanceof ApiError && error.status === 404) && count < 1,
  });
  const summary = useMutation({
    mutationFn: (articleSlug: string) => api.post<{ points: string[]; mode: 'model-assisted' | 'source-excerpts' }>(
      `/news/summary/${encodeURIComponent(articleSlug)}`,
    ),
  });
  if (query.isPending) return <PublicNewsLayout><NewsSkeleton /></PublicNewsLayout>;
  if (!query.data) return <PublicNewsLayout title="Article unavailable">
    <div className="news-message" role="alert">
      <p>{query.error instanceof ApiError && query.error.status === 404 ? 'This article could not be found.' : 'This article could not load.'}</p>
      <Button variant="outline" onClick={() => void query.refetch()}>Retry</Button><Link to="/">Back to home</Link>
    </div>
  </PublicNewsLayout>;
  const article = toArticle(query.data.article);
  const saved = isBookmarked(article.id);
  return <PublicNewsLayout title={article.title} description={article.excerpt.slice(0, 160)}>
    <article className="news-article">
      <Link className="news-back" to={`/category/${article.category}`}><ArrowLeft size={17} /> {categories[article.category]}</Link>
      <h1>{article.title}</h1>
      <div className="news-byline">
        <span>{article.source || article.authorName || 'Nova News'}</span>
        <time dateTime={article.publishedAt}>{new Date(article.publishedAt).toLocaleString('en-GB', { dateStyle: 'long', timeStyle: 'short' })}</time>
        {isLoggedIn && <Button variant="outline" size="sm" aria-pressed={saved} onClick={() => toggleBookmark(article.id)}>
          {saved ? <BookmarkCheck size={16} /> : <Bookmark size={16} />}{saved ? 'Saved' : 'Save article'}
        </Button>}
      </div>
      {article.excerpt && <p className="news-deck">{article.excerpt}</p>}
      {article.imageUrl && <figure className="news-article-image"><NewsImage src={article.imageUrl} eager /></figure>}
      {!!article.takeaways?.length && <section className="news-insights"><h2>Key takeaways</h2><ul>{article.takeaways.map((text, index) => <li key={index}>{text}</li>)}</ul></section>}
      {!article.isPremium && article.sourceUrl && (article.excerpt || article.content) && <section className="news-insights">
        <h2>Article summary</h2>
        {summary.data && summary.variables === article.slug ? <>
          <p className="news-status">{summary.data.mode === 'model-assisted' ? 'AI-selected excerpts' : 'Excerpts from the available reporting'}</p>
          {summary.data.points.length ? <ul>{summary.data.points.map((point, index) => <li key={index}>{point}</li>)}</ul>
            : <p>There is not enough text to summarize this article.</p>}
        </> : <Button variant="outline" size="sm" disabled={summary.isPending} onClick={() => summary.mutate(article.slug)}>
          {summary.isPending ? 'Reading coverage…' : 'Summarize article'}
        </Button>}
        {summary.isError && summary.variables === article.slug && <p role="alert">{summary.error.message}</p>}
      </section>}
      {article.content && <div className="news-article-copy">{article.content.split(/\n+/).map((paragraph, index) => <p key={index}>{paragraph}</p>)}</div>}
      {article.isTruncated && <Link className="news-strong-link" to="/pricing">See subscription options <ArrowUpRight size={17} /></Link>}
      <div className="news-article-links">
        {article.sourceUrl && <a className="news-strong-link" href={article.sourceUrl} target="_blank" rel="noopener noreferrer">
          {new URL(article.sourceUrl).hostname === 'news.google.com' ? 'Open coverage on Google News' : `Read at ${article.source || 'the publisher'}`} <ArrowUpRight size={17} />
        </a>}
        {article.storyId && <Link className="news-strong-link" to={`/stories/${article.storyId}`}>Explore this story <ArrowUpRight size={17} /></Link>}
      </div>
    </article>
  </PublicNewsLayout>;
}
