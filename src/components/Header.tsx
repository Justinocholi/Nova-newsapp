import { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { ArrowUpRight, Bell, Bookmark, Menu, Moon, Search, Sun, X } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/contexts/AuthContext';
import { useTheme } from '@/hooks/useTheme';
import { categories } from '@/lib/news';

const primary = [
  { label: 'Latest', path: '/' },
  { label: 'Trending', path: '/trending' },
  { label: 'Nigeria', path: '/category/nigeria' },
  { label: 'Africa', path: '/category/africa' },
  { label: 'World', path: '/category/world' },
];

export default function Header() {
  const { user, isAdmin, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');

  function search(event: React.FormEvent) {
    event.preventDefault();
    const value = query.trim();
    if (!value) return;
    navigate('/search?' + new URLSearchParams({ q: value }));
    setOpen(false);
  }

  async function signOut() {
    try {
      await logout();
      setOpen(false);
      navigate('/');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Sign-out failed.');
    }
  }

  return <header className="masthead">
    <div className="news-wrap masthead-main">
      <Link to="/" aria-label="Nova News home" className="nova-brand"><span aria-hidden="true">N</span> Nova<span className="nova-brand-news">News</span></Link>
      <nav className="masthead-primary" aria-label="Main navigation">
        {primary.map(item => <NavLink end to={item.path} key={item.path}>{item.label}</NavLink>)}
      </nav>
      <div className="masthead-actions">
        <Link to="/search" aria-label="Search news"><Search size={19} /></Link>
        {user && <>
          <Link className="masthead-account-icon" to="/dashboard/bookmarks" aria-label="Saved articles"><Bookmark size={18} /></Link>
          <Link className="masthead-account-icon" to="/dashboard/alerts" aria-label="Breaking news alerts"><Bell size={18} /></Link>
        </>}
        <button type="button" onClick={toggleTheme} aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}>{theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}</button>
        {user ? <Link className="masthead-login" to="/dashboard">Account</Link> : <Link className="masthead-login" to="/login">Sign in</Link>}
        <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} aria-controls="nova-menu" aria-label={open ? 'Close menu' : 'Open menu'}>
          {open ? <X size={20} /> : <Menu size={20} />}
        </button>
      </div>
    </div>
    <div className="masthead-nav">
      <nav className="news-wrap masthead-categories" aria-label="News categories">
        {Object.entries(categories).map(([key, label]) => <NavLink to={`/category/${key}`} key={key}>{label}</NavLink>)}
        <NavLink className="masthead-ask" to="/ask">Ask Nova <ArrowUpRight size={14} /></NavLink>
      </nav>
    </div>
    {open && <div className="masthead-dropdown" id="nova-menu">
      <div className="news-wrap">
        <form onSubmit={search} className="masthead-search"><input value={query} onChange={event => setQuery(event.target.value)} placeholder="Search Nova News" aria-label="Search Nova News" maxLength={160} /><button type="submit" aria-label="Submit search"><Search size={19} /></button></form>
        <nav aria-label="More navigation">
          {[...primary.slice(0, 2), { label: 'Ask Nova', path: '/ask' }, { label: 'Subscriptions', path: '/pricing' },
            ...(user ? [
              { label: 'Your account', path: '/dashboard' }, { label: 'Saved articles', path: '/dashboard/bookmarks' },
              { label: 'Breaking news alerts', path: '/dashboard/alerts' },
            ] : [{ label: 'Create account', path: '/register' }]),
            ...(isAdmin ? [{ label: 'Admin', path: '/admin/dashboard' }] : []),
          ].map(item => <Link to={item.path} key={item.path} onClick={() => setOpen(false)}>{item.label}</Link>)}
          {user && <button type="button" onClick={() => void signOut()}>Sign out</button>}
        </nav>
      </div>
    </div>}
  </header>;
}
