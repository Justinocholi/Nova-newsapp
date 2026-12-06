import { useSearchParams } from 'react-router-dom';
import { Search as SearchIcon } from 'lucide-react';
import PublicNewsLayout from '@/components/PublicNewsLayout';
import NewsResults from '@/components/NewsResults';
import { categories, useTopics, type NewsFilters } from '@/lib/news';

function SearchFilters({ current, sources, countries, onApply }: {
  current: URLSearchParams;
  sources: string[];
  countries: string[];
  onApply: (params: URLSearchParams) => void;
}) {
  return <form className="news-search-form" onSubmit={event => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const next = new URLSearchParams();
    for (const [key, value] of data) if (String(value).trim()) next.set(key, String(value).trim());
    if (current.get('topic') && !next.has('q')) next.set('topic', current.get('topic')!);
    onApply(next);
  }}>
    <label className="news-search-input"><span className="sr-only">Search keywords</span><SearchIcon size={20} />
      <input name="q" maxLength={160} placeholder="Search headlines, topics or events" defaultValue={current.get('q') ?? ''} />
    </label>
    <div className="news-search-filters">
      <label>Category<select name="category" defaultValue={current.get('category') ?? ''}>
        <option value="">All categories</option>
        {Object.entries(categories).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
      </select></label>
      <label>Country<select name="country" defaultValue={current.get('country') ?? ''}>
        <option value="">All countries</option>
        {[...new Set(['NG', ...countries, current.get('country')].filter(Boolean))].map(country =>
          <option value={country} key={country}>{country === 'NG' ? 'Nigeria' : country}</option>)}
      </select></label>
      <label>Publisher<input name="source" list="news-publishers" placeholder="Any publisher" defaultValue={current.get('source') ?? ''} maxLength={140} /></label>
      <datalist id="news-publishers">{sources.map(source => <option key={source} value={source} />)}</datalist>
      <label>From date<input type="date" name="from" defaultValue={current.get('from') ?? ''} /></label>
      <label>To date<input type="date" name="to" defaultValue={current.get('to') ?? ''} /></label>
    </div>
    <div className="news-form-actions"><button type="submit">Search coverage</button>
      {current.size > 0 && <button type="button" onClick={() => onApply(new URLSearchParams())}>Clear filters</button>}
    </div>
  </form>;
}

export default function Search() {
  const [params, setParams] = useSearchParams();
  const topics = useTopics();
  const filters: NewsFilters = Object.fromEntries(
    ['q', 'category', 'country', 'source', 'from', 'to', 'topic'].map(key => [key, params.get(key) ?? ''])
  );
  return <PublicNewsLayout title="Search">
    <div className="news-page-heading"><h1>Search the newsroom</h1></div>
    <SearchFilters key={params.toString()} current={params} sources={topics.data?.sources ?? []} countries={topics.data?.countries ?? []} onApply={setParams} />
    {!!topics.data?.topics.length && <div className="news-topic-row">
      <strong>Suggested topics</strong>
      <div className="news-pills">{topics.data.topics.slice(0, 8).map(({ topic }) => <button type="button" key={topic} onClick={() => setParams({ topic })}>{topic}</button>)}</div>
    </div>}
    <section className="news-section"><div className="news-section-head"><h2>{filters.q ? `Results for “${filters.q}”` : filters.topic ? `Topic: ${filters.topic}` : 'Latest coverage'}</h2></div>
      <NewsResults filters={filters} />
    </section>
  </PublicNewsLayout>;
}
