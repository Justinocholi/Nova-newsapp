import { Link } from 'react-router-dom';
import { Twitter, Facebook, Instagram, Youtube, Mail } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { useState } from 'react';

export default function Footer() {
  const [email, setEmail] = useState('');
  const [subscribed, setSubscribed] = useState(false);

  const handleNewsletter = (e: React.FormEvent) => {
    e.preventDefault();
    if (email.trim()) {
      setSubscribed(true);
      setEmail('');
    }
  };

  return (
    <footer className="bg-gray-900 text-gray-300 mt-16">
      <div className="container py-12">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
          {/* Brand */}
          <div className="lg:col-span-2">
            <Link to="/" className="flex items-center gap-2 mb-4">
              <div className="w-8 h-8 rounded-lg bg-blue-600 flex items-center justify-center">
                <span className="text-white text-sm font-black">N</span>
              </div>
              <span className="text-white font-bold text-lg">Nova News</span>
            </Link>
            <p className="text-sm text-gray-400 mb-4 max-w-sm">
              Nigeria's premier subscription news platform. Get trusted journalism, in-depth analysis, and real-time updates from across the country.
            </p>
            {/* Newsletter */}
            {subscribed ? (
              <div className="text-green-400 text-sm font-medium">
                Thanks for subscribing to our newsletter!
              </div>
            ) : (
              <form onSubmit={handleNewsletter} className="flex gap-2 max-w-sm">
                <Input
                  type="email"
                  value={email}
                  onChange={e => setEmail(e.target.value)}
                  placeholder="your@email.com"
                  className="bg-gray-800 border-gray-700 text-white placeholder:text-gray-500 h-9"
                  required
                />
                <Button type="submit" size="sm" className="bg-blue-600 hover:bg-blue-700 shrink-0">
                  <Mail className="h-4 w-4" />
                </Button>
              </form>
            )}
            <p className="text-xs text-gray-500 mt-2">Subscribe to our weekly newsletter. No spam.</p>
          </div>

          {/* Quick Links */}
          <div>
            <h3 className="text-white font-semibold mb-4 text-sm uppercase tracking-wider">Quick Links</h3>
            <ul className="space-y-2 text-sm">
              {[
                { label: 'Home', href: '/' },
                { label: 'Pricing', href: '/pricing' },
                { label: 'Search', href: '/search' },
                { label: 'Lagos News', href: '/state/lagos' },
                { label: 'Abuja News', href: '/state/abuja' },
                { label: 'National', href: '/state/national' },
              ].map(link => (
                <li key={link.href}>
                  <Link to={link.href} className="hover:text-white hover:text-blue-400 transition-colors">
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Company */}
          <div>
            <h3 className="text-white font-semibold mb-4 text-sm uppercase tracking-wider">Company</h3>
            <ul className="space-y-2 text-sm">
              {[
                { label: 'About Us', href: '#' },
                { label: 'Contact', href: '#' },
                { label: 'Advertise', href: '#' },
                { label: 'Privacy Policy', href: '#' },
                { label: 'Terms of Service', href: '#' },
                { label: 'Careers', href: '#' },
              ].map(link => (
                <li key={link.label}>
                  <Link to={link.href} className="hover:text-white hover:text-blue-400 transition-colors">
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="border-t border-gray-800 mt-8 pt-8 flex flex-col sm:flex-row items-center justify-between gap-4">
          <p className="text-sm text-gray-500">
            &copy; {new Date().getFullYear()} Nova News Ltd. All rights reserved. RC: 1234567
          </p>
          <div className="flex items-center gap-3">
            {[
              { Icon: Twitter, href: '#', label: 'Twitter' },
              { Icon: Facebook, href: '#', label: 'Facebook' },
              { Icon: Instagram, href: '#', label: 'Instagram' },
              { Icon: Youtube, href: '#', label: 'YouTube' },
            ].map(({ Icon, href, label }) => (
              <a
                key={label}
                href={href}
                aria-label={label}
                className="w-8 h-8 rounded-full bg-gray-800 hover:bg-blue-600 flex items-center justify-center transition-colors"
              >
                <Icon className="h-4 w-4" />
              </a>
            ))}
          </div>
        </div>
      </div>
    </footer>
  );
}
