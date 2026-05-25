import { Article, TierPricing, User, Referral, Payment, Subscription } from './types';

export const TIER_PRICING: TierPricing[] = [
  {
    id: '1',
    tier: 'free',
    name: 'Free',
    priceNaira: 0,
    features: { articlesPerDay: 5, ads: true },
  },
  {
    id: '2',
    tier: 'bronze',
    name: 'Bronze',
    priceNaira: 299,
    features: {
      articlesPerDay: 50,
      ads: false,
      features: ['Ad-free reading', 'Offline reading'],
    },
  },
  {
    id: '3',
    tier: 'silver',
    name: 'Silver',
    priceNaira: 699,
    features: {
      articlesPerDay: 200,
      ads: false,
      features: ['Ad-free reading', 'Creator tools', 'Offline reading', 'Exclusive newsletters'],
    },
  },
  {
    id: '4',
    tier: 'gold',
    name: 'Gold',
    priceNaira: 1499,
    features: {
      articlesPerDay: 999,
      ads: false,
      features: ['Everything in Silver', 'Priority stories', 'Editor access', 'Early access', 'Subscriber badge'],
    },
  },
];

const generateArticles = (): Article[] => {
  const categories = ['politics', 'tech', 'sports', 'business', 'entertainment'] as const;
  const states = ['national', 'lagos', 'kano', 'abuja', 'rivers'] as const;

  const titles: Record<string, string[]> = {
    politics: [
      "Nigeria's Senate Passes Landmark Electoral Reform Bill",
      "Presidential Spokesperson Addresses Economic Challenges",
      "New Coalition Forms Ahead of Governorship Elections",
      "Federal Government Unveils ₦2 Trillion Infrastructure Plan",
      "Opposition Leaders Meet in Abuja to Discuss Alliance",
      "Anti-Corruption Commission Recovers ₦50 Billion in Stolen Funds",
      "National Assembly Debates New Oil Revenue Sharing Formula",
      "Minister of Finance Presents Mid-Year Budget Review",
      "State Governors Forum Issues Joint Communiqué on Security",
      "Nigeria Signs Bilateral Trade Agreement with UAE",
    ],
    tech: [
      "Lagos Startup Raises $15M Series A to Expand Fintech Services",
      "Nigeria's Tech Hub Ranks 3rd in African Startup Ecosystem",
      "Google Opens Lagos AI Research Center, Creating 500 Jobs",
      "Nigerian Developer Wins Global Hackathon with AI Health Tool",
      "Flutterwave Expands to 10 New African Countries",
      "5G Rollout Accelerates in Major Nigerian Cities",
      "Andela Alumni Launch Collective to Fund Nigerian Tech Talent",
      "E-commerce Platform Jumia Reports 40% Growth in Nigeria",
      "Nigerian EdTech Startup Partners with Lagos State Schools",
      "Crypto Regulations Update: CBN Issues New Guidelines",
    ],
    sports: [
      "Super Eagles Qualify for AFCON 2025 with Commanding Victory",
      "Nigerian Sprinter Breaks African 100m Record at World Championships",
      "Lagos FC Signs Nigerian International for Record ₦2 Billion Fee",
      "Wrestling: Nigerian Athletes Dominate African Games",
      "Super Falcons Advance to Women's World Cup Quarterfinals",
      "Premier League: Nigerian Players Shine in Weekend Action",
      "National Sports Commission Launches Youth Development Program",
      "Boxing: Nigerian Champion Defends Belt in Lagos Thriller",
      "Olympic Preparation: Team Nigeria's Tokyo Legacy Programs",
      "Basketball: D'Tigers Beat Tunisia in FIBA AfroBasket",
    ],
    business: [
      "Dangote Refinery Begins Full Petroleum Product Distribution",
      "Nigerian Stock Exchange Records Best Quarter in Five Years",
      "CBN Raises MPR to 26.25% to Combat Persistent Inflation",
      "Manufacturing PMI Shows Expansion for Third Consecutive Month",
      "Zenith Bank Reports ₦500 Billion Pre-Tax Profit for 2024",
      "Foreign Direct Investment Rises 35% in Q1 2025",
      "NNPCL Announces Partnership with Saudi Aramco",
      "Lagos Real Estate Market: Demand Outpaces Supply",
      "Agritech Revolution: Nigeria's Farmers Embrace Smart Farming",
      "SME Funding Gap Reaches ₦617 Billion, Report Shows",
    ],
    entertainment: [
      "Afrobeats Goes Global: Nigerian Artists Top International Charts",
      "Nollywood Blockbuster Earns ₦1 Billion in Opening Weekend",
      "Lagos Film Festival Announces Record International Submissions",
      "Burna Boy Wins Grammy for Best African Music Performance",
      "Nigerian Fashion Week Draws Global Design Houses",
      "Streaming Giant Netflix Doubles Nigeria Content Investment",
      "Music Industry Revenue Grows 60% Year-on-Year",
      "Lagos Comedy Festival Sells Out in Record Time",
      "Wizkid Announces Sold-Out World Tour Dates",
      "Nigerian Influencers Drive $200M Social Commerce Market",
    ],
  };

  const excerpts: Record<string, string[]> = {
    politics: [
      'The Nigerian Senate has passed a comprehensive electoral reform bill that aims to strengthen democratic processes...',
      'The presidential spokesperson held a press conference addressing the nation\'s economic headwinds...',
      'Key opposition figures gathered in the capital to discuss strategic alliances ahead of upcoming polls...',
      'The Federal Government has unveiled an ambitious ₦2 trillion plan to revamp Nigeria\'s infrastructure...',
      'Opposition party leaders convened emergency talks to present a unified front for the next election cycle...',
      'The Economic and Financial Crimes Commission announced the recovery of over ₦50 billion in stolen public funds...',
      'Lawmakers engaged in heated debate over the proposed new formula for sharing oil revenues among states...',
      'The Finance Minister presented the mid-year budget review showing a 12% deviation from initial projections...',
      'The 36 state governors released a joint statement calling for coordinated federal-state security cooperation...',
      'Nigeria and the UAE signed a landmark bilateral trade agreement expected to boost trade by $5 billion annually...',
    ],
    tech: [
      'A Lagos-based fintech startup secured a $15 million Series A round to expand its payment infrastructure across West Africa...',
      'Nigeria has climbed to third position in the continent\'s rapidly growing startup ecosystem ranking...',
      'Google announced the opening of its first AI research center in Lagos, promising 500 direct jobs and thousands of indirect opportunities...',
      'A Nigerian software developer claimed the top prize at the Global Hackathon with an AI-powered health diagnostics tool...',
      'African payments giant Flutterwave continues its continental expansion, announcing entry into 10 new markets...',
      'Telecommunications companies are accelerating 5G infrastructure deployment across Lagos, Abuja, and Port Harcourt...',
      'Tech professionals who trained with Andela have formed a collective fund to support the next generation of Nigerian developers...',
      'E-commerce platform Jumia reported a remarkable 40% year-on-year growth in Nigeria, driven by mobile commerce...',
      'A Nigerian education technology startup has signed a landmark deal with Lagos State to provide digital learning tools...',
      'The Central Bank of Nigeria has issued updated cryptocurrency regulations, providing clearer guidelines for digital asset transactions...',
    ],
    sports: [
      'The Super Eagles secured their place in the Africa Cup of Nations with a dominant 3-0 victory over their opponents...',
      'A Nigerian sprinter has smashed the African record for the 100 metres at the World Athletics Championships...',
      'Lagos FC has shattered the Nigerian transfer record by signing a top international for an unprecedented ₦2 billion...',
      'Nigerian wrestlers made history at the African Games, claiming seven gold medals across multiple weight categories...',
      'The Super Falcons advanced to the quarterfinals of the Women\'s World Cup with a stunning comeback victory...',
      'Nigerian internationals put in standout performances across several Premier League matches this weekend...',
      'The National Sports Commission has unveiled a comprehensive youth development program targeting grassroots talent...',
      'A packed crowd at the Teslim Balogun Stadium witnessed a Nigerian boxing champion successfully defend his belt...',
      'Nigeria\'s Olympic committee has launched legacy programs to build on the success of Nigerian athletes in Tokyo...',
      'The D\'Tigers stunned Tunisia in a thrilling FIBA AfroBasket encounter, advancing to the semifinals...',
    ],
    business: [
      'The Dangote Petroleum Refinery has begun full-scale distribution of refined petroleum products across Nigeria...',
      'The Nigerian Exchange Group recorded its strongest quarterly performance in five years, with market capitalization surging...',
      'The Central Bank of Nigeria increased the Monetary Policy Rate by 50 basis points to 26.25% in its fight against inflation...',
      'Nigeria\'s Manufacturing Purchasing Managers\' Index expanded for the third consecutive month, signaling economic recovery...',
      'Zenith Bank reported a pre-tax profit of ₦500 billion for the 2024 financial year, exceeding analyst expectations...',
      'Foreign direct investment inflows into Nigeria rose by 35% in the first quarter of 2025 compared to the same period last year...',
      'The Nigerian National Petroleum Company Limited announced a strategic partnership with Saudi Aramco for upstream collaboration...',
      'The Lagos real estate market continues to see supply lagging behind surging demand, pushing prices higher...',
      'Nigerian farmers are increasingly adopting smart farming technologies, boosting yields and reducing post-harvest losses...',
      'A new report reveals that the funding gap for small and medium enterprises in Nigeria has reached ₦617 billion...',
    ],
    entertainment: [
      'Nigerian Afrobeats artists continue their global takeover, with multiple acts topping international charts simultaneously...',
      'A new Nollywood blockbuster has crossed the ₦1 billion box office mark in its opening weekend, breaking records...',
      'The Lagos International Film Festival received a record number of submissions from international filmmakers this year...',
      'Multiple Grammy-winning artist Burna Boy adds another award to his collection, winning Best African Music Performance...',
      'Nigeria Fashion Week once again drew international design houses, cementing Lagos as a fashion capital...',
      'Netflix announced it would double its investment in Nigerian content over the next three years...',
      'The Nigerian music industry revenue grew by 60% year-on-year, driven by streaming and live performances...',
      'Tickets for the Lagos Comedy Festival sold out within hours of going on sale, reflecting growing demand for live entertainment...',
      'Afropop superstar Wizkid announced a sold-out world tour with stops in 30 cities across five continents...',
      'Nigerian content creators are driving a $200 million social commerce market, transforming how brands reach consumers...',
    ],
  };

  const images = [
    'https://images.unsplash.com/photo-1504711434969-e33886168f5c?w=800&q=80',
    'https://images.unsplash.com/photo-1495020689067-958852a7765e?w=800&q=80',
    'https://images.unsplash.com/photo-1585829365295-ab7cd400c167?w=800&q=80',
    'https://images.unsplash.com/photo-1611532736597-de2d4265fba3?w=800&q=80',
    'https://images.unsplash.com/photo-1518780664697-55e3ad937233?w=800&q=80',
    'https://images.unsplash.com/photo-1461532257246-777de18cd58b?w=800&q=80',
    'https://images.unsplash.com/photo-1504711434969-e33886168f5c?w=800&q=80',
    'https://images.unsplash.com/photo-1526304640581-d334cdbbf45e?w=800&q=80',
    'https://images.unsplash.com/photo-1454165804606-c3d57bc86b40?w=800&q=80',
    'https://images.unsplash.com/photo-1486312338219-ce68d2c6f44d?w=800&q=80',
  ];

  const articles: Article[] = [];
  let idCounter = 1;

  categories.forEach((category, catIndex) => {
    states.forEach((state, stateIndex) => {
      const titleList = titles[category];
      const excerptList = excerpts[category];
      const titleIndex = stateIndex % titleList.length;
      const daysAgo = Math.floor(Math.random() * 30);

      const article: Article = {
        id: String(idCounter++),
        title: `[${state.charAt(0).toUpperCase() + state.slice(1)}] ${titleList[titleIndex]}`,
        slug: `${category}-${state}-${titleIndex}-${idCounter}`,
        content: generateArticleContent(category, state, titleList[titleIndex]),
        excerpt: excerptList[titleIndex],
        imageUrl: images[(catIndex + stateIndex) % images.length],
        category,
        state,
        publishedAt: new Date(Date.now() - daysAgo * 24 * 60 * 60 * 1000).toISOString(),
        viewCount: Math.floor(Math.random() * 500),
        isPremium: idCounter % 3 === 0,
        isBreaking: idCounter % 7 === 0,
        authorName: ['Adaeze Okonkwo', 'Chukwuemeka Eze', 'Fatimah Bello', 'Olumide Adeyemi', 'Ngozi Okafor'][idCounter % 5],
      };

      articles.push(article);
    });
  });

  return articles;
};

function generateArticleContent(category: string, state: string, title: string): string {
  return `
<p>In a significant development for ${state === 'national' ? 'Nigeria' : state.charAt(0).toUpperCase() + state.slice(1)}, ${title.toLowerCase()} has captured national attention and sparked widespread discussion across the country.</p>

<p>Sources close to the matter confirmed that stakeholders across all sectors have been closely monitoring developments as they unfold. The situation reflects broader trends being observed across Africa's most populous nation.</p>

<h2>Background and Context</h2>

<p>This development comes against the backdrop of significant changes in Nigeria's ${category} landscape. Experts who spoke with Nova News noted that such events rarely occur in isolation, often signaling deeper structural shifts that could have long-lasting implications.</p>

<p>"What we are witnessing is a reflection of the broader transformation taking place in Nigerian society," said one analyst who requested anonymity. "The impact will be felt at all levels — from individual citizens to major institutions."</p>

<h2>Key Stakeholders React</h2>

<p>Reactions from across the political, business, and civil society spectrum have been varied but generally measured. While some have welcomed the development as a positive sign, others have called for caution and further scrutiny.</p>

<p>The ${state === 'national' ? 'Federal Government' : `${state.charAt(0).toUpperCase() + state.slice(1)} State Government`} has indicated it is monitoring the situation closely and will take appropriate action as needed. Officials are expected to release a formal statement in the coming days.</p>

<h2>What This Means for Nigerians</h2>

<p>For ordinary Nigerians, particularly those in ${state === 'national' ? 'major cities across the country' : state.charAt(0).toUpperCase() + state.slice(1)}, the practical implications are expected to be significant. Citizens and residents have expressed a range of reactions, with many calling for swift and decisive action.</p>

<p>Community leaders and advocacy groups have begun mobilizing to ensure that the voices of everyday Nigerians are heard in any subsequent decisions or policy responses.</p>

<h2>Looking Ahead</h2>

<p>As this story continues to develop, Nova News will provide ongoing coverage and analysis. Analysts predict that the next few weeks will be critical in determining the long-term trajectory of this issue.</p>

<p>Stay tuned to Nova News for the latest updates, expert analysis, and in-depth reporting on this and other major stories shaping Nigeria today.</p>
  `.trim();
}

export const MOCK_ARTICLES: Article[] = generateArticles();

export const MOCK_USER: User = {
  id: 'user-1',
  email: 'demo@novanews.ng',
  firstName: 'Chisom',
  lastName: 'Okafor',
  tier: 'silver',
  subscriptionStatus: 'active',
  subscriptionEndDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
  referralCode: 'CHISOM2025',
  referralEarningsThisMonth: 1500,
  referralEarningsLifetime: 12750,
  totalReferrals: 17,
  role: 'user',
  createdAt: new Date(Date.now() - 90 * 24 * 60 * 60 * 1000).toISOString(),
};

export const MOCK_SUBSCRIPTION: Subscription = {
  id: 'sub-1',
  userId: 'user-1',
  tier: 'silver',
  status: 'active',
  startDate: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString(),
  endDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
  paymentMethod: 'card',
  autoRenew: true,
  renewalDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
};

export const MOCK_REFERRALS: Referral[] = [
  { id: '1', referredUser: { firstName: 'Tunde', lastName: 'Adeyemi', email: 'tunde@email.com' }, referralTier: 'gold', status: 'completed', commissionAmount: 300, createdAt: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000).toISOString() },
  { id: '2', referredUser: { firstName: 'Amaka', lastName: 'Eze', email: 'amaka@email.com' }, referralTier: 'bronze', status: 'completed', commissionAmount: 60, createdAt: new Date(Date.now() - 12 * 24 * 60 * 60 * 1000).toISOString() },
  { id: '3', referredUser: { firstName: 'Kabiru', lastName: 'Suleiman', email: 'kabiru@email.com' }, referralTier: 'silver', status: 'completed', commissionAmount: 140, createdAt: new Date(Date.now() - 20 * 24 * 60 * 60 * 1000).toISOString() },
  { id: '4', referredUser: { firstName: 'Blessing', lastName: 'Obi', email: 'blessing@email.com' }, referralTier: 'gold', status: 'completed', commissionAmount: 300, createdAt: new Date(Date.now() - 28 * 24 * 60 * 60 * 1000).toISOString() },
];

export const MOCK_PAYMENTS: Payment[] = [
  { id: 'pay-1', amountNaira: 699, paymentMethod: 'Card (Visa ****4242)', status: 'completed', createdAt: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString() },
  { id: 'pay-2', amountNaira: 699, paymentMethod: 'Card (Visa ****4242)', status: 'completed', createdAt: new Date(Date.now() - 60 * 24 * 60 * 60 * 1000).toISOString() },
  { id: 'pay-3', amountNaira: 299, paymentMethod: 'Flutterwave', status: 'completed', createdAt: new Date(Date.now() - 90 * 24 * 60 * 60 * 1000).toISOString() },
];
