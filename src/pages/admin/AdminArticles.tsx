import { useState } from 'react';
import { Plus, Search, Edit2, Trash2, Star, Eye, Lock } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';
import { MOCK_ARTICLES } from '@/lib/mockData';
import { Article, Category, State } from '@/lib/types';
import AdminLayout from '@/components/AdminLayout';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';

const CATEGORY_COLORS: Record<string, string> = {
  politics: 'bg-red-100 text-red-700',
  tech: 'bg-blue-100 text-blue-700',
  sports: 'bg-green-100 text-green-700',
  business: 'bg-purple-100 text-purple-700',
  entertainment: 'bg-pink-100 text-pink-700',
};

export default function AdminArticles() {
  const { toast } = useToast();
  const [articles, setArticles] = useState(MOCK_ARTICLES);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<Category | 'all'>('all');
  const [createOpen, setCreateOpen] = useState(false);
  const [editArticle, setEditArticle] = useState<Article | null>(null);
  const [form, setForm] = useState({
    title: '',
    excerpt: '',
    content: '',
    imageUrl: '',
    category: 'tech' as Category,
    state: 'national' as State,
    isPremium: false,
    isBreaking: false,
  });

  const filtered = articles.filter(a => {
    const matchesSearch = !search || a.title.toLowerCase().includes(search.toLowerCase());
    const matchesCat = categoryFilter === 'all' || a.category === categoryFilter;
    return matchesSearch && matchesCat;
  });

  const setFormField = (key: string) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) =>
    setForm(prev => ({ ...prev, [key]: e.target.value }));

  const openCreate = () => {
    setForm({ title: '', excerpt: '', content: '', imageUrl: '', category: 'tech', state: 'national', isPremium: false, isBreaking: false });
    setCreateOpen(true);
  };

  const openEdit = (article: Article) => {
    setEditArticle(article);
    setForm({
      title: article.title,
      excerpt: article.excerpt,
      content: article.content,
      imageUrl: article.imageUrl,
      category: article.category,
      state: article.state,
      isPremium: article.isPremium,
      isBreaking: article.isBreaking,
    });
  };

  const handleSave = () => {
    if (!form.title.trim()) return;

    if (editArticle) {
      setArticles(prev => prev.map(a => a.id === editArticle.id ? { ...a, ...form } : a));
      setEditArticle(null);
      toast({ title: 'Article updated', description: 'Changes have been saved.' });
    } else {
      const newArticle: Article = {
        id: String(Date.now()),
        slug: form.title.toLowerCase().replace(/[^a-z0-9]+/g, '-') + '-' + Date.now(),
        viewCount: 0,
        publishedAt: new Date().toISOString(),
        authorName: 'Admin',
        ...form,
      };
      setArticles(prev => [newArticle, ...prev]);
      setCreateOpen(false);
      toast({ title: 'Article created', description: 'New article has been published.' });
    }
  };

  const handleDelete = (id: string) => {
    setArticles(prev => prev.filter(a => a.id !== id));
    toast({ title: 'Article deleted', description: 'The article has been removed.' });
  };

  const isOpen = createOpen || !!editArticle;
  const closeDialog = () => { setCreateOpen(false); setEditArticle(null); };

  return (
    <AdminLayout title="Article Management">
      <div className="space-y-4">
        {/* Toolbar */}
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-48">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search articles..."
              value={search}
              onChange={e => setSearch(e.target.value)}
              className="pl-9 h-9"
            />
          </div>
          <Select value={categoryFilter} onValueChange={v => setCategoryFilter(v as Category | 'all')}>
            <SelectTrigger className="w-40 h-9">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Categories</SelectItem>
              {(['politics', 'tech', 'sports', 'business', 'entertainment'] as Category[]).map(c => (
                <SelectItem key={c} value={c} className="capitalize">{c}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button onClick={openCreate} size="sm" className="bg-blue-600 hover:bg-blue-700 gap-2 ml-auto">
            <Plus className="h-4 w-4" /> New Article
          </Button>
        </div>

        <p className="text-sm text-muted-foreground">{filtered.length} articles</p>

        {/* Table */}
        <div className="rounded-xl border bg-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 dark:bg-gray-800">
                <tr>
                  <th className="text-left px-4 py-3 font-medium text-xs uppercase tracking-wide text-muted-foreground">Article</th>
                  <th className="text-left px-4 py-3 font-medium text-xs uppercase tracking-wide text-muted-foreground hidden sm:table-cell">Category</th>
                  <th className="text-left px-4 py-3 font-medium text-xs uppercase tracking-wide text-muted-foreground hidden md:table-cell">Views</th>
                  <th className="text-left px-4 py-3 font-medium text-xs uppercase tracking-wide text-muted-foreground hidden lg:table-cell">Published</th>
                  <th className="text-right px-4 py-3 font-medium text-xs uppercase tracking-wide text-muted-foreground">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {filtered.slice(0, 20).map(article => (
                  <tr key={article.id} className="hover:bg-gray-50 dark:hover:bg-gray-800/50">
                    <td className="px-4 py-3">
                      <div className="flex items-start gap-3">
                        <img src={article.imageUrl} alt="" className="w-10 h-8 rounded object-cover shrink-0" />
                        <div className="min-w-0">
                          <p className="font-medium line-clamp-1">{article.title}</p>
                          <div className="flex items-center gap-1 mt-0.5">
                            {article.isPremium && <Lock className="h-3 w-3 text-yellow-500" />}
                            {article.isBreaking && <Badge className="bg-red-600 text-white text-[9px] px-1 py-0">BREAKING</Badge>}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 hidden sm:table-cell">
                      <Badge className={cn('capitalize text-xs', CATEGORY_COLORS[article.category])}>{article.category}</Badge>
                    </td>
                    <td className="px-4 py-3 hidden md:table-cell text-muted-foreground">
                      <span className="flex items-center gap-1"><Eye className="h-3 w-3" /> {article.viewCount}</span>
                    </td>
                    <td className="px-4 py-3 hidden lg:table-cell text-muted-foreground text-xs">
                      {formatDistanceToNow(new Date(article.publishedAt), { addSuffix: true })}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-1">
                        <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => openEdit(article)}>
                          <Edit2 className="h-3.5 w-3.5" />
                        </Button>
                        <Button size="icon" variant="ghost" className="h-7 w-7 text-red-600 hover:bg-red-50" onClick={() => handleDelete(article.id)}>
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Create/Edit Dialog */}
      <Dialog open={isOpen} onOpenChange={closeDialog}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editArticle ? 'Edit Article' : 'Create New Article'}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div>
              <Label>Title *</Label>
              <Input value={form.title} onChange={setFormField('title')} placeholder="Article headline" className="mt-1.5" />
            </div>
            <div>
              <Label>Excerpt</Label>
              <Textarea value={form.excerpt} onChange={setFormField('excerpt')} placeholder="Brief summary (2-3 sentences)" className="mt-1.5 h-20 resize-none" />
            </div>
            <div>
              <Label>Content *</Label>
              <Textarea value={form.content} onChange={setFormField('content')} placeholder="Full article content (HTML supported)" className="mt-1.5 h-32 resize-none" />
            </div>
            <div>
              <Label>Image URL</Label>
              <Input value={form.imageUrl} onChange={setFormField('imageUrl')} placeholder="https://..." className="mt-1.5" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Category</Label>
                <Select value={form.category} onValueChange={v => setForm(p => ({ ...p, category: v as Category }))}>
                  <SelectTrigger className="mt-1.5">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {(['politics', 'tech', 'sports', 'business', 'entertainment'] as Category[]).map(c => (
                      <SelectItem key={c} value={c} className="capitalize">{c}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>State</Label>
                <Select value={form.state} onValueChange={v => setForm(p => ({ ...p, state: v as State }))}>
                  <SelectTrigger className="mt-1.5">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {(['national', 'lagos', 'abuja', 'kano', 'rivers'] as State[]).map(s => (
                      <SelectItem key={s} value={s} className="capitalize">{s}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="flex items-center gap-6">
              <div className="flex items-center gap-2">
                <Switch checked={form.isPremium} onCheckedChange={v => setForm(p => ({ ...p, isPremium: v }))} id="isPremium" />
                <Label htmlFor="isPremium">Premium Article</Label>
              </div>
              <div className="flex items-center gap-2">
                <Switch checked={form.isBreaking} onCheckedChange={v => setForm(p => ({ ...p, isBreaking: v }))} id="isBreaking" />
                <Label htmlFor="isBreaking">Breaking News</Label>
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={closeDialog}>Cancel</Button>
            <Button onClick={handleSave} className="bg-blue-600 hover:bg-blue-700" disabled={!form.title.trim()}>
              {editArticle ? 'Save Changes' : 'Publish Article'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </AdminLayout>
  );
}
