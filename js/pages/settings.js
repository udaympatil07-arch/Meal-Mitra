import { state, updatePrefs, resetAllDemoData, syncFromBackend } from '../state.js';
import { getConnectionState, probeBackend, setDemoMode, API_ENDPOINTS } from '../services/api.js';
import { LANGUAGE_META, t } from '../i18n/index.js';
import { CONFIG } from '../config.js';
import { esc, pageHeader, notice, badge, confirmDialog, toast, downloadJson } from '../components/ui.js';
import { icon } from '../components/icons.js';

export function renderSettingsPage(container) {
  const conn = getConnectionState();

  container.innerHTML = `
    ${pageHeader({
      breadcrumb: 'Meal Mitra / Settings',
      featureNum: 22,
      title: 'Settings, Language & Low-Bandwidth',
      subtitle: 'Configure English / ಕನ್ನಡ language, low-bandwidth mode, FastAPI backend connection, and local demo storage.',
    })}

    <div class="grid grid-2">
      <!-- Feature #22: Language & Low-Bandwidth -->
      <section class="card">
        <div class="card-header">
          <div>
            <h2 class="card-title">${esc(t('settings.languageTitle'))}</h2>
            <p class="card-subtitle">${esc(t('settings.languageDesc'))}</p>
          </div>
        </div>
        <div class="card-body stack" style="gap:14px;">
          <div class="field">
            <label for="set-lang">Interface Language</label>
            <select id="set-lang">
              ${Object.values(LANGUAGE_META)
                .map(
                  (l) =>
                    `<option value="${esc(l.code)}"${state.prefs.lang === l.code ? ' selected' : ''}>${esc(l.native)} (${esc(l.label)})</option>`
                )
                .join('')}
            </select>
            <span class="help">Updates document language attribute (<code>html[lang="${esc(state.prefs.lang)}"]</code>).</span>
          </div>

          <div class="divider"></div>

          <label class="checkbox-row">
            <input type="checkbox" id="set-lowbw"${state.prefs.lowBandwidth ? ' checked' : ''}>
            <span>
              <strong>${esc(t('settings.lowBandwidth'))}</strong><br>
              <small style="color:var(--ink-600);">${esc(t('settings.lowBandwidthHelp'))}</small>
            </span>
          </label>

          ${notice('Honest translation coverage', esc(t('settings.translationNote')), 'info')}
        </div>
      </section>

      <!-- Backend Connection Config -->
      <section class="card">
        <div class="card-header">
          <div>
            <h2 class="card-title">FastAPI Backend Connection</h2>
            <p class="card-subtitle">No API keys or Firebase secrets are stored in browser code.</p>
          </div>
          ${badge(conn.isLive ? 'Live Connected' : conn.status === 'error' ? 'Unreachable' : 'Local Demo Mode', conn.isLive ? 'ok' : conn.status === 'error' ? 'red' : 'amber', conn.isLive ? 'checkCircle' : 'info')}
        </div>
        <div class="card-body stack" style="gap:12px;">
          <form id="api-cfg-form">
            <div class="field">
              <label for="set-api-url">FastAPI Base URL</label>
              <input type="url" id="set-api-url" value="${esc(state.prefs.apiBaseUrl)}" placeholder="http://localhost:8000">
              <span class="help">Health probe endpoint: <code>${esc(API_ENDPOINTS.health)}</code></span>
            </div>
            <div class="row-wrap" style="margin-top:12px;">
              <button type="submit" class="btn btn-primary btn-sm" id="api-test-btn">${icon('refresh', 14)} Test &amp; Connect</button>
              <button type="button" class="btn btn-sm" id="api-demo-btn">Stay in Local Demo Mode</button>
            </div>
          </form>
          <div id="api-status-box">${notice('Connection status', esc(conn.message), conn.isLive ? 'ok' : conn.status === 'error' ? 'red' : 'amber')}</div>
        </div>
      </section>
    </div>

    <div class="grid grid-2" style="margin-top:18px;">
      <!-- Demo Role Preview -->
      <section class="card">
        <div class="card-header">
          <div>
            <h2 class="card-title">Demo Role Preview</h2>
            <p class="card-subtitle">${esc(t('topbar.roleDisclaimer'))}</p>
          </div>
        </div>
        <div class="card-body stack" style="gap:8px;">
          ${CONFIG.roles
            .map(
              (r) => `
            <label class="checkbox-row" style="align-items:center;">
              <input type="radio" name="demo-role" value="${esc(r.id)}"${state.role === r.id ? ' checked' : ''}>
              <span>
                <strong>${esc(t(r.labelKey))}</strong><br>
                <small style="color:var(--ink-600);">${esc(t(r.descriptionKey))}</small>
              </span>
            </label>`
            )
            .join('')}
        </div>
      </section>

      <!-- Browser Storage Management -->
      <section class="card">
        <div class="card-header">
          <div>
            <h2 class="card-title">Local Demo Data Management</h2>
            <p class="card-subtitle">Data persists across page refreshes using browser <code>localStorage</code>.</p>
          </div>
        </div>
        <div class="card-body stack" style="gap:12px;">
          <p style="font-size:0.86rem;color:var(--ink-700);">
            Export all current demo records as JSON for inspection or backup, or reset back to the clearly labelled Meal Mitra sample seed dataset.
          </p>
          <div class="row-wrap">
            <button type="button" class="btn btn-secondary" id="export-json-btn">${icon('download', 15)} Export Demo JSON</button>
            <button type="button" class="btn btn-danger-outline" id="reset-demo-btn">${icon('refresh', 15)} Reset Demo Data</button>
          </div>
          ${notice('Storage scope', `Browser key: <code>${esc(CONFIG.storageKey)}</code>. Clearing browser site data also resets demo records.`, 'info')}
        </div>
      </section>
    </div>
  `;

  container.querySelector('#set-lang').addEventListener('change', (e) => {
    updatePrefs({ lang: e.target.value });
    toast(`Language switched to ${LANGUAGE_META[e.target.value]?.native || e.target.value}.`, 'ok');
    renderSettingsPage(container);
  });

  container.querySelector('#set-lowbw').addEventListener('change', (e) => {
    updatePrefs({ lowBandwidth: e.target.checked });
    toast(e.target.checked ? 'Low-bandwidth mode enabled (SVG charts, reduced effects).' : 'Low-bandwidth mode disabled.', 'ok');
  });

  container.querySelectorAll('input[name="demo-role"]').forEach((radio) => {
    radio.addEventListener('change', () => {
      updatePrefs({ role: radio.value });
      toast(`Demo role preview set to ${radio.value}.`, 'ok');
    });
  });

  container.querySelector('#api-cfg-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const url = container.querySelector('#set-api-url').value.trim();
    const statusBox = container.querySelector('#api-status-box');
    const btn = container.querySelector('#api-test-btn');
    btn.disabled = true;
    statusBox.innerHTML = notice('Checking backend...', `Probing ${esc(url)}${esc(API_ENDPOINTS.health)}`, 'info');
    updatePrefs({ apiBaseUrl: url, forceDemoMode: false });
    const res = await probeBackend(url);
    btn.disabled = false;
    if (res.ok) {
      await syncFromBackend();
      statusBox.innerHTML = notice('Connected to FastAPI backend', esc(res.message), 'ok');
      toast('Connected to live FastAPI backend and synced data.', 'ok');
    } else {
      statusBox.innerHTML = notice('Backend unavailable — staying in demo fallback', esc(res.message), 'amber');
      toast('Backend unreachable; local demo mode remains active.', 'amber');
    }
    renderSettingsPage(container);
  });

  container.querySelector('#api-demo-btn').addEventListener('click', () => {
    setDemoMode();
    updatePrefs({ forceDemoMode: true });
    toast('Switched to explicit Local Demo Mode.', 'ok');
    renderSettingsPage(container);
  });

  container.querySelector('#export-json-btn').addEventListener('click', () => {
    downloadJson('meal-mitra-demo-data.json', state.data);
    toast('Exported demo data JSON.', 'ok');
  });

  container.querySelector('#reset-demo-btn').addEventListener('click', async () => {
    const ok = await confirmDialog({
      title: 'Reset all demo data?',
      message: 'This clears any records you created or edited in localStorage and restores the original clearly labelled Meal Mitra sample dataset.',
      confirmLabel: 'Reset Demo Data',
      danger: true,
    });
    if (!ok) return;
    await resetAllDemoData();
    toast('Demo data reset to sample seed dataset.', 'ok');
  });
}
