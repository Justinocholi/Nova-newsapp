import { Link, useParams, useSearchParams } from 'react-router-dom';
import PublicNewsLayout from '@/components/PublicNewsLayout';
import NewsResults from '@/components/NewsResults';
import { categories, regions, type NewsMode } from '@/lib/news';
import type { Category, State } from '@/lib/types';

export default function ByState({ mode }: { mode?: NewsMode }) {
  const { state, category } = useParams();
  const [params] = useSearchParams();
  const validState = state && Object.prototype.hasOwnProperty.call(regions, state) ? state as State : undefined;
  const categoryName = category ?? params.get('category');
  const validCategory = categoryName && Object.prototype.hasOwnProperty.call(categories, categoryName) ? categoryName as Category : undefined;
  const invalid = (state && !validState) || (categoryName && !validCategory);
  const title = mode === 'trending' ? 'Trending news' : validState ? regions[validState] : validCategory ? categories[validCategory] : 'News desk';
  return <PublicNewsLayout title={title}>
    <div className="news-page-heading"><h1>{title}</h1></div>
    {validState && <nav className="news-pills" aria-label="Regions">{Object.entries(regions).map(([key, label]) => <Link key={key} aria-current={key === validState ? 'page' : undefined} to={`/state/${key}`}>{label}</Link>)}</nav>}
    <div className="news-section">{invalid ? <div className="news-message">This desk does not exist. <Link to="/search">Search coverage</Link></div>
      : <NewsResults filters={{ state: validState, category: validCategory, mode }} empty="No coverage is available for this desk yet." />}
    </div>
  </PublicNewsLayout>;
}
