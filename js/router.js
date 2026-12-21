/**
 * Meal Mitra — Lightweight Hash Router
 * Supports main workspace routes (#/overview, #/prep-menu, etc.)
 * and direct deep-links to any of the 23 features (#/feature/1 .. #/feature/23).
 */

const FEATURE_ROUTE_MAP = {
  1: { section: 'prep-menu', tab: 'detective' },
  2: { section: 'prep-menu', tab: 'optimiser' },
  3: { section: 'prep-menu', tab: 'experiment' },
  4: { section: 'food-safety', tab: 'passport' },
  5: { section: 'food-safety', tab: 'safety-engine' },
  6: { section: 'rescue-hub', tab: 'matching' },
  7: { section: 'rescue-hub', tab: 'logistics' },
  8: { section: 'rescue-hub', tab: 'exchange' },
  9: { section: 'rescue-hub', tab: 'emergency' },
  10: { section: 'waste-inventory', tab: 'pathways' },
  11: { section: 'impact-reports', tab: 'ledger' },
  12: { section: 'prep-menu', tab: 'simulator' },
  13: { section: 'waste-inventory', tab: 'inventory' },
  14: { section: 'waste-inventory', tab: 'waste-log' },
  15: { section: 'prep-menu', tab: 'purchase' },
  16: { section: 'prep-menu', tab: 'menu-insights' },
  17: { section: 'prep-menu', tab: 'events' },
  18: { section: 'rescue-hub', tab: 'board' },
  19: { section: 'rescue-hub', tab: 'volunteers' },
  20: { section: 'partners-admin', tab: 'partners' },
  21: { section: 'food-safety', tab: 'incidents' },
  22: { section: 'settings', tab: 'language' },
  23: { section: 'partners-admin', tab: 'multisite' },
};

const VALID_SECTIONS = [
  'welcome',
  'login',
  'overview',
  'features',
  'prep-menu',
  'waste-inventory',
  'rescue-hub',
  'food-safety',
  'impact-reports',
  'partners-admin',
  'settings',
  'about',
];

export function getFeatureTarget(featureNumber) {
  return FEATURE_ROUTE_MAP[Number(featureNumber)] || null;
}

export function parseHash() {
  const raw = (window.location.hash || '').replace(/^#\/?/, '').trim();
  if (!raw || raw === 'welcome') {
    return { section: 'welcome', tab: null, featureNum: null, params: new URLSearchParams() };
  }
  const [pathPart, queryPart] = raw.split('?');
  const parts = pathPart.split('/').filter(Boolean);
  const params = new URLSearchParams(queryPart || '');

  if (parts[0] === 'feature' && parts[1]) {
    const num = Number(parts[1]);
    const target = FEATURE_ROUTE_MAP[num];
    if (target) {
      return {
        section: target.section,
        tab: target.tab,
        featureNum: num,
        params,
      };
    }
  }

  const section = VALID_SECTIONS.includes(parts[0]) ? parts[0] : 'welcome';
  const tab = parts[1] || params.get('tab') || null;
  return { section, tab, featureNum: null, params };
}

export function navigate(hash) {
  const target = hash.startsWith('#') ? hash : `#/${hash.replace(/^\/+/, '')}`;
  if (window.location.hash === target) {
    window.dispatchEvent(new HashChangeEvent('hashchange'));
  } else {
    window.location.hash = target;
  }
}

export function featureHref(num) {
  return `#/feature/${num}`;
}
