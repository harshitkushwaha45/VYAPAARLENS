export const BUSINESS_OUTCOMES = [
  'Understand your daily, store-wise, and category sales clearly',
  'Improve inventory availability across sizes, colours, and branches',
  'Identify slow-moving products before cash gets permanently locked',
  'Reduce dead stock with structured discount and bundle recovery plans',
  'Make smarter purchasing and seasonal restocking decisions',
  'Improve customer retention with consent-first repeat engagement',
  'Automate repetitive reporting, alerts, and enquiry follow-ups',
  'Replace guesswork with verifiable, spreadsheet-ready business data',
  'Increase operational efficiency across 1 to 3+ retail outlets',
  'Grow revenue and protect gross margins sustainably',
] as const;

export const AGENCY_SERVICES = [
  {
    id: 'website-dev',
    title: 'Business Website Development',
    outcome: 'Turn local footfall and Google searches into store visits & WhatsApp enquiries.',
    description:
      'High-speed, mobile-first business websites tailored for Indian retailers and wholesalers, integrated with lead capture and store locators.',
    deliverables: ['Responsive brand & product showcase', 'Store location & WhatsApp click-to-chat', 'SEO setup for local city discovery'],
  },
  {
    id: 'inventory-intel',
    title: 'AI-Powered Inventory Intelligence',
    outcome: 'Know which sizes, colours, and brands are tying up working capital.',
    description:
      'Mathematical velocity scoring, stock-cover estimates, and variant-level stock ageing built directly on your POS or Excel exports.',
    deliverables: ['Variant-level stock cover days', 'Configurable ageing buckets (0–30 to 180+ days)', 'Low-stock & reorder alerts'],
  },
  {
    id: 'sales-analytics',
    title: 'Sales Analytics',
    outcome: 'Track revenue, units sold, average bill value, and verified gross margins.',
    description:
      'Store-wise and category-wise sales dashboards that distinguish revenue from profit using your real purchase cost data.',
    deliverables: ['Daily, weekly & monthly revenue views', 'Outlet-by-outlet comparison', 'PDF & CSV boardroom reports'],
  },
  {
    id: 'dead-stock',
    title: 'Dead Stock Detection',
    outcome: 'Unlock cash trapped in 90+ day unsold stock without reckless discounting.',
    description:
      'Multi-signal classification (Healthy, Monitor, Slow Moving, Needs Attention, Dead Stock Candidate) with margin-floor recovery scenarios.',
    deliverables: ['Purchase-cost vs retail-value lockup', 'Owner-approved discount & bundle plans', 'Inter-store transfer suggestions'],
  },
  {
    id: 'whatsapp-auto',
    title: 'WhatsApp Automation',
    outcome: 'Reach opted-in shoppers on WhatsApp using official Business Cloud APIs.',
    description:
      'Consent-verified new arrival announcements, price-drop alerts, and inactive customer win-back campaigns with opt-out handling.',
    deliverables: ['Official Cloud API integration', 'Consent & opt-out compliance log', 'Owner approval before every dispatch'],
  },
  {
    id: 'crm',
    title: 'Customer Relationship Management',
    outcome: 'Know your high-value, regular, and inactive customers by purchase history.',
    description:
      'Transaction-backed customer profiles and behavioural segments built respectfully without collecting unnecessary sensitive data.',
    deliverables: ['Automated RFM-style segmentation', 'Category affinity tracking', 'DPDP-ready export & deletion controls'],
  },
  {
    id: 'ai-shopping',
    title: 'AI Shopping Assistants',
    outcome: 'Let buyers check real sizes, colours, and prices before visiting your shop.',
    description:
      'Catalog-grounded shopping assistants connected directly to live store inventory so customers never get hallucinated prices or availability.',
    deliverables: ['Live variant & price lookup', 'Store contact & WhatsApp handoff', 'Zero fabricated catalogue promises'],
  },
  {
    id: 'process-auto',
    title: 'Business Process Automation',
    outcome: 'Eliminate manual Excel copying between billing, stock sheets, and reporting.',
    description:
      'Clean CSV/Excel import pipelines, audit-trailed stock ledgers, and n8n workflow triggers that connect your existing POS software.',
    deliverables: ['POS & Excel column mapping', 'Duplicate invoice protection', 'Automated daily alert hooks'],
  },
  {
    id: 'custom-ai',
    title: 'Custom AI Solutions',
    outcome: 'Practical Hindi & English decision copilots designed around your operations.',
    description:
      'Read-only analytical assistants and custom n8n/API integrations tailored to multi-outlet retail and wholesale workflows.',
    deliverables: ['Bilingual English & Hindi insight queries', 'Provider-agnostic LLM routing', 'Strict tenant & read-only guardrails'],
  },
] as const;

export const INDUSTRY_SOLUTIONS = [
  {
    id: 'clothing',
    name: 'Clothing Retailers',
    badge: 'Initial Core Focus',
    challenge:
      'Broken size curves (e.g., only S and XXL remaining), seasonal carryovers, and high working capital stuck in slow colours or designs.',
    solution:
      'Variant matrix tracking by Size, Colour, Design & Brand; seasonal ageing alerts; and Dead Stock Recovery Copilot to bundle or clear old stock while protecting gross margins.',
  },
  {
    id: 'footwear',
    name: 'Footwear Retailers',
    badge: 'Initial Core Focus',
    challenge:
      'Odd UK/EU sizes left on shelves after peak season, multiple outlets requesting inter-store transfers, and inconsistent reorder alerts.',
    solution:
      'Independent SKU stock across outlets, inter-store stock transfer ledger, and odd-size slow-mover flags with outlet rebalancing suggestions.',
  },
  {
    id: 'grocery',
    name: 'Grocery Stores & Kirana',
    badge: 'Extensible Architecture',
    challenge:
      'High-frequency daily billing, tight margins, fast-moving staples vs slow specialty items, and upcoming batch/expiry visibility.',
    solution:
      'Fast CSV sales import, reorder threshold alerts for daily staples, and database-ready batch & expiry hooks for upcoming grocery modules.',
  },
  {
    id: 'cosmetics',
    name: 'Cosmetics Businesses',
    badge: 'Extensible Architecture',
    challenge:
      'Hundreds of shade variants, brand-wise margin variance, repeat customer replenishment cycles, and batch tracking requirements.',
    solution:
      'Variant-level shade & brand analytics, repeat buyer reactivation campaigns on WhatsApp, and schema-ready batch/expiry tracking.',
  },
  {
    id: 'electronics',
    name: 'Electronics & Mobile Stores',
    badge: 'Extensible Architecture',
    challenge:
      'High-ticket inventory lockup, rapid model obsolescence, serial number records, and accessory cross-sell opportunities.',
    solution:
      'Model-level inventory valuation (purchase cost vs retail), ageing alerts before new launches, and serial-number-ready schema architecture.',
  },
  {
    id: 'wholesalers',
    name: 'Wholesalers & Distributors',
    badge: 'Extensible Architecture',
    challenge:
      'Tracking bulk stock across godowns, supplier performance, buyer re-order cadence, and slow-moving lot clearance.',
    solution:
      'Multi-location stock ledger, supplier & brand performance analytics, and customer-segment outreach for bulk clearance lots.',
  },
  {
    id: 'supermarkets',
    name: 'Supermarkets',
    badge: 'Extensible Architecture',
    challenge:
      'Thousands of SKUs across departments, shrink/damage accounting, and multi-outlet margin tracking.',
    solution:
      'Category-level sales velocity, damaged/adjustment movement audit trails, and centralized multi-store BI reporting.',
  },
] as const;

export const PRICING_TIERS = [
  {
    name: 'Starter Retail',
    price: '₹2,499',
    period: '/month',
    tagline: 'For single-store clothing or footwear retailers digitizing Excel & POS data.',
    highlight: false,
    features: [
      '1 Retail Outlet & up to 5 Team Members',
      'Full Product & Size/Colour Variant Matrix',
      'CSV / Excel Import Centre with Validation',
      'Inventory Movement Ledger & Low-Stock Alerts',
      'Sales Analytics & PDF/CSV Reports',
    ],
  },
  {
    name: 'Growth Multi-Store',
    price: '₹4,999',
    period: '/month',
    tagline: 'Our flagship plan for growing 1–3 outlet retailers ready to recover dead stock.',
    highlight: true,
    features: [
      'Up to 3 Retail Outlets & 15 Team Members',
      'Everything in Starter Retail',
      'Inventory Intelligence & Stock Ageing Engine',
      'Dead Stock Recovery Copilot (with Margin Floor)',
      'CRM Segments & WhatsApp Campaign Builder',
      'Bilingual AI Business Insights Assistant (EN/HI)',
    ],
  },
  {
    name: 'Scale & Agency Implementation',
    price: 'Custom',
    period: 'Quote',
    tagline: 'Hands-on AI automation, website build, n8n workflows & multi-store onboarding.',
    highlight: false,
    features: [
      '4+ Outlets & Custom Role Permissions',
      'Dedicated Onboarding & Legacy Data Migration',
      'Custom Business Website + Digital Storefront',
      'Official WhatsApp Business Cloud API Setup',
      'Custom n8n Workflows & POS Integrations',
    ],
  },
] as const;
