import { Link } from 'react-router-dom';
import { Bookmark, BookmarkCheck, Clock, Eye, Lock } from 'lucide-react';
import { Article } from '@/lib/types';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/contexts/AuthContext';
import { useBookmarks } from '@/contexts/BookmarkContext';
import { formatDistanceToNow } from 'date-fns';
import { cn } from '@/lib/utils';

interface ArticleCardProps {
  article: Article;
  layout?: 'grid' | 'list' | 'featured';
  className?: string;
}

const CATEGORY_COLORS: Record<string, string> = {
  politics: 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400',
  tech: 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400',
  sports: 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400',
  business: 'bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-400',
  entertainment: 'bg-pink-100 text-pink-700 dark:bg-pink-900/30 dark:text-pink-400',
};

export default function ArticleCard({ article, layout = 'grid', className }: ArticleCardProps) {
  const { isLoggedIn } = useAuth();
  const { toggleBookmark, isBookmarked } = useBookmarks();
  const saved = isBookmarked(article.id);
  const timeAgo = formatDistanceToNow(new Date(article.publishedAt), { addSuffix: true });

  const handleBookmark = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!isLoggedIn) return;
    toggleBookmark(article.id);
  };

  if (layout === 'featured') {
    return (
      <Link
        to={`/articles/${article.slug}`}
        className={cn('group relative block overflow-hidden rounded-xl bg-gray-100 dark:bg-gray-800', className)}
      >
        <div className="aspect-[16/9] overflow-hidden">
          <img
            src={article.imageUrl}
            alt={article.title}
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
          />
        </div>
        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />
        <div className="absolute bottom-0 left-0 right-0 p-4 sm:p-6">
          <div className="flex items-center gap-2 mb-2">
            {article.isBreaking && (
              <Badge className="bg-red-600 text-white text-[10px] px-2 py-0 animate-pulse">BREAKING</Badge>
            )}
            <Badge className={cn('text-[11px] capitalize', CATEGORY_COLORS[article.category])}>
              {article.category}
            </Badge>
            {article.isPremium && <Lock className="h-3 w-3 text-yellow-400" />}
          </div>
          <h2 className="text-white font-bold text-lg sm:text-xl line-clamp-2 leading-tight mb-2">
            {article.title}
          </h2>
          <div className="flex items-center gap-3 text-gray-300 text-xs">
            <span>{article.authorName}</span>
            <span>·</span>
            <span className="flex items-center gap-1"><Clock className="h-3 w-3" /> {timeAgo}</span>
            <span>·</span>
            <span className="flex items-center gap-1"><Eye className="h-3 w-3" /> {article.viewCount.toLocaleString()}</span>
          </div>
        </div>
      </Link>
    );
  }

  if (layout === 'list') {
    return (
      <div className={cn('group flex gap-4 p-3 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-800/50 transition-colors', className)}>
        <Link to={`/articles/${article.slug}`} className="shrink-0">
          <img
            src={article.imageUrl}
            alt={article.title}
            className="w-20 h-16 sm:w-24 sm:h-18 object-cover rounded-lg"
          />
        </Link>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-1.5 mb-1 flex-wrap">
            {article.isBreaking && (
              <Badge className="bg-red-600 text-white text-[10px] px-1.5 py-0">BREAKING</Badge>
            )}
            <Badge className={cn('text-[10px] capitalize px-1.5 py-0', CATEGORY_COLORS[article.category])}>
              {article.category}
            </Badge>
            {article.isPremium && <Lock className="h-3 w-3 text-yellow-500" />}
          </div>
          <Link to={`/articles/${article.slug}`}>
            <h3 className="font-medium text-sm sm:text-base line-clamp-2 leading-snug mb-1 group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors">
              {article.title}
            </h3>
          </Link>
          <div className="flex items-center gap-2 text-muted-foreground text-xs">
            <span>{timeAgo}</span>
            <span>·</span>
            <span>{article.state}</span>
            {isLoggedIn && (
              <button onClick={handleBookmark} className="ml-auto text-muted-foreground hover:text-blue-600 transition-colors">
                {saved ? <BookmarkCheck className="h-3.5 w-3.5 text-blue-600" /> : <Bookmark className="h-3.5 w-3.5" />}
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  // Default grid layout
  return (
    <div className={cn('group flex flex-col rounded-xl border bg-card overflow-hidden hover:shadow-md transition-shadow', className)}>
      <Link to={`/articles/${article.slug}`} className="overflow-hidden">
        <div className="relative aspect-[16/9] overflow-hidden">
          <img
            src={article.imageUrl}
            alt={article.title}
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
          />
          {article.isBreaking && (
            <Badge className="absolute top-2 left-2 bg-red-600 text-white text-[10px] animate-pulse">BREAKING</Badge>
          )}
          {article.isPremium && (
            <div className="absolute top-2 right-2 bg-yellow-400/90 rounded-full p-1">
              <Lock className="h-3 w-3 text-yellow-900" />
            </div>
          )}
        </div>
      </Link>
      <div className="flex flex-col flex-1 p-4">
        <div className="flex items-center gap-1.5 mb-2 flex-wrap">
          <Badge className={cn('text-[10px] capitalize', CATEGORY_COLORS[article.category])}>
            {article.category}
          </Badge>
          <Badge variant="outline" className="text-[10px] capitalize">{article.state}</Badge>
        </div>
        <Link to={`/articles/${article.slug}`} className="flex-1">
          <h3 className="font-semibold leading-snug line-clamp-2 mb-1.5 group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors">
            {article.title}
          </h3>
          <p className="text-muted-foreground text-xs line-clamp-2">{article.excerpt}</p>
        </Link>
        <div className="flex items-center justify-between mt-3 pt-3 border-t">
          <div className="text-xs text-muted-foreground space-y-0.5">
            <div className="font-medium text-foreground/70">{article.authorName}</div>
            <div className="flex items-center gap-2">
              <span className="flex items-center gap-1"><Clock className="h-3 w-3" /> {timeAgo}</span>
              <span>·</span>
              <span className="flex items-center gap-1"><Eye className="h-3 w-3" /> {article.viewCount}</span>
            </div>
          </div>
          {isLoggedIn && (
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8 shrink-0"
              onClick={handleBookmark}
              title={saved ? 'Remove bookmark' : 'Save article'}
            >
              {saved
                ? <BookmarkCheck className="h-4 w-4 text-blue-600" />
                : <Bookmark className="h-4 w-4 text-muted-foreground" />
              }
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
