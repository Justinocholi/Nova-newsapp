import { useEffect } from 'react';
import Footer from '@/components/Footer';
import Header from '@/components/Header';

export default function PublicNewsLayout({ title, description, children }: {
  title?: string;
  description?: string;
  children: React.ReactNode;
}) {
  useEffect(() => {
    const previousTitle = document.title;
    const meta = document.querySelector('meta[name="description"]');
    const previousDescription = meta?.getAttribute('content');
    document.title = title ? `${title} | Nova News` : 'Nova News';
    if (description) meta?.setAttribute('content', description);
    return () => {
      document.title = previousTitle;
      if (previousDescription !== null && previousDescription !== undefined) meta?.setAttribute('content', previousDescription);
    };
  }, [title, description]);
  return <div className="news-site">
    <a href="#main-content" className="news-skip">Skip to content</a>
    <Header />
    <main className="news-wrap news-main" id="main-content">{children}</main>
    <Footer />
  </div>;
}
