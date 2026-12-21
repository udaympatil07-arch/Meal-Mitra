import { state, saveEntity, deleteEntity, filterBySite, getSiteName } from '../state.js';
import { CONFIG } from '../config.js';
import { relDate, uid } from '../services/storage.js';
import {
  esc,
  fmtDate,
  pageHeader,
  notice,
  badge,
  sourceTag,
  siteOptionsHtml,
  openModal,
  confirmDialog,
  validateForm,
  toast,
  exportCsv,
} from '../components/ui.js';
import { icon } from '../components/icons.js';
import { renderChart, CHART_COLORS } from '../components/charts.js';

/**
 * Feature #11: Verified Sustainability Impact Ledger
 * Tracks all 6 categories STRICTLY SEPARATELY — NEVER merged into one total.
 */
export function renderImpactReportsPage(container) {
  const isLive = state.isLive;

  container.innerHTML = `
    ${pageHeader({
      breadcrumb: 'Meal Mitra / Impact & Reports',
      featureNum: 11,
      title: 'Verified Sustainability Impact Ledger',
      subtitle: 'Honest measurement separates forecasted, weighed, handed-over, collected, recipient-confirmed, and estimated environmental records. Categories are never merged into one total.',
      actionsHtml: `
        <button type="button" id="imp-export-btn" class="btn btn-sm">${icon('download', 14)} Export CSV</button>
        <button type="button" id="imp-add-btn" class="btn btn-primary btn-sm">${icon('plus', 14)} Record Entry</button>
      `,
    })}

    ${notice(
      'No merged headline total — sample data only',
      'Mixing predicted estimates with measured weight or recipient-confirmed donations causes double-counting. Every category below is shown independently. All seeded entries are <strong>sample demo data</strong>, not achieved community impact.',
      'amber'
    )}

    <div id="imp-cards" class="ledger-grid" style="margin-top:16px;"></div>

    <div class="grid grid-asym" style="margin-top:18px;">
      <section class="card">
        <div class="card-header">
          <div>
            <h2 class="card-title">Food Weight Categories (Shown Separately)</h2>
            <p class="card-subtitle">kg only — Estimated CO2e is excluded from this axis because units differ.</p>
          </div>
          ${sourceTag(isLive)}
        </div>
        <div class="card-body">
          <div id="imp-chart" class="chart-box"></div>
        </div>
      </section>

      <section class="card">
        <div class="card-header">
          <div>
            <h2 class="card-title">Measurement Distinctions</h2>
            <p class="card-subtitle">Definitions enforced by Meal Mitra.</p>
          </div>
        </div>
        <div class="card-body">
          <ul class="check-list">
            ${CONFIG.impactCategories.map((c) => `<li>${icon(c.isEstimate ? 'info' : 'checkCircle', 15)}<span><strong>${esc(c.label)}:</strong> ${esc(c.desc)}</span></li>`).join('')}
          </ul>
        </div>
      </section>
    </div>

    <section class="card" style="margin-top:18px;">
      <div class="card-header">
        <h2 class="card-title">Ledger Entries</h2>
        <div class="row-wrap" style="gap:8px;">
          <select id="imp-cat-filter" aria-label="Filter by ledger category" style="height:34px;border-radius:8px;border:1px solid var(--border-strong);padding:0 10px;background:#fff;font-size:0.83rem;">
            <option value="all">All 6 categories</option>
            ${CONFIG.impactCategories.map((c) => `<option value="${esc(c.id)}">${esc(c.label)}</option>`).join('')}
          </select>
          <input type="search" id="imp-search" placeholder="Search source or notes..." aria-label="Search ledger" style="height:34px;border-radius:8px;border:1px solid var(--border-strong);padding:0 10px;background:#fff;font-size:0.83rem;">
        </div>
      </div>
      <div class="card-body" style="padding:0;">
        <div class="table-wrap" style="border:0;border-radius:0;">
          <table class="table">
            <thead>
              <tr>
                <th>Date</th>
                <th>Category</th>
                <th>Site</th>
                <th>Quantity</th>
                <th>Source / Verification Note</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody id="imp-tbody"></tbody>
          </table>
        </div>
      </div>
    </section>
  `;

  const catFilter = container.querySelector('#imp-cat-filter');
  const searchEl = container.querySelector('#imp-search');
  const tbody = container.querySelector('#imp-tbody');
  const cardsEl = container.querySelector('#imp-cards');
  let lastFiltered = [];

  function draw() {
    const allScoped = filterBySite(state.data.impactLedger);
    const catVal = catFilter.value;
    const q = searchEl.value.trim().toLowerCase();

    // Render 6 strictly separate category cards
    cardsEl.innerHTML = CONFIG.impactCategories
      .map((cat) => {
        const matching = allScoped.filter((r) => r.category === cat.id);
        const total = matching.reduce((s, r) => s + (Number(r.quantity) || 0), 0);
        return `
          <div class="ledger-card cat-${esc(cat.id)}">
            <div class="row-wrap" style="justify-content:space-between;gap:6px;">
              <strong style="font-size:0.85rem;">${esc(cat.label)}</strong>
              ${badge(cat.isEstimate ? 'Estimate' : 'Recorded', cat.isEstimate ? 'amber' : 'ok', cat.isEstimate ? 'info' : 'checkCircle')}
            </div>
            <div class="ledger-val">${total.toFixed(1)} <span style="font-size:0.85rem;font-weight:600;color:var(--ink-600);">${esc(cat.unitDefault)}</span></div>
            <div class="ledger-desc">${matching.length} entry(ies) · ${sourceTag(isLive, isLive ? 'Live' : 'Demo')}</div>
          </div>
        `;
      })
      .join('');

    // Bar chart for the 5 food weight categories (excluding CO2e estimate)
    const weightCats = CONFIG.impactCategories.filter((c) => c.id !== 'estimated_env');
    renderChart('imp-chart', {
      type: 'bar',
      labels: weightCats.map((c) => c.label),
      datasets: [
        {
          label: 'Category total (kg — NOT merged)',
          data: weightCats.map((c) =>
            Number(allScoped.filter((r) => r.category === c.id).reduce((s, r) => s + (Number(r.quantity) || 0), 0).toFixed(1))
          ),
          color: CHART_COLORS[0],
        },
      ],
      unit: 'kg',
      ariaLabel: 'Separate impact ledger categories chart',
    });

    const filtered = allScoped.filter((r) => {
      if (catVal !== 'all' && r.category !== catVal) return false;
      if (q && !`${r.source} ${r.notes} ${r.category}`.toLowerCase().includes(q)) return false;
      return true;
    });
    filtered.sort((a, b) => (b.date || '').localeCompare(a.date || ''));
    lastFiltered = filtered;

    tbody.innerHTML =
      filtered
        .map((r) => {
          const catMeta = CONFIG.impactCategories.find((c) => c.id === r.category);
          return `
        <tr>
          <td class="tabular">${fmtDate(r.date)}</td>
          <td>${badge(catMeta ? catMeta.label : r.category, catMeta?.isEstimate ? 'amber' : 'forest', catMeta?.isEstimate ? 'info' : 'check')}</td>
          <td>${esc(getSiteName(r.siteId))}</td>
          <td class="tabular"><strong>${esc(r.quantity)} ${esc(r.unit)}</strong></td>
          <td>
            <span class="cell-primary" style="font-weight:600;">${esc(r.source)}</span>
            <span class="cell-sub">${esc(r.notes || '')}</span>
          </td>
          <td><button type="button" class="btn btn-danger-outline btn-sm" data-imp-del="${esc(r.id)}">${icon('trash', 13)}</button></td>
        </tr>`;
        })
        .join('') || `<tr><td colspan="6" style="text-align:center;padding:24px;color:var(--ink-600);">No ledger entries match your filters.</td></tr>`;

    tbody.querySelectorAll('[data-imp-del]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const ok = await confirmDialog({
          title: 'Delete ledger entry?',
          message: 'Remove this record from the local demo impact ledger?',
          confirmLabel: 'Delete',
          danger: true,
        });
        if (!ok) return;
        await deleteEntity('impactLedger', btn.dataset.impDel);
        toast('Ledger entry removed.', 'ok');
        draw();
      });
    });
  }

  [catFilter, searchEl].forEach((el) => el.addEventListener('input', draw));
  container.querySelector('#imp-add-btn').addEventListener('click', () => openImpactModal(draw));
  container.querySelector('#imp-export-btn').addEventListener('click', () => {
    exportCsv(
      'meal-mitra-impact-ledger.csv',
      [
        { label: 'Date', key: 'date' },
        { label: 'Category', value: (r) => CONFIG.impactCategories.find((c) => c.id === r.category)?.label || r.category },
        { label: 'Site', value: (r) => getSiteName(r.siteId) },
        { label: 'Quantity', key: 'quantity' },
        { label: 'Unit', key: 'unit' },
        { label: 'Source', key: 'source' },
        { label: 'Notes', key: 'notes' },
        { label: 'Data Mode', value: () => (isLive ? 'Live backend' : 'Sample demo data') },
      ],
      lastFiltered
    );
  });

  draw();
}

function openImpactModal(onDone) {
  const defaultSite = state.siteId === 'all' ? state.data.sites[0]?.id || '' : state.siteId;
  openModal({
    title: 'Record Impact Ledger Entry',
    subtitle: 'Select the exact measurement category — do not combine estimates with weighed food.',
    bodyHtml: `
      <form id="imp-form" novalidate>
        <div class="form-grid">
          <div class="field full">
            <label for="il-cat">Ledger Category <span class="req">*</span></label>
            <select id="il-cat" name="category" required>
              ${CONFIG.impactCategories.map((c) => `<option value="${esc(c.id)}">${esc(c.label)} (${esc(c.unitDefault)})</option>`).join('')}
            </select>
          </div>
          <div class="field">
            <label for="il-site">Site <span class="req">*</span></label>
            <select id="il-site" name="siteId" required>${siteOptionsHtml(state.data.sites, defaultSite)}</select>
          </div>
          <div class="field">
            <label for="il-date">Date <span class="req">*</span></label>
            <input type="date" id="il-date" name="date" value="${relDate(0)}" required>
          </div>
          <div class="field">
            <label for="il-qty">Quantity <span class="req">*</span></label>
            <input type="number" id="il-qty" name="quantity" min="0.1" step="0.1" required value="5">
            <span class="error-msg"></span>
          </div>
          <div class="field">
            <label for="il-unit">Unit <span class="req">*</span></label>
            <input id="il-unit" name="unit" value="kg" required>
            <span class="error-msg"></span>
          </div>
          <div class="field full">
            <label for="il-src">Source / Method <span class="req">*</span></label>
            <input id="il-src" name="source" required placeholder="e.g. Kitchen scale log, Partner receipt note, Illustrative factor">
            <span class="error-msg"></span>
          </div>
          <div class="field full">
            <label for="il-notes">Notes</label>
            <textarea id="il-notes" name="notes"></textarea>
          </div>
        </div>
        <div class="form-actions">
          <button type="button" class="btn" data-close>Cancel</button>
          <button type="submit" class="btn btn-primary">Save Entry</button>
        </div>
      </form>
    `,
    onMount(modalBody, close) {
      modalBody.querySelector('[data-close]').addEventListener('click', close);
      const catSel = modalBody.querySelector('#il-cat');
      const unitIn = modalBody.querySelector('#il-unit');
      catSel.addEventListener('change', () => {
        const meta = CONFIG.impactCategories.find((c) => c.id === catSel.value);
        if (meta) unitIn.value = meta.unitDefault;
      });
      const f = modalBody.querySelector('#imp-form');
      f.addEventListener('submit', async (e) => {
        e.preventDefault();
        if (!validateForm(f)) return;
        const fd = new FormData(f);
        await saveEntity('impactLedger', {
          id: uid('imp'),
          siteId: fd.get('siteId'),
          date: fd.get('date'),
          category: fd.get('category'),
          quantity: Number(fd.get('quantity')),
          unit: fd.get('unit').trim(),
          source: fd.get('source').trim(),
          notes: fd.get('notes').trim(),
        }, false);
        toast('Impact ledger entry saved.', 'ok');
        close();
        onDone();
      });
    },
  });
}
