import { useState, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { TrendingUp, Zap, Globe, ChevronRight } from 'lucide-react';
import { MOCK_ARTICLES } from '@/lib/mockData';
import { Category, State } from '@/lib/types';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import ArticleCard from '@/components/ArticleCard';
import ArticleFeed from '@/components/ArticleFeed';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { useAuth } from '@/contexts/AuthContext';

const STATES: Array<{ value: State; label: string; emoji: string }> = [
  { value: 'lagos', label: 'Lagos', emoji: '🌆' },
  { value: 'abuja', label: 'Abuja', emoji: '🏛️' },
  { value: 'kano', label: 'Kano', emoji: '🕌' },
  { value: 'rivers', label: 'Rivers', emoji: '⛵' },
  { value: 'national', label: 'National', emoji: '🇳🇬' },
];

export default function Index() {
  const { isLoggedIn } = useAuth();
  const [selectedCategory, setSelectedCategory] = useState<Category | 'all'>('all');
  const [selectedState, setSelectedState] = useState<State | 'all'>('all');

  const breakingNews = useMemo(() => MOCK_ARTICLES.find(a => a.isBreaking), []);
  const featuredArticles = useMemo(() => MOCK_ARTICLES.slice(0, 4), []);
  const trendingArticles = useMemo(
    () => [...MOCK_ARTICLES].sort((a, b) => b.viewCount - a.viewCount).slice(0, 5),
    []
  );

  const filteredArticles = useMemo(() => {
    return MOCK_ARTICLES.filter(a => {
      if (selectedCategory !== 'all' && a.category !== selectedCategory) return false;
      if (selectedState !== 'all' && a.state !== selectedState) return false;
      return true;
    });
  }, [selectedCategory, selectedState]);

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <Header />

      <main className="flex-1">
        {/* Breaking News Ticker */}
        {breakingNews && (
          <div className="bg-red-600 text-white py-2">
            <div className="container flex items-center gap-3">
              <Badge className="bg-white text-red-600 shrink-0 text-xs font-bold animate-pulse">BREAKING</Badge>
              <Link
                to={`/articles/${breakingNews.slug}`}
                className="text-sm font-medium hover:underline truncate"
              >
                {breakingNews.title}
              </Link>
            </div>
          </div>
        )}

        {/* Hero Section */}
        {!isLoggedIn && (
          <section className="relative overflow-hidden bg-gradient-to-br from-blue-900 via-blue-800 to-blue-700 text-white py-16 lg:py-24">
            <div className="container relative">
              <div className="max-w-2xl">
                <Badge className="bg-blue-500/30 text-blue-100 border-blue-400/40 mb-4">
                  🇳🇬 Nigeria's Premier News Platform
                </Badge>
                <h1 className="text-4xl lg:text-5xl font-black leading-tight mb-4">
                  Stay Informed with <span className="text-blue-300">Nova News</span>
                </h1>
                <p className="text-blue-100 text-lg mb-8 leading-relaxed">
                  Trusted journalism covering politics, business, tech, sports, and entertainment from across Nigeria. Subscribe from just ₦299/month.
                </p>
                <div className="flex flex-wrap gap-3">
                  <Button size="lg" asChild className="bg-white text-blue-800 hover:bg-blue-50 font-bold">
                    <Link to="/register">Start Reading Free</Link>
                  </Button>
                  <Button size="lg" variant="outline" asChild className="border-white/40 text-white hover:bg-white/10">
                    <Link to="/pricing">View Pricing</Link>
                  </Button>
                </div>
                <div className="flex items-center gap-6 mt-8 text-sm text-blue-200">
                  <span className="flex items-center gap-1.5"><Zap className="h-4 w-4" /> 5 free articles/day</span>
                  <span className="flex items-center gap-1.5"><Globe className="h-4 w-4" /> All 36 states</span>
                  <span className="flex items-center gap-1.5"><TrendingUp className="h-4 w-4" /> Earn via referrals</span>
                </div>
              </div>
            </div>
          </section>
        )}

        <div className="container py-8 space-y-12">
          {/* Featured Stories */}
          <section>
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-xl font-bold">Featured Stories</h2>
              <Link to="/search" className="text-sm text-blue-600 hover:underline flex items-center gap-1">
                See all <ChevronRight className="h-3 w-3" />
              </Link>
            </div>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <ArticleCard article={featuredArticles[0]} layout="featured" />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {featuredArticles.slice(1).map(a => (
                  <ArticleCard key={a.id} article={a} />
                ))}
              </div>
            </div>
          </section>

          {/* Browse by State */}
          <section>
            <h2 className="text-xl font-bold mb-4">Browse by Region</h2>
            <div className="flex flex-wrap gap-2">
              {STATES.map(s => (
                <Link
                  key={s.value}
                  to={`/state/${s.value}`}
                  className="flex items-center gap-2 px-4 py-2 rounded-full border bg-card hover:bg-blue-50 dark:hover:bg-blue-900/20 hover:border-blue-300 transition-colors text-sm font-medium"
                >
                  <span>{s.emoji}</span> {s.label}
                </Link>
              ))}
            </div>
          </section>

          <div className="grid grid-cols-1 xl:grid-cols-3 gap-8">
            {/* Main Feed */}
            <div className="xl:col-span-2 space-y-4">
              <h2 className="text-xl font-bold">Latest News</h2>
              <ArticleFeed
                articles={filteredArticles}
                showFilters={true}
                onCategoryChange={setSelectedCategory}
                onStateChange={setSelectedState}
                selectedCategory={selectedCategory}
                selectedState={selectedState}
              />
            </div>

            {/* Sidebar */}
            <aside className="space-y-6">
              {/* Trending */}
              <div className="rounded-xl border bg-card p-4">
                <div className="flex items-center gap-2 mb-4">
                  <TrendingUp className="h-4 w-4 text-red-500" />
                  <h3 className="font-bold text-sm uppercase tracking-wide">Trending Now</h3>
                </div>
                <div className="space-y-1">
                  {trendingArticles.map(article => (
                    <ArticleCard key={article.id} article={article} layout="list" />
                  ))}
                </div>
              </div>

              {/* Subscription CTA */}
              {!isLoggedIn && (
                <div className="rounded-xl bg-gradient-to-br from-blue-600 to-blue-800 text-white p-5">
                  <h3 className="font-bold text-lg mb-2">Go Premium</h3>
                  <p className="text-blue-100 text-sm mb-4">
                    Unlock unlimited articles, ad-free reading, and exclusive content from just ₦299/month.
                  </p>
                  <Button asChild className="w-full bg-white text-blue-700 hover:bg-blue-50 font-semibold">
                    <Link to="/pricing">View Plans</Link>
                  </Button>
                </div>
              )}

              {/* Categories */}
              <div className="rounded-xl border bg-card p-4">
                <h3 className="font-bold text-sm uppercase tracking-wide mb-3">Categories</h3>
                <div className="space-y-1">
                  {(['politics', 'tech', 'sports', 'business', 'entertainment'] as Category[]).map(cat => {
                    const count = MOCK_ARTICLES.filter(a => a.category === cat).length;
                    return (
                      <Link
                        key={cat}
                        to={`/state/national?category=${cat}`}
                        className="flex items-center justify-between py-1.5 px-2 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors text-sm capitalize"
                      >
                        <span>{cat}</span>
                        <Badge variant="secondary" className="text-xs">{count}</Badge>
                      </Link>
                    );
                  })}
                </div>
              </div>
            </aside>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
}
