import { Link } from 'react-router-dom';

export default function Footer() {
  return <footer className="news-footer">
    <div className="news-wrap">
      <Link to="/" className="nova-brand"><span aria-hidden="true">N</span> Nova<span className="nova-brand-news">News</span></Link>
      <nav aria-label="Footer navigation">
        <Link to="/search">Search</Link><Link to="/trending">Trending</Link><Link to="/ask">Ask Nova</Link><Link to="/pricing">Subscriptions</Link>
      </nav>
      <p>Coverage and source links are credited to their original publishers.</p>
    </div>
  </footer>;
}
