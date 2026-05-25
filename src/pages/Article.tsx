import { useMemo, useEffect } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { Clock, Eye, Bookmark, BookmarkCheck, Share2, Lock, ArrowLeft, Tag } from 'lucide-react';
import { formatDistanceToNow, format } from 'date-fns';
import { MOCK_ARTICLES } from '@/lib/mockData';
import { useAuth } from '@/contexts/AuthContext';
import { useBookmarks } from '@/contexts/BookmarkContext';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import ArticleCard from '@/components/ArticleCard';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { useToast } from '@/hooks/use-toast';

const CATEGORY_COLORS: Record<string, string> = {
  politics: 'bg-red-100 text-red-700',
  tech: 'bg-blue-100 text-blue-700',
  sports: 'bg-green-100 text-green-700',
  business: 'bg-purple-100 text-purple-700',
  entertainment: 'bg-pink-100 text-pink-700',
};

export default function Article() {
  const { slug } = useParams<{ slug: string }>();
  const { user, isLoggedIn } = useAuth();
  const { toggleBookmark, isBookmarked } = useBookmarks();
  const { toast } = useToast();
  const navigate = useNavigate();

  const article = useMemo(() => MOCK_ARTICLES.find(a => a.slug === slug), [slug]);
  const relatedArticles = useMemo(() =>
    MOCK_ARTICLES
      .filter(a => a.id !== article?.id && a.category === article?.category)
      .slice(0, 3),
    [article]
  );

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [slug]);

  if (!article) {
    return (
      <div className="min-h-screen bg-background flex flex-col">
        <Header />
        <div className="flex-1 flex items-center justify-center text-center p-8">
          <div>
            <h1 className="text-2xl font-bold mb-2">Article not found</h1>
            <p className="text-muted-foreground mb-4">This article may have been removed or the URL is incorrect.</p>
            <Button onClick={() => navigate('/')}>Back to Home</Button>
          </div>
        </div>
      </div>
    );
  }

  const canReadFull = !article.isPremium || (user && user.tier !== 'free');
  const saved = isBookmarked(article.id);
  const timeAgo = formatDistanceToNow(new Date(article.publishedAt), { addSuffix: true });

  const handleBookmark = () => {
    if (!isLoggedIn) {
      toast({ title: 'Sign in required', description: 'Create a free account to save articles.', variant: 'destructive' });
      return;
    }
    toggleBookmark(article.id);
    toast({ title: saved ? 'Removed from bookmarks' : 'Article saved!', description: saved ? '' : 'Find it in your bookmarks.' });
  };

  const handleShare = async () => {
    try {
      await navigator.share({ title: article.title, url: window.location.href });
    } catch {
      await navigator.clipboard.writeText(window.location.href);
      toast({ title: 'Link copied!', description: 'Article URL copied to clipboard.' });
    }
  };

  const paragraphs = article.content.split('</p>').filter(Boolean);
  const previewContent = paragraphs.slice(0, 2).join('</p>') + '</p>';
  const displayContent = canReadFull ? article.content : previewContent;

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <Header />

      <main className="flex-1">
        <div className="container py-6">
          {/* Back Button */}
          <button
            onClick={() => navigate(-1)}
            className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground mb-6 transition-colors"
          >
            <ArrowLeft className="h-4 w-4" /> Back
          </button>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            {/* Article */}
            <article className="lg:col-span-2">
              {/* Meta */}
              <div className="flex flex-wrap items-center gap-2 mb-4">
                {article.isBreaking && (
                  <Badge className="bg-red-600 text-white animate-pulse">BREAKING</Badge>
                )}
                <Badge className={CATEGORY_COLORS[article.category] + ' capitalize'}>{article.category}</Badge>
                <Badge variant="outline" className="capitalize">{article.state}</Badge>
                {article.isPremium && (
                  <Badge className="bg-yellow-100 text-yellow-700 gap-1">
                    <Lock className="h-3 w-3" /> Premium
                  </Badge>
                )}
              </div>

              <h1 className="text-2xl sm:text-3xl font-black leading-tight mb-4">{article.title}</h1>

              <div className="flex items-center gap-4 text-sm text-muted-foreground mb-6">
                <span className="font-medium text-foreground">{article.authorName}</span>
                <Separator orientation="vertical" className="h-4" />
                <span className="flex items-center gap-1"><Clock className="h-3.5 w-3.5" /> {timeAgo}</span>
                <Separator orientation="vertical" className="h-4" />
                <span className="flex items-center gap-1"><Eye className="h-3.5 w-3.5" /> {article.viewCount.toLocaleString()} views</span>
              </div>

              {/* Actions */}
              <div className="flex items-center gap-2 mb-6">
                <Button variant="outline" size="sm" onClick={handleBookmark} className="gap-2">
                  {saved ? <BookmarkCheck className="h-4 w-4 text-blue-600" /> : <Bookmark className="h-4 w-4" />}
                  {saved ? 'Saved' : 'Save'}
                </Button>
                <Button variant="outline" size="sm" onClick={handleShare} className="gap-2">
                  <Share2 className="h-4 w-4" /> Share
                </Button>
              </div>

              {/* Hero Image */}
              <div className="rounded-xl overflow-hidden mb-6 aspect-[16/9]">
                <img src={article.imageUrl} alt={article.title} className="w-full h-full object-cover" />
              </div>

              {/* Article Content */}
              <div
                className="prose prose-gray dark:prose-invert max-w-none prose-headings:font-bold prose-p:leading-relaxed prose-p:text-foreground/90"
                dangerouslySetInnerHTML={{ __html: displayContent }}
              />

              {/* Paywall */}
              {!canReadFull && (
                <div className="mt-6 relative">
                  <div className="absolute -top-12 left-0 right-0 h-12 bg-gradient-to-t from-white dark:from-gray-900 to-transparent" />
                  <div className="rounded-2xl border-2 border-blue-200 dark:border-blue-800 bg-blue-50 dark:bg-blue-900/20 p-6 text-center">
                    <div className="w-12 h-12 rounded-full bg-blue-100 dark:bg-blue-900/40 flex items-center justify-center mx-auto mb-3">
                      <Lock className="h-6 w-6 text-blue-600" />
                    </div>
                    <h3 className="text-lg font-bold mb-1">This is premium content</h3>
                    <p className="text-muted-foreground text-sm mb-4">
                      Subscribe to Nova News to read this full article and unlock unlimited premium stories.
                    </p>
                    <div className="flex flex-col sm:flex-row gap-2 justify-center">
                      {!isLoggedIn && (
                        <Button variant="outline" asChild>
                          <Link to="/login">Sign In</Link>
                        </Button>
                      )}
                      <Button asChild className="bg-blue-600 hover:bg-blue-700">
                        <Link to="/pricing">Subscribe from ₦299/month</Link>
                      </Button>
                    </div>
                  </div>
                </div>
              )}

              {/* Tags */}
              <div className="mt-6 flex flex-wrap gap-2">
                <Tag className="h-4 w-4 text-muted-foreground" />
                {[article.category, article.state, 'Nigeria'].map(tag => (
                  <span key={tag} className="px-2 py-0.5 rounded-full bg-gray-100 dark:bg-gray-800 text-xs capitalize">{tag}</span>
                ))}
              </div>
            </article>

            {/* Sidebar */}
            <aside className="space-y-6">
              <div className="sticky top-20">
                {/* Author */}
                <div className="rounded-xl border bg-card p-4 mb-4">
                  <h3 className="font-semibold text-sm mb-3">About the Author</h3>
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-blue-100 dark:bg-blue-900/40 flex items-center justify-center font-bold text-blue-700">
                      {article.authorName?.[0]}
                    </div>
                    <div>
                      <p className="font-medium text-sm">{article.authorName}</p>
                      <p className="text-xs text-muted-foreground">Nova News Correspondent</p>
                    </div>
                  </div>
                </div>

                {/* Related Articles */}
                {relatedArticles.length > 0 && (
                  <div className="rounded-xl border bg-card p-4">
                    <h3 className="font-semibold text-sm mb-3">Related Stories</h3>
                    <div className="space-y-1">
                      {relatedArticles.map(a => (
                        <ArticleCard key={a.id} article={a} layout="list" />
                      ))}
                    </div>
                  </div>
                )}

                {/* Subscribe CTA */}
                {!isLoggedIn && (
                  <div className="rounded-xl bg-gradient-to-br from-blue-600 to-blue-800 text-white p-4 mt-4">
                    <h3 className="font-bold mb-1">Read without limits</h3>
                    <p className="text-blue-100 text-xs mb-3">Subscribe to Nova News from just ₦299/month.</p>
                    <Button asChild size="sm" className="w-full bg-white text-blue-700 hover:bg-blue-50">
                      <Link to="/pricing">View Plans</Link>
                    </Button>
                  </div>
                )}
              </div>
            </aside>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
}
