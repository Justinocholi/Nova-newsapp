export type Tier = 'free' | 'bronze' | 'silver' | 'gold';
export type Category = 'politics' | 'tech' | 'sports' | 'business' | 'entertainment' | 'science' | 'health' | 'world' | 'africa' | 'nigeria' | 'education' | 'security';
export type State = 'national' | 'lagos' | 'kano' | 'abuja' | 'rivers';

export interface User {
  id: string;
  email: string;
  phone?: string;
  firstName: string;
  lastName: string;
  profileImageUrl?: string;
  tier: Tier;
  subscriptionStatus: 'active' | 'inactive' | 'cancelled';
  subscriptionEndDate?: string;
  referralCode: string;
  referralEarningsThisMonth: number;
  referralEarningsLifetime: number;
  totalReferrals: number;
  role: 'user' | 'admin';
  createdAt: string;
}

export interface Article {
  id: string;
  title: string;
  slug: string;
  content: string;
  excerpt: string;
  imageUrl: string;
  source?: string;
  sourceUrl?: string;
  category: Category;
  state: State;
  authorId?: string;
  authorName?: string;
  publishedAt: string;
  viewCount: number;
  isPremium: boolean;
  isBreaking: boolean;
  isSaved?: boolean;
  storyId?: string;
  country?: string;
  publisherCount?: number;
  isEditorsPick?: boolean;
  takeaways?: string[];
  isTruncated?: boolean;
}

export interface TierPricing {
  id: string;
  tier: Tier;
  name: string;
  priceNaira: number;
  features: {
    articlesPerDay: number;
    ads: boolean;
    features?: string[];
  };
}

export interface Subscription {
  id: string;
  userId: string;
  tier: Tier;
  status: 'active' | 'inactive' | 'cancelled';
  startDate: string;
  endDate: string;
  paymentMethod?: string;
  autoRenew: boolean;
  renewalDate?: string;
}

export interface Referral {
  id: string;
  referredUser: {
    firstName: string;
    lastName: string;
    email: string;
  };
  referralTier: Tier;
  status: 'completed' | 'pending';
  commissionAmount: number;
  createdAt: string;
}

export interface Payment {
  id: string;
  amountNaira: number;
  paymentMethod: string;
  status: 'completed' | 'pending' | 'failed';
  createdAt: string;
}

export interface PaginatedResponse<T> {
  data: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface ApiError {
  error: string;
  statusCode?: number;
}
