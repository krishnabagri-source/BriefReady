export const SAMPLE_ECOMMERCE_TEXT =
  'Build a modern e-commerce website with user login, payments and an admin dashboard.';

export const SAMPLE_ECOMMERCE_ANALYSIS = {
  isDemo: true,
  projectTitle: 'E-Commerce Storefront & Admin Portal',
  projectType: 'E-Commerce Web Application',
  summary:
    'The client wants an e-commerce website featuring customer authentication, payment processing, and an administrative dashboard. Core features are named at a high level, while design expectations, payment providers, admin capabilities, timeline, and acceptance criteria remain unspecified.',
  confirmed: [
    {
      id: 'conf-1',
      title: 'E-commerce website',
      description: 'Online storefront to browse and purchase products.',
      status: 'confirmed',
      sourceQuote: 'e-commerce website',
    },
    {
      id: 'conf-2',
      title: 'User login',
      description: 'Customer account authentication flow for signing in.',
      status: 'confirmed',
      sourceQuote: 'user login',
    },
    {
      id: 'conf-3',
      title: 'Payment integration',
      description: 'Checkout payment processing capability.',
      status: 'confirmed',
      sourceQuote: 'payments',
    },
    {
      id: 'conf-4',
      title: 'Admin dashboard',
      description: 'Internal management interface for store operations.',
      status: 'confirmed',
      sourceQuote: 'admin dashboard',
    },
  ],
  unclear: [
    {
      id: 'unc-1',
      title: 'What "modern" means visually & functionally',
      description:
        'Subjective aesthetic term with no reference sites, brand guidelines, or layout expectations.',
      status: 'unclear',
      sourceQuote: 'modern',
      reason:
        'Clients often mean very different things by "modern" (minimalist, dark theme, interactive animations, mobile-first PWA).',
    },
    {
      id: 'unc-2',
      title: 'Which payment methods & gateways are required',
      description:
        'Specific providers (Stripe, Razorpay, PayPal, UPI, COD) and currencies are not stated.',
      status: 'unclear',
      sourceQuote: 'payments',
      reason:
        'Payment gateway selection affects compliance, webhook complexity, fees, and checkout UX.',
    },
    {
      id: 'unc-3',
      title: 'What the admin dashboard manages',
      description:
        'Unclear whether admins need product CRUD only, or also order refunds, inventory alerts, coupons, and analytics.',
      status: 'unclear',
      sourceQuote: 'admin dashboard',
      reason:
        'An admin panel can range from a 2-screen product editor to a full multi-role operations suite.',
    },
  ],
  missing: [
    {
      id: 'miss-1',
      title: 'Target launch date & milestones',
      description: 'No deadline, phased rollout, or target launch window provided.',
      status: 'missing',
      why: 'Essential for estimating capacity, prioritizing MVP scope, and setting realistic delivery dates.',
    },
    {
      id: 'miss-2',
      title: 'Content & product catalog ownership',
      description: 'Unclear who supplies product photos, copy, legal pages, and initial inventory.',
      status: 'missing',
      why: 'Waiting on client-supplied assets is one of the most common causes of project delays.',
    },
    {
      id: 'miss-3',
      title: 'Page & product category count',
      description: 'Number of storefront pages, categories, variants, and expected SKU volume is missing.',
      status: 'missing',
      why: 'Drives database schema complexity, search/filtering needs, and UI effort.',
    },
    {
      id: 'miss-4',
      title: 'Acceptance criteria & definition of done',
      description: 'No measurable criteria for sign-off, browser support, or performance benchmarks.',
      status: 'missing',
      why: 'Prevents late-stage scope disputes before handoff and final invoicing.',
    },
    {
      id: 'miss-5',
      title: 'Budget range',
      description: 'No budget ceiling or engagement model specified.',
      status: 'missing',
      why: 'Helps recommend build-vs-buy options (e.g., Stripe Checkout vs custom flow).',
    },
  ],
  hiddenRequirements: [
    {
      id: 'hid-1',
      title: 'Password reset & account recovery flow',
      description: 'User login implies forgot-password emails, session expiry, and validation.',
      why: 'Standard security expectation omitted from initial client message.',
    },
    {
      id: 'hid-2',
      title: 'Payment webhook reconciliation & failure handling',
      description: 'Checkout requires idempotent webhook handling and failed/refunded states.',
      why: 'Prevents lost orders when payment redirects drop.',
    },
    {
      id: 'hid-3',
      title: 'Admin role-based access & audit safety',
      description: 'Admin dashboard requires protected routes separate from customer accounts.',
      why: 'Protects inventory, pricing, and customer order data.',
    },
  ],
  dependencies: [
    {
      id: 'dep-1',
      item: 'Checkout & payment integration',
      dependsOn: 'Merchant account verification & gateway API keys',
      risk: 'Gateway KYC/approval can delay live launch by 1–2 weeks.',
    },
    {
      id: 'dep-2',
      item: 'Storefront catalog & launch readiness',
      dependsOn: 'Client-supplied product catalog, pricing, and tax rules',
      risk: 'Missing SKU data blocks QA and launch.',
    },
  ],
  assumptions: [
    {
      id: 'assump-1',
      statement: 'Guest checkout vs mandatory account creation is not yet decided.',
      impact: 'Affects cart-to-order conversion and checkout flow design.',
      needsHumanReview: true,
    },
    {
      id: 'assump-2',
      statement: 'Single-currency pricing and standard shipping are assumed unless multi-region rules are confirmed.',
      impact: 'Tax, shipping zones, and gateway settlement setup.',
      needsHumanReview: true,
    },
  ],
  scopeWarnings: [
    {
      id: 'warn-1',
      message: 'Short request packs four distinct subsystems without boundaries',
      reason:
        'A single sentence mentions storefront, authentication, payments, and an admin dashboard. Without defining MVP boundaries, estimates can easily underestimate by 2–3x.',
      severity: 'high',
    },
    {
      id: 'warn-2',
      message: 'Payment & account security requirements are unstated',
      reason:
        'Handling user accounts and payments triggers password reset flows, email verification, PCI-DSS scope minimization, and webhook failure handling.',
      severity: 'medium',
    },
    {
      id: 'warn-3',
      message: 'Subjective design expectation ("modern")',
      reason:
        'Without 2–3 reference URLs or a brand kit, design revisions frequently cause unbilled rework.',
      severity: 'low',
    },
  ],
  vagueTerms: ['modern', 'payments', 'admin dashboard'],
  vagueTermDetails: {
    modern: {
      reason: '"Modern" is subjective and can mean minimalist UI, motion effects, dark mode, or mobile-first layouts.',
      question: 'Can you share 2–3 reference websites whose look and feel match what you consider "modern"?',
    },
    payments: {
      reason: '"Payments" does not specify gateways, currencies, subscriptions, or Cash on Delivery.',
      question: 'Which payment methods should be supported at launch (Cards, UPI, PayPal, Apple Pay, COD)?',
    },
    'admin dashboard': {
      reason: '"Admin dashboard" can be a simple product editor or a full reporting & role-management suite.',
      question: 'What exact tasks must admins perform daily (products, orders, refunds, coupons, analytics)?',
    },
  },
  clarificationQuestions: [
    {
      id: 'q-1',
      relatedRequirementId: 'unc-2',
      text: 'Which payment methods do you need at launch?',
      options: ['Cards & UPI', 'Stripe / PayPal', 'Cash on delivery', 'Both online & COD', 'Not sure'],
      answer: null,
      status: 'pending',
      answeredBy: null,
    },
    {
      id: 'q-2',
      relatedRequirementId: 'unc-3',
      text: 'What should the admin dashboard let your team manage?',
      options: ['Products & orders only', 'Products, orders & inventory', 'Full suite + analytics & roles', 'Not sure'],
      answer: null,
      status: 'pending',
      answeredBy: null,
    },
    {
      id: 'q-3',
      relatedRequirementId: 'unc-1',
      text: 'What best describes the "modern" visual style you expect?',
      options: ['Clean minimalist light UI', 'Bold editorial brand', 'Dark luxury theme', 'Have reference links'],
      answer: null,
      status: 'pending',
      answeredBy: null,
    },
    {
      id: 'q-4',
      relatedRequirementId: 'miss-1',
      text: 'What is your target launch timeline?',
      options: ['Within 4 weeks', '1–2 months', '3+ months', 'Flexible / Not decided'],
      answer: null,
      status: 'pending',
      answeredBy: null,
    },
    {
      id: 'q-5',
      relatedRequirementId: 'miss-2',
      text: 'Who will provide product photos, descriptions, and legal copy?',
      options: ['Client provides all content', 'Need copy/asset support', 'Sample placeholders first', 'Not sure'],
      answer: null,
      status: 'pending',
      answeredBy: null,
    },
  ],
  deliverables: [
    { id: 'del-1', title: 'Responsive storefront & product catalog', source: 'confirmed', approved: true },
    { id: 'del-2', title: 'Customer registration & login system', source: 'confirmed', approved: true },
    { id: 'del-3', title: 'Checkout & payment gateway integration', source: 'confirmed', approved: true },
    { id: 'del-4', title: 'Admin dashboard for store management', source: 'confirmed', approved: true },
    { id: 'del-5', title: 'Order confirmation emails & receipts', source: 'ai_suggestion', approved: false },
  ],
  completeness: {
    percentage: 36,
    explanation:
      'Calculated across 7 essential brief categories (Goal, Scope, Features, Timeline, Budget, Content Ownership, Acceptance Criteria). Goal and core Features are partially confirmed (2.5 / 7), while Timeline, Budget, Content Ownership, and Acceptance Criteria remain missing or unclear.',
    categories: [
      { name: 'Project Goal', status: 'confirmed' },
      { name: 'Core Features', status: 'confirmed' },
      { name: 'Scope Boundaries', status: 'unclear' },
      { name: 'Timeline & Launch', status: 'missing' },
      { name: 'Budget Range', status: 'missing' },
      { name: 'Content Ownership', status: 'missing' },
      { name: 'Acceptance Criteria', status: 'missing' },
    ],
  },
};
