import axios from 'axios';
import { getDeviceId } from '../utils/deviceId';

/**
 * Normalizes the backend API base URL from Vite env config.
 * Strips quotes/trailing slashes, appends `/api` for origin-only URLs,
 * and avoids falling back to localhost in production builds.
 */
export function resolveApiBaseUrl(rawUrl, isProd = import.meta.env.PROD) {
  const cleaned =
    typeof rawUrl === 'string'
      ? rawUrl.trim().replace(/^['"]+|['"]+$/g, '').trim()
      : '';

  if (!cleaned) {
    if (isProd) {
      console.warn(
        '[BriefReady] VITE_API_BASE_URL is not configured for production; falling back to /api.'
      );
      return '/api';
    }
    return 'http://localhost:5000/api';
  }

  const withoutTrailingSlash = cleaned.replace(/\/+$/, '');
  if (/^https?:\/\//i.test(withoutTrailingSlash)) {
    try {
      const parsed = new URL(withoutTrailingSlash);
      if (parsed.pathname === '/' || parsed.pathname === '') {
        return `${withoutTrailingSlash}/api`;
      }
    } catch {
      // Fall through to return the normalized string as-is
    }
  }

  return withoutTrailingSlash;
}

const API_BASE_URL = resolveApiBaseUrl(import.meta.env.VITE_API_BASE_URL);

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 45000,
  headers: {
    'Content-Type': 'application/json',
  },
});

apiClient.interceptors.request.use((config) => {
  config.headers['X-Device-Id'] = getDeviceId();
  return config;
});

export async function checkHealthApi() {
  const { data } = await apiClient.get('/health');
  return data;
}

export async function analyzeBriefApi(rawText) {
  const { data } = await apiClient.post('/briefs/analyze', { rawText });
  return data;
}

export async function submitClarificationsApi({
  briefId,
  rawText,
  analysis,
  answers,
}) {
  const { data } = await apiClient.post('/briefs/clarifications', {
    briefId,
    rawText,
    analysis,
    answers,
  });
  return data;
}

export async function clarificationChatApi({
  briefId,
  rawText,
  analysis,
  message,
  history,
}) {
  const { data } = await apiClient.post('/briefs/chat', {
    briefId,
    rawText,
    analysis,
    message,
    history,
  });
  return data;
}

export async function listBriefsApi(params = {}) {
  const { data } = await apiClient.get('/briefs', { params });
  return data;
}

export async function createBriefApi(brief) {
  const { data } = await apiClient.post('/briefs', brief);
  return data;
}

export async function getBriefApi(id) {
  const { data } = await apiClient.get(`/briefs/${encodeURIComponent(id)}`);
  return data;
}

export async function updateBriefApi(id, brief) {
  const { data } = await apiClient.put(`/briefs/${encodeURIComponent(id)}`, brief);
  return data;
}

export async function deleteBriefApi(id) {
  const { data } = await apiClient.delete(`/briefs/${encodeURIComponent(id)}`);
  return data;
}

export async function clearDeviceBriefsApi() {
  const { data } = await apiClient.delete('/briefs');
  return data;
}
