import { state, saveEntity, deleteEntity, getExpiryStatus, evaluateBatchFlags, updatePrefs } from '../state.js';
import { CONFIG } from '../config.js';
import { uid } from '../services/storage.js';
import {
  esc,
  pageHeader,
  renderTabs,
  notice,
  partnerReviewBadge,
  sourceTag,
  openModal,
  confirmDialog,
  validateForm,
  toast,
  exportCsv,
} from '../components/ui.js';
import { icon } from '../components/icons.js';
import { renderChart } from '../components/charts.js';
import { navigate } from '../router.js';

const TABS = [
  { id: 'partners', num: '#20', label: 'Verified Partner Profiles' },
  { id: 'multisite', num: '#23', label: 'Multi-Site Admin Dashboard' },
];

export function renderPartnersAdminPage(container, activeTab = 'partners') {
  const tab = TABS.some((t) => t.id === activeTab) ? activeTab : 'partners';

  container.innerHTML = `
    ${pageHeader({
      breadcrumb: 'Meal Mitra / Partners & Admin',
      title: 'Partners & Admin',
      subtitle: 'Manage community partner profiles with explicit review statuses and compare operations across sites.',
    })}
    ${renderTabs(TABS, tab, '#/partners-admin')}
    <div id="pa-tab-body"></div>
  `;

  container.querySelectorAll('[data-tab-href]').forEach((btn) => {
    btn.addEventListener('click', () => navigate(btn.getAttribute('data-tab-href')));
  });

  const body = container.querySelector('#pa-tab-body');
  if (tab === 'partners') renderPartnersTab(body);
  else renderMultiSiteTab(body);
}

/* ---------- #20 Verified Partner Profiles ---------- */
function renderPartnersTab(body) {
  body.innerHTML = `
    <div class="stack">
      <div class="row-wrap">
        <h2 style="font-size:1.25rem;">Verified Partner Profiles</h2>
        ${sourceTag(state.isLive, state.isLive ? 'Live directory' : 'Local storage')}
        <span class="spacer"></span>
        <button type="button" id="prt-export-btn" class="btn btn-sm">${icon('download', 14)} Export CSV</button>
        <button type="button" id="prt-add-btn" class="btn btn-primary btn-sm">${icon('plus', 14)} Add Partner</button>
      </div>

      ${notice(
        'Profile review does NOT guarantee food safety',
        'Meal Mitra distinguishes strictly between <strong>Profile entered</strong>, <strong>Review pending</strong>, and <strong>Profile reviewed</strong>. Even a reviewed partner profile only reflects administrative document entry — food handling and safety checks remain a human responsibility at every handover.',
        'amber'
      )}

      <div class="toolbar">
        <input type="search" id="prt-search" placeholder="Search partner, area, contact..." aria-label="Search partners">
        <select id="prt-status" aria-label="Filter by review status">
          <option value="all">All review statuses</option>
          <option value="Profile entered">Profile entered</option>
          <option value="Review pending">Review pending</option>
          <option value="Profile reviewed">Profile reviewed</option>
        </select>
      </div>

      <div id="prt-grid" class="grid grid-3"></div>
    </div>
  `;

  const searchEl = body.querySelector('#prt-search');
  const statusEl = body.querySelector('#prt-status');
  const grid = body.querySelector('#prt-grid');
  let lastFiltered = [];

  function draw() {
    const q = searchEl.value.trim().toLowerCase();
    const st = statusEl.value;
    const rows = state.data.partners.filter((p) => {
      if (st !== 'all' && p.reviewStatus !== st) return false;
      if (q && !`${p.name} ${p.area} ${p.contact} ${(p.categories || []).join(' ')}`.toLowerCase().includes(q)) return false;
      return true;
    });
    lastFiltered = rows;

    grid.innerHTML =
      rows
        .map(
          (p) => `
      <article class="card">
        <div class="card-header">
          <div>
            <h3 class="card-title">${esc(p.name)}</h3>
            <p class="card-subtitle">${esc(p.area)}</p>
          </div>
          ${partnerReviewBadge(p.reviewStatus)}
        </div>
        <div class="card-body stack" style="gap:6px;font-size:0.84rem;">
          <div><strong>Contact:</strong> ${esc(p.contact)}</div>
          <div><strong>Hours:</strong> ${esc(p.hours)}</div>
          <div><strong>Declared Capacity:</strong> ${esc(p.capacityKg)} kg</div>
          <div><strong>Accepts:</strong> ${esc((p.categories || []).join(', ') || 'Unspecified')}</div>
          ${p.notes ? `<p class="cell-sub" style="margin-top:4px;">${esc(p.notes)}</p>` : ''}
        </div>
        <div class="card-footer">
          <span class="cell-sub" style="margin:0;">Not a safety cert.</span>
          <div class="cell-actions">
            <button type="button" class="btn btn-sm" data-prt-edit="${esc(p.id)}">${icon('edit', 13)} Edit</button>
            <button type="button" class="btn btn-danger-outline btn-sm" data-prt-del="${esc(p.id)}">${icon('trash', 13)}</button>
          </div>
        </div>
      </article>`
        )
        .join('') || `<div class="card" style="grid-column:1/-1;"><div class="empty-state"><p>No partner profiles match your filter.</p></div></div>`;

    grid.querySelectorAll('[data-prt-edit]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const rec = state.data.partners.find((x) => x.id === btn.dataset.prtEdit);
        if (rec) openPartnerModal(rec, draw);
      });
    });
    grid.querySelectorAll('[data-prt-del]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const ok = await confirmDialog({
          title: 'Delete partner profile?',
          message: 'Remove this partner from local demo storage?',
          confirmLabel: 'Delete',
          danger: true,
        });
        if (!ok) return;
        await deleteEntity('partners', btn.dataset.prtDel);
        toast('Partner profile deleted.', 'ok');
        draw();
      });
    });
  }

  [searchEl, statusEl].forEach((el) => el.addEventListener('input', draw));
  body.querySelector('#prt-add-btn').addEventListener('click', () => openPartnerModal(null, draw));
  body.querySelector('#prt-export-btn').addEventListener('click', () => {
    exportCsv(
      'meal-mitra-partners.csv',
      [
        { label: 'Name', key: 'name' },
        { label: 'Contact', key: 'contact' },
        { label: 'Area', key: 'area' },
        { label: 'Hours', key: 'hours' },
        { label: 'Capacity (kg)', key: 'capacityKg' },
        { label: 'Categories', value: (r) => (r.categories || []).join('; ') },
        { label: 'Review Status', key: 'reviewStatus' },
        { label: 'Notes', key: 'notes' },
      ],
      lastFiltered
    );
  });

  draw();
}

function openPartnerModal(existing, onDone) {
  const isEdit = Boolean(existing);
  const rec = existing || {
    name: '',
    contact: '',
    area: '',
    hours: '09:00 – 20:00',
    capacityKg: 30,
    categories: ['Cooked Rice & Grains', 'Curry & Dal'],
    reviewStatus: 'Profile entered',
    notes: '',
  };

  openModal({
    title: isEdit ? 'Edit Partner Profile' : 'Add Partner Profile',
    wide: true,
    bodyHtml: `
      <form id="prt-form" novalidate>
        <div class="form-grid">
          <div class="field full">
            <label for="pf-name">Organisation / Partner Name <span class="req">*</span></label>
            <input id="pf-name" name="name" value="${esc(rec.name)}" required>
            <span class="error-msg"></span>
          </div>
          <div class="field">
            <label for="pf-contact">Contact Details <span class="req">*</span></label>
            <input id="pf-contact" name="contact" value="${esc(rec.contact)}" required placeholder="Desk / person & phone">
            <span class="error-msg"></span>
          </div>
          <div class="field">
            <label for="pf-area">Service Area <span class="req">*</span></label>
            <input id="pf-area" name="area" value="${esc(rec.area)}" required>
            <span class="error-msg"></span>
          </div>
          <div class="field">
            <label for="pf-hours">Operating Hours</label>
            <input id="pf-hours" name="hours" value="${esc(rec.hours)}">
          </div>
          <div class="field">
            <label for="pf-cap">Declared Capacity (kg) <span class="req">*</span></label>
            <input type="number" id="pf-cap" name="capacityKg" min="1" max="5000" value="${esc(rec.capacityKg)}" required>
            <span class="error-msg"></span>
          </div>
          <div class="field full">
            <label for="pf-status">Profile Review Status</label>
            <select id="pf-status" name="reviewStatus">
              ${['Profile entered', 'Review pending', 'Profile reviewed'].map((s) => `<option${s === rec.reviewStatus ? ' selected' : ''}>${s}</option>`).join('')}
            </select>
            <span class="help">Profile review confirms administrative entry only — NOT food-safety compliance.</span>
          </div>
          <div class="field full">
            <label>Accepted Food Categories</label>
            <div class="grid grid-2" style="gap:6px;">
              ${CONFIG.foodCategories
                .map(
                  (c) => `
                <label class="checkbox-row" style="padding:6px 9px;">
                  <input type="checkbox" name="categories" value="${esc(c)}"${(rec.categories || []).includes(c) ? ' checked' : ''}>
                  <span>${esc(c)}</span>
                </label>`
                )
                .join('')}
            </div>
          </div>
          <div class="field full">
            <label for="pf-notes">Notes</label>
            <textarea id="pf-notes" name="notes">${esc(rec.notes)}</textarea>
          </div>
        </div>
        <div class="form-actions">
          <button type="button" class="btn" data-close>Cancel</button>
          <button type="submit" class="btn btn-primary">${isEdit ? 'Save changes' : 'Add partner'}</button>
        </div>
      </form>
    `,
    onMount(modalBody, close) {
      modalBody.querySelector('[data-close]').addEventListener('click', close);
      const f = modalBody.querySelector('#prt-form');
      f.addEventListener('submit', async (e) => {
        e.preventDefault();
        if (!validateForm(f)) return;
        const fd = new FormData(f);
        const categories = fd.getAll('categories');
        const payload = {
          id: isEdit ? existing.id : uid('prt'),
          name: fd.get('name').trim(),
          contact: fd.get('contact').trim(),
          area: fd.get('area').trim(),
          hours: fd.get('hours').trim(),
          capacityKg: Number(fd.get('capacityKg')),
          categories,
          reviewStatus: fd.get('reviewStatus'),
          notes: fd.get('notes').trim(),
        };
        await saveEntity('partners', payload, isEdit);
        toast('Partner profile saved.', 'ok');
        close();
        onDone();
      });
    },
  });
}

/* ---------- #23 Multi-Site Admin Dashboard ---------- */
function renderMultiSiteTab(body) {
  const summaries = state.data.sites.map((site) => {
    const inv = state.data.inventory.filter((x) => x.siteId === site.id);
    const expAlert = inv.filter((x) => ['expired', 'today'].includes(getExpiryStatus(x.expiryDate).code)).length;
    const wasteKg = state.data.wasteLogs.filter((x) => x.siteId === site.id).reduce((s, r) => s + (Number(r.quantity) || 0), 0);
    const rescues = state.data.rescueTasks.filter((x) => x.siteId === site.id && !['Cancelled'].includes(x.status)).length;
    const flags = state.data.batches.filter((x) => x.siteId === site.id && evaluateBatchFlags(x).flagCount > 0).length;
    const openInc = state.data.incidents.filter((x) => x.siteId === site.id && x.status !== 'Resolved').length;
    return { site, invCount: inv.length, expAlert, wasteKg: Number(wasteKg.toFixed(1)), rescues, flags, openInc };
  });

  body.innerHTML = `
    <div class="stack">
      <div class="row-wrap">
        <h2 style="font-size:1.25rem;">Multi-Site Admin Dashboard</h2>
        ${sourceTag(state.isLive, state.isLive ? 'Live data' : 'Local storage')}
        <span class="spacer"></span>
        <button type="button" id="ms-add-site-btn" class="btn btn-primary btn-sm">${icon('plus', 14)} Add Site</button>
      </div>

      ${notice(
        'Frontend role preview is NOT access control',
        `Current demo role preview: <strong>${esc(state.role)}</strong>. When connected to FastAPI &amp; Firestore, site-level read/write permissions must be enforced by the backend using authenticated tokens — never solely by hiding UI controls.`,
        'info'
      )}

      <div class="card">
        <div class="card-header">
          <h3 class="card-title">Cross-Site Comparison</h3>
          ${sourceTag(state.isLive)}
        </div>
        <div class="card-body">
          <div id="ms-chart" class="chart-box"></div>
        </div>
      </div>

      <div class="card">
        <div class="card-body" style="padding:0;">
          <div class="table-wrap" style="border:0;border-radius:0;">
            <table class="table">
              <thead>
                <tr>
                  <th>Site</th>
                  <th>Type</th>
                  <th>Inventory Items</th>
                  <th>Expiry Alerts</th>
                  <th>Logged Waste (units)</th>
                  <th>Rescue Requests</th>
                  <th>Batch Flags / Incidents</th>
                  <th>Focus</th>
                </tr>
              </thead>
              <tbody>
                ${summaries
                  .map(
                    (s) => `
                  <tr>
                    <td><span class="cell-primary">${esc(s.site.name)}</span><span class="cell-sub">${esc(s.site.area)}</span></td>
                    <td>${esc(s.site.type)}</td>
                    <td class="tabular">${s.invCount}</td>
                    <td class="tabular" style="color:${s.expAlert ? 'var(--red-text)' : 'var(--ok-text)'};font-weight:700;">${s.expAlert}</td>
                    <td class="tabular">${s.wasteKg}</td>
                    <td class="tabular">${s.rescues}</td>
                    <td class="tabular">${s.flags} flag(s) / ${s.openInc} open</td>
                    <td><button type="button" class="btn btn-secondary btn-sm" data-focus-site="${esc(s.site.id)}">Scope Site</button></td>
                  </tr>`
                  )
                  .join('')}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  `;

  body.querySelector('#ms-add-site-btn').addEventListener('click', () => {
    openModal({
      title: 'Add Kitchen / Organisation Site',
      bodyHtml: `
        <form id="site-add-form" novalidate>
          <div class="form-grid">
            <div class="field full">
              <label for="st-name">Site / Kitchen / Venue Name <span class="req">*</span></label>
              <input id="st-name" name="name" required placeholder="Enter kitchen, restaurant, or venue name">
              <span class="error-msg"></span>
            </div>
            <div class="field">
              <label for="st-area">Area / Address <span class="req">*</span></label>
              <input id="st-area" name="area" required placeholder="Neighbourhood / City">
              <span class="error-msg"></span>
            </div>
            <div class="field">
              <label for="st-type">Site Type</label>
              <select id="st-type" name="type">
                <option>Restaurant / Kitchen</option>
                <option>Community Kitchen</option>
                <option>Event Venue</option>
                <option>Institutional Dining</option>
                <option>Student Hostel</option>
              </select>
            </div>
            <div class="field full">
              <label for="st-meals">Average Daily Meals</label>
              <input type="number" id="st-meals" name="dailyMealsAvg" min="0" value="0">
            </div>
          </div>
          <div class="form-actions">
            <button type="button" class="btn" data-close>Cancel</button>
            <button type="submit" class="btn btn-primary">Save Site</button>
          </div>
        </form>
      `,
      onMount(modalBody, close) {
        modalBody.querySelector('[data-close]').addEventListener('click', close);
        const f = modalBody.querySelector('#site-add-form');
        f.addEventListener('submit', async (e) => {
          e.preventDefault();
          if (!validateForm(f)) return;
          const fd = new FormData(f);
          await saveEntity('sites', {
            id: uid('site'),
            name: fd.get('name').trim(),
            area: fd.get('area').trim(),
            type: fd.get('type'),
            dailyMealsAvg: Number(fd.get('dailyMealsAvg') || 0),
          }, false);
          toast('Site added.', 'ok');
          close();
          renderMultiSiteTab(body);
        });
      },
    });
  });

  body.querySelectorAll('[data-focus-site]').forEach((btn) => {
    btn.addEventListener('click', () => {
      updatePrefs({ siteId: btn.dataset.focusSite });
      toast('Active site filter updated across all workspaces.', 'ok');
    });
  });

  renderChart('ms-chart', {
    type: 'bar',
    labels: summaries.map((s) => s.site.name.split(' ')[0]),
    datasets: [
      { label: 'Logged waste (units)', data: summaries.map((s) => s.wasteKg), color: '#123B2F' },
      { label: 'Rescue requests', data: summaries.map((s) => s.rescues), color: '#48A987' },
      { label: 'Expiry alerts (expired/today)', data: summaries.map((s) => s.expAlert), color: '#E66F5D' },
    ],
    unit: '',
    ariaLabel: 'Multi-site operational comparison chart',
  });
}
