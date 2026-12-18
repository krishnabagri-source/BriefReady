import {
  checkHealthApi,
  listBriefsApi,
  createBriefApi,
  updateBriefApi,
  deleteBriefApi,
  clearDeviceBriefsApi,
} from './apiClient';

const BRIEFS_KEY = 'briefready_briefs_v1';
const DRAFT_KEY = 'briefready_active_draft_v1';
const ACTIVITY_KEY = 'briefready_activity_v1';
const SETTINGS_KEY = 'briefready_settings_v1';

function readJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

function writeJson(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

function upsertLocalBrief(brief) {
  const briefs = readJson(BRIEFS_KEY, []);
  const safeList = Array.isArray(briefs) ? briefs : [];
  const now = new Date().toISOString();
  const updatedBrief = {
    ...brief,
    updatedAt: brief.updatedAt || now,
    createdAt: brief.createdAt || now,
  };
  const index = safeList.findIndex((b) => b.id === updatedBrief.id);
  if (index >= 0) {
    safeList[index] = updatedBrief;
  } else {
    safeList.unshift(updatedBrief);
  }
  writeJson(BRIEFS_KEY, safeList);
  return updatedBrief;
}

class StorageAdapter {
  constructor() {
    this.mode = 'local'; // 'cloud' | 'local'
    this._detectPromise = null;
    this.cloudIds = new Set();
  }

  getStatusLabel() {
    return this.mode === 'cloud' ? 'Saved to cloud' : 'Saved on this device only';
  }

  async detectBackendStorage() {
    if (this._detectPromise) {
      return this._detectPromise;
    }
    this._detectPromise = (async () => {
      try {
        const health = await checkHealthApi();
        this.mode = health?.dbConnected ? 'cloud' : 'local';
      } catch {
        this.mode = 'local';
      } finally {
        this._detectPromise = null;
      }
      return this.mode;
    })();
    return this._detectPromise;
  }

  getBriefsLocal() {
    const list = readJson(BRIEFS_KEY, []);
    return Array.isArray(list) ? list : [];
  }

  getBriefByIdLocal(id) {
    return this.getBriefsLocal().find((b) => b.id === id) || null;
  }

  async fetchBriefs() {
    if (this.mode !== 'cloud') {
      await this.detectBackendStorage();
    }

    if (this.mode === 'cloud') {
      try {
        const res = await listBriefsApi({ limit: 100 });
        const cloudBriefs = res?.briefs || [];
        cloudBriefs.forEach((b) => {
          if (b?.id) this.cloudIds.add(b.id);
        });
        // Merge any unsynced local-only briefs into cloud on first sync
        const localBriefs = this.getBriefsLocal();
        const cloudIds = new Set(cloudBriefs.map((b) => b.id));
        const unsynced = localBriefs.filter((b) => !cloudIds.has(b.id));

        if (unsynced.length > 0) {
          for (const localItem of unsynced) {
            try {
              const created = await createBriefApi(localItem);
              if (created?.brief) {
                this.cloudIds.add(created.brief.id);
                cloudBriefs.unshift(created.brief);
              }
            } catch {
              // Ignore single sync error
            }
          }
        }

        writeJson(BRIEFS_KEY, cloudBriefs);
        return { briefs: cloudBriefs, mode: 'cloud' };
      } catch {
        this.mode = 'local';
      }
    }

    return { briefs: this.getBriefsLocal(), mode: 'local' };
  }

  async saveBrief(brief, { isNew } = {}) {
    const localSaved = upsertLocalBrief(brief);

    if (this.mode === 'cloud') {
      const shouldUpdateFirst =
        isNew === false || (isNew !== true && this.cloudIds.has(localSaved.id));

      const persistNew = async () => {
        const res = await createBriefApi(localSaved);
        if (res?.brief) {
          this.cloudIds.add(res.brief.id);
          upsertLocalBrief(res.brief);
          return { brief: res.brief, mode: 'cloud' };
        }
        return null;
      };

      const persistUpdate = async () => {
        const res = await updateBriefApi(localSaved.id, localSaved);
        if (res?.brief) {
          this.cloudIds.add(res.brief.id);
          upsertLocalBrief(res.brief);
          return { brief: res.brief, mode: 'cloud' };
        }
        return null;
      };

      try {
        const synced = shouldUpdateFirst ? await persistUpdate() : await persistNew();
        if (synced) return synced;
      } catch (err) {
        if (!err.response || err.response.status === 503) {
          this.mode = 'local';
        } else if (shouldUpdateFirst && err.response.status === 404) {
          try {
            const created = await persistNew();
            if (created) return created;
          } catch (fallbackErr) {
            if (!fallbackErr.response || fallbackErr.response.status === 503) {
              this.mode = 'local';
            } else {
              throw new Error(
                fallbackErr.response.data?.error?.message ||
                  'Could not save brief changes to the server.'
              );
            }
          }
        } else if (!shouldUpdateFirst && err.response.status === 409) {
          try {
            const updated = await persistUpdate();
            if (updated) return updated;
          } catch (fallbackErr) {
            if (!fallbackErr.response || fallbackErr.response.status === 503) {
              this.mode = 'local';
            } else {
              throw new Error(
                fallbackErr.response.data?.error?.message ||
                  'Could not save brief changes to the server.'
              );
            }
          }
        } else {
          throw new Error(
            err.response.data?.error?.message || 'Could not save brief changes to the server.'
          );
        }
      }
    }

    return { brief: localSaved, mode: this.mode };
  }

  async deleteBrief(id) {
    this.cloudIds.delete(id);
    const nextLocal = this.getBriefsLocal().filter((b) => b.id !== id);
    writeJson(BRIEFS_KEY, nextLocal);

    if (this.mode === 'cloud') {
      try {
        await deleteBriefApi(id);
      } catch (err) {
        if (!err.response || err.response.status === 503) {
          this.mode = 'local';
        }
      }
    }

    return { briefs: nextLocal, mode: this.mode };
  }

  getDraft() {
    return readJson(DRAFT_KEY, { rawText: '', activeBriefId: null, updatedAt: null });
  }

  saveDraft(draft) {
    const next = {
      ...draft,
      updatedAt: new Date().toISOString(),
    };
    writeJson(DRAFT_KEY, next);
    return next;
  }

  clearDraft() {
    const empty = { rawText: '', activeBriefId: null, updatedAt: null };
    writeJson(DRAFT_KEY, empty);
    return empty;
  }

  getActivity() {
    const list = readJson(ACTIVITY_KEY, []);
    return Array.isArray(list) ? list : [];
  }

  appendActivity(entry) {
    const list = this.getActivity();
    const item = {
      id: `act-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      timestamp: new Date().toISOString(),
      ...entry,
    };
    const next = [item, ...list].slice(0, 30);
    writeJson(ACTIVITY_KEY, next);
    return next;
  }

  getSettings() {
    return readJson(SETTINGS_KEY, { displayName: '' });
  }

  saveSettings(settings) {
    const current = this.getSettings();
    const next = { ...current, ...settings };
    writeJson(SETTINGS_KEY, next);
    return next;
  }

  async clearAllDeviceData() {
    this.cloudIds.clear();
    if (this.mode === 'cloud') {
      try {
        await clearDeviceBriefsApi();
      } catch {
        // Ignore if unreachable
      }
    }
    try {
      localStorage.removeItem(BRIEFS_KEY);
      localStorage.removeItem(DRAFT_KEY);
      localStorage.removeItem(ACTIVITY_KEY);
      localStorage.removeItem(SETTINGS_KEY);
    } catch {
      // Ignore
    }
  }

  exportAllData(deviceId) {
    return {
      exportedAt: new Date().toISOString(),
      app: 'BriefReady',
      deviceId,
      storageMode: this.mode,
      settings: this.getSettings(),
      briefs: this.getBriefsLocal(),
    };
  }
}

export const storageAdapter = new StorageAdapter();
