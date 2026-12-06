import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import DashboardLayout from '@/components/DashboardLayout';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/contexts/AuthContext';
import { api } from '@/lib/api';
import type { Pagination } from '@/lib/news';

interface Invoice {
  id: string; amount_naira: number | string; payment_method: string; status: string; created_at: string;
}

export default function Billing() {
  const [page, setPage] = useState(1);
  const { user, token } = useAuth();
  const billing = useQuery({
    queryKey: ['billing', user?.id, page], enabled: Boolean(token),
    queryFn: () => api.get<{ invoices: Invoice[]; pagination: Pagination }>(`/subscriptions/invoices?page=${page}`, token),
  });
  return <DashboardLayout title="Billing">
    {billing.isPending ? <p role="status">Loading payment history…</p> : billing.isError ? <div role="alert">
      Payment history could not load. <button type="button" className="underline" onClick={() => void billing.refetch()}>Retry</button>
    </div> : <>
      {billing.data.invoices.length ? <ul className="divide-y">{billing.data.invoices.map(invoice => <li key={invoice.id} className="flex flex-wrap gap-3 justify-between py-3 text-sm">
        <time dateTime={invoice.created_at}>{new Date(invoice.created_at).toLocaleDateString('en-GB')}</time>
        <strong>₦{Number(invoice.amount_naira).toLocaleString()}</strong><span>{invoice.payment_method}</span><span className="capitalize">{invoice.status}</span>
      </li>)}</ul> : <p className="news-message">No payments recorded.</p>}
      {(page > 1 || page < billing.data.pagination.totalPages) && <div className="news-more space-x-2">
        <Button variant="outline" disabled={page === 1} onClick={() => setPage(page - 1)}>Previous</Button>
        <Button variant="outline" disabled={page >= billing.data.pagination.totalPages} onClick={() => setPage(page + 1)}>Next</Button>
      </div>}
    </>}
  </DashboardLayout>;
}
