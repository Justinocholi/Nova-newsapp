import { useMemo, useState } from 'react';
import { BookmarkX, Bookmark } from 'lucide-react';
import { MOCK_ARTICLES } from '@/lib/mockData';
import { useBookmarks } from '@/contexts/BookmarkContext';
import DashboardLayout from '@/components/DashboardLayout';
import ArticleFeed from '@/components/ArticleFeed';
import { Button } from '@/components/ui/button';
import { Link } from 'react-router-dom';

export default function Bookmarks() {
  const { bookmarks, toggleBookmark } = useBookmarks();

  const bookmarkedArticles = useMemo(
    () => MOCK_ARTICLES.filter(a => bookmarks.has(a.id)),
    [bookmarks]
  );

  return (
    <DashboardLayout title="My Bookmarks">
      <div className="space-y-4">
        {bookmarkedArticles.length > 0 && (
          <div className="flex items-center justify-between">
            <p className="text-sm text-muted-foreground">
              {bookmarkedArticles.length} saved article{bookmarkedArticles.length !== 1 ? 's' : ''}
            </p>
            <Button
              variant="ghost"
              size="sm"
              className="text-red-600 hover:text-red-700 hover:bg-red-50 gap-1.5 text-xs"
              onClick={() => bookmarkedArticles.forEach(a => toggleBookmark(a.id))}
            >
              <BookmarkX className="h-3.5 w-3.5" /> Clear All
            </Button>
          </div>
        )}

        {bookmarkedArticles.length === 0 ? (
          <div className="text-center py-16 text-muted-foreground">
            <Bookmark className="h-12 w-12 mx-auto mb-3 opacity-20" />
            <p className="text-lg font-medium">No bookmarks yet</p>
            <p className="text-sm mb-4">Save articles while reading to find them here</p>
            <Button asChild className="bg-blue-600 hover:bg-blue-700">
              <Link to="/">Browse Articles</Link>
            </Button>
          </div>
        ) : (
          <ArticleFeed articles={bookmarkedArticles} showFilters={false} />
        )}
      </div>
    </DashboardLayout>
  );
}
