import axios from 'axios';
import { getDeviceId } from '../utils/deviceId';

const API_BASE_URL =
  (import.meta.env.VITE_API_BASE_URL || '').trim().replace(/\/+$/, '') ||
  'http://localhost:5000/api';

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
