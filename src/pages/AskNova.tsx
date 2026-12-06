import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { ArrowRight, ArrowUpRight } from 'lucide-react';
import PublicNewsLayout from '@/components/PublicNewsLayout';
import { api } from '@/lib/api';
import { externalUrl } from '@/lib/news';

interface Answer {
  items: { quote: string; title: string; source: string; url: string; slug: string }[];
  notice: string;
  mode: 'source-excerpts' | 'model-assisted';
}

export default function AskNova() {
  const [question, setQuestion] = useState('');
  const answer = useMutation({ mutationFn: (value: string) => api.post<Answer>('/news/ask', { question: value }) });
  return <PublicNewsLayout title="Ask Nova">
    <div className="news-page-heading"><p className="news-kicker">News intelligence</p><h1>Ask Nova</h1>
      <p className="news-deck">Ask about a story or event. Get excerpts from Nova’s collected reporting, with links to the coverage.</p>
    </div>
    <form className="news-ask-form" onSubmit={event => {
      event.preventDefault();
      if (question.trim().length >= 5 && !answer.isPending) answer.mutate(question.trim());
    }}>
      <label htmlFor="question">Your question</label>
      <textarea id="question" value={question} onChange={event => setQuestion(event.target.value)} minLength={5} maxLength={300} required rows={3} />
      <button type="submit" disabled={answer.isPending || question.trim().length < 5}>{answer.isPending ? 'Searching coverage…' : 'Find reporting'} <ArrowRight size={17} /></button>
    </form>
    {answer.isError && <p className="news-message" role="alert">{answer.error.message}</p>}
    {answer.data && <section aria-live="polite" className="news-section">
      <div className="news-section-head"><h2>{answer.data.mode === 'model-assisted' ? 'AI-selected coverage' : 'Relevant publisher excerpts'}</h2></div>
      <p className="news-status">{answer.data.notice}</p>
      <div className="news-grid">{answer.data.items.map((item, index) => <article className="news-perspective" key={index}>
        <h3>{item.source}</h3><blockquote>{item.quote}</blockquote>
        <Link to={`/articles/${item.slug}`}>{item.title}</Link>
        {externalUrl(item.url) && <a href={externalUrl(item.url)} target="_blank" rel="noopener noreferrer">Source coverage <ArrowUpRight size={14} /></a>}
      </article>)}</div>
    </section>}
  </PublicNewsLayout>;
}
