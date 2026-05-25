import { useState } from 'react';
import { HelpCircle } from 'lucide-react';
import { Tier } from '@/lib/types';
import { useAuth } from '@/contexts/AuthContext';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import SubscriptionComparison from '@/components/SubscriptionComparison';
import PaymentModal from '@/components/PaymentModal';
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion';

const FAQS = [
  { q: 'Can I cancel anytime?', a: 'Yes, you can cancel your subscription at any time. Your access will continue until the end of your current billing period.' },
  { q: 'What payment methods do you accept?', a: 'We accept all major debit/credit cards (Visa, Mastercard, Verve) as well as bank transfers and USSD payments via Flutterwave.' },
  { q: 'Is there a free trial?', a: 'Yes! Our free tier gives you 5 articles per day with no credit card required. Upgrade anytime to unlock more.' },
  { q: 'How does the referral program work?', a: 'Share your unique referral link. When someone subscribes using your link, you earn 20% commission on their monthly fee, paid directly to your account.' },
  { q: 'Can I switch between tiers?', a: 'Absolutely. You can upgrade or downgrade your plan at any time. Changes take effect immediately and billing is prorated.' },
  { q: 'Is my payment information secure?', a: 'Yes. We use bank-grade SSL encryption and never store your card details on our servers. Payments are processed by Stripe and Flutterwave.' },
  { q: 'Do you offer team or corporate plans?', a: 'Yes! For teams of 5 or more, we offer custom pricing. Contact us at enterprise@novanews.ng for details.' },
];

export default function Pricing() {
  const { user } = useAuth();
  const [selectedTier, setSelectedTier] = useState<Tier | null>(null);
  const [paymentOpen, setPaymentOpen] = useState(false);

  const handleSelectTier = (tier: Tier) => {
    setSelectedTier(tier);
    setPaymentOpen(true);
  };

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <Header />

      <main className="flex-1">
        {/* Hero */}
        <section className="bg-gradient-to-b from-blue-50 dark:from-blue-950/30 to-background py-14 text-center">
          <div className="container max-w-2xl">
            <h1 className="text-3xl sm:text-4xl font-black mb-3">
              Simple, Transparent Pricing
            </h1>
            <p className="text-muted-foreground text-lg">
              Choose a plan that fits your reading habits. Start free, upgrade anytime. Cancel whenever you like.
            </p>
          </div>
        </section>

        <div className="container py-10 space-y-14">
          {/* Plans */}
          <SubscriptionComparison
            onSelectTier={handleSelectTier}
            currentTier={user?.tier}
          />

          {/* Referral Callout */}
          <div className="rounded-2xl bg-gradient-to-r from-green-600 to-emerald-600 text-white p-6 sm:p-8 flex flex-col sm:flex-row items-center justify-between gap-4">
            <div>
              <h2 className="text-xl font-bold mb-1">Earn with Every Referral</h2>
              <p className="text-green-100 text-sm">
                Share your referral link and earn <strong>20% commission</strong> on every friend's subscription — forever, not just the first month.
              </p>
            </div>
            <div className="bg-white/20 rounded-xl px-6 py-3 text-center shrink-0">
              <p className="text-2xl font-black">20%</p>
              <p className="text-xs text-green-100">per referral</p>
            </div>
          </div>

          {/* FAQs */}
          <section>
            <div className="flex items-center gap-2 mb-6">
              <HelpCircle className="h-5 w-5 text-blue-600" />
              <h2 className="text-2xl font-bold">Frequently Asked Questions</h2>
            </div>
            <div className="max-w-2xl">
              <Accordion type="single" collapsible className="space-y-2">
                {FAQS.map((faq, i) => (
                  <AccordionItem key={i} value={`item-${i}`} className="border rounded-xl px-4">
                    <AccordionTrigger className="text-left font-medium hover:no-underline">
                      {faq.q}
                    </AccordionTrigger>
                    <AccordionContent className="text-muted-foreground">
                      {faq.a}
                    </AccordionContent>
                  </AccordionItem>
                ))}
              </Accordion>
            </div>
          </section>
        </div>
      </main>

      <Footer />

      <PaymentModal
        open={paymentOpen}
        onClose={() => setPaymentOpen(false)}
        selectedTier={selectedTier}
      />
    </div>
  );
}
