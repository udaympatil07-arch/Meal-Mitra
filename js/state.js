import {
  loadDemoData,
  saveDemoData,
  resetDemoData as resetSeed,
  loadPrefs,
  savePrefs,
  loadAuthSession,
  saveAuthSession,
  clearAuthSession,
} from './services/storage.js';
import {
  setApiBaseUrl,
  setDemoMode,
  setAuthToken,
  getConnectionState,
  fetchAllCollections,
  createCollectionItem,
  updateCollectionItem,
  deleteCollectionItem,
  resetBackendDemoData,
  loginAccount,
  registerAccount,
  logoutAccount,
  fetchAuthMe,
} from './services/api.js';
import { CONFIG } from './config.js';
import { setLang } from './i18n/index.js';

export const COLLECTION_SLUGS = {
  sites: 'sites',
  wasteLogs: 'waste-logs',
  inventory: 'inventory',
  experiments: 'experiments',
  purchasePlans: 'purchase-plans',
  events: 'events',
  batches: 'batches',
  rescueTasks: 'rescue-requests',
  exchanges: 'exchanges',
  partners: 'partners',
  volunteers: 'volunteers',
  incidents: 'incidents',
  pathwayRecords: 'pathways',
  impactLedger: 'impact-ledger',
  menuFlags: 'menu-flags',
};

function normalizeRecord(key, rec) {
  if (!rec || typeof rec !== 'object') return rec;
  if (key === 'batches') {
    const allergens = Array.isArray(rec.allergens) ? rec.allergens.join(', ') : (rec.allergens || '');
    return {
      ...rec,
      allergens,
      storageDetails: rec.storageDetails || '',
      checklist: rec.checklist || {},
    };
  }
  if (key === 'rescueTasks') {
    return {
      ...rec,
      batchId: rec.batchId || '',
      partnerId: rec.partnerId || '',
      volunteerId: rec.volunteerId || '',
      priority: rec.priority || (rec.isEmergency ? 'Urgent' : 'Normal'),
      humanConfirmedBy: rec.humanConfirmedBy || '',
      notes: rec.notes || '',
    };
  }
  return rec;
}

const listeners = new Set();

const prefs = loadPrefs();
let data = loadDemoData();
let auth = loadAuthSession();

// Apply saved prefs and auth token immediately
setApiBaseUrl(prefs.apiBaseUrl);
setAuthToken(auth.token);
setLang(prefs.lang);
if (prefs.lowBandwidth) {
  document.documentElement.setAttribute('data-low-bandwidth', 'true');
}

export const state = {
  get data() {
    return data;
  },
  get prefs() {
    return prefs;
  },
  get auth() {
    return auth;
  },
  get user() {
    return auth?.user || null;
  },
  get isAuthenticated() {
    return Boolean(auth?.token && auth?.user);
  },
  get role() {
    return auth?.user?.role || prefs.role;
  },
  get siteId() {
    return prefs.siteId;
  },
  get isLive() {
    return getConnectionState().isLive;
  },
};

export async function loginWithPortal({ email, password, role }) {
  if (getConnectionState().isLive) {
    const res = await loginAccount({ email, password, role });
    auth = { token: res.token, user: res.user };
    setAuthToken(auth.token);
    saveAuthSession(auth);
    updatePrefs({
      role: res.user.role,
      siteId: res.user.defaultSiteId || prefs.siteId || 'all',
    }, 'auth');
    return { live: true, user: res.user };
  }

  // Offline demo login matching seeded portal accounts
  const roleMeta = CONFIG.roles.find((r) => r.id === role);
  if (!roleMeta) throw new Error('Unknown login portal.');
  if (email.trim().toLowerCase() === roleMeta.demoEmail && password === roleMeta.demoPass) {
    const user = {
      id: `demo-${role}`,
      name: `${roleMeta.portalTitle.replace(' Login', '')} (Offline Demo)`,
      email: roleMeta.demoEmail,
      role,
      orgName: roleMeta.orgPlaceholder.replace(/^e\.g\.\s*/, ''),
      defaultSiteId: 'all',
    };
    auth = { token: `demo-token-${role}`, user };
    saveAuthSession(auth);
    updatePrefs({ role }, 'auth');
    return { live: false, user };
  }
  throw new Error('Invalid credentials in offline demo mode. Click "Fill Demo Credentials" or connect FastAPI.');
}

export async function registerWithPortal({ name, email, password, role, orgName, defaultSiteId }) {
  if (getConnectionState().isLive) {
    const res = await registerAccount({ name, email, password, role, orgName, defaultSiteId });
    auth = { token: res.token, user: res.user };
    setAuthToken(auth.token);
    saveAuthSession(auth);
    updatePrefs({
      role: res.user.role,
      siteId: res.user.defaultSiteId || 'all',
    }, 'auth');
    return { live: true, user: res.user };
  }

  const user = {
    id: `demo-${Date.now().toString(36)}`,
    name: name.trim(),
    email: email.trim().toLowerCase(),
    role,
    orgName: orgName.trim(),
    defaultSiteId: defaultSiteId || 'all',
  };
  auth = { token: `demo-token-${Date.now().toString(36)}`, user };
  saveAuthSession(auth);
  updatePrefs({ role, siteId: user.defaultSiteId }, 'auth');
  return { live: false, user };
}

export async function verifyStoredSession() {
  if (!auth?.token || !getConnectionState().isLive) return false;
  try {
    const me = await fetchAuthMe();
    if (me && me.authMode === 'session-token') {
      auth = { ...auth, user: me };
      saveAuthSession(auth);
      updatePrefs({ role: me.role }, 'auth');
      return true;
    }
  } catch {
    auth = { token: null, user: null };
    setAuthToken(null);
    clearAuthSession();
    emit('auth');
  }
  return false;
}

export async function signOut() {
  await logoutAccount();
  auth = { token: null, user: null };
  setAuthToken(null);
  clearAuthSession();
  emit('auth');
}

export function subscribe(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function emit(reason = 'change') {
  listeners.forEach((fn) => {
    try {
      fn(reason);
    } catch (err) {
      console.error('Meal Mitra subscriber error:', err);
    }
  });
}

export function mutate(updater, reason = 'data') {
  updater(data);
  saveDemoData(data);
  emit(reason);
}

export function updatePrefs(patch, reason = 'prefs') {
  Object.assign(prefs, patch);
  savePrefs(prefs);
  if ('lang' in patch) {
    setLang(prefs.lang);
  }
  if ('lowBandwidth' in patch) {
    document.documentElement.setAttribute('data-low-bandwidth', prefs.lowBandwidth ? 'true' : 'false');
  }
  if ('apiBaseUrl' in patch) {
    setApiBaseUrl(prefs.apiBaseUrl);
  }
  if (patch.forceDemoMode) {
    setDemoMode();
  }
  emit(reason);
}

export async function resetAllDemoData() {
  if (getConnectionState().isLive) {
    try {
      await resetBackendDemoData();
      await syncFromBackend();
      return;
    } catch (err) {
      console.warn('Backend demo reset failed; resetting local cache:', err);
    }
  }
  data = resetSeed();
  emit('reset');
}

export async function syncFromBackend() {
  if (!getConnectionState().isLive) return false;
  try {
    const remote = await fetchAllCollections();
    const next = {
      ...data,
      meta: {
        isDemoSeed: true,
        syncedAt: new Date().toISOString(),
        note: 'Live FastAPI backend store (sample seed unless real measurements are added).',
      },
    };
    Object.keys(COLLECTION_SLUGS).forEach((key) => {
      if (Array.isArray(remote[key])) {
        next[key] = remote[key].map((item) => normalizeRecord(key, item));
      }
    });
    if (Array.isArray(remote.notifications) && remote.notifications.length) {
      next.notifications = remote.notifications;
    }
    data = next;
    saveDemoData(data);
    emit('sync');
    return true;
  } catch (err) {
    console.warn('Meal Mitra syncFromBackend failed:', err);
    return false;
  }
}

/**
 * Persists a create or update operation to FastAPI when connected,
 * keeping local state & localStorage in sync. Falls back to local demo storage
 * if offline/network error, while rethrowing 4xx validation errors (e.g. missing humanConfirmedBy).
 */
export async function saveEntity(collectionKey, record, isEdit = false, { method = 'PUT' } = {}) {
  const slug = COLLECTION_SLUGS[collectionKey];
  let saved = normalizeRecord(collectionKey, record);
  let usedLive = false;

  if (slug && getConnectionState().isLive) {
    try {
      const serverItem = isEdit
        ? await updateCollectionItem(slug, record.id, record, method)
        : await createCollectionItem(slug, record);
      saved = normalizeRecord(collectionKey, serverItem);
      usedLive = true;
    } catch (err) {
      if (err && err.status >= 400 && err.status < 500) {
        throw err;
      }
      console.warn(`Live save failed for ${slug}; falling back to localStorage:`, err);
    }
  }

  mutate((d) => {
    const list = (d[collectionKey] = Array.isArray(d[collectionKey]) ? d[collectionKey] : []);
    if (isEdit) {
      const idx = list.findIndex((x) => x.id === saved.id);
      if (idx >= 0) list[idx] = { ...list[idx], ...saved };
      else list.unshift(saved);
    } else {
      list.unshift(saved);
    }
  });

  return { item: saved, live: usedLive };
}

export async function deleteEntity(collectionKey, id) {
  const slug = COLLECTION_SLUGS[collectionKey];
  let usedLive = false;

  if (slug && getConnectionState().isLive) {
    try {
      await deleteCollectionItem(slug, id);
      usedLive = true;
    } catch (err) {
      if (err && err.status >= 400 && err.status < 500 && err.status !== 404) {
        throw err;
      }
      console.warn(`Live delete failed for ${slug}/${id}; updating local cache:`, err);
    }
  }

  mutate((d) => {
    if (Array.isArray(d[collectionKey])) {
      d[collectionKey] = d[collectionKey].filter((x) => x.id !== id);
    }
  });

  return { deleted: id, live: usedLive };
}

/* ==========================================================================
   Derived Selectors & Domain Logic (Honest, Transparent, Rule-Based)
   ========================================================================== */

export function filterBySite(list, siteId = prefs.siteId) {
  if (!Array.isArray(list)) return [];
  if (!siteId || siteId === 'all') return list;
  return list.filter((item) => item.siteId === siteId);
}

export function getSiteName(siteId) {
  const site = data.sites.find((s) => s.id === siteId);
  return site ? site.name : 'Unknown site';
}

export function getPartnerName(partnerId) {
  const p = data.partners.find((x) => x.id === partnerId);
  return p ? p.name : 'Unassigned';
}

export function getVolunteerName(volId) {
  const v = data.volunteers.find((x) => x.id === volId);
  return v ? v.name : 'Unassigned';
}

/**
 * Calculates expiry classification from YYYY-MM-DD date string.
 * Reminder: Expiry alert is NOT a food-safety certification.
 */
export function getExpiryStatus(expiryDateStr) {
  if (!expiryDateStr) {
    return { code: 'unknown', label: 'No date', badgeClass: 'badge-neutral', daysDiff: null };
  }
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const exp = new Date(`${expiryDateStr}T00:00:00`);
  if (Number.isNaN(exp.getTime())) {
    return { code: 'unknown', label: 'Invalid date', badgeClass: 'badge-neutral', daysDiff: null };
  }
  const diffDays = Math.round((exp - today) / 86400000);
  if (diffDays < 0) {
    return { code: 'expired', label: 'Expired', badgeClass: 'badge-red', daysDiff: diffDays };
  }
  if (diffDays === 0) {
    return { code: 'today', label: 'Expires today', badgeClass: 'badge-red', daysDiff: 0 };
  }
  if (diffDays <= 3) {
    return { code: 'soon', label: `Expires soon (${diffDays}d)`, badgeClass: 'badge-amber', daysDiff: diffDays };
  }
  return { code: 'inDate', label: `In date (${diffDays}d)`, badgeClass: 'badge-ok', daysDiff: diffDays };
}

/**
 * Feature #5: Food Safety & Rescue Window Engine
 * Evaluates metadata completeness & elapsed preparation time and flags
 * items for HUMAN REVIEW. Never certifies food as safe or auto-approves.
 */
export function evaluateBatchFlags(batch) {
  const flags = [];
  if (!batch.preparedAt) {
    flags.push({ level: 'red', text: 'Missing preparation timestamp — required for human review.' });
  } else {
    const prepTime = new Date(batch.preparedAt).getTime();
    const ageHours = (Date.now() - prepTime) / 3600000;
    if (ageHours > 4) {
      flags.push({
        level: 'amber',
        text: `Preparation was ~${ageHours.toFixed(1)}h ago — person must review rescue window eligibility.`,
      });
    }
    if (ageHours > 6) {
      flags.push({
        level: 'red',
        text: `Extended holding window (~${ageHours.toFixed(1)}h) — escalate for human safety review before any handover.`,
      });
    }
  }
  if (!batch.storageDetails || !batch.storageDetails.trim()) {
    flags.push({ level: 'red', text: 'Missing storage & holding condition details.' });
  }
  if (!batch.allergens || !batch.allergens.trim()) {
    flags.push({ level: 'amber', text: 'Allergen note not recorded — verify before distribution.' });
  }
  const c = batch.checklist || {};
  if (!c.cleanContainers) flags.push({ level: 'amber', text: 'Checklist incomplete: clean food-grade containers.' });
  if (!c.coveredSealed) flags.push({ level: 'amber', text: 'Checklist incomplete: covered / sealed during holding.' });
  if (!c.visualCheckByHuman) flags.push({ level: 'amber', text: 'Human visual/sensory check not yet recorded.' });

  const openIncidents = data.incidents.filter(
    (inc) => inc.batchId === batch.id && inc.status !== 'Resolved'
  );
  if (openIncidents.length > 0) {
    flags.push({
      level: 'red',
      text: `${openIncidents.length} open incident(s) linked to this batch — human resolution required.`,
    });
  }

  return {
    batchId: batch.id,
    flagCount: flags.length,
    hasRed: flags.some((f) => f.level === 'red'),
    flags,
    reviewState: flags.length === 0 ? 'Metadata complete — human approval still required' : 'Flagged for human review',
  };
}

/**
 * Feature #1: Rule-based recurring pattern analysis from saved waste logs.
 * Explicitly labelled as DEMO INSIGHTS (not AI output).
 */
export function computeWasteDetectiveInsights(wasteLogs) {
  const insights = [];
  if (!wasteLogs.length) return insights;

  const byDish = new Map();
  const byReason = new Map();
  const byCategory = new Map();

  wasteLogs.forEach((w) => {
    const qty = Number(w.quantity) || 0;
    const dishKey = w.dish || 'Unnamed dish';
    const d = byDish.get(dishKey) || { count: 0, total: 0, overPrep: 0, plateLeftover: 0, unit: w.unit || 'kg' };
    d.count += 1;
    d.total += qty;
    if (w.reason === 'Over-preparation') d.overPrep += 1;
    if (w.reason === 'Plate leftover') d.plateLeftover += 1;
    byDish.set(dishKey, d);

    const r = byReason.get(w.reason) || { count: 0, total: 0 };
    r.count += 1;
    r.total += qty;
    byReason.set(w.reason, r);

    const c = byCategory.get(w.category) || { count: 0, total: 0 };
    c.count += 1;
    c.total += qty;
    byCategory.set(w.category, c);
  });

  // Top recurring dish
  const sortedDishes = [...byDish.entries()].sort((a, b) => b[1].total - a[1].total);
  if (sortedDishes.length) {
    const [dish, stats] = sortedDishes[0];
    insights.push({
      id: 'ins-dish',
      severity: stats.count >= 2 ? 'high' : 'medium',
      title: `Highest logged volume: ${dish}`,
      evidence: `${stats.total.toFixed(1)} ${stats.unit} across ${stats.count} saved log(s).`,
      suggestion:
        stats.overPrep >= 1
          ? 'Rule-based check: repeated "Over-preparation" reason detected. Consider testing a smaller late batch (see AI Food Waste Experiment Lab).'
          : 'Rule-based check: inspect portion sizes and attendance variance for this dish.',
    });
  }

  // Top reason
  const sortedReasons = [...byReason.entries()].sort((a, b) => b[1].total - a[1].total);
  if (sortedReasons.length) {
    const [reason, stats] = sortedReasons[0];
    insights.push({
      id: 'ins-reason',
      severity: 'medium',
      title: `Most frequent logged driver: ${reason}`,
      evidence: `${stats.total.toFixed(1)} units across ${stats.count} entry(ies).`,
      suggestion: 'Review this pattern with kitchen staff during the next shift briefing before changing prep targets.',
    });
  }

  // Expired in storage check
  const expLoss = byReason.get('Expired in storage');
  if (expLoss && expLoss.count > 0) {
    insights.push({
      id: 'ins-expiry',
      severity: 'high',
      title: 'Storage expiry loss recorded',
      evidence: `${expLoss.total.toFixed(1)} units logged as "Expired in storage" (${expLoss.count} entry/ies).`,
      suggestion: 'Cross-check Smart Inventory & Expiry Tracker FIFO ordering and Ingredient Purchase Planner.',
    });
  }

  // Category concentration
  const sortedCats = [...byCategory.entries()].sort((a, b) => b[1].total - a[1].total);
  if (sortedCats.length) {
    const [cat, stats] = sortedCats[0];
    insights.push({
      id: 'ins-cat',
      severity: 'low',
      title: `Top category by logged waste: ${cat}`,
      evidence: `${stats.total.toFixed(1)} units across ${stats.count} entry(ies).`,
      suggestion: 'Track whether this reflects normal menu share or avoidable surplus.',
    });
  }

  return insights;
}

/**
 * Feature #6: Transparent NGO Demand Matching
 * Returns explainable scoring based on category, declared capacity, and area.
 * Always requires human confirmation before allocation.
 */
export function suggestPartnerMatches(request) {
  if (!request) return [];
  const site = data.sites.find((s) => s.id === request.siteId);
  const qty = Number(request.quantity) || 0;

  return data.partners
    .map((partner) => {
      const reasons = [];
      let score = 0;

      const catMatch = (partner.categories || []).includes(request.category);
      if (catMatch) {
        score += 45;
        reasons.push(`Accepts "${request.category}"`);
      } else {
        reasons.push(`Does not list "${request.category}" (manual check needed)`);
      }

      const cap = Number(partner.capacityKg) || 0;
      if (cap >= qty && qty > 0) {
        score += 30;
        reasons.push(`Declared capacity (${cap} kg) covers ${qty} ${request.unit || 'kg'}`);
      } else if (cap > 0) {
        score += 10;
        reasons.push(`Partial capacity (${cap} kg vs ${qty} ${request.unit || 'kg'})`);
      }

      if (site && partner.area && site.area && partner.area.toLowerCase().includes(site.area.split(',')[0].toLowerCase())) {
        score += 20;
        reasons.push(`Same neighbourhood (${partner.area})`);
      } else {
        score += 5;
        reasons.push(`Different neighbourhood (${partner.area || 'unspecified'})`);
      }

      if (partner.reviewStatus === 'Profile reviewed') {
        score += 5;
        reasons.push('Profile reviewed (not a food-safety certification)');
      } else {
        reasons.push(`Profile status: ${partner.reviewStatus}`);
      }

      return { partner, score: Math.min(100, score), reasons, catMatch };
    })
    .sort((a, b) => b.score - a.score);
}

export function getUnreadNotificationsCount() {
  const scoped = filterBySite(data.notifications);
  return scoped.filter((n) => !n.read).length;
}

export function pushNotification({ siteId, severity = 'amber', title, message, link = '#/rescue-hub' }) {
  data.notifications.unshift({
    id: `ntf-${Date.now().toString(36)}`,
    siteId: siteId || (data.sites[0]?.id ?? 'site-kor'),
    severity,
    title,
    message,
    link,
    read: false,
    createdAt: new Date().toISOString(),
  });
  saveDemoData(data);
  emit('notifications');
}
