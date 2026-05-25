import { useState } from 'react';
import { formatDistanceToNow } from 'date-fns';
import { History, Trash2, ExternalLink } from 'lucide-react';
import { MOCK_ARTICLES } from '@/lib/mockData';
import { Link } from 'react-router-dom';
import DashboardLayout from '@/components/DashboardLayout';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';

// Demo reading history: last 8 articles with timestamps
const HISTORY = MOCK_ARTICLES.slice(0, 8).map((a, i) => ({
  article: a,
  readAt: new Date(Date.now() - i * 3 * 60 * 60 * 1000).toISOString(),
  durationSeconds: Math.floor(Math.random() * 300) + 60,
}));

const CATEGORY_COLORS: Record<string, string> = {
  politics: 'bg-red-100 text-red-700',
  tech: 'bg-blue-100 text-blue-700',
  sports: 'bg-green-100 text-green-700',
  business: 'bg-purple-100 text-purple-700',
  entertainment: 'bg-pink-100 text-pink-700',
};

export default function ReadingHistory() {
  const [history, setHistory] = useState(HISTORY);

  const clearHistory = () => setHistory([]);

  const totalTime = history.reduce((s, h) => s + h.durationSeconds, 0);
  const avgTime = history.length > 0 ? Math.round(totalTime / history.length) : 0;

  return (
    <DashboardLayout title="Reading History">
      <div className="space-y-4">
        {/* Stats */}
        <div className="grid grid-cols-3 gap-3 text-center">
          {[
            { label: 'Articles Read', value: history.length },
            { label: 'Total Time', value: `${Math.round(totalTime / 60)}m` },
            { label: 'Avg. Duration', value: `${Math.round(avgTime / 60)}m` },
          ].map(s => (
            <div key={s.label} className="rounded-xl border bg-card p-3">
              <p className="text-xl font-bold">{s.value}</p>
              <p className="text-xs text-muted-foreground">{s.label}</p>
            </div>
          ))}
        </div>

        {history.length > 0 && (
          <div className="flex justify-end">
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button variant="ghost" size="sm" className="text-red-600 hover:bg-red-50 gap-1.5 text-xs">
                  <Trash2 className="h-3.5 w-3.5" /> Clear History
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Clear reading history?</AlertDialogTitle>
                  <AlertDialogDescription>This will remove all articles from your reading history. This cannot be undone.</AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Cancel</AlertDialogCancel>
                  <AlertDialogAction onClick={clearHistory} className="bg-red-600 hover:bg-red-700">Clear History</AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </div>
        )}

        {history.length === 0 ? (
          <div className="text-center py-16 text-muted-foreground">
            <History className="h-12 w-12 mx-auto mb-3 opacity-20" />
            <p className="text-lg font-medium">No reading history</p>
            <p className="text-sm">Articles you read will appear here</p>
          </div>
        ) : (
          <div className="rounded-xl border bg-card divide-y overflow-hidden">
            {history.map(({ article, readAt, durationSeconds }) => (
              <div key={article.id} className="flex items-center gap-4 p-4 hover:bg-gray-50 dark:hover:bg-gray-800/50 transition-colors">
                <img
                  src={article.imageUrl}
                  alt={article.title}
                  className="w-16 h-12 rounded-lg object-cover shrink-0"
                />
                <div className="flex-1 min-w-0">
                  <Link
                    to={`/articles/${article.slug}`}
                    className="font-medium text-sm line-clamp-1 hover:text-blue-600 transition-colors"
                  >
                    {article.title}
                  </Link>
                  <div className="flex items-center gap-2 mt-1 flex-wrap">
                    <Badge className={`text-[10px] capitalize ${CATEGORY_COLORS[article.category]}`}>{article.category}</Badge>
                    <span className="text-xs text-muted-foreground">{formatDistanceToNow(new Date(readAt), { addSuffix: true })}</span>
                    <span className="text-xs text-muted-foreground">· {Math.round(durationSeconds / 60)}m read</span>
                  </div>
                </div>
                <Link to={`/articles/${article.slug}`} className="shrink-0">
                  <Button size="icon" variant="ghost" className="h-8 w-8">
                    <ExternalLink className="h-3.5 w-3.5" />
                  </Button>
                </Link>
              </div>
            ))}
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
