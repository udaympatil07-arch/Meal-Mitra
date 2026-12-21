import {
  state,
  saveEntity,
  deleteEntity,
  filterBySite,
  getSiteName,
  evaluateBatchFlags,
  pushNotification,
} from '../state.js';
import { fetchBatchQrImage } from '../services/api.js';
import { CONFIG } from '../config.js';
import { relDate, relDateTime, uid } from '../services/storage.js';
import {
  esc,
  fmtDate,
  fmtDateTime,
  pageHeader,
  renderTabs,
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
import { navigate } from '../router.js';

const TABS = [
  { id: 'passport', num: '#4', label: 'Digital Food Passport & QR' },
  { id: 'safety-engine', num: '#5', label: 'Safety & Rescue Window' },
  { id: 'incidents', num: '#21', label: 'Incident & Batch Alerts' },
];

export function renderFoodSafetyPage(container, activeTab = 'passport') {
  const tab = TABS.some((t) => t.id === activeTab) ? activeTab : 'passport';

  container.innerHTML = `
    ${pageHeader({
      breadcrumb: 'Meal Mitra / Food Safety & QR',
      title: 'Food Safety & QR Traceability',
      subtitle: 'Maintain batch records, surface missing or concerning details for human review, and track batch incidents. Automated flags never certify food as safe.',
    })}
    ${renderTabs(TABS, tab, '#/food-safety')}
    <div id="fs-tab-body"></div>
  `;

  container.querySelectorAll('[data-tab-href]').forEach((btn) => {
    btn.addEventListener('click', () => navigate(btn.getAttribute('data-tab-href')));
  });

  const body = container.querySelector('#fs-tab-body');
  if (tab === 'passport') renderPassportTab(body);
  else if (tab === 'safety-engine') renderSafetyEngineTab(body);
  else renderIncidentsTab(body);
}

/* ---------- #4 Digital Food Passport with QR Traceability ---------- */
function renderPassportTab(body) {
  const batches = filterBySite(state.data.batches);

  body.innerHTML = `
    <div class="stack">
      <div class="row-wrap">
        <h2 style="font-size:1.25rem;">Digital Food Passport with QR Traceability</h2>
        ${sourceTag(state.isLive, state.isLive ? 'Live QR endpoint available' : 'QR unavailable in demo mode')}
        <span class="spacer"></span>
        <button type="button" id="bp-export-btn" class="btn btn-sm">${icon('download', 14)} Export CSV</button>
        <button type="button" id="bp-add-btn" class="btn btn-primary btn-sm">${icon('plus', 14)} Create Batch</button>
      </div>

      ${notice(
        'QR traceability is NOT proof of food safety',
        'A batch record or QR code only links metadata (donor site, preparation time, storage notes, checklist). In local demo mode, Meal Mitra <strong>does not draw fake QR codes</strong>; real QR images are fetched exclusively from the Python/FastAPI backend endpoint <code>/api/batches/{id}/qr</code>.',
        'amber'
      )}

      <div class="grid grid-2">
        ${batches
          .map((b) => {
            const evalRes = evaluateBatchFlags(b);
            const c = b.checklist || {};
            const doneCount = Object.values(c).filter(Boolean).length;
            const totalCount = 5;
            return `
          <article class="card">
            <div class="card-header">
              <div>
                <h3 class="card-title"><span class="feat-num">${esc(b.id)}</span> ${esc(b.dish)}</h3>
                <p class="card-subtitle">${esc(getSiteName(b.siteId))} · ${esc(b.category)}</p>
              </div>
              ${badge(b.handoverStatus, evalRes.hasRed ? 'red' : evalRes.flagCount ? 'amber' : 'info', evalRes.hasRed ? 'alert' : 'shield')}
            </div>
            <div class="card-body stack" style="gap:10px;">
              <div class="grid grid-2" style="gap:8px;font-size:0.84rem;">
                <div><strong>Quantity:</strong> ${esc(b.quantity)} ${esc(b.unit)}</div>
                <div><strong>Prepared:</strong> ${fmtDateTime(b.preparedAt)}</div>
                <div style="grid-column:1/-1;"><strong>Storage:</strong> ${b.storageDetails ? esc(b.storageDetails) : '<span style="color:var(--red-text);font-weight:700;">Missing — review required</span>'}</div>
                <div style="grid-column:1/-1;"><strong>Allergens:</strong> ${b.allergens ? esc(b.allergens) : '<span style="color:var(--amber-text);font-weight:700;">Not recorded</span>'}</div>
                <div style="grid-column:1/-1;"><strong>Checklist:</strong> ${doneCount}/${totalCount} recorded · <strong>Flags:</strong> ${evalRes.flagCount}</div>
              </div>
            </div>
            <div class="card-footer">
              <button type="button" class="btn btn-secondary btn-sm" data-bp-view="${esc(b.id)}">${icon('qr', 13)} View Passport / QR</button>
              <div class="cell-actions">
                <button type="button" class="btn btn-sm" data-bp-edit="${esc(b.id)}">${icon('edit', 13)} Edit</button>
                <button type="button" class="btn btn-danger-outline btn-sm" data-bp-del="${esc(b.id)}">${icon('trash', 13)}</button>
              </div>
            </div>
          </article>`;
          })
          .join('') || `<div class="card" style="grid-column:1/-1;"><div class="empty-state"><p>No batch passports recorded for this site.</p></div></div>`}
      </div>
    </div>
  `;

  body.querySelector('#bp-add-btn').addEventListener('click', () => openBatchModal(null, () => renderPassportTab(body)));
  body.querySelector('#bp-export-btn').addEventListener('click', () => {
    exportCsv(
      'meal-mitra-food-passports.csv',
      [
        { label: 'Batch ID', key: 'id' },
        { label: 'Dish', key: 'dish' },
        { label: 'Category', key: 'category' },
        { label: 'Site', value: (r) => getSiteName(r.siteId) },
        { label: 'Quantity', key: 'quantity' },
        { label: 'Unit', key: 'unit' },
        { label: 'Prepared At', key: 'preparedAt' },
        { label: 'Storage Details', key: 'storageDetails' },
        { label: 'Allergens', key: 'allergens' },
        { label: 'Handover Status', key: 'handoverStatus' },
      ],
      batches
    );
  });

  body.querySelectorAll('[data-bp-view]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const batch = state.data.batches.find((b) => b.id === btn.dataset.bpView);
      if (batch) openPassportDetailModal(batch);
    });
  });
  body.querySelectorAll('[data-bp-edit]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const batch = state.data.batches.find((b) => b.id === btn.dataset.bpEdit);
      if (batch) openBatchModal(batch, () => renderPassportTab(body));
    });
  });
  body.querySelectorAll('[data-bp-del]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const ok = await confirmDialog({
        title: 'Delete batch passport?',
        message: 'Remove this batch record from local demo storage?',
        confirmLabel: 'Delete',
        danger: true,
      });
      if (!ok) return;
      await deleteEntity('batches', btn.dataset.bpDel);
      toast('Batch record removed.', 'ok');
      renderPassportTab(body);
    });
  });
}

async function openPassportDetailModal(batch) {
  const evalRes = evaluateBatchFlags(batch);
  const c = batch.checklist || {};
  const checkItems = [
    ['Clean food-grade containers used', c.cleanContainers],
    ['Covered & sealed during holding', c.coveredSealed],
    ['Preparation timestamp recorded', c.timeRecorded],
    ['Allergens / ingredients noted', c.allergensNoted],
    ['Human visual & aroma check completed', c.visualCheckByHuman],
  ];

  openModal({
    title: `Digital Food Passport — ${batch.id}`,
    subtitle: `${batch.dish} · ${getSiteName(batch.siteId)}`,
    wide: true,
    bodyHtml: `
      <div class="grid grid-asym">
        <div class="stack" style="gap:10px;">
          ${notice('Safety reminder', 'QR traceability and checklists are record-keeping aids only — <strong>never</strong> automatic proof of food safety.', 'amber')}
          <div style="font-size:0.86rem;display:grid;gap:6px;">
            <div><strong>Donor / Site:</strong> ${esc(getSiteName(batch.siteId))}</div>
            <div><strong>Category:</strong> ${esc(batch.category)}</div>
            <div><strong>Quantity:</strong> ${esc(batch.quantity)} ${esc(batch.unit)}</div>
            <div><strong>Prepared At:</strong> ${fmtDateTime(batch.preparedAt)}</div>
            <div><strong>Storage Details:</strong> ${esc(batch.storageDetails || 'MISSING')}</div>
            <div><strong>Allergens:</strong> ${esc(batch.allergens || 'Not recorded')}</div>
            <div><strong>Handover Status:</strong> ${esc(batch.handoverStatus)}</div>
          </div>
          <div class="divider"></div>
          <strong style="font-size:0.86rem;">Preparation &amp; Handover Checklist</strong>
          <ul class="check-list">
            ${checkItems.map(([label, ok]) => `<li>${icon(ok ? 'checkCircle' : 'alert', 15)}<span style="color:${ok ? 'var(--ok-text)' : 'var(--amber-text)'};">${esc(label)} ${ok ? '(recorded)' : '(missing)'}</span></li>`).join('')}
          </ul>
          ${
            evalRes.flags.length
              ? `<div class="divider"></div><strong style="font-size:0.86rem;color:var(--red-text);">Human Review Flags (${evalRes.flags.length})</strong><ul class="check-list">${evalRes.flags.map((f) => `<li>${icon('alert', 15)}<span>${esc(f.text)}</span></li>`).join('')}</ul>`
              : ''
          }
        </div>
        <div id="qr-slot">
          <div class="qr-placeholder">
            <div class="spinner"></div>
            <span class="cell-sub">Checking Python QR endpoint...</span>
          </div>
        </div>
      </div>
      <div class="form-actions">
        <a href="#/feature/21" class="btn btn-danger-outline btn-sm" id="passport-incident-link">${icon('alert', 13)} Report Incident</a>
        <button type="button" class="btn" data-close>Close</button>
      </div>
    `,
    onMount(modalBody, close) {
      modalBody.querySelector('[data-close]').addEventListener('click', close);
      modalBody.querySelector('#passport-incident-link').addEventListener('click', close);

      const qrSlot = modalBody.querySelector('#qr-slot');
      fetchBatchQrImage(batch.id).then((res) => {
        if (!qrSlot.isConnected) return;
        if (res.available && res.objectUrl) {
          qrSlot.innerHTML = `
            <div class="qr-placeholder" style="border-style:solid;">
              <img src="${esc(res.objectUrl)}" alt="QR code for batch ${esc(batch.id)}" style="width:190px;height:190px;object-fit:contain;background:#fff;padding:6px;border-radius:8px;border:1px solid var(--border);">
              <span class="qr-batch-id">${esc(batch.id)}</span>
              <span class="badge badge-ok">Generated by FastAPI backend</span>
              <span class="cell-sub" style="margin:0;">Traceability link only — NOT proof of food safety.</span>
            </div>
          `;
        } else {
          qrSlot.innerHTML = `
            <div class="qr-placeholder">
              <span style="color:var(--ink-500);">${icon('qr', 38)}</span>
              <strong style="font-size:0.9rem;">QR code unavailable in demo mode</strong>
              <span class="qr-batch-id">${esc(batch.id)}</span>
              <p class="cell-sub" style="margin:0;">${esc(res.reason || 'Connect the Python/FastAPI backend to generate a real QR image via /api/batches/{id}/qr.')}</p>
              <span class="badge badge-amber">No fake QR generated</span>
            </div>
          `;
        }
      });
    },
  });
}

function openBatchModal(existing, onDone) {
  const isEdit = Boolean(existing);
  const rec = existing || {
    id: `MM-${new Date().getFullYear()}-${Math.floor(200 + Math.random() * 799)}`,
    siteId: state.siteId === 'all' ? state.data.sites[0]?.id || '' : state.siteId,
    dish: '',
    category: CONFIG.foodCategories[0],
    quantity: 10,
    unit: 'kg',
    preparedAt: relDateTime(-1),
    storageDetails: '',
    allergens: '',
    handoverStatus: 'Needs Human Review',
    checklist: {
      cleanContainers: false,
      coveredSealed: false,
      timeRecorded: true,
      allergensNoted: false,
      visualCheckByHuman: false,
    },
  };
  const c = rec.checklist || {};

  openModal({
    title: isEdit ? `Edit Batch — ${rec.id}` : 'Create Digital Food Passport Batch',
    wide: true,
    bodyHtml: `
      <form id="bp-form" novalidate>
        <div class="form-grid">
          <div class="field">
            <label for="bp-id">Batch Identifier <span class="req">*</span></label>
            <input id="bp-id" name="id" value="${esc(rec.id)}" ${isEdit ? 'readonly' : ''} required>
            <span class="error-msg"></span>
          </div>
          <div class="field">
            <label for="bp-site">Donor Site <span class="req">*</span></label>
            <select id="bp-site" name="siteId" required>${siteOptionsHtml(state.data.sites, rec.siteId)}</select>
          </div>
          <div class="field">
            <label for="bp-dish">Dish / Food Description <span class="req">*</span></label>
            <input id="bp-dish" name="dish" value="${esc(rec.dish)}" required placeholder="e.g. Vegetable Pulao (Unserved trays)">
            <span class="error-msg"></span>
          </div>
          <div class="field">
            <label for="bp-cat">Category</label>
            <select id="bp-cat" name="category">${CONFIG.foodCategories.map((cat) => `<option${cat === rec.category ? ' selected' : ''}>${esc(cat)}</option>`).join('')}</select>
          </div>
          <div class="field">
            <label for="bp-qty">Quantity <span class="req">*</span></label>
            <input type="number" id="bp-qty" name="quantity" min="0.5" step="0.5" value="${esc(rec.quantity)}" required>
            <span class="error-msg"></span>
          </div>
          <div class="field">
            <label for="bp-unit">Unit</label>
            <select id="bp-unit" name="unit">${CONFIG.units.map((u) => `<option${u === rec.unit ? ' selected' : ''}>${esc(u)}</option>`).join('')}</select>
          </div>
          <div class="field">
            <label for="bp-prep">Preparation Date &amp; Time</label>
            <input type="datetime-local" id="bp-prep" name="preparedAt" value="${esc(rec.preparedAt || '')}">
          </div>
          <div class="field">
            <label for="bp-handover">Handover Status</label>
            <select id="bp-handover" name="handoverStatus">
              ${['Draft', 'Needs Human Review', 'Ready for Handover Review', 'Handover Recorded (Demo)', 'Hold — Do Not Distribute'].map((s) => `<option${s === rec.handoverStatus ? ' selected' : ''}>${s}</option>`).join('')}
            </select>
          </div>
          <div class="field full">
            <label for="bp-stor">Storage &amp; Holding Details</label>
            <input id="bp-stor" name="storageDetails" value="${esc(rec.storageDetails)}" placeholder="Container type, covered/chilled/hot-held note, thermometer reading if measured...">
          </div>
          <div class="field full">
            <label for="bp-all">Allergens / Dietary Notes</label>
            <input id="bp-all" name="allergens" value="${esc(rec.allergens)}" placeholder="e.g. Gluten, dairy, nuts, or 'None known — verify recipe'">
          </div>
          <div class="field full">
            <label>Checklist (record only what a human actually confirmed)</label>
            <div class="grid grid-2" style="gap:8px;">
              <label class="checkbox-row"><input type="checkbox" name="cleanContainers"${c.cleanContainers ? ' checked' : ''}><span>Clean food-grade containers</span></label>
              <label class="checkbox-row"><input type="checkbox" name="coveredSealed"${c.coveredSealed ? ' checked' : ''}><span>Covered &amp; sealed</span></label>
              <label class="checkbox-row"><input type="checkbox" name="timeRecorded"${c.timeRecorded ? ' checked' : ''}><span>Prep time recorded</span></label>
              <label class="checkbox-row"><input type="checkbox" name="allergensNoted"${c.allergensNoted ? ' checked' : ''}><span>Allergens noted</span></label>
              <label class="checkbox-row"><input type="checkbox" name="visualCheckByHuman"${c.visualCheckByHuman ? ' checked' : ''}><span>Human visual/aroma check done</span></label>
            </div>
          </div>
        </div>
        <div class="form-actions">
          <button type="button" class="btn" data-close>Cancel</button>
          <button type="submit" class="btn btn-primary">${isEdit ? 'Save changes' : 'Create Batch Passport'}</button>
        </div>
      </form>
    `,
    onMount(modalBody, close) {
      modalBody.querySelector('[data-close]').addEventListener('click', close);
      const f = modalBody.querySelector('#bp-form');
      f.addEventListener('submit', async (e) => {
        e.preventDefault();
        if (!validateForm(f)) return;
        const fd = new FormData(f);
        const payload = {
          id: fd.get('id').trim(),
          siteId: fd.get('siteId'),
          dish: fd.get('dish').trim(),
          category: fd.get('category'),
          quantity: Number(fd.get('quantity')),
          unit: fd.get('unit'),
          preparedAt: fd.get('preparedAt'),
          storageDetails: fd.get('storageDetails').trim(),
          allergens: fd.get('allergens').trim(),
          handoverStatus: fd.get('handoverStatus'),
          checklist: {
            cleanContainers: fd.get('cleanContainers') === 'on',
            coveredSealed: fd.get('coveredSealed') === 'on',
            timeRecorded: fd.get('timeRecorded') === 'on',
            allergensNoted: fd.get('allergensNoted') === 'on',
            visualCheckByHuman: fd.get('visualCheckByHuman') === 'on',
          },
        };
        await saveEntity('batches', payload, isEdit);
        const flags = evaluateBatchFlags(payload);
        if (flags.flagCount > 0) {
          pushNotification({
            siteId: payload.siteId,
            severity: flags.hasRed ? 'red' : 'amber',
            title: `Batch ${payload.id} flagged for human review (${flags.flagCount})`,
            message: 'Missing or time-sensitive metadata detected by Food Safety & Rescue Window Engine.',
            link: '#/feature/5',
          });
        }
        toast(`Batch ${payload.id} saved.`, 'ok');
        close();
        onDone();
      });
    },
  });
}

/* ---------- #5 Food Safety & Rescue Window Engine ---------- */
function renderSafetyEngineTab(body) {
  const batches = filterBySite(state.data.batches);
  const evaluations = batches.map((batch) => ({ batch, ev: evaluateBatchFlags(batch) }));
  const flaggedCount = evaluations.filter((x) => x.ev.flagCount > 0).length;

  body.innerHTML = `
    <div class="stack">
      <div class="row-wrap">
        <h2 style="font-size:1.25rem;">Food Safety &amp; Rescue Window Engine</h2>
        ${badge(`${flaggedCount} batch(es) flagged for human review`, flaggedCount ? 'red' : 'ok', flaggedCount ? 'alert' : 'checkCircle')}
      </div>

      ${notice(
        'Meal Mitra NEVER certifies food as safe',
        'This rule-based engine only highlights missing fields, elapsed holding times, incomplete checklists, and open incidents so a qualified person can review them. Even a batch with zero automated flags still requires human approval before handover.',
        'red'
      )}

      <div class="stack" style="gap:12px;">
        ${evaluations
          .map(
            ({ batch, ev }) => `
          <section class="card" style="border-left:4px solid ${ev.hasRed ? '#E66F5D' : ev.flagCount ? '#F4AD45' : '#48A987'};">
            <div class="card-header">
              <div>
                <h3 class="card-title"><span class="feat-num">${esc(batch.id)}</span> ${esc(batch.dish)}</h3>
                <p class="card-subtitle">${esc(getSiteName(batch.siteId))} · Prepared: ${fmtDateTime(batch.preparedAt)}</p>
              </div>
              ${badge(ev.reviewState, ev.hasRed ? 'red' : ev.flagCount ? 'amber' : 'info', ev.flagCount ? 'alert' : 'shield')}
            </div>
            <div class="card-body">
              ${
                ev.flags.length
                  ? `<ul class="check-list">
                      ${ev.flags
                        .map(
                          (fl) => `
                        <li>
                          <span style="color:${fl.level === 'red' ? 'var(--red-text)' : 'var(--amber-text)'};">${icon('alert', 15)}</span>
                          <span><strong>${fl.level === 'red' ? 'Priority flag:' : 'Check:'}</strong> ${esc(fl.text)}</span>
                        </li>`
                        )
                        .join('')}
                    </ul>`
                  : `<p style="font-size:0.86rem;color:var(--ink-700);">No missing metadata or elapsed-window flags detected. <strong>Human review and approval are still mandatory before handover.</strong></p>`
              }
            </div>
            <div class="card-footer">
              <span class="cell-sub" style="margin:0;">Automated check is advisory only</span>
              <div class="cell-actions">
                <a href="#/feature/4" class="btn btn-sm">Open Passport</a>
                <a href="#/feature/21" class="btn btn-danger-outline btn-sm">Log Incident</a>
              </div>
            </div>
          </section>`
          )
          .join('') || `<div class="card"><div class="empty-state"><p>No batches recorded for this site.</p></div></div>`}
      </div>
    </div>
  `;
}

/* ---------- #21 Incident & Batch Alert Manager ---------- */
function renderIncidentsTab(body) {
  const incidents = filterBySite(state.data.incidents);

  body.innerHTML = `
    <div class="stack">
      <div class="row-wrap">
        <h2 style="font-size:1.25rem;">Incident &amp; Batch Alert Manager</h2>
        ${sourceTag(state.isLive, state.isLive ? 'Live FastAPI CRUD + alerts' : 'Local demo CRUD + alerts')}
        <span class="spacer"></span>
        <button type="button" id="inc-add-btn" class="btn btn-danger btn-sm">${icon('plus', 14)} Report Incident</button>
      </div>

      <div class="card">
        <div class="card-body" style="padding:0;">
          <div class="table-wrap" style="border:0;border-radius:0;">
            <table class="table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Batch ID</th>
                  <th>Incident Title &amp; Details</th>
                  <th>Severity</th>
                  <th>Review Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                ${incidents
                  .map(
                    (inc) => `
                  <tr>
                    <td class="tabular">${fmtDate(inc.date)}</td>
                    <td><span class="feat-num">${esc(inc.batchId || 'N/A')}</span></td>
                    <td>
                      <span class="cell-primary">${esc(inc.title)}</span>
                      <span class="cell-sub">${esc(inc.details)}</span>
                      <span class="cell-sub">Reported by: ${esc(inc.reportedBy)} · ${esc(getSiteName(inc.siteId))}</span>
                    </td>
                    <td>${badge(inc.severity, inc.severity === 'High' ? 'red' : inc.severity === 'Medium' ? 'amber' : 'info', 'alert')}</td>
                    <td>${badge(inc.status, inc.status === 'Resolved' ? 'ok' : inc.status === 'Escalated' ? 'red' : 'amber', inc.status === 'Resolved' ? 'checkCircle' : 'clock')}</td>
                    <td>
                      <div class="cell-actions">
                        <button type="button" class="btn btn-sm" data-inc-edit="${esc(inc.id)}">${icon('edit', 13)} Update</button>
                        <button type="button" class="btn btn-danger-outline btn-sm" data-inc-del="${esc(inc.id)}">${icon('trash', 13)}</button>
                      </div>
                    </td>
                  </tr>`
                  )
                  .join('') || `<tr><td colspan="6" style="text-align:center;padding:24px;color:var(--ink-600);">No incidents logged for this site.</td></tr>`}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  `;

  body.querySelector('#inc-add-btn').addEventListener('click', () => openIncidentModal(null, () => renderIncidentsTab(body)));
  body.querySelectorAll('[data-inc-edit]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const rec = state.data.incidents.find((x) => x.id === btn.dataset.incEdit);
      if (rec) openIncidentModal(rec, () => renderIncidentsTab(body));
    });
  });
  body.querySelectorAll('[data-inc-del]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const ok = await confirmDialog({
        title: 'Delete incident record?',
        message: 'Remove this incident from local demo storage?',
        confirmLabel: 'Delete',
        danger: true,
      });
      if (!ok) return;
      await deleteEntity('incidents', btn.dataset.incDel);
      toast('Incident deleted.', 'ok');
      renderIncidentsTab(body);
    });
  });
}

function openIncidentModal(existing, onDone) {
  const isEdit = Boolean(existing);
  const rec = existing || {
    siteId: state.siteId === 'all' ? state.data.sites[0]?.id || '' : state.siteId,
    batchId: state.data.batches[0]?.id || '',
    title: '',
    severity: 'Medium',
    status: 'Under Human Review',
    reportedBy: '',
    date: relDate(0),
    details: '',
  };

  openModal({
    title: isEdit ? 'Update Incident Review' : 'Report Batch Incident / Alert',
    bodyHtml: `
      <form id="inc-form" novalidate>
        <div class="form-grid">
          <div class="field full">
            <label for="in-title">Incident Title <span class="req">*</span></label>
            <input id="in-title" name="title" value="${esc(rec.title)}" required placeholder="e.g. Container seal loose during loading">
            <span class="error-msg"></span>
          </div>
          <div class="field">
            <label for="in-batch">Linked Batch ID <span class="req">*</span></label>
            <select id="in-batch" name="batchId" required>
              ${state.data.batches.map((b) => `<option value="${esc(b.id)}"${b.id === rec.batchId ? ' selected' : ''}>${esc(b.id)} — ${esc(b.dish)}</option>`).join('')}
              <option value="GENERAL"${rec.batchId === 'GENERAL' ? ' selected' : ''}>GENERAL (no batch)</option>
            </select>
          </div>
          <div class="field">
            <label for="in-site">Site <span class="req">*</span></label>
            <select id="in-site" name="siteId" required>${siteOptionsHtml(state.data.sites, rec.siteId)}</select>
          </div>
          <div class="field">
            <label for="in-sev">Severity</label>
            <select id="in-sev" name="severity">
              ${['Low', 'Medium', 'High'].map((s) => `<option${s === rec.severity ? ' selected' : ''}>${s}</option>`).join('')}
            </select>
          </div>
          <div class="field">
            <label for="in-stat">Human Review Status</label>
            <select id="in-stat" name="status">
              ${['Open', 'Under Human Review', 'Escalated', 'Resolved'].map((s) => `<option${s === rec.status ? ' selected' : ''}>${s}</option>`).join('')}
            </select>
          </div>
          <div class="field">
            <label for="in-by">Reported By <span class="req">*</span></label>
            <input id="in-by" name="reportedBy" value="${esc(rec.reportedBy)}" required placeholder="Name / role">
            <span class="error-msg"></span>
          </div>
          <div class="field">
            <label for="in-date">Date</label>
            <input type="date" id="in-date" name="date" value="${esc(rec.date)}">
          </div>
          <div class="field full">
            <label for="in-det">Details &amp; Action Taken <span class="req">*</span></label>
            <textarea id="in-det" name="details" required placeholder="Describe issue, holding status, and human review decision...">${esc(rec.details)}</textarea>
            <span class="error-msg"></span>
          </div>
        </div>
        <div class="form-actions">
          <button type="button" class="btn" data-close>Cancel</button>
          <button type="submit" class="btn btn-primary">${isEdit ? 'Save update' : 'Log Incident & Alert'}</button>
        </div>
      </form>
    `,
    onMount(modalBody, close) {
      modalBody.querySelector('[data-close]').addEventListener('click', close);
      const f = modalBody.querySelector('#inc-form');
      f.addEventListener('submit', async (e) => {
        e.preventDefault();
        if (!validateForm(f)) return;
        const fd = new FormData(f);
        const payload = {
          id: isEdit ? existing.id : uid('inc'),
          siteId: fd.get('siteId'),
          batchId: fd.get('batchId'),
          title: fd.get('title').trim(),
          severity: fd.get('severity'),
          status: fd.get('status'),
          reportedBy: fd.get('reportedBy').trim(),
          date: fd.get('date'),
          details: fd.get('details').trim(),
        };
        await saveEntity('incidents', payload, isEdit);
        if (!isEdit) {
          pushNotification({
            siteId: payload.siteId,
            severity: payload.severity === 'High' ? 'red' : 'amber',
            title: `Incident logged on ${payload.batchId}: ${payload.title}`,
            message: `Severity: ${payload.severity}. Status: ${payload.status}.`,
            link: '#/feature/21',
          });
        }
        toast(isEdit ? 'Incident updated.' : 'Incident logged and added to Notifications.', 'ok');
        close();
        onDone();
      });
    },
  });
}
