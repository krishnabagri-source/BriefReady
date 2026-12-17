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

async function fetchAiWithTimeout(url, options) {
  try {
    return await fetch(url, {
      ...options,
      signal: AbortSignal.timeout(AI_REQUEST_TIMEOUT_MS),
    });
  } catch (err) {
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

function extractJsonText(rawText) {
  if (!rawText || typeof rawText !== 'string') return '';
  const trimmed = rawText.trim();
  const fencedMatch = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  if (fencedMatch) return fencedMatch[1].trim();
  return trimmed;
}

async function callAnthropic(systemPrompt, userPrompt) {
  const response = await fetchAiWithTimeout('https://api.anthropic.com/v1/messages', {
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
  });

  if (!response.ok) {
    throw new AppError(502, 'AI_PROVIDER_ERROR', 'The AI service is temporarily unavailable. Please retry.');
  }

  const json = await response.json();
  return json?.content?.[0]?.text || '';
}

async function callOpenAI(systemPrompt, userPrompt) {
  const response = await fetchAiWithTimeout('https://api.openai.com/v1/chat/completions', {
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
  });

  if (!response.ok) {
    throw new AppError(502, 'AI_PROVIDER_ERROR', 'The AI service is temporarily unavailable. Please retry.');
  }

  const json = await response.json();
  return json?.choices?.[0]?.message?.content || '';
}

async function callGemini(systemPrompt, userPrompt) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    env.geminiModel
  )}:generateContent?key=${encodeURIComponent(env.geminiApiKey)}`;

  const response = await fetchAiWithTimeout(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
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
    }),
  });

  if (!response.ok) {
    throw new AppError(502, 'AI_PROVIDER_ERROR', 'The AI service is temporarily unavailable. Please retry.');
  }

  const json = await response.json();
  return json?.candidates?.[0]?.content?.parts?.[0]?.text || '';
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
