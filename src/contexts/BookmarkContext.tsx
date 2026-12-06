import React, { createContext, useCallback, useContext } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { useAuth } from './AuthContext';
import { api } from '@/lib/api';
import type { NewsRow, Pagination } from '@/lib/news';

interface BookmarkContextValue {
  toggleBookmark: (articleId: string) => void;
  isBookmarked: (articleId: string) => boolean;
}

const BookmarkContext = createContext<BookmarkContextValue | null>(null);

export function BookmarkProvider({ children }: { children: React.ReactNode }) {
  const { token, user } = useAuth();
  const queryClient = useQueryClient();
  const key = ['account-bookmarks', user?.id];
  const { data } = useQuery({
    queryKey: key,
    queryFn: () => api.get<{ ids: string[] }>('/users/bookmark-ids', token),
    enabled: Boolean(token),
  });
  const { mutate } = useMutation({
    mutationFn: async ({ id, saved }: { id: string; saved: boolean }) =>
      saved ? api.delete(`/users/bookmarks/${id}`, token) : api.post(`/articles/${id}/save`, undefined, token),
    onSuccess: (_, { saved, id }) => {
      queryClient.setQueryData<{ ids: string[] }>(key, previous => {
        const ids = new Set(previous?.ids ?? []);
        if (saved) ids.delete(id);
        else ids.add(id);
        return { ids: [...ids] };
      });
      void queryClient.invalidateQueries({ queryKey: key });
      void queryClient.invalidateQueries({ queryKey: ['account-bookmark-page', user?.id] });
      toast.success(saved ? 'Removed from saved articles' : 'Article saved');
    },
    onError: (error: Error) => toast.error(error.message),
  });
  const isBookmarked = useCallback((id: string) => data?.ids.includes(id) ?? false, [data]);
  const toggleBookmark = useCallback((id: string) => {
    if (token) mutate({ id, saved: isBookmarked(id) });
  }, [isBookmarked, mutate, token]);
  return <BookmarkContext.Provider value={{ isBookmarked, toggleBookmark }}>{children}</BookmarkContext.Provider>;
}

export function useBookmarkPage(page: number) {
  const { token, user } = useAuth();
  return useQuery({
    queryKey: ['account-bookmark-page', user?.id, page],
    queryFn: () => api.get<{ bookmarks: NewsRow[]; pagination: Pagination }>(`/users/bookmarks?page=${page}`, token),
    enabled: Boolean(token),
  });
}

export function useBookmarks() {
  const context = useContext(BookmarkContext);
  if (!context) throw new Error('useBookmarks must be used within BookmarkProvider');
  return context;
}
