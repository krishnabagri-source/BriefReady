/**
 * Server-side deterministic demo generator used ONLY when no LLM API key is configured.
 * Every response sets isDemo: true so the frontend renders the honest Demo banner.
 */

const SAMPLE_TEXT =
  'Build a modern e-commerce website with user login, payments and an admin dashboard.';

const VAGUE_MAP = [
  {
    term: 'modern',
    reason: 'Subjective visual term with no design references or brand guidelines.',
    question: 'Which 2–3 reference websites match the "modern" style you expect?',
  },
  {
    term: 'simple',
    reason: '"Simple" often masks multi-step flows or role requirements.',
    question: 'Which exact features belong in v1 vs later phases?',
  },
  {
    term: 'quickly',
    reason: 'Urgency without a firm target launch date or MVP priority list.',
    question: 'What target launch date are you aiming for?',
  },
  {
    term: 'scalable',
    reason: 'Traffic and concurrency targets are unspecified.',
    question: 'What user volume do you expect in the first 12 months?',
  },
];

export function buildServerDemoAnalysis(rawText) {
  const trimmed = rawText.trim();
  const isSample = trimmed.toLowerCase() === SAMPLE_TEXT.toLowerCase();

  if (isSample) {
    return {
      isDemo: true,
      projectTitle: 'E-Commerce Storefront & Admin Portal',
      projectType: 'E-Commerce Web Application',
      summary:
        'Demo analysis: Client requested an e-commerce website with user login, payments, and an admin dashboard. Design specifics, payment gateways, admin scope, timeline, and acceptance criteria remain unstated.',
      confirmed: [
        {
          id: 'conf-1',
          title: 'E-commerce website',
          description: 'Online storefront for browsing and purchasing products.',
          status: 'confirmed',
          sourceQuote: 'e-commerce website',
        },
        {
          id: 'conf-2',
          title: 'User login',
          description: 'Customer account authentication flow.',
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
          description: 'No reference URLs, brand kit, or layout expectations provided.',
          status: 'unclear',
          sourceQuote: 'modern',
          reason: '"Modern" is subjective and requires visual references to prevent design rework.',
        },
        {
          id: 'unc-2',
          title: 'Which payment methods & gateways are required',
          description: 'Supported providers, currencies, and COD options are not specified.',
          status: 'unclear',
          sourceQuote: 'payments',
          reason: 'Gateway choice drives checkout UX, webhooks, and compliance scope.',
        },
        {
          id: 'unc-3',
          title: 'What the admin dashboard manages',
          description: 'Unclear if admins only manage products/orders or also coupons, refunds, and analytics.',
          status: 'unclear',
          sourceQuote: 'admin dashboard',
          reason: 'Admin scope strongly impacts backend and UI build effort.',
        },
      ],
      missing: [
        {
          id: 'miss-1',
          title: 'Target launch date & milestones',
          description: 'No deadline or rollout schedule stated.',
          status: 'missing',
          why: 'Needed to scope MVP vs phase 2 features.',
        },
        {
          id: 'miss-2',
          title: 'Content & catalog ownership',
          description: 'Unclear who supplies product photos, copy, and legal pages.',
          status: 'missing',
          why: 'Client-supplied asset delays are a top launch blocker.',
        },
        {
          id: 'miss-3',
          title: 'Page & product category count',
          description: 'SKU volume, variants, and page count are unspecified.',
          status: 'missing',
          why: 'Drives catalog filtering, search, and schema complexity.',
        },
        {
          id: 'miss-4',
          title: 'Acceptance criteria',
          description: 'No measurable sign-off or browser/device standards provided.',
          status: 'missing',
          why: 'Prevents handoff disputes.',
        },
      ],
      hiddenRequirements: [
        {
          id: 'hid-1',
          title: 'Password reset & account recovery flow',
          description: 'User login implies forgot-password emails, session expiry, and validation.',
          why: 'Standard security expectation omitted from brief.',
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
          why: 'Protects inventory, pricing, and order PII.',
        },
      ],
      dependencies: [
        {
          id: 'dep-1',
          item: 'Checkout & payment integration',
          dependsOn: 'Merchant account verification & gateway API keys',
          risk: 'Payment provider KYC/approval can delay live launch by 1–2 weeks.',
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
          message: 'Single sentence packs four major subsystems without boundaries',
          reason: 'Storefront, auth, payments, and admin portal each hide substantial edge cases.',
          severity: 'high',
        },
        {
          id: 'warn-2',
          message: 'Payment & authentication compliance details unstated',
          reason: 'Requires password resets, secure session handling, and webhook reliability.',
          severity: 'medium',
        },
      ],
      vagueTerms: ['modern', 'payments', 'admin dashboard'],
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
        { id: 'del-5', title: 'Transactional order confirmation emails', source: 'ai_suggestion', approved: false },
      ],
      completeness: {
        percentage: 36,
        explanation:
          'Calculated across 7 essential categories (Goal, Scope, Features, Timeline, Budget, Content Ownership, Acceptance Criteria). Goal and core Features are partially confirmed (2.5 / 7), while Timeline, Budget, Content Ownership, and Acceptance Criteria remain missing or unclear.',
      },
    };
  }

  const firstClause = trimmed.split(/[.!?\n]/)[0].trim();
  const quote = firstClause.length > 90 ? firstClause.slice(0, 90).trim() : firstClause;
  const vagueFound = VAGUE_MAP.filter((v) =>
    new RegExp(`\\b${v.term}\\b`, 'i').test(trimmed)
  );

  const unclear = vagueFound.map((v, idx) => {
    const match = trimmed.match(new RegExp(`\\b(${v.term})\\b`, 'i'));
    return {
      id: `unc-${idx + 1}`,
      title: `Clarify "${match ? match[1] : v.term}"`,
      description: v.question,
      status: 'unclear',
      sourceQuote: match ? match[1] : '',
      reason: v.reason,
    };
  });

  if (unclear.length === 0) {
    unclear.push({
      id: 'unc-1',
      title: 'Feature depth & user roles',
      description: 'Specific user flows and edge cases need confirmation.',
      status: 'unclear',
      sourceQuote: quote,
      reason: 'High-level wording needs concrete stories before estimating.',
    });
  }

  return {
    isDemo: true,
    projectTitle: quote.length > 48 ? `${quote.slice(0, 45).trim()}...` : quote,
    projectType: 'Custom Software Project',
    summary:
      'Demo analysis generated without an LLM API key configured. Core intent was captured while timeline, budget, and acceptance criteria remain unconfirmed.',
    confirmed: quote
      ? [
          {
            id: 'conf-1',
            title: 'Core project scope stated',
            description: 'Initial project goal captured directly from the client message.',
            status: 'confirmed',
            sourceQuote: quote,
          },
        ]
      : [],
    unclear,
    missing: [
      {
        id: 'miss-1',
        title: 'Target launch timeline',
        description: 'No target date or milestone plan provided.',
        status: 'missing',
        why: 'Required for delivery planning.',
      },
      {
        id: 'miss-2',
        title: 'Budget range',
        description: 'No budget ceiling specified.',
        status: 'missing',
        why: 'Guides architectural and build-vs-buy trade-offs.',
      },
      {
        id: 'miss-3',
        title: 'Acceptance criteria',
        description: 'No measurable sign-off criteria specified.',
        status: 'missing',
        why: 'Prevents late-stage scope disagreements.',
      },
    ],
    hiddenRequirements: [
      {
        id: 'hid-1',
        title: 'Error states, validation & responsive layout',
        description: 'Every interactive flow requires empty states, error handling, and mobile support.',
        why: 'Clients rarely mention edge cases explicitly in initial messages.',
      },
    ],
    dependencies: [
      {
        id: 'dep-1',
        item: 'Production delivery schedule',
        dependsOn: 'Client confirmation of scope boundaries and content assets',
        risk: 'Unresolved ambiguities may trigger mid-sprint rework.',
      },
    ],
    assumptions: [
      {
        id: 'assump-1',
        statement: 'Only v1 MVP features from the original message are in scope unless expanded during clarification.',
        impact: 'Prevents silent scope creep before sign-off.',
        needsHumanReview: true,
      },
    ],
    scopeWarnings: [
      {
        id: 'warn-1',
        message: 'Timeline, budget, and acceptance criteria are unspecified',
        reason: 'Starting development without boundaries risks scope creep.',
        severity: 'medium',
      },
    ],
    vagueTerms: vagueFound.map((v) => v.term),
    clarificationQuestions: [
      ...unclear.map((u, idx) => ({
        id: `q-${idx + 1}`,
        relatedRequirementId: u.id,
        text: u.description,
        options: ['Standard MVP scope', 'Custom build', 'Will share references', 'Not sure'],
        answer: null,
        status: 'pending',
        answeredBy: null,
      })),
      {
        id: 'q-timeline',
        relatedRequirementId: 'miss-1',
        text: 'What is your target launch timeline?',
        options: ['2–4 weeks', '1–2 months', '3+ months', 'Flexible'],
        answer: null,
        status: 'pending',
        answeredBy: null,
      },
    ],
    deliverables: [
      { id: 'del-1', title: 'Core MVP implementation', source: 'confirmed', approved: true },
      { id: 'del-2', title: 'QA & handoff documentation', source: 'ai_suggestion', approved: false },
    ],
    completeness: {
      percentage: 21,
      explanation:
        'Calculated across 7 essential categories (Goal, Scope, Features, Timeline, Budget, Content Ownership, Acceptance Criteria). Only the initial goal is stated (1.5 / 7).',
    },
  };
}

export function applyServerDemoClarifications(analysis, answers) {
  const answerByQ = new Map(answers.map((a) => [a.questionId, a]));

  const updatedQuestions = (analysis.clarificationQuestions || []).map((q) => {
    const incoming = answerByQ.get(q.id);
    if (!incoming) return q;
    const isAnswered = incoming.status === 'answered' && incoming.answer && incoming.answer.trim();
    return {
      ...q,
      answer: isAnswered ? incoming.answer.trim() : null,
      status: isAnswered ? 'answered' : 'pending',
      answeredBy: isAnswered ? 'client' : null,
    };
  });

  const resolvedIds = new Set(
    updatedQuestions.filter((q) => q.status === 'answered').map((q) => q.relatedRequirementId)
  );

  const existingConfirmed = (analysis.confirmed || []).filter(
    (c) => !c.id.startsWith('clarified-')
  );
  const newlyConfirmed = [];

  const nextUnclear = [];
  for (const item of analysis.unclear || []) {
    if (resolvedIds.has(item.id)) {
      const q = updatedQuestions.find(
        (uq) => uq.relatedRequirementId === item.id && uq.status === 'answered'
      );
      newlyConfirmed.push({
        id: `clarified-${item.id}`,
        title: item.title,
        description: `Answered by client: ${q.answer}`,
        status: 'confirmed',
        sourceQuote: item.sourceQuote || '',
        answeredByClient: true,
      });
    } else {
      nextUnclear.push(item);
    }
  }

  const nextMissing = [];
  for (const item of analysis.missing || []) {
    if (resolvedIds.has(item.id)) {
      const q = updatedQuestions.find(
        (uq) => uq.relatedRequirementId === item.id && uq.status === 'answered'
      );
      newlyConfirmed.push({
        id: `clarified-${item.id}`,
        title: item.title,
        description: `Answered by client: ${q.answer}`,
        status: 'confirmed',
        sourceQuote: '',
        answeredByClient: true,
      });
    } else {
      nextMissing.push(item);
    }
  }

  const totalQuestions = updatedQuestions.length || 1;
  const answeredCount = updatedQuestions.filter((q) => q.status === 'answered').length;
  const basePct = 25;
  const nextPct = Math.min(95, Math.round(basePct + (answeredCount / totalQuestions) * 65));

  return {
    ...analysis,
    isDemo: true,
    confirmed: [...existingConfirmed, ...newlyConfirmed],
    unclear: nextUnclear,
    missing: nextMissing,
    clarificationQuestions: updatedQuestions,
    completeness: {
      percentage: nextPct,
      explanation: `Updated from client clarifications: ${answeredCount} of ${totalQuestions} clarification questions answered by client. Unanswered items remain Pending.`,
    },
  };
}

/**
 * Deterministic clarification assistant used when no live LLM API key is configured.
 * Explains unclear items, suggests confirmations, and proposes explicit updates without auto-resolving.
 */
export function buildServerDemoChatReply({ analysis, message }) {
  const lower = (message || '').toLowerCase();
  const questions = analysis?.clarificationQuestions || [];
  const pendingQuestions = questions.filter((q) => q.status !== 'answered');
  const nextPending = pendingQuestions[0] || null;
  const unclear = analysis?.unclear || [];
  const missing = analysis?.missing || [];
  const hidden = analysis?.hiddenRequirements || [];
  const assumptions = analysis?.assumptions || [];

  const suggestedDetailsToConfirm = [
    ...pendingQuestions.slice(0, 2).map((q) => q.text),
    ...missing.slice(0, 2).map((m) => `Confirm ${m.title.toLowerCase()}`),
  ].slice(0, 4);

  // If user explicitly asks for an explanation of ambiguities/hidden/assumptions
  if (/(explain|unclear|ambig|why|hidden|depend|assum|risk|conflict)/.test(lower)) {
    const parts = [];
    if (unclear.length > 0) {
      parts.push(
        `Unclear items needing definition: ${unclear
          .slice(0, 3)
          .map((u) => `"${u.title}" (${u.reason})`)
          .join('; ')}.`
      );
    }
    if (hidden.length > 0) {
      parts.push(
        `Hidden requirements implied by the request: ${hidden
          .slice(0, 2)
          .map((h) => h.title)
          .join(', ')}.`
      );
    }
    if (assumptions.length > 0) {
      parts.push(
        `Flagged assumption for review: ${assumptions[0].statement}`
      );
    }
    const reply =
      parts.join(' ') ||
      'All core items are currently clear. Review any remaining Pending questions before exporting.';
    return {
      reply,
      followUpQuestion: nextPending ? nextPending.text : null,
      suggestedDetailsToConfirm,
      proposedUpdates: [],
    };
  }

  // If user asks what to ask next or suggests missing details
  if (/(what.*ask|next|suggest|missing|help|start)/.test(lower)) {
    const reply = nextPending
      ? `There are ${pendingQuestions.length} Pending clarification question${pendingQuestions.length === 1 ? '' : 's'}. Start by confirming: "${nextPending.text}"`
      : 'All clarification questions are currently answered! You can proceed to the Deliverables Checklist or Export.';
    return {
      reply,
      followUpQuestion: nextPending ? nextPending.text : null,
      suggestedDetailsToConfirm,
      proposedUpdates: [],
    };
  }

  // Try matching an explicit user answer to a pending question by domain keywords or top pending question
  const matchers = [
    {
      pattern: /(stripe|paypal|razorpay|upi|card|cash on delivery|cod|payment)/i,
      qPattern: /payment|gateway/i,
    },
    {
      pattern: /(week|month|day|quarter|deadline|launch|asap|q[1-4])/i,
      qPattern: /timeline|launch|when/i,
    },
    {
      pattern: /(admin|inventory|analytics|coupon|refund|role|order)/i,
      qPattern: /admin|dashboard|manage/i,
    },
    {
      pattern: /(minimal|dark|light|luxury|editorial|reference|figma|brand)/i,
      qPattern: /style|modern|design|visual/i,
    },
    {
      pattern: /(client provides|placeholder|copy|photo|asset|we provide)/i,
      qPattern: /photo|content|copy|asset/i,
    },
  ];

  let matchedQuestion = null;
  for (const m of matchers) {
    if (m.pattern.test(message)) {
      matchedQuestion = pendingQuestions.find((q) => m.qPattern.test(q.text));
      if (matchedQuestion) break;
    }
  }
  if (!matchedQuestion && message.trim().length >= 4 && nextPending && !/\?$/.test(message.trim())) {
    matchedQuestion = nextPending;
  }

  if (matchedQuestion) {
    const remainingPending = pendingQuestions.filter((q) => q.id !== matchedQuestion.id);
    return {
      reply: `Got it—I prepared a proposed update for "${matchedQuestion.text}" using your exact answer. Review and click "Approve & Apply to Brief" below to mark it Confirmed (unanswered items stay Pending).`,
      followUpQuestion: remainingPending[0]?.text || null,
      suggestedDetailsToConfirm: remainingPending.slice(0, 3).map((q) => q.text),
      proposedUpdates: [
        {
          questionId: matchedQuestion.id,
          questionText: matchedQuestion.text,
          relatedRequirementId: matchedQuestion.relatedRequirementId || '',
          proposedAnswer: message.trim(),
          rationale: 'Matched your explicit clarification response; awaiting your approval.',
        },
      ],
    };
  }

  return {
    reply: nextPending
      ? `I noted your message. Nothing is auto-assumed—reply with a concrete client decision for "${nextPending.text}" and I will stage an update for your approval.`
      : 'All listed clarification questions are answered. Let me know if you want to double-check hidden requirements or scope risks.',
    followUpQuestion: nextPending ? nextPending.text : null,
    suggestedDetailsToConfirm,
    proposedUpdates: [],
  };
}
