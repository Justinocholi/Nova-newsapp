import { lazy, Suspense } from "react";
import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";

import { AuthProvider } from "@/contexts/AuthContext";
import { BookmarkProvider } from "@/contexts/BookmarkContext";

// Public pages
import Index from "./pages/Index";
const Login = lazy(() => import("./pages/Login"));
const Register = lazy(() => import("./pages/Register"));
const Article = lazy(() => import("./pages/Article"));
const Pricing = lazy(() => import("./pages/Pricing"));
const Search = lazy(() => import("./pages/Search"));
const ByState = lazy(() => import("./pages/ByState"));

// Authenticated user pages
const Dashboard = lazy(() => import("./pages/Dashboard"));
const Profile = lazy(() => import("./pages/Profile"));
const Subscription = lazy(() => import("./pages/Subscription"));
const Billing = lazy(() => import("./pages/Billing"));
const Bookmarks = lazy(() => import("./pages/Bookmarks"));
const ReadingHistory = lazy(() => import("./pages/ReadingHistory"));
const Referrals = lazy(() => import("./pages/Referrals"));

// Admin pages
const AdminDashboard = lazy(() => import("./pages/admin/AdminDashboard"));
const AdminArticles = lazy(() => import("./pages/admin/AdminArticles"));
const AdminUsers = lazy(() => import("./pages/admin/AdminUsers"));
const AdminAnalytics = lazy(() => import("./pages/admin/AdminAnalytics"));

const PasswordRecovery = lazy(() => import("./pages/PasswordRecovery"));
const Story = lazy(() => import("./pages/Story"));
const AskNova = lazy(() => import("./pages/AskNova"));
const NewsPreferences = lazy(() => import("./pages/NewsPreferences"));
const NewsAlerts = lazy(() => import("./pages/NewsAlerts"));

import NotFound from "./pages/NotFound";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { staleTime: 1000 * 60 * 5, retry: 1 },
  },
});

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <AuthProvider>
        <BookmarkProvider>
          <Toaster />
          <Sonner />
          <BrowserRouter>
            <Suspense fallback={<main className="news-wrap news-message" role="status">Loading page…</main>}>
            <Routes>
              {/* Public */}
              <Route path="/" element={<Index />} />
              <Route path="/login" element={<Login />} />
              <Route path="/register" element={<Register />} />
              <Route path="/forgot-password" element={<PasswordRecovery />} />
              <Route path="/reset-password" element={<PasswordRecovery reset />} />
              <Route path="/articles/:slug" element={<Article />} />
              <Route path="/pricing" element={<Pricing />} />
              <Route path="/search" element={<Search />} />
              <Route path="/state/:state" element={<ByState />} />
              <Route path="/category/:category" element={<ByState />} />
              <Route path="/trending" element={<ByState mode="trending" />} />
              <Route path="/stories/:id" element={<Story />} />
              <Route path="/ask" element={<AskNova />} />

              {/* User dashboard */}
              <Route path="/dashboard" element={<Dashboard />} />
              <Route path="/dashboard/profile" element={<Profile />} />
              <Route path="/dashboard/subscription" element={<Subscription />} />
              <Route path="/dashboard/billing" element={<Billing />} />
              <Route path="/dashboard/bookmarks" element={<Bookmarks />} />
              <Route path="/dashboard/reading-history" element={<ReadingHistory />} />
              <Route path="/dashboard/referrals" element={<Referrals />} />
              <Route path="/dashboard/interests" element={<NewsPreferences />} />
              <Route path="/dashboard/alerts" element={<NewsAlerts />} />

              {/* Admin */}
              <Route path="/admin/dashboard" element={<AdminDashboard />} />
              <Route path="/admin/articles" element={<AdminArticles />} />
              <Route path="/admin/users" element={<AdminUsers />} />
              <Route path="/admin/analytics" element={<AdminAnalytics />} />

              <Route path="*" element={<NotFound />} />
            </Routes>
            </Suspense>
          </BrowserRouter>
        </BookmarkProvider>
      </AuthProvider>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
