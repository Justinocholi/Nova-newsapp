import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import type { Article, Category, State } from '@/lib/types';

export const categories: Record<Category, string> = {
  nigeria: 'Nigeria', africa: 'Africa', world: 'World', politics: 'Politics',
  business: 'Business', tech: 'Technology', science: 'Science', health: 'Health',
  sports: 'Sports', entertainment: 'Entertainment', education: 'Education', security: 'Security',
};

export const regions: Record<State, string> = {
  national: 'National', lagos: 'Lagos', abuja: 'Abuja', kano: 'Kano', rivers: 'Rivers',
};

export type NewsMode = 'latest' | 'top' | 'trending' | 'breaking' | 'editors';

export interface NewsFilters {
  mode?: NewsMode;
  q?: string;
  state?: string;
  category?: string;
  country?: string;
  source?: string;
  from?: string;
  to?: string;
  topic?: string;
}

export interface NewsRow {
  id: string;
  title: string;
  slug: string;
  content?: string;
  excerpt?: string;
  image_url?: string;
  source?: string;
  source_url?: string;
  category: Category;
  state: State;
  country?: string;
  published_at: string;
  view_count?: number;
  is_premium?: boolean;
  is_breaking?: boolean;
  is_editors_pick?: boolean;
  is_truncated?: boolean;
  story_id?: string;
  publisher_count?: number;
  takeaways?: string[];
  author_first_name?: string;
  author_last_name?: string;
}

interface FeedPage {
  articles: NewsRow[];
  nextPage: number | null;
}

export interface Pagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export type Preferences = { categories: Category[]; topics: string[]; breaking_alerts: boolean };
export type NewsAlert = { story_id: string; headline: string; created_at: string; read_at?: string };
export type Story = {
  story: { id: string; headline: string; category: Category; terms: string[] };
  articles: NewsRow[];
  related: NewsRow[];
  perspectives: { title: string; source: string; url: string; takeaways: string[]; publishedAt: string }[];
};

export function externalUrl(value?: string) {
  try {
    const parsed = new URL(value || '');
    return parsed.protocol === 'https:' && !parsed.username && !parsed.password ? parsed.href : undefined;
  } catch {
    return undefined;
  }
}

export function toArticle(row: NewsRow): Article {
  return {
    id: row.id, title: row.title, slug: row.slug, content: row.content || '',
    excerpt: row.excerpt || '', imageUrl: externalUrl(row.image_url) || '',
    source: row.source, sourceUrl: externalUrl(row.source_url), category: row.category,
    state: row.state || 'national', country: row.country, publishedAt: row.published_at,
    viewCount: row.view_count ?? 0, isPremium: Boolean(row.is_premium), isBreaking: Boolean(row.is_breaking),
    isEditorsPick: row.is_editors_pick, isTruncated: row.is_truncated,
    storyId: row.story_id, publisherCount: row.publisher_count, takeaways: row.takeaways,
    authorName: [row.author_first_name, row.author_last_name].filter(Boolean).join(' '),
  };
}

function readFeed(filters: NewsFilters, page = 1, limit = 18) {
  const query = new URLSearchParams({ page: String(page), limit: String(limit) });
  for (const [key, value] of Object.entries(filters)) if (value) query.set(key, value);
  return api.get<FeedPage>(`/news/feed?${query.toString()}`);
}

export function useNewsFeed(filters: NewsFilters) {
  return useInfiniteQuery({
    queryKey: ['news-feed', filters], initialPageParam: 1,
    queryFn: ({ pageParam }) => readFeed(filters, pageParam),
    getNextPageParam: page => page.nextPage ?? undefined,
    staleTime: 45_000,
  });
}

export function useNewsBrief(mode: NewsMode, limit: number) {
  return useQuery({
    queryKey: ['news-brief', mode, limit], queryFn: () => readFeed({ mode }, 1, limit),
    staleTime: 45_000,
  });
}

export function useTopics() {
  return useQuery({
    queryKey: ['news-topics'], queryFn: () => api.get<{
      topics: { topic: string; count: number }[]; sources: string[]; countries: string[];
    }>('/news/topics'),
  });
}

export function useRecommendations(token: string | null) {
  return useQuery({
    queryKey: ['news-account', 'recommendations', token],
    queryFn: () => api.get<{ articles: NewsRow[] }>('/news-account/recommendations', token),
    enabled: Boolean(token), staleTime: 30_000,
  });
}
