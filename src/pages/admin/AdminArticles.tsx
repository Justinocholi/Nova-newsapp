import { useState } from 'react';
import { Plus, Search, Edit2, Trash2, Star, Eye, Lock } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import { api } from '@/lib/api';
import { categories, toArticle, type NewsRow, type Pagination } from '@/lib/news';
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
  const { user, token, isAdmin } = useAuth();
  const [page, setPage] = useState(1);
  const [busy, setBusy] = useState(false);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<Category | 'all'>('all');
  const [createOpen, setCreateOpen] = useState(false);
  const [editArticle, setEditArticle] = useState<Article | null>(null);
  const [form, setForm] = useState({
    title: '',
    excerpt: '',
    content: '',
    imageUrl: '', source: '', sourceUrl: '',
    category: 'tech' as Category,
    state: 'national' as State,
    isPremium: false,
    isBreaking: false,
  });

  const filters = new URLSearchParams({ page: String(page), search });
  if (categoryFilter !== 'all') filters.set('category', categoryFilter);
  const query = useQuery({
    queryKey: ['admin-articles', user?.id, filters.toString()],
    queryFn: () => api.get<{ articles: NewsRow[]; pagination: Pagination }>(`/admin/articles?${filters}`, token),
    enabled: Boolean(token) && isAdmin,
  });
  const filtered = query.data?.articles.map(toArticle) ?? [];

  const setFormField = (key: string) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) =>
    setForm(prev => ({ ...prev, [key]: e.target.value }));

  const openCreate = () => {
    setForm({ title: '', excerpt: '', content: '', imageUrl: '', source: '', sourceUrl: '', category: 'tech', state: 'national', isPremium: false, isBreaking: false });
    setCreateOpen(true);
  };

  const openEdit = async (listed: Article) => {
    try {
      const response = await api.get<{ article: NewsRow }>(`/admin/articles/${listed.id}`, token);
      const article = toArticle(response.article);
      setEditArticle(article);
      setForm({
        title: article.title, excerpt: article.excerpt, content: article.content, imageUrl: article.imageUrl,
        category: article.category, state: article.state, isPremium: article.isPremium, isBreaking: article.isBreaking,
        source: article.source || '', sourceUrl: article.sourceUrl || '',
      });
    } catch (error) {
      toast({ title: 'Could not open article', description: error.message, variant: 'destructive' });
    }
  };

  const handleSave = async () => {
    if (!form.title.trim() || busy) return;
    setBusy(true);
    const body = {
      title: form.title, content: form.content, excerpt: form.excerpt, image_url: form.imageUrl,
      source: form.source, source_url: form.sourceUrl, category: form.category, state: form.state,
      is_premium: form.isPremium, is_breaking: form.isBreaking,
    };
    try {
      if (editArticle) await api.put(`/admin/articles/${editArticle.id}`, body, token);
      else await api.post('/admin/articles', body, token);
      closeDialog();
      await query.refetch();
      toast({ title: editArticle ? 'Article updated' : 'Article published' });
    } catch (error) {
      toast({ title: 'Article could not be saved', description: error.message, variant: 'destructive' });
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm('Remove this article from publication?')) return;
    try {
      await api.delete(`/admin/articles/${id}`, token);
      await query.refetch();
      toast({ title: 'Article removed' });
    } catch (error) {
      toast({ title: 'Could not remove article', description: error.message, variant: 'destructive' });
    }
  };

  const changePick = async (article: Article) => {
    try {
      await api.put(`/admin/articles/${article.id}/editors-pick`, { selected: !article.isEditorsPick }, token);
      await query.refetch();
    } catch (error) {
      toast({ title: 'Could not update editor’s picks', description: error.message, variant: 'destructive' });
    }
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
              onChange={e => { setSearch(e.target.value); setPage(1); }}
              className="pl-9 h-9"
            />
          </div>
          <Select value={categoryFilter} onValueChange={v => { setCategoryFilter(v as Category | 'all'); setPage(1); }}>
            <SelectTrigger className="w-40 h-9">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Categories</SelectItem>
              {(Object.keys(categories) as Category[]).map(c => (
                <SelectItem key={c} value={c} className="capitalize">{categories[c]}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button onClick={openCreate} size="sm" className="bg-blue-600 hover:bg-blue-700 gap-2 ml-auto">
            <Plus className="h-4 w-4" /> New Article
          </Button>
        </div>

        {query.isError ? <p role="alert">Articles could not load. <button className="underline" onClick={() => void query.refetch()}>Retry</button></p>
          : <p className="text-sm text-muted-foreground">{query.isPending ? 'Loading articles…' : `${query.data.pagination.total} articles`}</p>}
        {(page > 1 || page < (query.data?.pagination.totalPages ?? 0)) && <div className="flex gap-2">
          <Button variant="outline" disabled={page === 1} onClick={() => setPage(page - 1)}>Previous</Button>
          <Button variant="outline" disabled={page >= (query.data?.pagination.totalPages ?? 0)} onClick={() => setPage(page + 1)}>Next</Button>
        </div>}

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
                        {article.imageUrl && <img src={article.imageUrl} alt="" loading="lazy" className="w-10 h-8 rounded object-cover shrink-0" />}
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
                        <Button size="icon" variant="ghost" className="h-7 w-7" aria-label="Edit article" onClick={() => void openEdit(article)}>
                          <Edit2 className="h-3.5 w-3.5" />
                        </Button>
                        <Button size="icon" variant="ghost" className="h-7 w-7" aria-label="Editor’s pick" aria-pressed={article.isEditorsPick} onClick={() => void changePick(article)}>
                          <Star className={cn('h-3.5 w-3.5', article.isEditorsPick && 'fill-current')} />
                        </Button>
                        <Button size="icon" variant="ghost" aria-label="Remove article" className="h-7 w-7 text-red-600 hover:bg-red-50" onClick={() => handleDelete(article.id)}>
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
              <Textarea value={form.content} onChange={setFormField('content')} placeholder="Plain-text editorial content" className="mt-1.5 h-32 resize-none" />
            </div>
            <div>
              <Label>Image URL</Label>
              <Input value={form.imageUrl} onChange={setFormField('imageUrl')} placeholder="https://..." className="mt-1.5" />
            </div>
            <div><Label htmlFor="source">Publisher</Label><Input id="source" value={form.source} onChange={setFormField('source')} /></div>
            <div><Label htmlFor="source-url">Original source URL</Label><Input id="source-url" type="url" value={form.sourceUrl} onChange={setFormField('sourceUrl')} /></div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Category</Label>
                <Select value={form.category} onValueChange={v => setForm(p => ({ ...p, category: v as Category }))}>
                  <SelectTrigger className="mt-1.5">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {(Object.keys(categories) as Category[]).map(c => (
                      <SelectItem key={c} value={c} className="capitalize">{categories[c]}</SelectItem>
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
            <Button onClick={handleSave} className="bg-blue-600 hover:bg-blue-700" disabled={busy || !form.title.trim()}>
              {editArticle ? 'Save Changes' : 'Publish Article'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </AdminLayout>
  );
}
