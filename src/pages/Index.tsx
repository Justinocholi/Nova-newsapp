import { Link, useSearchParams } from 'react-router-dom';
import { ArrowRight, ArrowUpRight, Radio } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import PublicNewsLayout from '@/components/PublicNewsLayout';
import NewsCard from '@/components/NewsCard';
import NewsResults, { NewsSkeleton } from '@/components/NewsResults';
import { api } from '@/lib/api';
import { useAuth } from '@/contexts/AuthContext';
import { categories, regions, toArticle, useNewsBrief, useRecommendations, useTopics, type NewsMode } from '@/lib/news';

const modes: Record<NewsMode, string> = { latest: 'Latest news', top: 'Top stories', trending: 'Trending', breaking: 'Breaking news', editors: 'Editor’s picks' };

export default function Index() {
  const { token } = useAuth();
  const [params, setParams] = useSearchParams();
  const requested = params.get('view');
  const mode = requested && Object.hasOwnProperty.call(modes, requested) ? requested as NewsMode : 'latest';
  const top = useNewsBrief('top', 4);
  const breaking = useNewsBrief('breaking', 1);
  const providerStatus = useQuery({
    queryKey: ['provider-status'], staleTime: 60_000,
    queryFn: () => api.get<{ providers: { provider: string; healthy: boolean; last_success: string | null }[] }>('/news/status'),
  });
  const topics = useTopics();
  const recommendations = useRecommendations(token);
  const headlines = top.data?.articles ?? [];
  const alert = breaking.data?.articles[0];
  const providers = providerStatus.data?.providers;
  const interrupted = providers?.length && providers.every(provider => !provider.healthy);

  return <PublicNewsLayout description="Discover the latest reporting and compare coverage from multiple publishers.">
    <div className="front-page-heading">
      <div><p className="news-kicker">The newsroom</p><h1>Today’s news</h1></div>
      <time dateTime={new Date().toISOString()}>{new Intl.DateTimeFormat('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(new Date())}</time>
    </div>
    {alert && <Link className="news-flash" to={alert.story_id ? `/stories/${alert.story_id}` : `/articles/${alert.slug}`}>
      <strong><Radio size={17} /> Breaking</strong><span>{alert.title}</span><ArrowUpRight size={17} />
    </Link>}
    {Boolean(interrupted) && <p className="news-status" role="status">Sources are temporarily unavailable. Showing the most recent collected coverage.</p>}
    <div className="front-page-grid">
      <section aria-label="Top stories">
        {top.isPending ? <NewsSkeleton /> : headlines.length ? <>
          <NewsCard lead article={toArticle(headlines[0])} />
          <div className="front-lead-links">{headlines.slice(1).map(row => <Link key={row.id} to={`/articles/${row.slug}`}><span>{categories[row.category]}</span>{row.title}<ArrowUpRight size={16} /></Link>)}</div>
        </> : <div className="front-page-intro">
          <h2>Follow the stories shaping your world.</h2>
          <p>{top.isError ? 'Top stories could not load. Try again or explore a topic.' : 'Discover reporting from Nigeria, across Africa and around the world.'}</p>
          {top.isError && <button type="button" onClick={() => void top.refetch()}>Retry top stories</button>}
          <Link to="/search">Search the newsroom <ArrowRight size={17} /></Link>
        </div>}
      </section>
      <aside className="news-discover" aria-label="Explore news">
        <div className="news-side-block">
          <h2>Trending topics</h2>
          {topics.data?.topics.length ? <ol>{topics.data.topics.slice(0, 6).map(({ topic, count }) => <li key={topic}><Link to={`/search?topic=${encodeURIComponent(topic)}`}>{topic}<span>{count} {count === 1 ? 'story' : 'stories'}</span></Link></li>)}</ol> : <p>Topics appear as new coverage is collected.</p>}
        </div>
        <div className="news-side-block">
          <h2>Across Nigeria</h2>
          <div className="news-pills">{Object.entries(regions).map(([key, label]) => <Link key={key} to={`/state/${key}`}>{label}</Link>)}</div>
        </div>
        <Link className="ask-promote" to="/ask"><span><strong>Ask Nova</strong><small>Find answers in the coverage</small></span><ArrowUpRight size={20} /></Link>
      </aside>
    </div>
    {!!recommendations.data?.articles.length && <section className="news-section">
      <div className="news-section-head"><h2>Recommended for you</h2><Link to="/dashboard/interests">Manage interests</Link></div>
      <div className="news-grid">{recommendations.data.articles.slice(0, 3).map(row => <NewsCard key={row.id} article={toArticle(row)} />)}</div>
    </section>}
    <section className="news-section">
      <div className="news-section-head"><h2>{modes[mode]}</h2></div>
      <div className="news-mode-tabs" aria-label="Choose a news desk">
        {Object.entries(modes).map(([key, label]) => <button key={key} type="button" aria-pressed={mode === key} onClick={() => setParams(key === 'latest' ? {} : { view: key })}>{label}</button>)}
      </div>
      <NewsResults filters={{ mode }} empty={mode === 'latest' ? 'No publisher coverage has been collected yet.' : 'There are no stories in this section yet.'} />
    </section>
  </PublicNewsLayout>;
}
