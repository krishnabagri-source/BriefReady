import { env, hasConfiguredAiKey } from '../../config/env.js';
import { logger } from '../../config/logger.js';
import { AppError } from '../../middleware/errorHandler.js';
import {
  BRIEFREADY_SYSTEM_PROMPT,
  CHAT_SYSTEM_PROMPT,
  buildAnalyzePrompt,
  buildChatPrompt,
  buildClarificationPrompt,
  buildRepairPrompt,
} from '../../prompts/systemPrompts.js';
import {
  validateAndNormalizeAnalysis,
  validateAndNormalizeChatResponse,
} from '../../schemas/analysisSchema.js';
import {
  buildServerDemoAnalysis,
  applyServerDemoClarifications,
  buildServerDemoChatReply,
} from './demoFallback.js';

const AI_REQUEST_TIMEOUT_MS = 30000;
const DEFAULT_GEMINI_MODEL = 'gemini-2.5-flash';
const GEMINI_FALLBACK_MODELS = ['gemini-2.5-flash', 'gemini-3-flash-preview', 'gemini-2.5-flash-lite'];

function sanitizeProviderErrorText(text) {
  if (!text || typeof text !== 'string') return '';
  return text
    .replace(/([?&]key=)[^&\s]+/gi, '$1[REDACTED]')
    .replace(/\b(Bearer\s+)[A-Za-z0-9._-]+/gi, '$1[REDACTED_KEY]')
    .replace(/\b(AQ\.|AIza|sk-)[A-Za-z0-9._-]+/g, '[REDACTED_KEY]')
    .trim()
    .slice(0, 300);
}

function classifyUpstreamFailure(statusCode, provider, endpointMode) {
  if (statusCode === 401) {
    return {
      upstreamCode: 'AI_UPSTREAM_UNAUTHORIZED',
      hint: `Upstream ${provider} rejected authentication (401). Verify the configured API key is active and valid.`,
    };
  }
  if (statusCode === 403) {
    return {
      upstreamCode: 'AI_UPSTREAM_FORBIDDEN',
      hint:
        endpointMode === 'vertex-express'
          ? 'Upstream denied access (403). Verify your AQ. Vertex AI Express key is active and permitted for Express Mode.'
          : `Upstream ${provider} denied access (403). Verify API key permissions and billing.`,
    };
  }
  if (statusCode === 404) {
    return {
      upstreamCode: 'AI_UPSTREAM_MODEL_NOT_FOUND',
      hint: `Configured ${provider} model was not found or is retired (404). Update the model env var to an active model.`,
    };
  }
  if (statusCode === 429) {
    return {
      upstreamCode: 'AI_UPSTREAM_RATE_LIMITED',
      hint: `Upstream ${provider} rate limit or quota exceeded (429). Retry shortly or check provider quota.`,
    };
  }
  if (statusCode === 400) {
    return {
      upstreamCode: 'AI_UPSTREAM_BAD_REQUEST',
      hint: `Upstream ${provider} rejected the request parameters or model configuration (400).`,
    };
  }
  if (statusCode >= 500) {
    return {
      upstreamCode: 'AI_UPSTREAM_UNAVAILABLE',
      hint: `Upstream ${provider} returned a server error (${statusCode}). Please retry shortly.`,
    };
  }
  return {
    upstreamCode: 'AI_UPSTREAM_ERROR',
    hint: `Upstream ${provider} returned HTTP ${statusCode}.`,
  };
}

function createProviderFailureError({ provider, model, endpointMode, statusCode, errorMessage }) {
  const { upstreamCode, hint } = classifyUpstreamFailure(statusCode, provider, endpointMode);
  logger.error('AI provider request failed', {
    provider,
    model,
    ...(endpointMode ? { endpointMode } : {}),
    statusCode,
    upstreamCode,
    errorMessage,
  });

  return new AppError(502, 'AI_PROVIDER_ERROR', 'The AI service is temporarily unavailable. Please retry.', {
    upstreamCode,
    hint,
    provider,
    model,
    ...(endpointMode ? { endpointMode } : {}),
    upstreamStatus: statusCode,
    sanitizedMessage: errorMessage,
  });
}

async function readProviderErrorMessage(response) {
  try {
    const rawText = await response.text();
    if (!rawText) return response.statusText || 'Empty error response';
    try {
      const parsed = JSON.parse(rawText);
      const msg = parsed?.error?.message || parsed?.message || rawText;
      return sanitizeProviderErrorText(String(msg));
    } catch {
      return sanitizeProviderErrorText(rawText);
    }
  } catch {
    return response.statusText || 'Unreadable error response';
  }
}

export function isVertexExpressApiKey(apiKey) {
  return typeof apiKey === 'string' && apiKey.trim().startsWith('AQ.');
}

export function normalizeGeminiModel(model) {
  const cleaned = String(model || DEFAULT_GEMINI_MODEL)
    .trim()
    .replace(/^['"]+|['"]+$/g, '')
    .trim()
    .replace(/^publishers\/google\/models\//i, '')
    .replace(/^models\//i, '');
  return cleaned || DEFAULT_GEMINI_MODEL;
}

export function getGeminiModelCandidates(primaryModel) {
  const normalizedPrimary = normalizeGeminiModel(primaryModel);
  const candidates = [normalizedPrimary];
  for (const fallback of GEMINI_FALLBACK_MODELS) {
    if (!candidates.includes(fallback)) {
      candidates.push(fallback);
    }
  }
  return candidates.slice(0, 3);
}

/**
 * Selects the appropriate Google Gemini REST endpoint and header auth:
 * - Keys starting with `AQ.` are Vertex AI Express Mode keys -> aiplatform.googleapis.com
 * - Standard Gemini Developer API keys (`AIza...`) -> generativelanguage.googleapis.com
 */
export function buildGeminiRequestConfig(apiKey, model) {
  const trimmedKey = (apiKey || '').trim();
  const normalizedModel = normalizeGeminiModel(model);
  const encodedModel = encodeURIComponent(normalizedModel);
  const useVertexExpress = isVertexExpressApiKey(trimmedKey);
  const url = useVertexExpress
    ? `https://aiplatform.googleapis.com/v1/publishers/google/models/${encodedModel}:generateContent`
    : `https://generativelanguage.googleapis.com/v1beta/models/${encodedModel}:generateContent`;

  return {
    mode: useVertexExpress ? 'vertex-express' : 'gemini-developer',
    model: normalizedModel,
    url,
    headers: {
      'Content-Type': 'application/json',
      'x-goog-api-key': trimmedKey,
    },
  };
}

async function fetchAiWithTimeout(url, options, meta = {}) {
  try {
    return await fetch(url, {
      ...options,
      signal: AbortSignal.timeout(AI_REQUEST_TIMEOUT_MS),
    });
  } catch (err) {
    logger.error('AI provider network error', {
      provider: meta.provider || env.aiProvider,
      model: meta.model || '',
      endpointMode: meta.endpointMode,
      errorName: err.name,
      errorMessage: sanitizeProviderErrorText(err.message),
    });

    if (err.name === 'TimeoutError' || err.name === 'AbortError') {
      throw new AppError(
        504,
        'AI_TIMEOUT',
        'The AI service took too long to respond. Your input is preserved—please retry.'
      );
    }
    throw new AppError(
      502,
      'AI_PROVIDER_ERROR',
      'Could not reach the AI service. Please retry in a moment.'
    );
  }
}

function findBalancedJsonEnd(text, startIndex) {
  let depth = 0;
  let inString = false;
  let escaped = false;

  for (let i = startIndex; i < text.length; i += 1) {
    const ch = text[i];

    if (inString) {
      if (escaped) {
        escaped = false;
      } else if (ch === '\\') {
        escaped = true;
      } else if (ch === '"') {
        inString = false;
      }
      continue;
    }

    if (ch === '"') {
      inString = true;
    } else if (ch === '{') {
      depth += 1;
    } else if (ch === '}') {
      depth -= 1;
      if (depth === 0) {
        return i;
      }
    }
  }

  return -1;
}

export function extractJsonText(rawText) {
  if (!rawText || typeof rawText !== 'string') return '';
  let candidate = rawText.trim();

  const fencedMatch = candidate.match(/```(?:json)?\s*([\s\S]*?)\s*```/i);
  if (fencedMatch) {
    candidate = fencedMatch[1].trim();
  }

  if (candidate.startsWith('{') && candidate.endsWith('}')) {
    try {
      JSON.parse(candidate);
      return candidate;
    } catch {
      // Fall through to scan for outermost balanced object
    }
  }

  for (let idx = candidate.indexOf('{'); idx !== -1; idx = candidate.indexOf('{', idx + 1)) {
    const endIdx = findBalancedJsonEnd(candidate, idx);
    if (endIdx !== -1) {
      const slice = candidate.slice(idx, endIdx + 1);
      try {
        JSON.parse(slice);
        return slice;
      } catch {
        // Continue scanning in case leading prose contained `{...}`
      }
    }
  }

  const firstBrace = candidate.indexOf('{');
  const lastBrace = candidate.lastIndexOf('}');
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    return candidate.slice(firstBrace, lastBrace + 1).trim();
  }

  return candidate;
}

async function callAnthropic(systemPrompt, userPrompt) {
  const response = await fetchAiWithTimeout(
    'https://api.anthropic.com/v1/messages',
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': env.anthropicApiKey,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model: env.anthropicModel,
        max_tokens: 3000,
        temperature: 0.2,
        system: systemPrompt,
        messages: [{ role: 'user', content: userPrompt }],
      }),
    },
    { provider: 'anthropic', model: env.anthropicModel }
  );

  if (!response.ok) {
    const errorMessage = await readProviderErrorMessage(response);
    throw createProviderFailureError({
      provider: 'anthropic',
      model: env.anthropicModel,
      statusCode: response.status,
      errorMessage,
    });
  }

  const json = await response.json();
  return json?.content?.[0]?.text || '';
}

async function callOpenAI(systemPrompt, userPrompt) {
  const response = await fetchAiWithTimeout(
    'https://api.openai.com/v1/chat/completions',
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${env.openaiApiKey}`,
      },
      body: JSON.stringify({
        model: env.openaiModel,
        temperature: 0.2,
        response_format: { type: 'json_object' },
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt },
        ],
      }),
    },
    { provider: 'openai', model: env.openaiModel }
  );

  if (!response.ok) {
    const errorMessage = await readProviderErrorMessage(response);
    throw createProviderFailureError({
      provider: 'openai',
      model: env.openaiModel,
      statusCode: response.status,
      errorMessage,
    });
  }

  const json = await response.json();
  return json?.choices?.[0]?.message?.content || '';
}

async function callGemini(systemPrompt, userPrompt) {
  const candidates = getGeminiModelCandidates(env.geminiModel);
  const requestBody = JSON.stringify({
    systemInstruction: {
      parts: [{ text: systemPrompt }],
    },
    contents: [
      {
        role: 'user',
        parts: [{ text: userPrompt }],
      },
    ],
    generationConfig: {
      temperature: 0.2,
      responseMimeType: 'application/json',
    },
  });

  for (let i = 0; i < candidates.length; i += 1) {
    const candidateModel = candidates[i];
    const { mode, model, url, headers } = buildGeminiRequestConfig(env.geminiApiKey, candidateModel);

    const response = await fetchAiWithTimeout(
      url,
      {
        method: 'POST',
        headers,
        body: requestBody,
      },
      { provider: 'gemini', model, endpointMode: mode }
    );

    if (response.ok) {
      const json = await response.json();
      return json?.candidates?.[0]?.content?.parts?.[0]?.text || '';
    }

    const errorMessage = await readProviderErrorMessage(response);
    const hasNextCandidate = i < candidates.length - 1;
    const isModelCompatibilityStatus = response.status === 400 || response.status === 404;

    if (hasNextCandidate && isModelCompatibilityStatus) {
      logger.warn('Gemini model returned compatibility error; retrying fallback model', {
        provider: 'gemini',
        model,
        nextModel: candidates[i + 1],
        endpointMode: mode,
        statusCode: response.status,
        errorMessage,
      });
      continue;
    }

    throw createProviderFailureError({
      provider: 'gemini',
      model,
      endpointMode: mode,
      statusCode: response.status,
      errorMessage,
    });
  }

  return '';
}

async function invokeProvider(userPrompt, systemPrompt = BRIEFREADY_SYSTEM_PROMPT) {
  if (env.aiProvider === 'anthropic') {
    return callAnthropic(systemPrompt, userPrompt);
  }
  if (env.aiProvider === 'openai') {
    return callOpenAI(systemPrompt, userPrompt);
  }
  return callGemini(systemPrompt, userPrompt);
}

/**
 * Calls the configured LLM, parses JSON, validates with ajv, and retries ONCE
 * with a repair prompt if parsing or validation fails.
 */
async function executeValidatedAiPipeline(userPrompt, rawText, requestId) {
  const attemptValidate = (rawResponse) => {
    const cleaned = extractJsonText(rawResponse);
    try {
      const parsed = JSON.parse(cleaned);
      return validateAndNormalizeAnalysis(parsed, rawText);
    } catch (err) {
      return { valid: false, errors: `Invalid JSON: ${err.message}`, data: null };
    }
  };

  const firstOutput = await invokeProvider(userPrompt);
  const firstCheck = attemptValidate(firstOutput);

  if (firstCheck.valid) {
    return firstCheck.data;
  }

  logger.warn('AI output failed validation; attempting single repair retry', {
    requestId,
    provider: env.aiProvider,
  });

  const repairPrompt = buildRepairPrompt(firstOutput, firstCheck.errors);
  const retryOutput = await invokeProvider(repairPrompt);
  const retryCheck = attemptValidate(retryOutput);

  if (retryCheck.valid) {
    return retryCheck.data;
  }

  logger.error('AI output failed validation after repair retry', {
    requestId,
    provider: env.aiProvider,
  });

  throw new AppError(
    502,
    'AI_OUTPUT_INVALID',
    'We could not structure the AI response cleanly. Please try again.'
  );
}

export const aiService = {
  isConfigured() {
    return hasConfiguredAiKey(env.aiProvider);
  },

  getProviderName() {
    return env.aiProvider;
  },

  async analyzeRequirements(rawText, requestId) {
    if (!this.isConfigured()) {
      logger.info('No LLM API key configured; returning labelled demo analysis', {
        requestId,
        provider: env.aiProvider,
      });
      return {
        isDemo: true,
        provider: 'demo',
        analysis: buildServerDemoAnalysis(rawText),
      };
    }

    const prompt = buildAnalyzePrompt(rawText);
    const analysis = await executeValidatedAiPipeline(prompt, rawText, requestId);

    return {
      isDemo: false,
      provider: env.aiProvider,
      analysis: { ...analysis, isDemo: false },
    };
  },

  async applyClarifications({ rawText, analysis, answers, requestId }) {
    if (!this.isConfigured()) {
      logger.info('No LLM API key configured; updating demo clarifications', {
        requestId,
        provider: env.aiProvider,
      });
      return {
        isDemo: true,
        provider: 'demo',
        analysis: applyServerDemoClarifications(analysis, answers),
      };
    }

    const prompt = buildClarificationPrompt(rawText, analysis, answers);
    const updated = await executeValidatedAiPipeline(prompt, rawText, requestId);

    return {
      isDemo: false,
      provider: env.aiProvider,
      analysis: { ...updated, isDemo: false },
    };
  },

  async clarificationChat({ rawText, analysis, message, history = [], requestId }) {
    if (!this.isConfigured()) {
      logger.info('No LLM API key configured; returning demo clarification chat reply', {
        requestId,
        provider: env.aiProvider,
      });
      return {
        isDemo: true,
        provider: 'demo',
        chat: buildServerDemoChatReply({ rawText, analysis, message, history }),
      };
    }

    const prompt = buildChatPrompt({ rawText, analysis, message, history });
    const attemptValidate = (rawResponse) => {
      const cleaned = extractJsonText(rawResponse);
      try {
        const parsed = JSON.parse(cleaned);
        return validateAndNormalizeChatResponse(parsed, analysis);
      } catch (err) {
        return { valid: false, errors: `Invalid JSON: ${err.message}`, data: null };
      }
    };

    const firstOutput = await invokeProvider(prompt, CHAT_SYSTEM_PROMPT);
    const firstCheck = attemptValidate(firstOutput);
    if (firstCheck.valid) {
      return {
        isDemo: false,
        provider: env.aiProvider,
        chat: firstCheck.data,
      };
    }

    logger.warn('AI chat output failed validation; attempting single repair retry', {
      requestId,
      provider: env.aiProvider,
    });
    const repairPrompt = buildRepairPrompt(firstOutput, firstCheck.errors);
    const retryOutput = await invokeProvider(repairPrompt, CHAT_SYSTEM_PROMPT);
    const retryCheck = attemptValidate(retryOutput);
    if (retryCheck.valid) {
      return {
        isDemo: false,
        provider: env.aiProvider,
        chat: retryCheck.data,
      };
    }

    throw new AppError(
      502,
      'AI_OUTPUT_INVALID',
      'We could not format the AI chat reply cleanly. Please try again.'
    );
  },
};
