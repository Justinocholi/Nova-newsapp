import { useState, useMemo, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Search as SearchIcon, SlidersHorizontal } from 'lucide-react';
import { MOCK_ARTICLES } from '@/lib/mockData';
import { Category, State } from '@/lib/types';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import ArticleFeed from '@/components/ArticleFeed';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Label } from '@/components/ui/label';

export default function Search() {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialQ = searchParams.get('q') || '';

  const [query, setQuery] = useState(initialQ);
  const [submittedQuery, setSubmittedQuery] = useState(initialQ);
  const [category, setCategory] = useState<Category | 'all'>('all');
  const [state, setState] = useState<State | 'all'>('all');
  const [dateFrom, setDateFrom] = useState('');

  useEffect(() => {
    if (initialQ) setSubmittedQuery(initialQ);
  }, [initialQ]);

  const results = useMemo(() => {
    if (!submittedQuery.trim() && category === 'all' && state === 'all') return [];
    const q = submittedQuery.toLowerCase();
    return MOCK_ARTICLES.filter(a => {
      const matchesText = !q || a.title.toLowerCase().includes(q) || a.excerpt.toLowerCase().includes(q) || a.content.toLowerCase().includes(q);
      const matchesCat = category === 'all' || a.category === category;
      const matchesState = state === 'all' || a.state === state;
      const matchesDate = !dateFrom || new Date(a.publishedAt) >= new Date(dateFrom);
      return matchesText && matchesCat && matchesState && matchesDate;
    });
  }, [submittedQuery, category, state, dateFrom]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    setSubmittedQuery(query);
    setSearchParams(query ? { q: query } : {});
  };

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <Header />

      <main className="flex-1">
        <div className="bg-blue-50 dark:bg-blue-950/20 py-8">
          <div className="container max-w-2xl">
            <h1 className="text-2xl font-bold mb-4 flex items-center gap-2">
              <SearchIcon className="h-6 w-6 text-blue-600" /> Search Nova News
            </h1>
            <form onSubmit={handleSearch} className="flex gap-2">
              <Input
                placeholder="Search for news, topics, people..."
                value={query}
                onChange={e => setQuery(e.target.value)}
                className="flex-1 h-11 text-base"
                autoFocus
              />
              <Button type="submit" className="bg-blue-600 hover:bg-blue-700 h-11 px-6">
                Search
              </Button>
            </form>
          </div>
        </div>

        <div className="container py-6">
          {/* Filters */}
          <div className="flex flex-wrap items-end gap-4 mb-6 p-4 rounded-xl border bg-card">
            <SlidersHorizontal className="h-4 w-4 text-muted-foreground self-center" />
            <div>
              <Label className="text-xs mb-1.5 block">Category</Label>
              <Select value={category} onValueChange={v => setCategory(v as Category | 'all')}>
                <SelectTrigger className="w-40 h-9">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Categories</SelectItem>
                  {(['politics', 'tech', 'sports', 'business', 'entertainment'] as Category[]).map(c => (
                    <SelectItem key={c} value={c} className="capitalize">{c}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label className="text-xs mb-1.5 block">State</Label>
              <Select value={state} onValueChange={v => setState(v as State | 'all')}>
                <SelectTrigger className="w-36 h-9">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All States</SelectItem>
                  {(['national', 'lagos', 'abuja', 'kano', 'rivers'] as State[]).map(s => (
                    <SelectItem key={s} value={s} className="capitalize">{s}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label className="text-xs mb-1.5 block">Published After</Label>
              <Input
                type="date"
                value={dateFrom}
                onChange={e => setDateFrom(e.target.value)}
                className="h-9 w-40"
              />
            </div>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => { setCategory('all'); setState('all'); setDateFrom(''); }}
              className="self-end"
            >
              Clear filters
            </Button>
          </div>

          {/* Results */}
          {submittedQuery || category !== 'all' || state !== 'all' ? (
            <div>
              <p className="text-sm text-muted-foreground mb-4">
                {results.length} result{results.length !== 1 ? 's' : ''}
                {submittedQuery ? ` for "${submittedQuery}"` : ''}
              </p>
              <ArticleFeed articles={results} showFilters={false} />
            </div>
          ) : (
            <div className="text-center py-16 text-muted-foreground">
              <SearchIcon className="h-12 w-12 mx-auto mb-3 opacity-20" />
              <p className="text-lg font-medium">Search for any news topic</p>
              <p className="text-sm">Enter keywords, names, or topics to find relevant stories</p>
            </div>
          )}
        </div>
      </main>

      <Footer />
    </div>
  );
}
