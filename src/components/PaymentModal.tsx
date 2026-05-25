import { useState } from 'react';
import { CreditCard, Smartphone, Loader2, Check, X } from 'lucide-react';
import { Tier, TierPricing } from '@/lib/types';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useAuth } from '@/contexts/AuthContext';
import { TIER_PRICING } from '@/lib/mockData';
import { cn } from '@/lib/utils';

interface PaymentModalProps {
  open: boolean;
  onClose: () => void;
  selectedTier: Tier | null;
  onSuccess?: () => void;
}

type PaymentStep = 'method' | 'card' | 'flutterwave' | 'processing' | 'success' | 'error';

export default function PaymentModal({ open, onClose, selectedTier, onSuccess }: PaymentModalProps) {
  const { updateUser } = useAuth();
  const [step, setStep] = useState<PaymentStep>('method');
  const [cardNumber, setCardNumber] = useState('');
  const [expiry, setExpiry] = useState('');
  const [cvv, setCvv] = useState('');
  const [cardName, setCardName] = useState('');
  const [phone, setPhone] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const plan = selectedTier ? TIER_PRICING.find(p => p.tier === selectedTier) : null;

  const formatCard = (val: string) => {
    const digits = val.replace(/\D/g, '').slice(0, 16);
    return digits.replace(/(.{4})/g, '$1 ').trim();
  };

  const formatExpiry = (val: string) => {
    const digits = val.replace(/\D/g, '').slice(0, 4);
    if (digits.length >= 2) return `${digits.slice(0, 2)}/${digits.slice(2)}`;
    return digits;
  };

  const processPayment = async () => {
    setStep('processing');
    await new Promise(r => setTimeout(r, 2000));

    // Simulate 95% success rate
    if (Math.random() > 0.05 && selectedTier) {
      const endDate = new Date();
      endDate.setMonth(endDate.getMonth() + 1);
      updateUser({
        tier: selectedTier,
        subscriptionStatus: 'active',
        subscriptionEndDate: endDate.toISOString(),
      });
      setStep('success');
      onSuccess?.();
    } else {
      setErrorMsg('Payment declined. Please check your card details and try again.');
      setStep('error');
    }
  };

  const handleCardSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!cardNumber || !expiry || !cvv || !cardName) return;
    processPayment();
  };

  const handleFlutterwaveSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!phone) return;
    processPayment();
  };

  const handleClose = () => {
    setStep('method');
    setCardNumber('');
    setExpiry('');
    setCvv('');
    setCardName('');
    setPhone('');
    setErrorMsg('');
    onClose();
  };

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>
            {step === 'success' ? 'Payment Successful!' :
             step === 'error' ? 'Payment Failed' :
             step === 'processing' ? 'Processing Payment...' :
             `Subscribe to ${plan?.name || ''}`}
          </DialogTitle>
          {plan && step === 'method' && (
            <DialogDescription>
              ₦{plan.priceNaira.toLocaleString()}/month · Cancel anytime
            </DialogDescription>
          )}
        </DialogHeader>

        {step === 'success' && (
          <div className="text-center py-6">
            <div className="w-16 h-16 rounded-full bg-green-100 flex items-center justify-center mx-auto mb-4">
              <Check className="h-8 w-8 text-green-600" />
            </div>
            <p className="font-semibold text-lg">Welcome to {plan?.name}!</p>
            <p className="text-muted-foreground text-sm mt-1">Your subscription is now active. Enjoy unlimited access!</p>
            <Button className="mt-6 bg-blue-600 hover:bg-blue-700" onClick={handleClose}>
              Start Reading
            </Button>
          </div>
        )}

        {step === 'error' && (
          <div className="text-center py-6">
            <div className="w-16 h-16 rounded-full bg-red-100 flex items-center justify-center mx-auto mb-4">
              <X className="h-8 w-8 text-red-600" />
            </div>
            <p className="font-semibold text-lg">Payment Failed</p>
            <p className="text-muted-foreground text-sm mt-1">{errorMsg}</p>
            <div className="flex gap-2 mt-6">
              <Button variant="outline" className="flex-1" onClick={handleClose}>Cancel</Button>
              <Button className="flex-1 bg-blue-600 hover:bg-blue-700" onClick={() => setStep('method')}>Try Again</Button>
            </div>
          </div>
        )}

        {step === 'processing' && (
          <div className="text-center py-8">
            <Loader2 className="h-12 w-12 animate-spin text-blue-600 mx-auto mb-4" />
            <p className="font-medium">Processing your payment...</p>
            <p className="text-muted-foreground text-sm mt-1">Please do not close this window</p>
          </div>
        )}

        {step === 'method' && (
          <Tabs defaultValue="card">
            <TabsList className="grid grid-cols-2 mb-4">
              <TabsTrigger value="card" className="gap-2">
                <CreditCard className="h-4 w-4" /> Card
              </TabsTrigger>
              <TabsTrigger value="flutterwave" className="gap-2">
                <Smartphone className="h-4 w-4" /> Flutterwave
              </TabsTrigger>
            </TabsList>

            <TabsContent value="card">
              <form onSubmit={handleCardSubmit} className="space-y-4">
                <div>
                  <Label>Card Number</Label>
                  <Input
                    placeholder="1234 5678 9012 3456"
                    value={cardNumber}
                    onChange={e => setCardNumber(formatCard(e.target.value))}
                    maxLength={19}
                    required
                    className="mt-1.5 font-mono"
                  />
                </div>
                <div>
                  <Label>Cardholder Name</Label>
                  <Input
                    placeholder="John Doe"
                    value={cardName}
                    onChange={e => setCardName(e.target.value)}
                    required
                    className="mt-1.5"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <Label>Expiry</Label>
                    <Input
                      placeholder="MM/YY"
                      value={expiry}
                      onChange={e => setExpiry(formatExpiry(e.target.value))}
                      maxLength={5}
                      required
                      className="mt-1.5"
                    />
                  </div>
                  <div>
                    <Label>CVV</Label>
                    <Input
                      placeholder="123"
                      value={cvv}
                      onChange={e => setCvv(e.target.value.replace(/\D/g, '').slice(0, 4))}
                      maxLength={4}
                      required
                      className="mt-1.5"
                    />
                  </div>
                </div>
                <div className={cn('rounded-lg p-3 text-sm', 'bg-blue-50 dark:bg-blue-900/20 text-blue-700 dark:text-blue-300')}>
                  <strong>Total:</strong> ₦{plan?.priceNaira.toLocaleString()}/month
                </div>
                <Button type="submit" className="w-full bg-blue-600 hover:bg-blue-700">
                  Pay ₦{plan?.priceNaira.toLocaleString()}
                </Button>
              </form>
            </TabsContent>

            <TabsContent value="flutterwave">
              <form onSubmit={handleFlutterwaveSubmit} className="space-y-4">
                <div className="rounded-lg border p-4 flex items-center gap-3 bg-orange-50 dark:bg-orange-900/20">
                  <div className="w-10 h-10 rounded-full bg-orange-500 flex items-center justify-center shrink-0">
                    <span className="text-white font-bold text-sm">FW</span>
                  </div>
                  <div>
                    <p className="font-medium text-sm">Pay with Flutterwave</p>
                    <p className="text-xs text-muted-foreground">Secure payment via bank transfer, USSD, or card</p>
                  </div>
                </div>
                <div>
                  <Label>Phone Number</Label>
                  <Input
                    placeholder="+234 800 000 0000"
                    value={phone}
                    onChange={e => setPhone(e.target.value)}
                    required
                    className="mt-1.5"
                  />
                </div>
                <div className="rounded-lg p-3 text-sm bg-blue-50 dark:bg-blue-900/20 text-blue-700 dark:text-blue-300">
                  <strong>Total:</strong> ₦{plan?.priceNaira.toLocaleString()}/month
                </div>
                <Button type="submit" className="w-full bg-orange-500 hover:bg-orange-600 text-white">
                  Pay via Flutterwave
                </Button>
              </form>
            </TabsContent>
          </Tabs>
        )}

        {(step === 'method') && (
          <p className="text-xs text-center text-muted-foreground">
            Secured by SSL encryption. Cancel anytime. No hidden fees.
          </p>
        )}
      </DialogContent>
    </Dialog>
  );
}
