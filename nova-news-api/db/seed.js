'use strict';

/**
 * Seed script — populates the database with:
 *  - 1 admin user
 *  - 50 articles (5 categories × 5 states × 2 articles each), mix of premium/breaking
 *  - tier_pricing rows (already in migration but re-upserted here for safety)
 *
 * Usage:  node db/seed.js
 */

require('dotenv').config();

const bcrypt = require('bcryptjs');
const { v4: uuidv4 } = require('uuid');
const pool = require('./pool');

// ─── Helpers ────────────────────────────────────────────────────────────────

function generateReferralCode() {
  return Math.random().toString(36).substring(2, 10).toUpperCase();
}

function slugify(text, suffix) {
  const base = text
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-');
  return `${base}-${suffix}`;
}

// ─── Seed Data ───────────────────────────────────────────────────────────────

const CATEGORIES = ['politics', 'tech', 'sports', 'business', 'entertainment'];
const STATES     = ['lagos', 'kano', 'abuja', 'rivers', 'national'];

// 2 article templates per category/state combination = 50 total
const ARTICLE_TEMPLATES = {
  politics: [
    {
      title: 'Governor Signs New Infrastructure Bill into Law',
      excerpt: 'A landmark infrastructure investment bill has been signed, promising major improvements to roads, bridges, and public utilities across the region.',
      content: `The Governor has signed into law a sweeping infrastructure bill that allocates significant funds toward road rehabilitation, bridge construction, and utility upgrades. The legislation, passed after months of deliberation by the state assembly, is expected to create thousands of jobs and modernize aging public infrastructure.\n\nProponents argue the bill will stimulate economic activity and improve the quality of life for millions of residents. Critics, however, question the funding mechanism and call for transparent procurement processes to prevent corruption.\n\nThe Governor, speaking at a press conference, emphasized the administration's commitment to due process and promised quarterly public audits of all project expenditures. Implementation is slated to begin within 60 days of signing.`,
    },
    {
      title: 'Opposition Party Calls for Emergency Legislative Session',
      excerpt: 'Opposition lawmakers have demanded an emergency session to address rising unemployment and the cost of living crisis gripping the state.',
      content: `Members of the main opposition party staged a walkout from the state assembly on Tuesday, demanding an emergency legislative session to address what they describe as an unfolding economic crisis. Unemployment in the state has climbed to 28 percent according to the latest figures from the National Bureau of Statistics.\n\nThe opposition leader addressed supporters outside the assembly complex, calling on the government to immediately suspend import duties on essential food items and fast-track a stimulus package for small businesses.\n\nThe Speaker of the House acknowledged the concerns but stated that proper procedures must be followed before convening an extraordinary session. A formal request must be submitted with the signatures of at least one-third of all assembly members.`,
    },
  ],
  tech: [
    {
      title: 'Nigerian Fintech Startup Raises $40M Series B Funding',
      excerpt: 'A homegrown fintech company has secured major international investment to expand its digital payment infrastructure across West Africa.',
      content: `Lagos-based fintech startup PayFast Nigeria announced a $40 million Series B funding round led by a consortium of European and American venture capital firms. The company, which processes over 2 million transactions daily, plans to use the capital to expand into Ghana, Senegal, and Côte d'Ivoire within the next 18 months.\n\nThe CEO stated that the investment validates the enormous untapped potential of West Africa's digital payments market, which is projected to reach $180 billion by 2028. PayFast's platform enables instant peer-to-peer transfers, merchant payments, and USSD-based transactions for feature phone users without internet access.\n\nThe funding round also includes a strategic partnership with a global payment network that will allow PayFast users to send money to over 50 countries at competitive exchange rates.`,
    },
    {
      title: 'NCC Launches 5G Spectrum Auction for Major Nigerian Cities',
      excerpt: 'The Nigerian Communications Commission has opened bidding on coveted 5G spectrum bands, potentially transforming mobile connectivity nationwide.',
      content: `The Nigerian Communications Commission (NCC) has officially launched a spectrum auction for 5G frequencies covering Lagos, Abuja, Port Harcourt, Kano, and Ibadan. Three major telecom operators have pre-qualified as bidders, with the auction expected to generate at least ₦500 billion in licensing fees for the federal government.\n\nAnalysts say the rollout of 5G infrastructure could enable use cases from precision agriculture and telemedicine to autonomous vehicles and smart city management. The NCC has mandated that winning bidders achieve 25 percent population coverage within three years of license issuance.\n\nCivil society groups have called on the regulator to ensure rural areas are not left behind, noting that 4G coverage still does not reach many communities in the north-east and north-west regions.`,
    },
  ],
  sports: [
    {
      title: 'Super Eagles Qualify for Africa Cup of Nations Semifinals',
      excerpt: 'Nigeria\'s national football team delivered a stunning performance to advance to the AFCON semifinals, igniting celebrations across the country.',
      content: `The Super Eagles of Nigeria secured their place in the Africa Cup of Nations semifinals with a commanding 3-1 victory over their opponents in a match watched by an estimated 40 million Nigerians on television. Goals from two forwards and a midfielder sealed the victory and sent fans into jubilant street celebrations in Lagos, Abuja, and Kano.\n\nHead coach expressed pride in the team's discipline and tactical execution, crediting weeks of intensive preparation at the national training camp. The captain, speaking after the match, dedicated the victory to Nigerian fans who have consistently shown up in huge numbers to support the team.\n\nNigeria will face the host nation in the semifinal, a match scheduled for next Saturday at the 60,000-capacity stadium. Ticket demand has already outstripped supply, with the Football Federation announcing an online ballot system for remaining allocations.`,
    },
    {
      title: 'Lagos Marathon Breaks Participation Record with 75,000 Runners',
      excerpt: 'The annual Lagos City Marathon attracted a record-breaking number of participants this year, cementing its status as Africa\'s premier road race.',
      content: `The Access Bank Lagos City Marathon set a new all-time participation record on Sunday, with 75,238 registered runners crossing the start line on Carter Bridge. The race, now in its tenth edition, featured elite athletes from 68 countries alongside amateur runners from across Nigeria.\n\nA Kenyan long-distance runner won the men's elite category with a course record time, while an Ethiopian athlete took the women's title. The top Nigerian finisher, a 24-year-old from Enugu State, placed third overall in the men's race, earning significant prize money and a spot in an upcoming international marathon circuit.\n\nThe Lagos State Government, which co-sponsors the event, announced plans to upgrade the route and expand prize money to attract even more world-class talent next year.`,
    },
  ],
  business: [
    {
      title: 'CBN Raises Interest Rates to Combat Persistent Inflation',
      excerpt: 'The Central Bank of Nigeria has raised its benchmark interest rate again as policymakers battle inflation that has exceeded 30 percent.',
      content: `The Central Bank of Nigeria's Monetary Policy Committee voted to raise the Monetary Policy Rate by 150 basis points, bringing it to a record high in the ongoing fight against double-digit inflation. The decision, announced following a two-day MPC meeting in Abuja, was not unanimous, with two members dissenting in favour of a pause.\n\nCBN Governor acknowledged that the rate hike will increase the cost of borrowing for businesses and consumers but argued it is necessary to bring inflation back to the bank's target range. Core inflation, which strips out volatile food and energy prices, has remained stubbornly elevated at above 22 percent.\n\nBusiness groups expressed concern about the impact on investment and credit availability, calling on the government to address supply-side constraints such as fuel costs and foreign exchange volatility as complementary measures.`,
    },
    {
      title: 'Dangote Refinery Begins Full Commercial Operations',
      excerpt: 'Africa\'s largest oil refinery has officially begun full commercial operations, marking a pivotal moment for Nigeria\'s petroleum sector.',
      content: `The Dangote Petroleum Refinery, located on a 2,635-hectare site in the Lekki Free Zone, has commenced full commercial operations, processing up to 650,000 barrels of crude oil per day. The refinery, which took over a decade to construct, is expected to significantly reduce Nigeria's dependence on imported refined petroleum products.\n\nThe facility's management confirmed that the refinery is producing petrol, diesel, aviation fuel, and polypropylene for both the domestic market and export. Early indications suggest the plant could help moderate domestic fuel prices over time as supply increases, though analysts caution that market factors will ultimately determine pricing.\n\nThe federal government welcomed the development, describing it as a transformational milestone for Nigeria's quest for energy self-sufficiency. The refinery directly employs over 12,000 workers, with tens of thousands of additional indirect jobs expected across its supply chain.`,
    },
  ],
  entertainment: [
    {
      title: 'Afrobeats Artist Breaks Streaming Record with New Album',
      excerpt: 'A Nigerian music sensation has shattered global streaming records with a debut album that has taken the world by storm within days of its release.',
      content: `A 26-year-old Afrobeats artist from Lagos has broken the record for the fastest African album to reach 100 million streams on a major global platform, achieving the milestone in just four days after release. The album, a fusion of Afrobeats, Amapiano, and R&B, has charted in 31 countries and spawned three top-ten singles simultaneously.\n\nThe artist, who grew up in the Surulere district of Lagos, credited his grandmother's love of highlife music and years of performing at local shows as the foundation for his sound. He has announced a world tour starting in London and spanning North America, Europe, and Australia.\n\nIndustry observers say the achievement reflects the growing global appetite for African music and the increasing infrastructure supporting Nigerian artists, from world-class recording studios to international distribution partnerships.`,
    },
    {
      title: 'Nollywood Film Wins Best Picture at Pan-African Film Festival',
      excerpt: 'A groundbreaking Nigerian production has claimed the top prize at the continent\'s most prestigious film festival, drawing international attention.',
      content: `A Nigerian drama film, produced entirely in Lagos with a predominantly local cast and crew, has won the Best Picture award at the Pan-African Film and Television Festival of Ouagadougou (FESPACO), regarded as the most prestigious film event on the continent. The film explores themes of generational trauma, urban migration, and family loyalty against the backdrop of contemporary Lagos.\n\nThe director, accepting the award, called on African governments to invest more in local film infrastructure and education. Nigeria's film industry, commonly known as Nollywood, is already the second-largest producer of films globally by volume, but advocates say it still lacks adequate funding for high-budget productions.\n\nThe film will be distributed internationally through a partnership with a streaming service, giving global audiences access to one of Nigeria's most celebrated recent cinematic works.`,
    },
  ],
};

// ─── Main Seed Function ──────────────────────────────────────────────────────

async function seed() {
  console.log('[seed] Starting database seed...');

  const client = await pool.connect();

  try {
    // ── Admin user ──────────────────────────────────────────────────────────
    const passwordHash = await bcrypt.hash('Admin@123456', 12);
    const adminReferralCode = generateReferralCode();

    await client.query(`
      INSERT INTO users
        (id, email, phone, password_hash, first_name, last_name, role, tier,
         subscription_status, referral_code)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
      ON CONFLICT (email) DO NOTHING
    `, [
      uuidv4(),
      'admin@novanews.ng',
      '+2348000000001',
      passwordHash,
      'Nova',
      'Admin',
      'admin',
      'gold',
      'active',
      adminReferralCode,
    ]);

    // Fetch admin id (either just inserted or pre-existing)
    const { rows: [admin] } = await client.query(
      "SELECT id FROM users WHERE email = 'admin@novanews.ng'"
    );
    const adminId = admin.id;

    console.log('[seed] Admin user ready:', adminId);

    // ── Articles ────────────────────────────────────────────────────────────
    // Build 50 articles: CATEGORIES × STATES × 2 templates per category
    let articleCount = 0;

    for (const state of STATES) {
      for (const category of CATEGORIES) {
        const templates = ARTICLE_TEMPLATES[category];

        for (let i = 0; i < templates.length; i++) {
          const template = templates[i];
          const articleId = uuidv4();

          // Deterministically assign is_premium and is_breaking for variety
          const is_premium  = (CATEGORIES.indexOf(category) + STATES.indexOf(state)) % 3 === 0;
          const is_breaking = (CATEGORIES.indexOf(category) + i) % 7 === 0;

          // Stagger published_at over the past 30 days
          const daysAgo = Math.floor(Math.random() * 30);
          const published_at = new Date(Date.now() - daysAgo * 24 * 60 * 60 * 1000);

          // Give some articles >100 views so trending works out of the box
          const view_count = Math.floor(Math.random() * 300);

          const title = `[${state.charAt(0).toUpperCase() + state.slice(1)}] ${template.title}`;
          const slug  = slugify(title, articleId.substring(0, 8));

          await client.query(`
            INSERT INTO articles
              (id, title, slug, content, excerpt, category, state,
               author_id, published_at, view_count, is_premium, is_breaking)
            VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
            ON CONFLICT (slug) DO NOTHING
          `, [
            articleId,
            title,
            slug,
            template.content,
            template.excerpt,
            category,
            state,
            adminId,
            published_at,
            view_count,
            is_premium,
            is_breaking,
          ]);

          articleCount++;
        }
      }
    }

    console.log(`[seed] Inserted ${articleCount} articles.`);

    // ── Tier pricing (safety re-upsert) ─────────────────────────────────────
    await client.query(`
      INSERT INTO tier_pricing (tier, name, price_naira, price_usd, billing_period, features)
      VALUES
        ('free',   'Free',   0,    0,    'free',    '["Access to free articles","Breaking news alerts","5 articles per day","Basic search"]'::jsonb),
        ('bronze', 'Bronze', 299,  0.19, 'monthly', '["All Free features","30 premium articles per month","State-specific news","Ad-free experience","Email newsletter"]'::jsonb),
        ('silver', 'Silver', 699,  0.44, 'monthly', '["All Bronze features","Unlimited premium articles","Download articles offline","Priority customer support","Exclusive investigative reports","Weekly digest email"]'::jsonb),
        ('gold',   'Gold',   1499, 0.95, 'monthly', '["All Silver features","Early access to breaking news","Exclusive analyst commentary","1-on-1 journalist Q&A access","Ad-free across all devices","Family sharing (up to 4 accounts)","Monthly print digest (Lagos & Abuja)"]'::jsonb)
      ON CONFLICT (tier) DO UPDATE
        SET price_naira = EXCLUDED.price_naira,
            price_usd   = EXCLUDED.price_usd,
            updated_at  = NOW()
    `);

    console.log('[seed] Tier pricing upserted.');
    console.log('[seed] Seed complete!');
    console.log('[seed] Admin login → email: admin@novanews.ng  password: Admin@123456');

  } finally {
    client.release();
    await pool.end();
  }
}

seed().catch((err) => {
  console.error('[seed] Fatal error:', err.message);
  process.exit(1);
});
