import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import DashboardLayout from '@/components/DashboardLayout';
import { NewsSkeleton } from '@/components/NewsResults';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/contexts/AuthContext';
import { api } from '@/lib/api';
import { categories, useTopics, type Preferences } from '@/lib/news';
import type { Category } from '@/lib/types';

function PreferencesForm({ initial, options, save, pending }: {
  initial: Preferences; options: string[]; save: (preferences: Preferences) => void; pending: boolean;
}) {
  const [selected, setSelected] = useState(initial.categories);
  const [topics, setTopics] = useState(initial.topics.join(', '));
  const [alerts, setAlerts] = useState(initial.breaking_alerts);

  function choose(category: Category) {
    setSelected(previous => previous.includes(category) ? previous.filter(item => item !== category) : [...previous, category]);
  }
  return <form className="space-y-6" onSubmit={event => {
    event.preventDefault();
    const values = topics.split(',').map(value => value.trim().toLowerCase()).filter(Boolean);
    save({ categories: selected, topics: [...new Set(values)], breaking_alerts: alerts });
  }}>
    <fieldset><legend className="text-lg font-semibold">Followed categories</legend>
      <div className="flex flex-wrap gap-2 mt-2">{(Object.entries(categories) as [Category, string][]).map(([category, label]) =>
        <Button key={category} type="button" size="sm" variant={selected.includes(category) ? 'default' : 'outline'} aria-pressed={selected.includes(category)} onClick={() => choose(category)}>{label}</Button>)}</div>
    </fieldset>
    <label className="grid gap-2 font-semibold">Followed topics
      <input className="w-full rounded border bg-background p-2 font-normal" value={topics} onChange={event => setTopics(event.target.value)} maxLength={500} />
      <span className="text-sm font-normal text-muted-foreground">Enter single-word topics separated by commas.</span>
    </label>
    {!!options.length && <div className="news-pills">{options.map(option => <button type="button" key={option} onClick={() =>
      setTopics(previous => [...new Set([...previous.split(',').map(value => value.trim()).filter(Boolean), option])].join(', '))}>{option}</button>)}</div>}
    <label className="flex items-center gap-2"><input type="checkbox" checked={alerts} onChange={event => setAlerts(event.target.checked)} /> Send in-app alerts for breaking stories I follow</label>
    <Button type="submit" disabled={pending}>{pending ? 'Saving…' : 'Save preferences'}</Button>
  </form>;
}

export default function NewsPreferences() {
  const { token, user } = useAuth();
  const cache = useQueryClient();
  const key = ['news-account', 'preferences', user?.id];
  const query = useQuery({
    queryKey: key, enabled: Boolean(token),
    queryFn: () => api.get<Preferences>('/news-account/preferences', token),
  });
  const topics = useTopics();
  const mutation = useMutation({
    mutationFn: (value: Preferences) => api.put<Preferences>('/news-account/preferences', value, token),
    onSuccess: value => {
      cache.setQueryData(key, value);
      void cache.invalidateQueries({ queryKey: ['news-account', 'recommendations'] });
      toast.success('News preferences saved');
    },
    onError: (error: Error) => toast.error(error.message),
  });
  return <DashboardLayout title="News interests">
    {query.isPending ? <NewsSkeleton /> : query.data ?
      <PreferencesForm initial={query.data} options={topics.data?.topics.map(topic => topic.topic) ?? []}
        pending={mutation.isPending} save={value => mutation.mutate(value)} />
      : <div className="news-message" role="alert">Preferences could not load. <Button variant="outline" onClick={() => void query.refetch()}>Retry</Button></div>}
  </DashboardLayout>;
}
