import { CONFIG } from '../config.js';

/**
 * Helper to return YYYY-MM-DD shifted by `days` from today (local time).
 */
export function relDate(days = 0) {
  const d = new Date();
  d.setHours(12, 0, 0, 0);
  d.setDate(d.getDate() + days);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function relDateTime(hoursOffset = 0) {
  const d = new Date(Date.now() + hoursOffset * 3600 * 1000);
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function uid(prefix = 'rec') {
  return `${prefix}-${Math.random().toString(36).slice(2, 7)}-${Date.now().toString(36).slice(-4)}`;
}

/**
 * Clean empty initial state (no pre-loaded sample or demo records).
 */
export function createSeedData() {
  return {
    meta: {
      isDemoSeed: false,
      initializedAt: new Date().toISOString(),
    },
    sites: [
      {
        id: 'site-main',
        name: 'Main Site',
        area: 'Primary Location',
        type: 'Kitchen / Organisation',
        dailyMealsAvg: 0,
      },
    ],
    inventory: [],
    wasteLogs: [],
    menuFlags: [],
    experiments: [],
    purchasePlans: [],
    events: [],
    batches: [],
    rescueTasks: [],
    exchanges: [],
    volunteers: [],
    partners: [],
    incidents: [],
    pathwayRecords: [],
    impactLedger: [],
    notifications: [],
  };
}

export function loadDemoData() {
  try {
    // Purge legacy demo storage key if present
    localStorage.removeItem('meal_mitra_demo_state_v1');
    const raw = localStorage.getItem(CONFIG.storageKey);
    if (!raw) {
      const seed = createSeedData();
      saveDemoData(seed);
      return seed;
    }
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.sites)) {
      const seed = createSeedData();
      saveDemoData(seed);
      return seed;
    }
    return parsed;
  } catch {
    return createSeedData();
  }
}

export function saveDemoData(data) {
  try {
    localStorage.setItem(CONFIG.storageKey, JSON.stringify(data));
    return true;
  } catch (err) {
    console.error('Meal Mitra: failed to persist state to localStorage', err);
    return false;
  }
}

export function resetDemoData() {
  const seed = createSeedData();
  saveDemoData(seed);
  return seed;
}

export function loadPrefs() {
  const defaults = {
    lang: 'en',
    lowBandwidth: false,
    role: 'kitchen',
    siteId: 'all',
    apiBaseUrl: CONFIG.defaultApiBaseUrl,
    forceDemoMode: false,
    sidebarCollapsed: false,
  };
  try {
    const raw = localStorage.getItem(CONFIG.prefsKey);
    if (!raw) return defaults;
    return { ...defaults, ...JSON.parse(raw) };
  } catch {
    return defaults;
  }
}

export function savePrefs(prefs) {
  try {
    localStorage.setItem(CONFIG.prefsKey, JSON.stringify(prefs));
  } catch {
    // ignore storage errors
  }
}

export function loadAuthSession() {
  try {
    const raw = localStorage.getItem(CONFIG.authKey);
    if (!raw) return { token: null, user: null };
    const parsed = JSON.parse(raw);
    return {
      token: parsed?.token || null,
      user: parsed?.user || null,
    };
  } catch {
    return { token: null, user: null };
  }
}

export function saveAuthSession(session) {
  try {
    localStorage.setItem(CONFIG.authKey, JSON.stringify(session || { token: null, user: null }));
  } catch {
    // ignore storage errors
  }
}

export function clearAuthSession() {
  try {
    localStorage.removeItem(CONFIG.authKey);
  } catch {
    // ignore storage errors
  }
}
