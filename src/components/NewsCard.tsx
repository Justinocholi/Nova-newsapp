import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, Bookmark, BookmarkCheck, Newspaper } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';
import { useAuth } from '@/contexts/AuthContext';
import { useBookmarks } from '@/contexts/BookmarkContext';
import { categories } from '@/lib/news';
import type { Article } from '@/lib/types';

export function NewsImage({ src, eager = false }: { src?: string; eager?: boolean }) {
  const [failed, setFailed] = useState('');
  return src && failed !== src
    ? <img src={src} alt="" loading={eager ? 'eager' : 'lazy'} decoding="async" referrerPolicy="no-referrer" onError={() => setFailed(src)} />
    : <div className="news-image-fallback" aria-hidden="true"><Newspaper strokeWidth={1} /></div>;
}

export default function NewsCard({ article, lead = false }: { article: Article; lead?: boolean }) {
  const { isLoggedIn } = useAuth();
  const { toggleBookmark, isBookmarked } = useBookmarks();
  const saved = isBookmarked(article.id);
  const formatted = new Date(article.publishedAt);
  return (
    <article className={lead ? 'news-card news-card-lead' : 'news-card'}>
      {article.imageUrl && (
        <Link aria-label={article.title} className="news-card-media" to={`/articles/${article.slug}`}>
          <NewsImage src={article.imageUrl} eager={lead} />
        </Link>
      )}
      <div className="news-card-copy">
        <div className="news-card-meta">
          <Link to={`/category/${article.category}`}>{categories[article.category]}</Link>
          {article.isBreaking && <span className="news-breaking-label">Breaking</span>}
          <time dateTime={article.publishedAt}>{Number.isNaN(formatted.getTime()) ? 'Date unavailable' : formatDistanceToNow(formatted, { addSuffix: true })}</time>
        </div>
        <h2><Link to={`/articles/${article.slug}`}>{article.title}</Link></h2>
        {article.excerpt && <p>{article.excerpt}</p>}
        <div className="news-card-footer">
          <span>{article.source || article.authorName || 'Nova News'}</span>
          {article.storyId && (article.publisherCount ?? 0) > 1 && (
            <Link to={`/stories/${article.storyId}`}>{article.publisherCount} publishers <ArrowUpRight size={13} /></Link>
          )}
          {isLoggedIn && <button type="button" aria-label={saved ? 'Remove saved article' : 'Save article'} aria-pressed={saved} onClick={() => toggleBookmark(article.id)}>
            {saved ? <BookmarkCheck size={17} /> : <Bookmark size={17} />}
          </button>}
        </div>
      </div>
    </article>
  );
}
