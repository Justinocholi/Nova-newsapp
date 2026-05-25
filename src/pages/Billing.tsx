import { format } from 'date-fns';
import { Download, Receipt, CreditCard, RefreshCw } from 'lucide-react';
import { MOCK_PAYMENTS } from '@/lib/mockData';
import DashboardLayout from '@/components/DashboardLayout';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { cn } from '@/lib/utils';

export default function Billing() {
  const totalSpent = MOCK_PAYMENTS.filter(p => p.status === 'completed').reduce((s, p) => s + p.amountNaira, 0);

  return (
    <DashboardLayout title="Billing & Payments">
      <div className="space-y-6">
        {/* Summary */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {[
            { label: 'Total Paid', value: `₦${totalSpent.toLocaleString()}`, icon: Receipt, color: 'text-blue-600 bg-blue-50 dark:bg-blue-900/20' },
            { label: 'Payment Method', value: 'Card ****4242', icon: CreditCard, color: 'text-green-600 bg-green-50 dark:bg-green-900/20' },
            { label: 'Invoices', value: MOCK_PAYMENTS.length.toString(), icon: Download, color: 'text-purple-600 bg-purple-50 dark:bg-purple-900/20' },
          ].map(s => (
            <Card key={s.label}>
              <CardContent className="pt-4">
                <div className={`w-8 h-8 rounded-lg ${s.color} flex items-center justify-center mb-2`}>
                  <s.icon className="h-4 w-4" />
                </div>
                <p className="font-bold text-lg">{s.value}</p>
                <p className="text-xs text-muted-foreground">{s.label}</p>
              </CardContent>
            </Card>
          ))}
        </div>

        {/* Payment Method */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Payment Method</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-12 h-8 rounded bg-blue-600 flex items-center justify-center">
                  <span className="text-white text-xs font-bold">VISA</span>
                </div>
                <div>
                  <p className="font-medium text-sm">Visa ending in 4242</p>
                  <p className="text-xs text-muted-foreground">Expires 12/26</p>
                </div>
              </div>
              <div className="flex gap-2">
                <Button size="sm" variant="outline">Update Card</Button>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Invoice Table */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Invoice History</CardTitle>
          </CardHeader>
          <CardContent>
            {MOCK_PAYMENTS.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-8">No invoices yet.</p>
            ) : (
              <div className="divide-y">
                {MOCK_PAYMENTS.map((payment, i) => (
                  <div key={payment.id} className="flex items-center justify-between py-3">
                    <div>
                      <p className="font-medium text-sm">Nova News Subscription</p>
                      <p className="text-xs text-muted-foreground">
                        {format(new Date(payment.createdAt), 'MMMM d, yyyy')} · {payment.paymentMethod}
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <div className="text-right">
                        <p className="font-semibold text-sm">₦{payment.amountNaira.toLocaleString()}</p>
                        <Badge
                          variant={payment.status === 'completed' ? 'default' : payment.status === 'failed' ? 'destructive' : 'secondary'}
                          className="text-[10px] capitalize"
                        >
                          {payment.status}
                        </Badge>
                      </div>
                      <Button size="icon" variant="ghost" className="h-8 w-8" title="Download invoice">
                        <Download className="h-3.5 w-3.5" />
                      </Button>
                      {payment.status === 'failed' && (
                        <Button size="sm" variant="outline" className="gap-1 text-xs h-7">
                          <RefreshCw className="h-3 w-3" /> Retry
                        </Button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </DashboardLayout>
  );
}
