import { CONFIG } from './config.js';
import {
  state,
  subscribe,
  updatePrefs,
  mutate,
  syncFromBackend,
  verifyStoredSession,
  signOut,
  filterBySite,
  getUnreadNotificationsCount,
  getExpiryStatus,
  evaluateBatchFlags,
  getSiteName,
} from './state.js';
import { getConnectionState, probeBackend } from './services/api.js';
import { parseHash, navigate, featureHref } from './router.js';
import { t, applyStaticTranslations, getLang } from './i18n/index.js';
import { icon } from './components/icons.js';
import { esc, fmtDateTime, closeModal, badge } from './components/ui.js';
import { destroyAllCharts } from './components/charts.js';

import { renderCatalogPage, FEATURES } from './pages/catalog.js?v=6';
import { renderPrepMenuPage } from './pages/prepMenu.js?v=6';
import { renderWasteInventoryPage } from './pages/wasteInventory.js?v=6';
import { renderRescueHubPage } from './pages/rescueHub.js?v=6';
import { renderFoodSafetyPage } from './pages/foodSafety.js?v=6';
import { renderImpactReportsPage } from './pages/impactReports.js?v=6';
import { renderPartnersAdminPage } from './pages/partnersAdmin.js?v=6';
import { renderSettingsPage } from './pages/settings.js?v=6';
import { renderAboutPage } from './pages/about.js?v=6';
import { renderWelcomePage } from './pages/welcome.js?v=7';
import { renderLoginPage } from './pages/login.js?v=7';
import { renderOverviewPage } from './pages/overview.js?v=7';

const NAV_GROUPS = [
  {
    labelKey: 'nav.groupMain',
    items: [
      { id: 'overview', href: '#/overview', labelKey: 'nav.overview', icon: 'home' },
      { id: 'features', href: '#/features', labelKey: 'nav.features', icon: 'grid', badgeFn: () => '23' },
    ],
  },
  {
    labelKey: 'nav.groupOperations',
    items: [
      { id: 'prep-menu', href: '#/prep-menu', labelKey: 'nav.prepMenu', icon: 'chef' },
      {
        id: 'waste-inventory',
        href: '#/waste-inventory',
        labelKey: 'nav.wasteInventory',
        icon: 'package',
        badgeFn: () => {
          const cnt = filterBySite(state.data.inventory).filter((i) => ['expired', 'today'].includes(getExpiryStatus(i.expiryDate).code)).length;
          return cnt > 0 ? { text: String(cnt), urgent: true } : null;
        },
      },
      {
        id: 'rescue-hub',
        href: '#/rescue-hub',
        labelKey: 'nav.rescueHub',
        icon: 'truck',
        badgeFn: () => {
          const cnt = filterBySite(state.data.rescueTasks).filter((r) => (r.isEmergency || r.status === 'Needs Human Review') && r.status !== 'Cancelled').length;
          return cnt > 0 ? { text: String(cnt), urgent: true } : null;
        },
      },
      {
        id: 'food-safety',
        href: '#/food-safety',
        labelKey: 'nav.foodSafety',
        icon: 'shield',
        badgeFn: () => {
          const cnt = filterBySite(state.data.batches).filter((b) => evaluateBatchFlags(b).hasRed).length;
          return cnt > 0 ? { text: String(cnt), urgent: true } : null;
        },
      },
    ],
  },
  {
    labelKey: 'nav.groupGovernance',
    items: [
      { id: 'impact-reports', href: '#/impact-reports', labelKey: 'nav.impactReports', icon: 'chart' },
      { id: 'partners-admin', href: '#/partners-admin', labelKey: 'nav.partnersAdmin', icon: 'building' },
      { id: 'settings', href: '#/settings', labelKey: 'nav.settings', icon: 'settings' },
      { id: 'about', href: '#/about', labelKey: 'nav.about', icon: 'info' },
    ],
  },
];

const shellEl = document.getElementById('app');
const welcomeEl = document.getElementById('welcome-root');
const mainEl = document.getElementById('main-content');
let lastRoute = null;

function initIcons() {
  const set = (id, icoName, size = 18) => {
    const el = document.getElementById(id);
    if (el) el.innerHTML = icon(icoName, size);
  };
  set('sidebar-collapse-icon', 'panelLeft', 18);
  set('sidebar-close-icon', 'x', 18);
  set('sidebar-emergency-icon', 'siren', 17);
  set('mobile-menu-icon', 'menu', 20);
  set('site-picker-icon', 'mapPin', 16);
  set('global-search-icon', 'search', 16);
  set('quick-lang-icon', 'globe', 15);
  set('notifications-icon', 'bell', 19);
  set('profile-chevron-icon', 'chevronDown', 15);
  set('notifications-close-btn', 'x', 18);
}

let featuresMenuExpanded = true;

function renderSidebarNav() {
  const nav = document.getElementById('sidebar-nav');
  if (!nav) return;
  const route = parseHash();
  const currentRole = CONFIG.roles.find((r) => r.id === state.role) || CONFIG.roles[0];
  const sortedFeatures = [...FEATURES].sort((a, b) => a.num - b.num);

  nav.innerHTML = NAV_GROUPS.map(
    (group) => `
    <div class="nav-section-label">${esc(t(group.labelKey))}</div>
    ${group.items
      .map((item) => {
        if (item.id === 'features') {
          const isDirectoryActive = route.section === 'features';
          const isFeatureActive = Boolean(route.featureNum);
          const expanded = featuresMenuExpanded || isFeatureActive;
          return `
      <div class="nav-features-group">
        <button
          type="button"
          id="sidebar-features-toggle"
          class="nav-item nav-menu-toggle${isDirectoryActive ? ' active' : ''}"
          aria-expanded="${expanded ? 'true' : 'false'}"
          aria-controls="sidebar-features-submenu"
          title="${esc(t('nav.features'))}"
        >
          <span class="nav-icon">${icon(item.icon, 18)}</span>
          <span class="nav-label">${esc(t('nav.features'))}</span>
          <span class="nav-badge">23</span>
          <span class="nav-chevron${expanded ? ' open' : ''}">${icon('chevronDown', 15)}</span>
        </button>
        <div id="sidebar-features-submenu" class="nav-submenu" role="group" aria-label="Meal Mitra 23 Features"${expanded ? '' : ' hidden'}>
          ${sortedFeatures
            .map((f) => {
              const activeFeat = route.featureNum === f.num;
              return `
          <a
            href="${featureHref(f.num)}"
            class="nav-subitem${activeFeat ? ' active' : ''}"
            ${activeFeat ? 'aria-current="page"' : ''}
            title="${esc(f.name)}"
          >
            <span class="nav-sublabel">${esc(f.name)}</span>
          </a>`;
            })
            .join('')}
        </div>
      </div>`;
        }

        const isActive = route.section === item.id && !route.featureNum;
        const isRecommended = currentRole.recommendedSections.includes(item.id);
        const rawBadge = typeof item.badgeFn === 'function' ? item.badgeFn() : null;
        const badgeHtml =
          rawBadge && typeof rawBadge === 'object'
            ? `<span class="nav-badge${rawBadge.urgent ? ' urgent' : ''}">${esc(rawBadge.text)}</span>`
            : rawBadge
            ? `<span class="nav-badge">${esc(rawBadge)}</span>`
            : '';
        return `
      <a href="${item.href}" class="nav-item${isActive ? ' active' : ''}" ${isActive ? 'aria-current="page"' : ''} title="${esc(t(item.labelKey))}">
        <span class="nav-icon">${icon(item.icon, 18)}</span>
        <span class="nav-label">${esc(t(item.labelKey))}</span>
        ${badgeHtml || (isRecommended && item.id !== 'overview' ? '<span class="nav-role-dot" title="Primary for current demo role"></span>' : '')}
      </a>`;
      })
      .join('')}
  `
  ).join('');

  const toggleBtn = nav.querySelector('#sidebar-features-toggle');
  const submenu = nav.querySelector('#sidebar-features-submenu');
  if (toggleBtn && submenu) {
    toggleBtn.addEventListener('click', () => {
      if (shellEl.getAttribute('data-sidebar-collapsed') === 'true') {
        shellEl.setAttribute('data-sidebar-collapsed', 'false');
        updatePrefs({ sidebarCollapsed: false });
        featuresMenuExpanded = true;
      } else {
        featuresMenuExpanded = !featuresMenuExpanded;
      }
      submenu.hidden = !featuresMenuExpanded;
      toggleBtn.setAttribute('aria-expanded', String(featuresMenuExpanded));
      toggleBtn.querySelector('.nav-chevron')?.classList.toggle('open', featuresMenuExpanded);
    });
  }
}

function renderSiteSelector() {
  const sel = document.getElementById('global-site-select');
  if (!sel) return;
  const options = [
    `<option value="all"${state.siteId === 'all' ? ' selected' : ''}>${esc(t('topbar.allSites'))}</option>`,
    ...state.data.sites.map(
      (s) => `<option value="${esc(s.id)}"${state.siteId === s.id ? ' selected' : ''}>${esc(s.name)}</option>`
    ),
  ];
  sel.innerHTML = options.join('');
}

function renderProfileControl() {
  const role = CONFIG.roles.find((r) => r.id === state.role) || CONFIG.roles[0];
  const user = state.user;
  const displayName = user ? user.name : t(role.labelKey);
  const subLabel = user
    ? `${t(role.labelKey)}${user.orgName ? ` · ${user.orgName}` : ''}`
    : t('topbar.demoRolePreview');
  const profileBtn = document.getElementById('profile-menu-btn');
  profileBtn.setAttribute('aria-label', `${displayName} — ${subLabel}`);
  profileBtn.setAttribute('title', `${displayName} (${subLabel})`);
  document.getElementById('profile-avatar').textContent = role.short;
  document.getElementById('profile-role-label').textContent = displayName;
  document.getElementById('profile-mode-sub').textContent = subLabel;

  const menu = document.getElementById('profile-dropdown');
  menu.innerHTML = `
    <div class="dropdown-header">
      <strong>${esc(user ? user.name : t('topbar.demoRolePreview'))}</strong>
      <small>${esc(user ? `${user.email} (${t(role.labelKey)})` : t('topbar.roleDisclaimer'))}</small>
    </div>
    <a href="#/login" class="dropdown-item" role="menuitem">
      <span>${icon('users', 16)}</span>
      <span><strong>${user ? 'Switch Account / Portal' : 'Sign In (Multi-Portal Login)'}</strong><span>Restaurant, NGO, Event Coordinator, Volunteer, Admin</span></span>
    </a>
    ${
      user
        ? `<button type="button" class="dropdown-item" role="menuitem" id="dropdown-signout-btn">
            <span>${icon('x', 16)}</span>
            <span><strong>Sign Out</strong><span>Return to login portals</span></span>
          </button>`
        : ''
    }
    <div class="dropdown-sep"></div>
    <div class="dropdown-header" style="padding-top:6px;padding-bottom:4px;">
      <small>Quick Role Preview</small>
    </div>
    ${CONFIG.roles
      .map(
        (r) => `
      <button type="button" class="dropdown-item${r.id === state.role ? ' active' : ''}" role="menuitemradio" aria-checked="${r.id === state.role}" data-role-pick="${esc(r.id)}">
        <span class="profile-avatar" style="width:26px;height:26px;font-size:0.65rem;flex:0 0 26px;">${esc(r.short)}</span>
        <span>
          <strong>${esc(t(r.labelKey))}</strong>
          <span>${esc(t(r.descriptionKey))}</span>
        </span>
      </button>`
      )
      .join('')}
    <div class="dropdown-sep"></div>
    <a href="#/settings" class="dropdown-item" role="menuitem">
      <span>${icon('settings', 16)}</span>
      <span><strong>${esc(t('nav.settings'))}</strong><span>Language, backend &amp; reset data</span></span>
    </a>
    <a href="#/about" class="dropdown-item" role="menuitem">
      <span>${icon('info', 16)}</span>
      <span><strong>${esc(t('nav.about'))}</strong><span>Team &amp; project identity</span></span>
    </a>
  `;

  menu.querySelector('#dropdown-signout-btn')?.addEventListener('click', async () => {
    await signOut();
    toggleProfileDropdown(false);
    navigate('#/login');
  });

  menu.querySelectorAll('[data-role-pick]').forEach((btn) => {
    btn.addEventListener('click', () => {
      updatePrefs({ role: btn.dataset.rolePick });
      toggleProfileDropdown(false);
    });
  });
}

function renderStatusRibbon() {
  const conn = getConnectionState();
  const ribbon = document.getElementById('status-ribbon');
  const modeCard = document.getElementById('sidebar-mode-card');
  const modeTitle = document.getElementById('sidebar-mode-title');
  const modeDesc = document.getElementById('sidebar-mode-desc');

  ribbon.classList.toggle('live', conn.isLive);
  modeCard.classList.toggle('live', conn.isLive);

  if (conn.isLive) {
    modeTitle.textContent = 'Live Backend';
    modeDesc.textContent = conn.baseUrl;
    ribbon.innerHTML = `
      <span class="status-ribbon-main">${icon('checkCircle', 15)}<span><strong>${esc(t('ribbon.liveTitle'))}:</strong> ${esc(t('ribbon.liveDesc'))}</span></span>
      <span class="status-ribbon-actions"><a href="#/settings">${esc(t('ribbon.configure'))}</a></span>
    `;
  } else {
    modeTitle.textContent = 'Local Demo Mode';
    modeDesc.textContent = 'Browser storage · sample data';
    ribbon.innerHTML = `
      <span class="status-ribbon-main">${icon('alert', 15)}<span><strong>${esc(t('ribbon.demoTitle'))}:</strong> ${esc(t('ribbon.demoDesc'))}</span></span>
      <span class="status-ribbon-actions">
        <a href="#/settings">${esc(t('ribbon.configure'))}</a>
        <a href="#/about">${esc(t('nav.about'))}</a>
      </span>
    `;
  }
}

function renderNotificationsBadge() {
  const count = getUnreadNotificationsCount();
  const badgeEl = document.getElementById('notifications-badge');
  badgeEl.textContent = count > 99 ? '99+' : String(count);
  badgeEl.hidden = count === 0;
}

function renderNotificationsDrawer() {
  const body = document.getElementById('notifications-body');
  const sub = document.getElementById('notifications-subtitle');
  const list = filterBySite(state.data.notifications);
  const unread = list.filter((n) => !n.read).length;

  sub.textContent = `${unread} unread · ${state.siteId === 'all' ? 'All sites' : getSiteName(state.siteId)}`;

  if (!list.length) {
    body.innerHTML = `<div class="empty-state"><p>${esc(t('notifications.empty'))}</p></div>`;
    return;
  }

  body.innerHTML = `
    <div class="row-wrap" style="justify-content:space-between;margin-bottom:4px;">
      <span class="cell-sub" style="margin:0;">Local demo alerts</span>
      <button type="button" class="btn btn-sm" id="ntf-read-all">${esc(t('notifications.markAllRead'))}</button>
    </div>
    ${list
      .map(
        (n) => `
      <article class="notif-item${n.read ? '' : ' unread'} severity-${esc(n.severity)}">
        <div class="row-wrap" style="justify-content:space-between;gap:6px;">
          <strong>${esc(n.title)}</strong>
          ${badge(n.severity === 'red' ? 'Urgent' : n.severity === 'amber' ? 'Review' : 'Info', n.severity === 'red' ? 'red' : n.severity === 'amber' ? 'amber' : 'info', n.severity === 'red' ? 'alert' : 'info')}
        </div>
        <p>${esc(n.message)}</p>
        <div class="row-wrap" style="justify-content:space-between;margin-top:2px;">
          <span class="cell-sub" style="margin:0;">${fmtDateTime(n.createdAt)}</span>
          <a href="${esc(n.link)}" class="btn btn-secondary btn-sm" data-ntf-open="${esc(n.id)}">${esc(t('common.open'))} ${icon('arrowRight', 13)}</a>
        </div>
      </article>`
      )
      .join('')}
  `;

  body.querySelector('#ntf-read-all')?.addEventListener('click', () => {
    mutate((d) => {
      d.notifications.forEach((n) => {
        if (state.siteId === 'all' || n.siteId === state.siteId) n.read = true;
      });
    });
    renderNotificationsDrawer();
  });

  body.querySelectorAll('[data-ntf-open]').forEach((link) => {
    link.addEventListener('click', () => {
      mutate((d) => {
        const n = d.notifications.find((x) => x.id === link.dataset.ntfOpen);
        if (n) n.read = true;
      });
      toggleNotificationsDrawer(false);
    });
  });
}

function toggleNotificationsDrawer(open) {
  const drawer = document.getElementById('notifications-drawer');
  const backdrop = document.getElementById('notifications-backdrop');
  const btn = document.getElementById('notifications-btn');
  drawer.hidden = !open;
  backdrop.hidden = !open;
  btn.setAttribute('aria-expanded', String(open));
  if (open) {
    renderNotificationsDrawer();
    document.getElementById('notifications-close-btn').focus();
  }
}

function toggleMobileSidebar(open) {
  shellEl.setAttribute('data-sidebar-open', open ? 'true' : 'false');
  document.getElementById('sidebar-backdrop').hidden = !open;
  document.getElementById('mobile-menu-btn').setAttribute('aria-expanded', String(open));
}

function toggleProfileDropdown(open) {
  const dd = document.getElementById('profile-dropdown');
  const btn = document.getElementById('profile-menu-btn');
  dd.hidden = !open;
  btn.setAttribute('aria-expanded', String(open));
}

function updateLangControl() {
  document.getElementById('quick-lang-label').textContent = getLang() === 'kn' ? 'ಕನ್ನಡ' : 'EN';
}

/* ---------- Global Search ---------- */
function setupGlobalSearch() {
  const input = document.getElementById('global-search-input');
  const resultsEl = document.getElementById('global-search-results');

  function runSearch() {
    const q = input.value.trim().toLowerCase();
    if (!q) {
      resultsEl.hidden = true;
      input.setAttribute('aria-expanded', 'false');
      return;
    }

    const groups = [];
    const featHits = FEATURES.filter((f) => `${f.num} ${f.name} ${f.workspace} ${f.summary}`.toLowerCase().includes(q)).slice(0, 6);
    if (featHits.length) {
      groups.push({
        title: 'Features',
        items: featHits.map((f) => ({ title: f.name, sub: f.workspace, href: featureHref(f.num) })),
      });
    }

    const invHits = state.data.inventory.filter((i) => `${i.item} ${i.category}`.toLowerCase().includes(q)).slice(0, 4);
    if (invHits.length) {
      groups.push({
        title: 'Inventory',
        items: invHits.map((i) => ({ title: i.item, sub: `${i.quantity} ${i.unit} · ${getSiteName(i.siteId)}`, href: featureHref(13) })),
      });
    }

    const batchHits = state.data.batches.filter((b) => `${b.id} ${b.dish}`.toLowerCase().includes(q)).slice(0, 4);
    if (batchHits.length) {
      groups.push({
        title: 'Batches & QR',
        items: batchHits.map((b) => ({ title: `${b.id} — ${b.dish}`, sub: b.handoverStatus, href: featureHref(4) })),
      });
    }

    const rescueHits = state.data.rescueTasks.filter((r) => `${r.id} ${r.title} ${r.status}`.toLowerCase().includes(q)).slice(0, 4);
    if (rescueHits.length) {
      groups.push({
        title: 'Rescue Requests',
        items: rescueHits.map((r) => ({ title: r.title, sub: r.status, href: featureHref(18) })),
      });
    }

    const partnerHits = state.data.partners.filter((p) => `${p.name} ${p.area}`.toLowerCase().includes(q)).slice(0, 3);
    if (partnerHits.length) {
      groups.push({
        title: 'Partners',
        items: partnerHits.map((p) => ({ title: p.name, sub: p.reviewStatus, href: featureHref(20) })),
      });
    }

    if (!groups.length) {
      resultsEl.innerHTML = `<div class="search-empty">No matches for "${esc(input.value)}".</div>`;
    } else {
      resultsEl.innerHTML = groups
        .map(
          (g) => `
        <div class="search-group-title">${esc(g.title)}</div>
        ${g.items
          .map(
            (it) => `
          <button type="button" class="search-result-item" role="option" data-search-href="${esc(it.href)}">
            <span><strong>${esc(it.title)}</strong><span>${esc(it.sub)}</span></span>
            <span>${icon('arrowRight', 14)}</span>
          </button>`
          )
          .join('')}
      `
        )
        .join('');
    }

    resultsEl.hidden = false;
    input.setAttribute('aria-expanded', 'true');

    resultsEl.querySelectorAll('[data-search-href]').forEach((btn) => {
      btn.addEventListener('click', () => {
        navigate(btn.dataset.searchHref);
        resultsEl.hidden = true;
        input.value = '';
        input.setAttribute('aria-expanded', 'false');
      });
    });
  }

  input.addEventListener('input', runSearch);
  input.addEventListener('focus', () => {
    if (input.value.trim()) runSearch();
  });

  document.addEventListener('click', (e) => {
    if (!e.target.closest('.global-search')) {
      resultsEl.hidden = true;
      input.setAttribute('aria-expanded', 'false');
    }
    if (!e.target.closest('.profile-menu-wrap')) {
      toggleProfileDropdown(false);
    }
  });
}

/* ---------- Route Renderer ---------- */
function renderCurrentRoute(scrollTop = true) {
  destroyAllCharts();
  const route = parseHash();
  lastRoute = route;

  if (route.section === 'welcome' || route.section === 'login') {
    shellEl.hidden = true;
    welcomeEl.hidden = false;
    toggleMobileSidebar(false);
    toggleNotificationsDrawer(false);
    toggleProfileDropdown(false);
    if (route.section === 'login') {
      renderLoginPage(welcomeEl, route.tab);
      document.title = 'Sign In — Meal Mitra Multi-Portal Access';
    } else {
      renderWelcomePage(welcomeEl);
      document.title = 'Welcome to Meal Mitra — Food Reduction and Expiry System Management';
    }
    if (scrollTop) {
      window.scrollTo({ top: 0, behavior: state.prefs.lowBandwidth ? 'auto' : 'smooth' });
    }
    return;
  }

  welcomeEl.hidden = true;
  shellEl.hidden = false;

  renderSidebarNav();
  renderSiteSelector();
  renderProfileControl();
  renderStatusRibbon();
  renderNotificationsBadge();
  updateLangControl();
  applyStaticTranslations();

  // Mobile sidebar close on navigation
  toggleMobileSidebar(false);

  switch (route.section) {
    case 'overview':
      renderOverviewPage(mainEl);
      break;
    case 'features':
      renderCatalogPage(mainEl);
      break;
    case 'prep-menu':
      renderPrepMenuPage(mainEl, route.tab || 'detective');
      break;
    case 'waste-inventory':
      renderWasteInventoryPage(mainEl, route.tab || 'inventory');
      break;
    case 'rescue-hub':
      renderRescueHubPage(mainEl, route.tab || 'board');
      break;
    case 'food-safety':
      renderFoodSafetyPage(mainEl, route.tab || 'passport');
      break;
    case 'impact-reports':
      renderImpactReportsPage(mainEl);
      break;
    case 'partners-admin':
      renderPartnersAdminPage(mainEl, route.tab || 'partners');
      break;
    case 'settings':
      renderSettingsPage(mainEl);
      break;
    case 'about':
      renderAboutPage(mainEl);
      break;
    default:
      renderOverviewPage(mainEl);
  }

  document.title = `Meal Mitra — ${route.section === 'overview' ? 'Food Reduction and Expiry System Management' : route.section.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())}`;

  if (scrollTop) {
    window.scrollTo({ top: 0, behavior: state.prefs.lowBandwidth ? 'auto' : 'smooth' });
  }
}

/* ---------- Event Wiring ---------- */
function wireEvents() {
  initIcons();

  // Restore sidebar collapsed state on desktop
  if (state.prefs.sidebarCollapsed) {
    shellEl.setAttribute('data-sidebar-collapsed', 'true');
  }

  document.getElementById('sidebar-collapse-btn').addEventListener('click', () => {
    const next = shellEl.getAttribute('data-sidebar-collapsed') !== 'true';
    shellEl.setAttribute('data-sidebar-collapsed', String(next));
    updatePrefs({ sidebarCollapsed: next });
  });

  document.getElementById('mobile-menu-btn').addEventListener('click', () => toggleMobileSidebar(true));
  document.getElementById('sidebar-close-btn').addEventListener('click', () => toggleMobileSidebar(false));
  document.getElementById('sidebar-backdrop').addEventListener('click', () => toggleMobileSidebar(false));
  document.getElementById('sidebar-emergency-btn').addEventListener('click', () => navigate(featureHref(9)));

  document.getElementById('global-site-select').addEventListener('change', (e) => {
    updatePrefs({ siteId: e.target.value });
  });

  document.getElementById('quick-lang-btn').addEventListener('click', () => {
    const next = getLang() === 'en' ? 'kn' : 'en';
    updatePrefs({ lang: next });
  });

  document.getElementById('notifications-btn').addEventListener('click', () => toggleNotificationsDrawer(true));
  document.getElementById('notifications-close-btn').addEventListener('click', () => toggleNotificationsDrawer(false));
  document.getElementById('notifications-backdrop').addEventListener('click', () => toggleNotificationsDrawer(false));

  document.getElementById('profile-menu-btn').addEventListener('click', (e) => {
    e.stopPropagation();
    const dd = document.getElementById('profile-dropdown');
    toggleProfileDropdown(dd.hidden);
  });

  // Modal close handlers
  document.getElementById('modal-close-btn').addEventListener('click', closeModal);
  document.getElementById('modal-backdrop').addEventListener('click', closeModal);

  // Global keyboard shortcuts
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      closeModal();
      toggleNotificationsDrawer(false);
      toggleProfileDropdown(false);
      toggleMobileSidebar(false);
      const sr = document.getElementById('global-search-results');
      if (sr) sr.hidden = true;
    } else if (e.key === '/' && !['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)) {
      const searchInput = document.getElementById('global-search-input');
      if (searchInput && window.innerWidth > 720) {
        e.preventDefault();
        searchInput.focus();
      }
    }
  });

  setupGlobalSearch();

  window.addEventListener('hashchange', () => renderCurrentRoute(true));

  subscribe((reason) => {
    if (lastRoute?.section === 'welcome') {
      if (['prefs', 'reset', 'sync', 'auth'].includes(reason)) {
        renderWelcomePage(welcomeEl);
      }
      return;
    }
    if (lastRoute?.section === 'login') {
      if (['prefs', 'sync', 'auth'].includes(reason)) {
        renderLoginPage(welcomeEl, lastRoute.tab);
      }
      return;
    }
    renderSidebarNav();
    renderNotificationsBadge();
    renderProfileControl();
    renderStatusRibbon();
    updateLangControl();
    if (['prefs', 'reset', 'sync', 'auth'].includes(reason) || (reason === 'data' && lastRoute && ['overview', 'partners-admin'].includes(lastRoute.section))) {
      renderCurrentRoute(false);
    }
  });

  // Re-render once Chart.js finishes deferred load so overview charts upgrade smoothly from fallback
  window.addEventListener('load', () => {
    if (!state.prefs.lowBandwidth && typeof window.Chart === 'function' && lastRoute?.section === 'overview') {
      renderCurrentRoute(false);
    }
  });
}

// Bootstrap
wireEvents();
renderCurrentRoute(false);

// Probe backend automatically unless user explicitly opted into forced demo mode
if (!state.prefs.forceDemoMode) {
  probeBackend(state.prefs.apiBaseUrl).then(async (res) => {
    renderStatusRibbon();
    if (res.ok) {
      await verifyStoredSession();
      await syncFromBackend();
    }
  });
}
