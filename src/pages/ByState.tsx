import { useState, useMemo } from 'react';
import { useParams, useSearchParams, Link } from 'react-router-dom';
import { MapPin } from 'lucide-react';
import { MOCK_ARTICLES } from '@/lib/mockData';
import { Category, State } from '@/lib/types';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import ArticleFeed from '@/components/ArticleFeed';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

const STATES: Array<{ value: State; label: string; emoji: string; description: string }> = [
  { value: 'national', label: 'National', emoji: '🇳🇬', description: 'Coverage from across Nigeria' },
  { value: 'lagos', label: 'Lagos', emoji: '🌆', description: 'Nigeria\'s commercial capital' },
  { value: 'abuja', label: 'Abuja', emoji: '🏛️', description: 'Federal Capital Territory' },
  { value: 'kano', label: 'Kano', emoji: '🕌', description: 'Northern Nigeria\'s largest city' },
  { value: 'rivers', label: 'Rivers', emoji: '⛵', description: 'Niger Delta region' },
];

export default function ByState() {
  const { state: stateParam } = useParams<{ state: string }>();
  const [searchParams] = useSearchParams();
  const initialCategory = (searchParams.get('category') as Category | null) || 'all';
  const [selectedCategory, setSelectedCategory] = useState<Category | 'all'>(initialCategory as Category | 'all');

  const currentState = STATES.find(s => s.value === stateParam) || STATES[0];

  const articles = useMemo(() => {
    return MOCK_ARTICLES.filter(a => {
      const matchesState = a.state === stateParam;
      const matchesCat = selectedCategory === 'all' || a.category === selectedCategory;
      return matchesState && matchesCat;
    });
  }, [stateParam, selectedCategory]);

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <Header />

      <main className="flex-1">
        {/* Hero */}
        <div className="bg-gradient-to-r from-blue-700 to-blue-900 text-white py-8">
          <div className="container">
            <div className="flex items-center gap-3 mb-1">
              <MapPin className="h-5 w-5 text-blue-300" />
              <span className="text-blue-200 text-sm">Regional News</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-black flex items-center gap-2">
              <span className="text-3xl">{currentState.emoji}</span>
              {currentState.label} News
            </h1>
            <p className="text-blue-200 text-sm mt-1">{currentState.description}</p>
          </div>
        </div>

        <div className="container py-6 space-y-6">
          {/* State Selector */}
          <div className="flex flex-wrap gap-2">
            {STATES.map(s => (
              <Button
                key={s.value}
                variant={s.value === stateParam ? 'default' : 'outline'}
                size="sm"
                asChild
                className={s.value === stateParam ? 'bg-blue-600 hover:bg-blue-700' : ''}
              >
                <Link to={`/state/${s.value}`} className="gap-1.5">
                  <span>{s.emoji}</span> {s.label}
                </Link>
              </Button>
            ))}
          </div>

          {/* Stats */}
          <p className="text-sm text-muted-foreground">
            Showing <strong>{articles.length}</strong> articles from {currentState.label}
          </p>

          <ArticleFeed
            articles={articles}
            showFilters={true}
            onCategoryChange={setSelectedCategory}
            selectedCategory={selectedCategory}
          />
        </div>
      </main>

      <Footer />
    </div>
  );
}
