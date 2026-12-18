import test from 'node:test';
import assert from 'node:assert/strict';
import {
  validateAndNormalizeAnalysis,
  validateAndNormalizeChatResponse,
} from '../src/schemas/analysisSchema.js';
import {
  briefUpsertSchema,
  clarificationChatSchema,
} from '../src/validators/briefValidators.js';
import { buildServerDemoChatReply } from '../src/services/ai/demoFallback.js';
import { aiService, buildGeminiRequestConfig, extractJsonText } from '../src/services/ai/aiService.js';
import { env } from '../src/config/env.js';
import { logger } from '../src/config/logger.js';
import { createApp } from '../src/app.js';

test('validateAndNormalizeAnalysis enforces needsHumanReview on assumptions and preserves Round 2 arrays', () => {
  const rawText = 'Build a modern e-commerce website with user login.';
  const candidate = {
    projectTitle: 'Storefront',
    summary: 'E-commerce site with login.',
    projectType: 'Web App',
    confirmed: [],
    unclear: [],
    missing: [],
    hiddenRequirements: [
      { id: 'h1', title: 'Password reset', description: 'Forgot password flow', why: 'Security' },
    ],
    dependencies: [
      { id: 'd1', item: 'Checkout', dependsOn: 'Payment gateway account', risk: 'KYC delay' },
    ],
    assumptions: [
      {
        id: 'a1',
        statement: 'Single currency USD',
        impact: 'Checkout configuration',
        needsHumanReview: false,
      },
    ],
    scopeWarnings: [],
    vagueTerms: [],
    clarificationQuestions: [],
    deliverables: [],
    completeness: { percentage: 40, explanation: 'Partial.' },
  };

  const result = validateAndNormalizeAnalysis(candidate, rawText);
  assert.equal(result.valid, true);
  assert.equal(result.data.hiddenRequirements.length, 1);
  assert.equal(result.data.dependencies.length, 1);
  assert.equal(result.data.assumptions[0].needsHumanReview, true);
});

test('validateAndNormalizeChatResponse filters out unknown questionIds', () => {
  const analysis = {
    clarificationQuestions: [
      {
        id: 'q-1',
        relatedRequirementId: 'unc-2',
        text: 'Which payment methods do you need at launch?',
        status: 'pending',
      },
    ],
  };

  const valid = validateAndNormalizeChatResponse(
    {
      reply: 'Staged Stripe update for your approval.',
      followUpQuestion: 'What is your timeline?',
      suggestedDetailsToConfirm: ['Confirm timeline'],
      proposedUpdates: [
        {
          questionId: 'q-1',
          proposedAnswer: 'Stripe and cards',
          rationale: 'User specified Stripe',
        },
        {
          questionId: 'unknown-q',
          proposedAnswer: 'Should be filtered out',
        },
      ],
    },
    analysis
  );

  assert.equal(valid.valid, true);
  assert.equal(valid.data.proposedUpdates.length, 1);
  assert.equal(valid.data.proposedUpdates[0].questionId, 'q-1');
  assert.equal(valid.data.proposedUpdates[0].questionText, 'Which payment methods do you need at launch?');
});

test('clarificationChatSchema validates message length and briefUpsertSchema accepts revisions', () => {
  assert.equal(
    clarificationChatSchema.safeParse({
      rawText: 'Build a modern e-commerce website.',
      analysis: {},
      message: '   ',
    }).success,
    false
  );

  assert.equal(
    clarificationChatSchema.safeParse({
      rawText: 'Build a modern e-commerce website.',
      analysis: {},
      message: 'Use Stripe for payments',
    }).success,
    true
  );

  assert.equal(
    briefUpsertSchema.safeParse({
      title: 'Storefront',
      rawText: 'Build a modern e-commerce website.',
      analysis: {},
      revisions: [
        {
          id: 'rev-1',
          timestamp: new Date().toISOString(),
          action: 'Initial brief analysis created',
          completenessPct: 36,
          answeredCount: 0,
          pendingCount: 5,
        },
      ],
    }).success,
    true
  );
});

test('buildServerDemoChatReply stages proposed update without auto-resolving other pending items', () => {
  const analysis = {
    unclear: [{ id: 'u1', title: 'Payment methods', reason: 'Gateway missing' }],
    missing: [{ id: 'm1', title: 'Timeline' }],
    hiddenRequirements: [{ id: 'h1', title: 'Webhooks' }],
    assumptions: [{ id: 'a1', statement: 'Single currency' }],
    clarificationQuestions: [
      { id: 'q-1', relatedRequirementId: 'u1', text: 'Which payment methods do you need?', status: 'pending' },
      { id: 'q-2', relatedRequirementId: 'm1', text: 'What is your target launch timeline?', status: 'pending' },
    ],
  };

  const reply = buildServerDemoChatReply({
    analysis,
    message: 'We will use Stripe for payments',
  });

  assert.equal(reply.proposedUpdates.length, 1);
  assert.equal(reply.proposedUpdates[0].questionId, 'q-1');
  assert.equal(reply.followUpQuestion, 'What is your target launch timeline?');
});

test('Express API serves stateless /api/briefs/analyze and /api/briefs/chat without MongoDB', async (t) => {
  t.mock.method(aiService, 'isConfigured', () => false);
  const app = createApp({ corsOrigins: ['http://localhost:5173'] });
  const server = await new Promise((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });
  t.after(() => new Promise((resolve) => server.close(resolve)));

  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;
  const headers = {
    'Content-Type': 'application/json',
    'X-Device-Id': '550e8400-e29b-41d4-a716-446655440000',
  };

  const analyzeRes = await fetch(`${baseUrl}/api/briefs/analyze`, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      rawText: 'Build a modern e-commerce website with user login, payments and an admin dashboard.',
    }),
  });
  assert.equal(analyzeRes.status, 200);
  const analyzeJson = await analyzeRes.json();
  assert.ok(Array.isArray(analyzeJson.analysis.hiddenRequirements));
  assert.ok(Array.isArray(analyzeJson.analysis.dependencies));
  assert.ok(Array.isArray(analyzeJson.analysis.assumptions));

  const chatRes = await fetch(`${baseUrl}/api/briefs/chat`, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      rawText: 'Build a modern e-commerce website with user login, payments and an admin dashboard.',
      analysis: analyzeJson.analysis,
      message: 'Explain unclear items',
      history: [],
    }),
  });
  assert.equal(chatRes.status, 200);
  const chatJson = await chatRes.json();
  assert.equal(typeof chatJson.chat.reply, 'string');
  assert.ok(chatJson.chat.reply.length > 0);

  const badChatRes = await fetch(`${baseUrl}/api/briefs/chat`, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      rawText: 'Build a modern e-commerce website with user login.',
      analysis: analyzeJson.analysis,
      message: '   ',
    }),
  });
  assert.equal(badChatRes.status, 400);
});

test('buildGeminiRequestConfig routes AQ. keys to Vertex Express and AIza keys to Gemini Developer API', () => {
  const vertexCfg = buildGeminiRequestConfig('AQ.sample_express_key', 'gemini-2.0-flash');
  assert.equal(vertexCfg.mode, 'vertex-express');
  assert.equal(
    vertexCfg.url,
    'https://aiplatform.googleapis.com/v1/publishers/google/models/gemini-2.0-flash:generateContent'
  );
  assert.equal(vertexCfg.headers['x-goog-api-key'], 'AQ.sample_express_key');
  assert.equal(vertexCfg.url.includes('AQ.'), false);

  const devCfg = buildGeminiRequestConfig('AIzaSampleDevKey', 'gemini-2.5-flash');
  assert.equal(devCfg.mode, 'gemini-developer');
  assert.equal(
    devCfg.url,
    'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent'
  );
  assert.equal(devCfg.headers['x-goog-api-key'], 'AIzaSampleDevKey');
  assert.equal(devCfg.url.includes('AIza'), false);
});

test('aiService logs status, provider, model, and sanitized errorMessage without leaking API key on 502', async (t) => {
  const prevProvider = env.aiProvider;
  const prevKey = env.geminiApiKey;
  const prevModel = env.geminiModel;
  env.aiProvider = 'gemini';
  env.geminiApiKey = 'AQ.test_secret_value_12345';
  env.geminiModel = 'gemini-2.0-flash';

  const loggedErrors = [];
  t.mock.method(logger, 'error', (msg, meta) => {
    loggedErrors.push({ msg, meta });
  });

  t.mock.method(globalThis, 'fetch', async () =>
    new Response(
      JSON.stringify({
        error: {
          code: 403,
          message: 'Permission denied for key AQ.test_secret_value_12345 on model gemini-2.0-flash',
        },
      }),
      { status: 403, headers: { 'Content-Type': 'application/json' } }
    )
  );

  t.after(() => {
    env.aiProvider = prevProvider;
    env.geminiApiKey = prevKey;
    env.geminiModel = prevModel;
  });

  await assert.rejects(
    () => aiService.analyzeRequirements('Build a modern e-commerce website with login.', 'req-123'),
    (err) => err.statusCode === 502 && err.code === 'AI_PROVIDER_ERROR'
  );

  assert.equal(loggedErrors.length, 1);
  assert.equal(loggedErrors[0].meta.provider, 'gemini');
  assert.equal(loggedErrors[0].meta.model, 'gemini-2.0-flash');
  assert.equal(loggedErrors[0].meta.statusCode, 403);
  assert.equal(loggedErrors[0].meta.endpointMode, 'vertex-express');
  assert.equal(loggedErrors[0].meta.errorMessage.includes('test_secret_value_12345'), false);
  assert.equal(loggedErrors[0].meta.errorMessage.includes('[REDACTED_KEY]'), true);
});

test('extractJsonText strips fences and extracts outermost JSON object from prose', () => {
  const clean = '{"ok":true}';
  assert.equal(extractJsonText(clean), clean);

  const fenced = 'Here you go:\n```json\n{"projectTitle": "Shop", "nested": {"count": 2}}\n```\nLet me know!';
  assert.deepEqual(JSON.parse(extractJsonText(fenced)), {
    projectTitle: 'Shop',
    nested: { count: 2 },
  });

  const proseWrapped =
    'Sure {placeholder} below is the JSON payload:\n{"summary":"Contains {braces} inside string","ok":true}\nThanks!';
  assert.deepEqual(JSON.parse(extractJsonText(proseWrapped)), {
    summary: 'Contains {braces} inside string',
    ok: true,
  });

  const malformedProse = 'Output follows: {"projectTitle": broken} end.';
  assert.equal(extractJsonText(malformedProse), '{"projectTitle": broken}');
});

test('chat route uses dedicated 60 req / 10 min rate limiter separate from analyze route', async (t) => {
  t.mock.method(aiService, 'isConfigured', () => false);
  const app = createApp({ corsOrigins: ['http://localhost:5173'] });
  const server = await new Promise((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });
  t.after(() => new Promise((resolve) => server.close(resolve)));

  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;
  const headers = {
    'Content-Type': 'application/json',
    'X-Device-Id': '550e8400-e29b-41d4-a716-446655440000',
  };

  const analyzeRes = await fetch(`${baseUrl}/api/briefs/analyze`, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      rawText: 'Build a modern e-commerce website with user login and checkout.',
    }),
  });
  assert.equal(analyzeRes.status, 200);
  assert.equal(analyzeRes.headers.get('ratelimit-limit'), '20');

  const analyzeJson = await analyzeRes.json();
  const chatRes = await fetch(`${baseUrl}/api/briefs/chat`, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      rawText: 'Build a modern e-commerce website with user login and checkout.',
      analysis: analyzeJson.analysis,
      message: 'Explain unclear items',
      history: [],
    }),
  });
  assert.equal(chatRes.status, 200);
  assert.equal(chatRes.headers.get('ratelimit-limit'), '60');
});
