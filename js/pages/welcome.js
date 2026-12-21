import { CONFIG } from '../config.js';
import { state, updatePrefs } from '../state.js';
import { getConnectionState } from '../services/api.js';
import { getLang, t } from '../i18n/index.js';
import { navigate, featureHref } from '../router.js';
import { icon } from '../components/icons.js';
import { esc, openModal, notice, badge } from '../components/ui.js';

/**
 * Meal Mitra — Opening / Welcome Page
 * First screen visitors see before entering the dashboard.
 * All existing app workspaces and all 23 features remain unchanged.
 */

const WORKFLOW_STEPS = [
  {
    num: '01',
    iconName: 'clock',
    title: 'Track Prep & Expiry',
    desc: 'Record kitchen inventory, expiry dates, and daily leftovers so patterns and upcoming alerts are easy to spot early.',
    links: [
      { label: 'Inventory', href: featureHref(13) },
      { label: 'Waste Log', href: featureHref(14) },
    ],
  },
  {
    num: '02',
    iconName: 'chef',
    title: 'Plan Better Service',
    desc: 'Compare preparation scenarios, review editable purchase plans, and log baseline vs follow-up trials before changing targets.',
    links: [
      { label: 'Prep Optimiser', href: featureHref(2) },
      { label: 'Simulator', href: featureHref(12) },
    ],
  },
  {
    num: '03',
    iconName: 'truck',
    title: 'Coordinate Safe Rescue',
    desc: 'Flag missing batch metadata for human review, suggest transparent NGO matches, and track surplus requests across 9 stages.',
    links: [
      { label: 'Passport & QR', href: featureHref(4) },
      { label: 'Task Board', href: featureHref(18) },
    ],
  },
  {
    num: '04',
    iconName: 'chart',
    title: 'Measure Honestly',
    desc: 'Keep Predicted, Measured, Donated, Collected, Recipient-confirmed, and Estimated environmental impact strictly separate.',
    links: [
      { label: 'Impact Ledger', href: featureHref(11) },
      { label: 'Multi-Site', href: featureHref(23) },
    ],
  },
];

const FEATURE_PILLARS = [
  {
    iconName: 'leaf',
    title: 'Prevent and manage food',
    count: '9 features',
    desc: 'Rule-based waste patterns, prep estimates, experiment comparisons, scenario simulator, expiry tracker, purchase planning, menu notes, and event prep.',
    href: '#/prep-menu',
  },
  {
    iconName: 'users',
    title: 'Rescue and community coordination',
    count: '7 features',
    desc: 'Transparent NGO matching, simulated route planning, ingredient exchanges, emergency urgent surplus flow, 9-stage task board, volunteers, and partner profiles.',
    href: '#/rescue-hub',
  },
  {
    iconName: 'shield',
    title: 'Food-safety records and impact',
    count: '7 features',
    desc: 'Digital food passports with backend QR hook, human-review safety flags, incident manager, zero-waste pathways, separate impact ledger, multi-site summary, and EN/ಕನ್ನಡ UI.',
    href: '#/food-safety',
  },
];

function openGetStartedRoleModal() {
  const isLive = getConnectionState().isLive;
  const selectedRole = state.role || 'kitchen';
  const selectedSite = state.siteId || 'all';

  openModal({
    title: isLive ? 'Sign In / Choose Workspace' : 'Get Started — Demo Role Selection',
    subtitle: isLive
      ? 'Select your role context and site to continue.'
      : 'Local demo mode — choose a role preview to explore the dashboard. No account or password is required.',
    wide: true,
    bodyHtml: `
      <form id="welcome-role-form">
        ${
          isLive
            ? notice('Live backend connected', 'Permissions and authentication are enforced by the FastAPI backend.', 'ok')
            : notice(
                'Demo mode — not real authentication',
                'This selector previews the interface tailored for each role using <strong>sample data stored locally in your browser</strong>. No real users, NGOs, or external services are connected in demo mode.',
                'amber'
              )
        }

        <div class="welcome-role-grid" style="margin-top:16px;">
          ${CONFIG.roles
            .map(
              (r) => `
            <label class="welcome-role-option">
              <input type="radio" name="role" value="${esc(r.id)}"${r.id === selectedRole ? ' checked' : ''}>
              <div class="welcome-role-card">
                <span class="profile-avatar" aria-hidden="true">${esc(r.short)}</span>
                <div>
                  <strong>${esc(t(r.labelKey))}</strong>
                  <p>${esc(t(r.descriptionKey))}</p>
                </div>
              </div>
            </label>`
            )
            .join('')}
        </div>

        <div class="field" style="margin-top:16px;">
          <label for="welcome-site-pick">Starting Site View</label>
          <select id="welcome-site-pick" name="siteId">
            <option value="all"${selectedSite === 'all' ? ' selected' : ''}>All sites (combined demo view)</option>
            ${state.data.sites
              .map((s) => `<option value="${esc(s.id)}"${s.id === selectedSite ? ' selected' : ''}>${esc(s.name)}</option>`)
              .join('')}
          </select>
          <span class="help">You can change your role preview or site anytime from the top bar.</span>
        </div>

        <div class="form-actions">
          <button type="button" class="btn" data-close>Cancel</button>
          <a href="#/features" class="btn btn-secondary" data-close-link>Explore All 23 Features</a>
          <button type="submit" class="btn btn-lime">Enter Dashboard ${icon('arrowRight', 15)}</button>
        </div>
      </form>
    `,
    onMount(modalBody, close) {
      modalBody.querySelector('[data-close]').addEventListener('click', close);
      modalBody.querySelector('[data-close-link]').addEventListener('click', close);
      modalBody.querySelector('#welcome-role-form').addEventListener('submit', (e) => {
        e.preventDefault();
        const fd = new FormData(e.target);
        const role = fd.get('role') || 'kitchen';
        const siteId = fd.get('siteId') || 'all';
        updatePrefs({ role, siteId });
        close();
        navigate('#/overview');
      });
    },
  });
}

export function renderWelcomePage(container) {
  const conn = getConnectionState();
  const isLive = conn.isLive;
  const currentLang = getLang();

  container.innerHTML = `
    <div class="welcome-page">
      <!-- Top Landing Header -->
      <header class="welcome-header" role="banner">
        <div class="welcome-inner welcome-header-inner">
          <a href="#/welcome" class="welcome-brand" aria-label="Meal Mitra Home">
            <span class="brand-mark" aria-hidden="true">
              <svg width="32" height="32" viewBox="0 0 28 28" fill="none" xmlns="http://www.w3.org/2000/svg">
                <rect width="28" height="28" rx="8" fill="#C9F06A"/>
                <path d="M14 6.2C9.8 8.3 7.3 12.1 7.3 16.2C7.3 19.7 10.3 22 14 22C17.7 22 20.7 19.7 20.7 16.2C20.7 12.1 18.2 8.3 14 6.2Z" fill="#123B2F"/>
                <path d="M14 9.5V21.5" stroke="#C9F06A" stroke-width="1.6" stroke-linecap="round"/>
                <path d="M14 14.5L17.4 11.8" stroke="#C9F06A" stroke-width="1.4" stroke-linecap="round"/>
                <path d="M14 17.5L10.6 14.9" stroke="#C9F06A" stroke-width="1.4" stroke-linecap="round"/>
              </svg>
            </span>
            <span class="welcome-brand-copy">
              <strong>Meal Mitra</strong>
              <span>${esc(CONFIG.projectType)}</span>
            </span>
          </a>

          <nav class="welcome-nav" aria-label="Welcome page navigation">
            <button type="button" class="welcome-nav-link" data-scroll-how>How It Works</button>
            <a href="#/features" class="welcome-nav-link">Features</a>
            <a href="#/login" class="welcome-nav-link">Login Portals</a>
            <a href="#/about" class="welcome-nav-link">About / Team</a>
            <button type="button" class="topbar-pill" id="welcome-lang-btn" aria-label="Switch language">
              ${icon('globe', 14)}
              <span>${currentLang === 'kn' ? 'ಕನ್ನಡ' : 'EN'}</span>
            </button>
            <a href="#/login" class="btn btn-lime btn-sm">Login</a>
          </nav>
        </div>
      </header>

      <!-- Main Welcome Hero -->
      <main id="welcome-main" tabindex="-1">
        <section class="welcome-hero">
          <div class="welcome-inner welcome-hero-grid">
            <!-- Left column: welcome message, explanation, actions -->
            <div class="welcome-copy">
              <div class="welcome-kicker-row">
                <span class="welcome-topic-pill">${esc(CONFIG.topic)}</span>
                ${badge(isLive ? 'Live backend connected' : 'Local demo mode', isLive ? 'ok' : 'amber', isLive ? 'checkCircle' : 'info')}
              </div>

              <h1 class="welcome-title">Welcome to Meal Mitra</h1>
              <p class="welcome-tagline">Prevent waste. Manage expiry. Share surplus.</p>
              <p class="welcome-desc">
                A community project for reducing food waste and managing food expiry.
                Helping kitchens, NGOs, community partners, and volunteers work together with clear records, honest measurements, and human-reviewed decisions.
              </p>

              <div class="welcome-cta-group">
                <a href="#/login" class="btn btn-lime welcome-btn-lg">
                  Login Portals ${icon('arrowRight', 17)}
                </a>
                <button type="button" class="btn welcome-btn-outline welcome-btn-lg" data-get-started>
                  Quick Demo Preview
                </button>
                <button type="button" class="btn welcome-btn-link welcome-btn-lg" data-scroll-how>
                  How It Works
                </button>
              </div>

              <div class="welcome-portal-strip" aria-label="Direct role login portals">
                <span class="welcome-portal-label">Direct Login:</span>
                <a href="#/login/kitchen" class="welcome-portal-pill">Restaurant / Kitchen</a>
                <a href="#/login/ngo" class="welcome-portal-pill">NGO Partner</a>
                <a href="#/login/event_coordinator" class="welcome-portal-pill">Event Coordinator</a>
                <a href="#/login/volunteer" class="welcome-portal-pill">Volunteer</a>
                <a href="#/login/admin" class="welcome-portal-pill">Admin</a>
              </div>

              <p class="welcome-mode-note">
                ${icon(isLive ? 'checkCircle' : 'info', 15)}
                <span>
                  ${
                    isLive
                      ? 'Connected to the FastAPI backend. Some demo-labelled modules remain clearly marked.'
                      : 'Running in <strong>local demo mode</strong> with sample browser data — no real users, live AI, or external delivery services are connected.'
                  }
                </span>
              </p>
            </div>

            <!-- Right column: original warm editorial illustration -->
            <div class="welcome-art-wrap">
              <div class="welcome-art-frame">
                <img
                  id="welcome-hero-img"
                  src="assets/welcome-hands-sharing.jpg"
                  alt="Warm editorial illustration of two pairs of helping hands gently sharing a ceramic bowl of fresh grains, leafy greens, and citrus slices, framed by evergreen and teal botanical leaves on a warm cream background"
                  width="640"
                  height="520"
                  loading="eager"
                >
                <div id="welcome-svg-fallback" class="welcome-svg-fallback" hidden aria-hidden="true"></div>
              </div>
              <div class="welcome-art-caption">
                <span>${icon('leaf', 14)} People helping people reduce food waste together</span>
              </div>
            </div>
          </div>
        </section>

        <!-- How It Works Section -->
        <section id="how-it-works" class="welcome-section welcome-section-sage" aria-labelledby="how-title">
          <div class="welcome-inner">
            <div class="welcome-section-head">
              <span class="welcome-eyebrow">Project Workflow</span>
              <h2 id="how-title">How It Works</h2>
              <p>Simple, trustworthy steps designed around everyday community kitchens and partner teams — with people making every consequential decision.</p>
            </div>

            <div class="welcome-steps-grid">
              ${WORKFLOW_STEPS.map(
                (s) => `
                <article class="welcome-step-card">
                  <div class="welcome-step-top">
                    <span class="welcome-step-num">${esc(s.num)}</span>
                    <span class="welcome-step-icon" aria-hidden="true">${icon(s.iconName, 19)}</span>
                  </div>
                  <h3>${esc(s.title)}</h3>
                  <p>${esc(s.desc)}</p>
                  <div class="welcome-step-links">
                    ${s.links.map((l) => `<a href="${l.href}">${esc(l.label)} &rarr;</a>`).join('')}
                  </div>
                </article>`
              ).join('')}
            </div>
          </div>
        </section>

        <!-- Feature Pillars Section -->
        <section class="welcome-section" aria-labelledby="pillars-title">
          <div class="welcome-inner">
            <div class="welcome-section-head">
              <span class="welcome-eyebrow">All 23 Planned Feature Areas</span>
              <h2 id="pillars-title">One Calm Workspace for Every Role</h2>
              <p>Explore prevention tools, surplus coordination, and honest impact tracking — all accessible right now in the Meal Mitra app.</p>
            </div>

            <div class="grid grid-3">
              ${FEATURE_PILLARS.map(
                (p) => `
                <article class="welcome-pillar-card">
                  <div class="row-wrap" style="justify-content:space-between;">
                    <span class="welcome-step-icon" aria-hidden="true">${icon(p.iconName, 19)}</span>
                    <span class="badge badge-forest">${esc(p.count)}</span>
                  </div>
                  <h3>${esc(p.title)}</h3>
                  <p>${esc(p.desc)}</p>
                  <a href="${p.href}" class="welcome-pillar-link">Open workspace ${icon('arrowRight', 14)}</a>
                </article>`
              ).join('')}
            </div>

            <div class="welcome-bottom-cta">
              <div>
                <strong>Ready to explore Meal Mitra?</strong>
                <span>Pick a demo role preview or jump straight into the full list of 23 features.</span>
              </div>
              <div class="row-wrap">
                <a href="#/features" class="btn btn-secondary">Explore Features</a>
                <button type="button" class="btn btn-lime" data-get-started>Get Started ${icon('arrowRight', 15)}</button>
              </div>
            </div>
          </div>
        </section>

        <!-- Community Trust & Team Footer -->
        <footer class="welcome-footer">
          <div class="welcome-inner welcome-footer-grid">
            <div>
              <strong style="font-size:1rem;color:#fff;">Meal Mitra</strong>
              <p style="font-size:0.84rem;color:#D2E5D6;margin-top:4px;">${esc(CONFIG.topic)} · ${esc(CONFIG.projectType)}</p>
              <p style="font-size:0.78rem;color:rgba(230,240,232,0.78);margin-top:8px;max-width:52ch;">
                AI insights are advisory. QR traceability is not proof of safety. Expiry alerts are not certification. Human confirmation is required for consequential actions.
              </p>
            </div>
            <div>
              <strong style="font-size:0.84rem;color:var(--lime);text-transform:uppercase;letter-spacing:0.06em;">Project Team</strong>
              <ul class="welcome-team-list">
                ${CONFIG.team.map((m) => `<li>${esc(m.name)}</li>`).join('')}
              </ul>
            </div>
            <div>
              <strong style="font-size:0.84rem;color:var(--lime);text-transform:uppercase;letter-spacing:0.06em;">Quick Links</strong>
              <div class="welcome-footer-links">
                <a href="#/overview">Dashboard Overview</a>
                <a href="#/features">All 23 Features</a>
                <a href="#/settings">Language &amp; Settings</a>
                <a href="#/about">About / Team</a>
              </div>
            </div>
          </div>
        </footer>
      </main>
    </div>
  `;

  // Wire buttons
  container.querySelectorAll('[data-get-started]').forEach((btn) => {
    btn.addEventListener('click', openGetStartedRoleModal);
  });

  container.querySelectorAll('[data-scroll-how]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = container.querySelector('#how-it-works');
      if (target) {
        target.scrollIntoView({
          behavior: state.prefs.lowBandwidth ? 'auto' : 'smooth',
          block: 'start',
        });
      }
    });
  });

  container.querySelector('#welcome-lang-btn')?.addEventListener('click', () => {
    const next = getLang() === 'en' ? 'kn' : 'en';
    updatePrefs({ lang: next });
    renderWelcomePage(container);
  });

  // Graceful inline SVG fallback if the local illustration image is unavailable
  const heroImg = container.querySelector('#welcome-hero-img');
  const fallback = container.querySelector('#welcome-svg-fallback');
  heroImg.addEventListener('error', () => {
    heroImg.hidden = true;
    fallback.hidden = false;
    fallback.innerHTML = buildFallbackIllustrationSvg();
  });
}

function buildFallbackIllustrationSvg() {
  return `
    <svg viewBox="0 0 520 420" width="100%" height="100%" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Helping hands passing a bowl of fresh food surrounded by botanical leaves">
      <rect width="520" height="420" rx="22" fill="#FFF9EF"/>
      <circle cx="260" cy="205" r="145" fill="#E6F0E8"/>
      <circle cx="330" cy="128" r="56" fill="#C9F06A" opacity="0.55"/>
      <circle cx="182" cy="272" r="48" fill="#F4AD45" opacity="0.28"/>
      <!-- Leaves -->
      <path d="M108 176C108 122 158 96 184 96C184 148 152 178 108 176Z" fill="#48A987"/>
      <path d="M412 184C412 134 370 108 338 112C340 158 370 186 412 184Z" fill="#123B2F"/>
      <path d="M380 286C348 272 340 238 350 220C384 226 396 256 380 286Z" fill="#C9F06A"/>
      <!-- Left helping arm & hand -->
      <path d="M10 246L146 218C164 214 184 224 198 238L206 250C188 260 170 258 156 256L10 296Z" fill="#D28E62"/>
      <path d="M0 242L88 224L104 282L0 306Z" fill="#123B2F"/>
      <!-- Right helping arm & hand -->
      <path d="M510 242L374 214C356 210 336 220 322 234L314 246C332 256 350 254 364 252L510 292Z" fill="#9E623D"/>
      <path d="M520 238L432 220L416 278L520 302Z" fill="#48A987"/>
      <!-- Fresh bowl -->
      <ellipse cx="260" cy="212" rx="92" ry="26" fill="#C9F06A"/>
      <circle cx="228" cy="202" r="24" fill="#F4AD45"/>
      <ellipse cx="272" cy="196" rx="34" ry="20" fill="#48A987"/>
      <circle cx="294" cy="206" r="18" fill="#123B2F" opacity="0.82"/>
      <path d="M168 212C168 266 208 292 260 292C312 292 352 266 352 212Z" fill="#FFFFFF" stroke="#123B2F" stroke-width="5"/>
      <path d="M174 236H346" stroke="#48A987" stroke-width="5" stroke-linecap="round"/>
      <!-- Gentle warmth curves -->
      <path d="M236 154C230 140 242 132 236 118" stroke="#123B2F" stroke-width="3" stroke-linecap="round" opacity="0.45"/>
      <path d="M262 148C256 134 268 124 262 110" stroke="#48A987" stroke-width="3" stroke-linecap="round" opacity="0.55"/>
      <path d="M288 156C282 142 294 132 288 120" stroke="#F4AD45" stroke-width="3" stroke-linecap="round" opacity="0.65"/>
    </svg>
  `;
}
