import { CONFIG } from '../config.js';
import {
  state,
  loginWithPortal,
  registerWithPortal,
  signOut,
  updatePrefs,
} from '../state.js';
import { getConnectionState } from '../services/api.js';
import { getLang, t } from '../i18n/index.js';
import { navigate } from '../router.js';
import { icon } from '../components/icons.js';
import { esc, badge, notice, toast, validateForm, siteOptionsHtml } from '../components/ui.js';

const PORTAL_ICONS = {
  kitchen: 'chef',
  ngo: 'building',
  event_coordinator: 'calendar',
  volunteer: 'truck',
  admin: 'shield',
};

/**
 * Dedicated Multi-Portal Login & Registration Page (#/login and #/login/<role>)
 * Provides separate tailored portals for:
 *   - Restaurant / Kitchen User (#/login/kitchen)
 *   - NGO / Community Partner (#/login/ngo)
 *   - Event Coordinator (#/login/event_coordinator)
 *   - Volunteer / Driver (#/login/volunteer)
 *   - Administrator (#/login/admin)
 */
export function renderLoginPage(container, requestedRole = null) {
  const validRole = CONFIG.roles.find((r) => r.id === requestedRole)?.id;
  const activeRoleId = validRole || state.role || 'kitchen';
  const roleMeta = CONFIG.roles.find((r) => r.id === activeRoleId) || CONFIG.roles[0];
  const isLive = getConnectionState().isLive;
  const currentLang = getLang();

  let authTab = 'signin'; // 'signin' | 'register'

  function draw() {
    const activeUser = state.user;
    container.innerHTML = `
      <div class="welcome-page login-page">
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
                <span>Multi-Portal Access</span>
              </span>
            </a>

            <nav class="welcome-nav" aria-label="Login navigation">
              <a href="#/welcome" class="welcome-nav-link">Home</a>
              <a href="#/features" class="welcome-nav-link">Features</a>
              <button type="button" class="topbar-pill" id="login-lang-btn" aria-label="Switch language">
                ${icon('globe', 14)}
                <span>${currentLang === 'kn' ? 'ಕನ್ನಡ' : 'EN'}</span>
              </button>
              <a href="#/overview" class="btn btn-lime btn-sm">${activeUser ? 'Open Dashboard' : 'Dashboard Guest'}</a>
            </nav>
          </div>
        </header>

        <main class="login-main" tabindex="-1">
          <div class="welcome-inner">
            <div class="login-header-bar">
              <div>
                <div class="welcome-kicker-row" style="margin-bottom:8px;">
                  <span class="welcome-topic-pill">Separate Role Portals</span>
                  ${badge(isLive ? 'FastAPI Auth Live' : 'Offline Demo Mode', isLive ? 'ok' : 'amber', isLive ? 'checkCircle' : 'info')}
                </div>
                <h1 class="login-page-title">Sign In to Meal Mitra</h1>
                <p class="login-page-sub">Choose your portal — Restaurant / Kitchen, NGO Partner, Event Coordinator, Volunteer, or Admin.</p>
              </div>
              ${
                activeUser
                  ? `<div class="login-active-session">
                      <div>
                        <span class="cell-sub" style="margin:0;">Currently signed in</span>
                        <strong>${esc(activeUser.name)}</strong>
                        <span class="cell-sub" style="margin:0;">${esc(activeUser.orgName || '')} · ${esc(activeUser.email)}</span>
                      </div>
                      <div class="row-wrap" style="gap:8px;">
                        <a href="${esc(roleMeta.landingHash || '#/overview')}" class="btn btn-primary btn-sm">Continue</a>
                        <button type="button" class="btn btn-danger-outline btn-sm" id="login-signout-btn">Sign Out</button>
                      </div>
                    </div>`
                  : ''
              }
            </div>

            <div class="login-grid">
              <!-- Left Column: Role Portal Selector -->
              <section class="login-portals-col" aria-label="Login Portals">
                <div class="login-col-label">1. Select Your Login Portal</div>
                <div class="login-portal-list">
                  ${CONFIG.roles
                    .map((r) => {
                      const active = r.id === activeRoleId;
                      return `
                        <button
                          type="button"
                          class="login-portal-card${active ? ' active' : ''}"
                          data-portal-pick="${esc(r.id)}"
                          aria-pressed="${active ? 'true' : 'false'}"
                        >
                          <span class="login-portal-icon" aria-hidden="true">${icon(PORTAL_ICONS[r.id] || 'users', 20)}</span>
                          <span class="login-portal-copy">
                            <span class="login-portal-top">
                              <strong>${esc(r.portalTitle)}</strong>
                              <span class="badge ${active ? 'badge-ok' : 'badge-neutral'}">${esc(r.short)}</span>
                            </span>
                            <span class="login-portal-desc">${esc(t(r.descriptionKey))}</span>
                            <span class="login-portal-url">#/login/${esc(r.id)}</span>
                          </span>
                        </button>`;
                    })
                    .join('')}
                </div>
              </section>

              <!-- Right Column: Active Portal Auth Card -->
              <section class="card login-form-card" aria-label="${esc(roleMeta.portalTitle)}">
                <div class="card-header login-card-head">
                  <div class="row-wrap" style="gap:10px;">
                    <span class="profile-avatar" style="width:40px;height:40px;font-size:0.85rem;">${esc(roleMeta.short)}</span>
                    <div>
                      <h2 class="card-title" style="font-size:1.18rem;">${esc(roleMeta.portalTitle)}</h2>
                      <p class="card-subtitle">${esc(t(roleMeta.descriptionKey))}</p>
                    </div>
                  </div>
                </div>

                <div class="card-body stack" style="gap:16px;">
                  ${
                    roleMeta.allowRegister
                      ? `<div class="login-mode-tabs" role="tablist">
                          <button type="button" role="tab" aria-selected="${authTab === 'signin'}" class="login-mode-tab${authTab === 'signin' ? ' active' : ''}" data-auth-tab="signin">Sign In</button>
                          <button type="button" role="tab" aria-selected="${authTab === 'register'}" class="login-mode-tab${authTab === 'register' ? ' active' : ''}" data-auth-tab="register">Create Account</button>
                        </div>`
                      : notice('Admin Login Only', 'Administrator accounts cannot self-register. Use the seeded admin credentials below.', 'info')
                  }

                  <div id="login-error-box"></div>

                  ${
                    authTab === 'signin' || !roleMeta.allowRegister
                      ? `
                    <form id="portal-signin-form" novalidate>
                      <div class="stack" style="gap:12px;">
                        <div class="field">
                          <label for="li-email">Email Address <span class="req">*</span></label>
                          <input type="email" id="li-email" name="email" required placeholder="${esc(roleMeta.demoEmail)}" autocomplete="username">
                          <span class="error-msg"></span>
                        </div>
                        <div class="field">
                          <label for="li-pass">Password <span class="req">*</span></label>
                          <input type="password" id="li-pass" name="password" required placeholder="Enter password" autocomplete="current-password">
                          <span class="error-msg"></span>
                        </div>
                        <div class="login-demo-helper">
                          <div>
                            <strong>Demo account for ${esc(roleMeta.portalTitle)}</strong>
                            <div class="cell-sub" style="margin:2px 0 0;"><code>${esc(roleMeta.demoEmail)}</code> · Password: <code>${esc(roleMeta.demoPass)}</code></div>
                          </div>
                          <button type="button" class="btn btn-secondary btn-sm" id="fill-demo-btn">Fill Demo Credentials</button>
                        </div>
                        <div class="form-actions" style="justify-content:space-between;">
                          <a href="#/overview" class="btn btn-sm">Continue as Guest</a>
                          <button type="submit" class="btn btn-lime" id="signin-submit-btn">Sign In as ${esc(roleMeta.short)} ${icon('arrowRight', 15)}</button>
                        </div>
                      </div>
                    </form>
                  `
                      : `
                    <form id="portal-register-form" novalidate>
                      <div class="form-grid">
                        <div class="field">
                          <label for="rg-name">Full Name <span class="req">*</span></label>
                          <input type="text" id="rg-name" name="name" required placeholder="Your full name">
                          <span class="error-msg"></span>
                        </div>
                        <div class="field">
                          <label for="rg-org">${esc(roleMeta.orgLabel)} <span class="req">*</span></label>
                          <input type="text" id="rg-org" name="orgName" required placeholder="${esc(roleMeta.orgPlaceholder)}">
                          <span class="error-msg"></span>
                        </div>
                        <div class="field">
                          <label for="rg-email">Email Address <span class="req">*</span></label>
                          <input type="email" id="rg-email" name="email" required placeholder="name@example.org" autocomplete="email">
                          <span class="error-msg"></span>
                        </div>
                        <div class="field">
                          <label for="rg-pass">Password (min 6 chars) <span class="req">*</span></label>
                          <input type="password" id="rg-pass" name="password" required minlength="6" placeholder="Create a password" autocomplete="new-password">
                          <span class="error-msg"></span>
                        </div>
                        <div class="field full">
                          <label for="rg-site">Primary Kitchen / Site Scope</label>
                          <select id="rg-site" name="defaultSiteId">
                            <option value="all">All sites</option>
                            ${siteOptionsHtml(state.data.sites, 'all')}
                          </select>
                        </div>
                      </div>
                      <div class="form-actions" style="justify-content:space-between;margin-top:14px;">
                        <button type="button" class="btn btn-sm" data-auth-tab="signin">Back to Sign In</button>
                        <button type="submit" class="btn btn-lime" id="register-submit-btn">Create ${esc(roleMeta.short)} Account ${icon('arrowRight', 15)}</button>
                      </div>
                    </form>
                  `
                  }
                </div>
              </section>
            </div>
          </div>
        </main>
      </div>
    `;

    // Wire portal switcher cards
    container.querySelectorAll('[data-portal-pick]').forEach((btn) => {
      btn.addEventListener('click', () => {
        navigate(`#/login/${btn.dataset.portalPick}`);
      });
    });

    // Wire Sign In / Register tabs
    container.querySelectorAll('[data-auth-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        authTab = btn.dataset.authTab;
        draw();
      });
    });

    container.querySelector('#login-lang-btn')?.addEventListener('click', () => {
      updatePrefs({ lang: getLang() === 'en' ? 'kn' : 'en' });
      draw();
    });

    container.querySelector('#login-signout-btn')?.addEventListener('click', async () => {
      await signOut();
      toast('Signed out.', 'ok');
      draw();
    });

    const errBox = container.querySelector('#login-error-box');

    // Fill demo credentials helper
    container.querySelector('#fill-demo-btn')?.addEventListener('click', () => {
      const emailIn = container.querySelector('#li-email');
      const passIn = container.querySelector('#li-pass');
      if (emailIn) emailIn.value = roleMeta.demoEmail;
      if (passIn) passIn.value = roleMeta.demoPass;
      errBox.innerHTML = '';
    });

    // Sign in submit
    const signInForm = container.querySelector('#portal-signin-form');
    if (signInForm) {
      signInForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        if (!validateForm(signInForm)) return;
        errBox.innerHTML = '';
        const fd = new FormData(signInForm);
        const btn = container.querySelector('#signin-submit-btn');
        btn.disabled = true;
        try {
          const res = await loginWithPortal({
            email: fd.get('email'),
            password: fd.get('password'),
            role: roleMeta.id,
          });
          toast(`Signed in as ${res.user.name} (${roleMeta.portalTitle}).`, 'ok');
          navigate(roleMeta.landingHash || '#/overview');
        } catch (err) {
          errBox.innerHTML = notice('Sign in failed', esc(err.message || 'Check your email, password, and selected portal.'), 'red');
          btn.disabled = false;
        }
      });
    }

    // Register submit
    const registerForm = container.querySelector('#portal-register-form');
    if (registerForm) {
      registerForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        if (!validateForm(registerForm)) return;
        errBox.innerHTML = '';
        const fd = new FormData(registerForm);
        const btn = container.querySelector('#register-submit-btn');
        btn.disabled = true;
        try {
          const res = await registerWithPortal({
            name: fd.get('name'),
            orgName: fd.get('orgName'),
            email: fd.get('email'),
            password: fd.get('password'),
            role: roleMeta.id,
            defaultSiteId: fd.get('defaultSiteId'),
          });
          toast(`Account created! Welcome, ${res.user.name}.`, 'ok');
          navigate(roleMeta.landingHash || '#/overview');
        } catch (err) {
          errBox.innerHTML = notice('Registration failed', esc(err.message || 'Could not create account.'), 'red');
          btn.disabled = false;
        }
      });
    }
  }

  draw();
}
