import {
  state,
  saveEntity,
  deleteEntity,
  filterBySite,
  getExpiryStatus,
  getSiteName,
  pushNotification,
} from '../state.js';
import { CONFIG } from '../config.js';
import { relDate, uid } from '../services/storage.js';
import {
  esc,
  fmtDate,
  pageHeader,
  renderTabs,
  notice,
  badge,
  expiryBadge,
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
  { id: 'inventory', num: '#13', label: 'Inventory & Expiry Tracker' },
  { id: 'waste-log', num: '#14', label: 'Quick Waste Logging' },
  { id: 'pathways', num: '#10', label: 'Zero-Waste Pathways' },
];

export function renderWasteInventoryPage(container, activeTab = 'inventory') {
  const tab = TABS.some((t) => t.id === activeTab) ? activeTab : 'inventory';

  container.innerHTML = `
    ${pageHeader({
      breadcrumb: 'Meal Mitra / Waste & Inventory',
      title: 'Waste & Inventory',
      subtitle: 'Track stock expiry dates, log measured kitchen waste quickly, and record non-rescuable surplus pathways with human compliance review.',
    })}
    ${renderTabs(TABS, tab, '#/waste-inventory')}
    <div id="wi-tab-body"></div>
  `;

  container.querySelectorAll('[data-tab-href]').forEach((btn) => {
    btn.addEventListener('click', () => navigate(btn.getAttribute('data-tab-href')));
  });

  const body = container.querySelector('#wi-tab-body');
  if (tab === 'inventory') renderInventoryTab(body);
  else if (tab === 'waste-log') renderWasteLogTab(body);
  else renderPathwaysTab(body);
}

/* ---------- #13 Smart Inventory & Expiry Tracker ---------- */
function renderInventoryTab(body) {
  body.innerHTML = `
    <div class="stack">
      <div class="row-wrap">
        <h2 style="font-size:1.25rem;">Smart Inventory &amp; Expiry Tracker</h2>
        ${sourceTag(state.isLive, state.isLive ? 'Live backend' : 'Local storage')}
        <span class="spacer"></span>
        <button type="button" id="inv-export-btn" class="btn btn-sm">${icon('download', 14)} Export CSV</button>
        <button type="button" id="inv-add-btn" class="btn btn-primary btn-sm">${icon('plus', 14)} Add Item</button>
      </div>

      ${notice(
        'Expiry alerts are NOT food-safety certification',
        'Dates below automatically flag items as <strong>Expired</strong>, <strong>Expires today</strong>, <strong>Expires soon (1–3 days)</strong>, or <strong>In date</strong>. Always perform a human sensory/storage check before using or donating any item.',
        'amber'
      )}

      <div id="inv-alert-strip"></div>

      <div class="toolbar">
        <input type="search" id="inv-search" placeholder="Search item or storage note..." aria-label="Search inventory">
        <select id="inv-cat" aria-label="Filter by category">
          <option value="all">All categories</option>
          ${CONFIG.foodCategories.map((c) => `<option value="${esc(c)}">${esc(c)}</option>`).join('')}
        </select>
        <select id="inv-status" aria-label="Filter by expiry status">
          <option value="all">All expiry states</option>
          <option value="expired">Expired</option>
          <option value="today">Expires today</option>
          <option value="soon">Expires soon (1–3d)</option>
          <option value="inDate">In date</option>
        </select>
        <select id="inv-sort" aria-label="Sort inventory">
          <option value="expiry">Sort: Soonest expiry</option>
          <option value="name">Sort: Name (A–Z)</option>
          <option value="qty">Sort: Quantity (high–low)</option>
        </select>
      </div>

      <div class="card">
        <div class="card-body" style="padding:0;">
          <div class="table-wrap" style="border:0;border-radius:0;">
            <table class="table">
              <thead>
                <tr>
                  <th>Item &amp; Storage Notes</th>
                  <th>Category</th>
                  <th>Site</th>
                  <th>Qty</th>
                  <th>Expiry Date</th>
                  <th>Expiry Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody id="inv-tbody"></tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  `;

  const searchEl = body.querySelector('#inv-search');
  const catEl = body.querySelector('#inv-cat');
  const statusEl = body.querySelector('#inv-status');
  const sortEl = body.querySelector('#inv-sort');
  const tbody = body.querySelector('#inv-tbody');
  const strip = body.querySelector('#inv-alert-strip');

  let lastFiltered = [];

  function draw() {
    const q = searchEl.value.trim().toLowerCase();
    const cat = catEl.value;
    const stFilter = statusEl.value;
    const sortBy = sortEl.value;

    const scoped = filterBySite(state.data.inventory).map((item) => ({
      ...item,
      expiry: getExpiryStatus(item.expiryDate),
    }));

    const expCount = scoped.filter((x) => x.expiry.code === 'expired').length;
    const todayCount = scoped.filter((x) => x.expiry.code === 'today').length;
    const soonCount = scoped.filter((x) => x.expiry.code === 'soon').length;

    strip.innerHTML =
      expCount || todayCount || soonCount
        ? `<div class="row-wrap" style="gap:8px;">
            ${expCount ? badge(`${expCount} expired`, 'red', 'alert') : ''}
            ${todayCount ? badge(`${todayCount} expires today`, 'red', 'clock') : ''}
            ${soonCount ? badge(`${soonCount} expires soon`, 'amber', 'clock') : ''}
          </div>`
        : '';

    const filtered = scoped.filter((item) => {
      if (cat !== 'all' && item.category !== cat) return false;
      if (stFilter !== 'all' && item.expiry.code !== stFilter) return false;
      if (q && !`${item.item} ${item.storageNotes} ${item.category}`.toLowerCase().includes(q)) return false;
      return true;
    });

    filtered.sort((a, b) => {
      if (sortBy === 'name') return a.item.localeCompare(b.item);
      if (sortBy === 'qty') return (Number(b.quantity) || 0) - (Number(a.quantity) || 0);
      return (a.expiry.daysDiff ?? 9999) - (b.expiry.daysDiff ?? 9999);
    });

    lastFiltered = filtered;

    tbody.innerHTML =
      filtered
        .map(
          (item) => `
      <tr>
        <td>
          <span class="cell-primary">${esc(item.item)}</span>
          <span class="cell-sub">${esc(item.storageNotes || 'No storage note recorded')}</span>
        </td>
        <td>${esc(item.category)}</td>
        <td>${esc(getSiteName(item.siteId))}</td>
        <td class="tabular">${esc(item.quantity)} ${esc(item.unit)}</td>
        <td class="tabular">${fmtDate(item.expiryDate)}</td>
        <td>${expiryBadge(item.expiry)}</td>
        <td>
          <div class="cell-actions">
            <button type="button" class="btn btn-sm" data-inv-edit="${esc(item.id)}">${icon('edit', 13)} Edit</button>
            <button type="button" class="btn btn-danger-outline btn-sm" data-inv-del="${esc(item.id)}" aria-label="Delete ${esc(item.item)}">${icon('trash', 13)}</button>
          </div>
        </td>
      </tr>`
        )
        .join('') || `<tr><td colspan="7" style="text-align:center;padding:24px;color:var(--ink-600);">No inventory records match your filters.</td></tr>`;

    tbody.querySelectorAll('[data-inv-edit]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const rec = state.data.inventory.find((x) => x.id === btn.dataset.invEdit);
        if (rec) openInventoryModal(rec, draw);
      });
    });
    tbody.querySelectorAll('[data-inv-del]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const rec = state.data.inventory.find((x) => x.id === btn.dataset.invDel);
        if (!rec) return;
        const ok = await confirmDialog({
          title: `Remove "${rec.item}"?`,
          message: 'This deletes the inventory record from local demo storage.',
          confirmLabel: 'Remove',
          danger: true,
        });
        if (!ok) return;
        await deleteEntity('inventory', rec.id);
        toast('Inventory item removed.', 'ok');
        draw();
      });
    });
  }

  [searchEl, catEl, statusEl, sortEl].forEach((el) => el.addEventListener('input', draw));
  body.querySelector('#inv-add-btn').addEventListener('click', () => openInventoryModal(null, draw));
  body.querySelector('#inv-export-btn').addEventListener('click', () => {
    exportCsv(
      'meal-mitra-inventory.csv',
      [
        { label: 'Item', key: 'item' },
        { label: 'Category', key: 'category' },
        { label: 'Site', value: (r) => getSiteName(r.siteId) },
        { label: 'Quantity', key: 'quantity' },
        { label: 'Unit', key: 'unit' },
        { label: 'Expiry Date', key: 'expiryDate' },
        { label: 'Calculated Expiry Status', value: (r) => r.expiry.label },
        { label: 'Storage Notes', key: 'storageNotes' },
      ],
      lastFiltered
    );
  });

  draw();
}

export function openInventoryModal(existing, onDone) {
  const isEdit = Boolean(existing);
  const rec = existing || {
    siteId: state.siteId === 'all' ? state.data.sites[0]?.id || '' : state.siteId,
    item: '',
    category: CONFIG.foodCategories[2],
    quantity: 5,
    unit: 'kg',
    expiryDate: relDate(3),
    storageNotes: '',
  };

  openModal({
    title: isEdit ? 'Edit Inventory Record' : 'Add Inventory Item',
    subtitle: 'Track storage location and expiry reminders. Alerts do not certify food safety.',
    bodyHtml: `
      <form id="inv-form" novalidate>
        <div class="form-grid">
          <div class="field full">
            <label for="iv-item">Item Name <span class="req">*</span></label>
            <input id="iv-item" name="item" value="${esc(rec.item)}" required placeholder="e.g. Fresh Spinach, Milk Packets">
            <span class="error-msg"></span>
          </div>
          <div class="field">
            <label for="iv-site">Site <span class="req">*</span></label>
            <select id="iv-site" name="siteId" required>${siteOptionsHtml(state.data.sites, rec.siteId)}</select>
            <span class="error-msg"></span>
          </div>
          <div class="field">
            <label for="iv-cat">Category <span class="req">*</span></label>
            <select id="iv-cat" name="category" required>
              ${CONFIG.foodCategories.map((c) => `<option${c === rec.category ? ' selected' : ''}>${esc(c)}</option>`).join('')}
            </select>
            <span class="error-msg"></span>
          </div>
          <div class="field">
            <label for="iv-qty">Quantity <span class="req">*</span></label>
            <input type="number" id="iv-qty" name="quantity" min="0.1" step="0.1" value="${esc(rec.quantity)}" required>
            <span class="error-msg"></span>
          </div>
          <div class="field">
            <label for="iv-unit">Unit <span class="req">*</span></label>
            <select id="iv-unit" name="unit" required>
              ${CONFIG.units.map((u) => `<option${u === rec.unit ? ' selected' : ''}>${esc(u)}</option>`).join('')}
            </select>
            <span class="error-msg"></span>
          </div>
          <div class="field full">
            <label for="iv-exp">Expiry Date <span class="req">*</span></label>
            <input type="date" id="iv-exp" name="expiryDate" value="${esc(rec.expiryDate)}" required>
            <span class="error-msg"></span>
          </div>
          <div class="field full">
            <label for="iv-notes">Storage Notes</label>
            <textarea id="iv-notes" name="storageNotes" placeholder="Rack/bin location, opened date, observed condition...">${esc(rec.storageNotes)}</textarea>
          </div>
        </div>
        <div class="form-actions">
          <button type="button" class="btn" data-close>Cancel</button>
          <button type="submit" class="btn btn-primary">${isEdit ? 'Save changes' : 'Add item'}</button>
        </div>
      </form>
    `,
    onMount(modalBody, close) {
      modalBody.querySelector('[data-close]').addEventListener('click', close);
      const f = modalBody.querySelector('#inv-form');
      f.addEventListener('submit', async (e) => {
        e.preventDefault();
        if (!validateForm(f)) return;
        const fd = new FormData(f);
        const payload = {
          id: isEdit ? existing.id : uid('inv'),
          siteId: fd.get('siteId'),
          item: fd.get('item').trim(),
          category: fd.get('category'),
          quantity: Number(fd.get('quantity')),
          unit: fd.get('unit'),
          expiryDate: fd.get('expiryDate'),
          storageNotes: fd.get('storageNotes').trim(),
        };
        await saveEntity('inventory', payload, isEdit);
        const st = getExpiryStatus(payload.expiryDate);
        if (st.code === 'expired' || st.code === 'today') {
          pushNotification({
            siteId: payload.siteId,
            severity: 'red',
            title: `Expiry reminder: ${payload.item} (${st.label})`,
            message: 'Recorded in Smart Inventory. Reminder only — not a food-safety certification.',
            link: '#/feature/13',
          });
        }
        toast(isEdit ? 'Inventory item updated.' : 'Inventory item added.', 'ok');
        close();
        onDone();
      });
    },
  });
}

/* ---------- #14 Quick Waste Logging Assistant ---------- */
function renderWasteLogTab(body) {
  const defaultSite = state.siteId === 'all' ? state.data.sites[0]?.id || '' : state.siteId;

  body.innerHTML = `
    <div class="stack">
      <div class="row-wrap">
        <h2 style="font-size:1.25rem;">Quick Waste Logging Assistant</h2>
        ${sourceTag(state.isLive, state.isLive ? 'Live backend' : 'Local storage')}
        <span class="spacer"></span>
        <button type="button" id="wl-export-btn" class="btn btn-sm">${icon('download', 14)} Export CSV</button>
      </div>

      ${notice(
        'Confirmed manual quantities only',
        'Photo or voice waste estimation is <strong>not active</strong> in this frontend and must never be treated as a confirmed quantity. Enter weighed or counted values verified by staff.',
        'info'
      )}

      <section class="card">
        <div class="card-header">
          <div>
            <h3 class="card-title">Log Food Waste Entry</h3>
            <p class="card-subtitle">Saved entries feed AI Food Waste Detective and Menu &amp; Portion Insights.</p>
          </div>
        </div>
        <div class="card-body">
          <form id="wl-quick-form" novalidate>
            <div class="form-grid-3">
              <div class="field">
                <label for="wl-dish">Food / Dish <span class="req">*</span></label>
                <input id="wl-dish" name="dish" required placeholder="e.g. Vegetable Pulao">
                <span class="error-msg"></span>
              </div>
              <div class="field">
                <label for="wl-cat">Category <span class="req">*</span></label>
                <select id="wl-cat" name="category" required>
                  ${CONFIG.foodCategories.map((c) => `<option>${esc(c)}</option>`).join('')}
                </select>
                <span class="error-msg"></span>
              </div>
              <div class="field">
                <label for="wl-site">Site <span class="req">*</span></label>
                <select id="wl-site" name="siteId" required>${siteOptionsHtml(state.data.sites, defaultSite)}</select>
                <span class="error-msg"></span>
              </div>
              <div class="field">
                <label for="wl-qty">Quantity <span class="req">*</span></label>
                <input type="number" id="wl-qty" name="quantity" min="0.1" step="0.1" required placeholder="e.g. 4.5">
                <span class="error-msg"></span>
              </div>
              <div class="field">
                <label for="wl-unit">Unit <span class="req">*</span></label>
                <select id="wl-unit" name="unit" required>
                  ${CONFIG.units.map((u) => `<option>${esc(u)}</option>`).join('')}
                </select>
                <span class="error-msg"></span>
              </div>
              <div class="field">
                <label for="wl-reason">Reason <span class="req">*</span></label>
                <select id="wl-reason" name="reason" required>
                  ${CONFIG.wasteReasons.map((r) => `<option>${esc(r)}</option>`).join('')}
                </select>
                <span class="error-msg"></span>
              </div>
              <div class="field">
                <label for="wl-date">Date <span class="req">*</span></label>
                <input type="date" id="wl-date" name="date" value="${relDate(0)}" required>
                <span class="error-msg"></span>
              </div>
              <div class="field">
                <label for="wl-prep">Portions Prepared (optional)</label>
                <input type="number" id="wl-prep" name="prepared" min="0" step="1" placeholder="e.g. 200">
                <span class="error-msg"></span>
              </div>
              <div class="field">
                <label for="wl-served">Meals Served (optional)</label>
                <input type="number" id="wl-served" name="mealsServed" min="0" step="1" placeholder="e.g. 180">
                <span class="error-msg"></span>
              </div>
              <div class="field full">
                <label for="wl-notes">Notes (optional)</label>
                <input id="wl-notes" name="notes" placeholder="Scale used, shift, weather, or staff observation...">
              </div>
            </div>
            <div class="form-actions">
              <button type="reset" class="btn">Clear</button>
              <button type="submit" class="btn btn-primary">${icon('plus', 15)} Save Waste Log</button>
            </div>
          </form>
        </div>
      </section>

      <div class="toolbar">
        <input type="search" id="wl-search" placeholder="Search dish, reason, notes..." aria-label="Search waste logs">
        <select id="wl-reason-filter" aria-label="Filter by reason">
          <option value="all">All reasons</option>
          ${CONFIG.wasteReasons.map((r) => `<option value="${esc(r)}">${esc(r)}</option>`).join('')}
        </select>
      </div>

      <div class="card">
        <div class="card-body" style="padding:0;">
          <div class="table-wrap" style="border:0;border-radius:0;">
            <table class="table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Dish / Category</th>
                  <th>Site</th>
                  <th>Quantity</th>
                  <th>Reason</th>
                  <th>Prep / Served</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody id="wl-tbody"></tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  `;

  const quickForm = body.querySelector('#wl-quick-form');
  const searchEl = body.querySelector('#wl-search');
  const reasonEl = body.querySelector('#wl-reason-filter');
  const tbody = body.querySelector('#wl-tbody');
  let lastFiltered = [];

  function draw() {
    const q = searchEl.value.trim().toLowerCase();
    const rFilter = reasonEl.value;
    const rows = filterBySite(state.data.wasteLogs).filter((w) => {
      if (rFilter !== 'all' && w.reason !== rFilter) return false;
      if (q && !`${w.dish} ${w.category} ${w.reason} ${w.notes}`.toLowerCase().includes(q)) return false;
      return true;
    });
    rows.sort((a, b) => (b.date || '').localeCompare(a.date || ''));
    lastFiltered = rows;

    tbody.innerHTML =
      rows
        .map(
          (w) => `
      <tr>
        <td class="tabular">${fmtDate(w.date)}</td>
        <td>
          <span class="cell-primary">${esc(w.dish)}</span>
          <span class="cell-sub">${esc(w.category)}${w.notes ? ' · ' + esc(w.notes) : ''}</span>
        </td>
        <td>${esc(getSiteName(w.siteId))}</td>
        <td class="tabular"><strong>${esc(w.quantity)} ${esc(w.unit)}</strong></td>
        <td>${badge(w.reason, w.reason === 'Expired in storage' ? 'red' : 'amber', 'info')}</td>
        <td class="tabular">${w.prepared || '—'} / ${w.mealsServed || '—'}</td>
        <td>
          <div class="cell-actions">
            <button type="button" class="btn btn-sm" data-wl-edit="${esc(w.id)}">${icon('edit', 13)} Edit</button>
            <button type="button" class="btn btn-danger-outline btn-sm" data-wl-del="${esc(w.id)}">${icon('trash', 13)}</button>
          </div>
        </td>
      </tr>`
        )
        .join('') || `<tr><td colspan="7" style="text-align:center;padding:24px;color:var(--ink-600);">No waste logs match your filter.</td></tr>`;

    tbody.querySelectorAll('[data-wl-edit]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const rec = state.data.wasteLogs.find((x) => x.id === btn.dataset.wlEdit);
        if (rec) openWasteEditModal(rec, draw);
      });
    });
    tbody.querySelectorAll('[data-wl-del]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const ok = await confirmDialog({
          title: 'Delete waste log?',
          message: 'Remove this waste entry from local demo storage?',
          confirmLabel: 'Delete',
          danger: true,
        });
        if (!ok) return;
        await deleteEntity('wasteLogs', btn.dataset.wlDel);
        toast('Waste log deleted.', 'ok');
        draw();
      });
    });
  }

  quickForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!validateForm(quickForm)) return;
    const fd = new FormData(quickForm);
    const res = await saveEntity('wasteLogs', {
      id: uid('wl'),
      siteId: fd.get('siteId'),
      date: fd.get('date'),
      dish: fd.get('dish').trim(),
      category: fd.get('category'),
      quantity: Number(fd.get('quantity')),
      unit: fd.get('unit'),
      reason: fd.get('reason'),
      prepared: Number(fd.get('prepared') || 0),
      mealsServed: Number(fd.get('mealsServed') || 0),
      notes: fd.get('notes').trim(),
    }, false);
    quickForm.reset();
    quickForm.querySelector('#wl-date').value = relDate(0);
    quickForm.querySelector('#wl-site').value = defaultSite;
    toast(res.live ? 'Waste log saved to FastAPI backend.' : 'Waste log saved to local demo storage.', 'ok');
    draw();
  });

  [searchEl, reasonEl].forEach((el) => el.addEventListener('input', draw));
  body.querySelector('#wl-export-btn').addEventListener('click', () => {
    exportCsv(
      'meal-mitra-waste-logs.csv',
      [
        { label: 'Date', key: 'date' },
        { label: 'Dish', key: 'dish' },
        { label: 'Category', key: 'category' },
        { label: 'Site', value: (r) => getSiteName(r.siteId) },
        { label: 'Quantity', key: 'quantity' },
        { label: 'Unit', key: 'unit' },
        { label: 'Reason', key: 'reason' },
        { label: 'Prepared', key: 'prepared' },
        { label: 'Meals Served', key: 'mealsServed' },
        { label: 'Notes', key: 'notes' },
      ],
      lastFiltered
    );
  });

  draw();
}

function openWasteEditModal(rec, onDone) {
  openModal({
    title: `Edit Waste Log — ${rec.dish}`,
    bodyHtml: `
      <form id="wl-edit-form" novalidate>
        <div class="form-grid">
          <div class="field">
            <label for="we-dish">Food / Dish <span class="req">*</span></label>
            <input id="we-dish" name="dish" value="${esc(rec.dish)}" required>
            <span class="error-msg"></span>
          </div>
          <div class="field">
            <label for="we-cat">Category</label>
            <select id="we-cat" name="category">
              ${CONFIG.foodCategories.map((c) => `<option${c === rec.category ? ' selected' : ''}>${esc(c)}</option>`).join('')}
            </select>
          </div>
          <div class="field">
            <label for="we-qty">Quantity <span class="req">*</span></label>
            <input type="number" id="we-qty" name="quantity" min="0.1" step="0.1" value="${esc(rec.quantity)}" required>
            <span class="error-msg"></span>
          </div>
          <div class="field">
            <label for="we-unit">Unit</label>
            <select id="we-unit" name="unit">
              ${CONFIG.units.map((u) => `<option${u === rec.unit ? ' selected' : ''}>${esc(u)}</option>`).join('')}
            </select>
          </div>
          <div class="field">
            <label for="we-reason">Reason</label>
            <select id="we-reason" name="reason">
              ${CONFIG.wasteReasons.map((r) => `<option${r === rec.reason ? ' selected' : ''}>${esc(r)}</option>`).join('')}
            </select>
          </div>
          <div class="field">
            <label for="we-date">Date</label>
            <input type="date" id="we-date" name="date" value="${esc(rec.date)}">
          </div>
          <div class="field full">
            <label for="we-notes">Notes</label>
            <textarea id="we-notes" name="notes">${esc(rec.notes || '')}</textarea>
          </div>
        </div>
        <div class="form-actions">
          <button type="button" class="btn" data-close>Cancel</button>
          <button type="submit" class="btn btn-primary">Save changes</button>
        </div>
      </form>
    `,
    onMount(modalBody, close) {
      modalBody.querySelector('[data-close]').addEventListener('click', close);
      const f = modalBody.querySelector('#wl-edit-form');
      f.addEventListener('submit', async (e) => {
        e.preventDefault();
        if (!validateForm(f)) return;
        const fd = new FormData(f);
        await saveEntity('wasteLogs', {
          ...rec,
          dish: fd.get('dish').trim(),
          category: fd.get('category'),
          quantity: Number(fd.get('quantity')),
          unit: fd.get('unit'),
          reason: fd.get('reason'),
          date: fd.get('date'),
          notes: fd.get('notes').trim(),
        }, true);
        toast('Waste log updated.', 'ok');
        close();
        onDone();
      });
    },
  });
}

/* ---------- #10 Zero-Waste Pathway Selector ---------- */
function renderPathwaysTab(body) {
  const defaultSite = state.siteId === 'all' ? state.data.sites[0]?.id || '' : state.siteId;
  const records = filterBySite(state.data.pathwayRecords);

  body.innerHTML = `
    <div class="stack">
      <div class="row-wrap">
        <h2 style="font-size:1.25rem;">Zero-Waste Pathway Selector</h2>
        ${sourceTag(false, 'Human compliance check required')}
      </div>

      ${notice(
        'Authorisation & local rules must be checked by a person',
        'Meal Mitra does not approve disposal or animal-feed diversion. Before using any pathway below, a responsible person must confirm applicable municipal, agricultural, and hygiene authorisations.',
        'amber'
      )}

      <div class="grid grid-2">
        ${CONFIG.pathways
          .map(
            (p) => `
          <div class="card">
            <div class="card-body">
              <h3 style="font-size:0.98rem;margin-bottom:4px;">${esc(p.label)}</h3>
              <p style="font-size:0.83rem;color:var(--ink-600);">${esc(p.note)}</p>
            </div>
          </div>`
          )
          .join('')}
      </div>

      <section class="card">
        <div class="card-header">
          <h3 class="card-title">Record Proposed Alternative Pathway</h3>
        </div>
        <div class="card-body">
          <form id="pw-form" novalidate>
            <div class="form-grid-3">
              <div class="field">
                <label for="pw-item">Material / Item <span class="req">*</span></label>
                <input id="pw-item" name="item" required placeholder="e.g. Vegetable peelings">
                <span class="error-msg"></span>
              </div>
              <div class="field">
                <label for="pw-path">Proposed Pathway <span class="req">*</span></label>
                <select id="pw-path" name="pathway" required>
                  ${CONFIG.pathways.map((p) => `<option value="${esc(p.id)}">${esc(p.label)}</option>`).join('')}
                </select>
                <span class="error-msg"></span>
              </div>
              <div class="field">
                <label for="pw-site">Site <span class="req">*</span></label>
                <select id="pw-site" name="siteId" required>${siteOptionsHtml(state.data.sites, defaultSite)}</select>
                <span class="error-msg"></span>
              </div>
              <div class="field">
                <label for="pw-qty">Quantity <span class="req">*</span></label>
                <input type="number" id="pw-qty" name="quantity" min="0.1" step="0.1" required value="5">
                <span class="error-msg"></span>
              </div>
              <div class="field">
                <label for="pw-unit">Unit</label>
                <select id="pw-unit" name="unit">
                  ${CONFIG.units.map((u) => `<option>${esc(u)}</option>`).join('')}
                </select>
              </div>
              <div class="field">
                <label for="pw-date">Date</label>
                <input type="date" id="pw-date" name="date" value="${relDate(0)}">
              </div>
              <div class="field full">
                <label class="checkbox-row">
                  <input type="checkbox" name="authorisationChecked">
                  <span><strong>Local rules &amp; authorisation checked by a responsible person</strong><br><small style="color:var(--ink-600);">Leave unchecked if still awaiting supervisor verification.</small></span>
                </label>
              </div>
              <div class="field full">
                <label for="pw-notes">Notes / Facility Contact</label>
                <input id="pw-notes" name="notes" placeholder="Facility name, segregation note, person verifying...">
              </div>
            </div>
            <div class="form-actions">
              <button type="submit" class="btn btn-primary">Save Proposed Pathway</button>
            </div>
          </form>
        </div>
      </section>

      <div class="card">
        <div class="card-body" style="padding:0;">
          <div class="table-wrap" style="border:0;border-radius:0;">
            <table class="table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Item</th>
                  <th>Pathway</th>
                  <th>Site</th>
                  <th>Qty</th>
                  <th>Rule Check</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                ${records
                  .map((r) => {
                    const meta = CONFIG.pathways.find((p) => p.id === r.pathway);
                    return `
                  <tr>
                    <td class="tabular">${fmtDate(r.date)}</td>
                    <td><span class="cell-primary">${esc(r.item)}</span><span class="cell-sub">${esc(r.notes || '')}</span></td>
                    <td>${esc(meta ? meta.label : r.pathway)}</td>
                    <td>${esc(getSiteName(r.siteId))}</td>
                    <td class="tabular">${esc(r.quantity)} ${esc(r.unit)}</td>
                    <td>${r.authorisationChecked ? badge('Person checked', 'ok', 'checkCircle') : badge('Check pending', 'amber', 'clock')}</td>
                    <td><button type="button" class="btn btn-danger-outline btn-sm" data-pw-del="${esc(r.id)}">${icon('trash', 13)}</button></td>
                  </tr>`;
                  })
                  .join('') || `<tr><td colspan="7" style="text-align:center;padding:24px;color:var(--ink-600);">No pathway records saved for this site.</td></tr>`}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  `;

  body.querySelector('#pw-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!validateForm(e.target)) return;
    const fd = new FormData(e.target);
    await saveEntity('pathwayRecords', {
      id: uid('pw'),
      siteId: fd.get('siteId'),
      date: fd.get('date'),
      item: fd.get('item').trim(),
      quantity: Number(fd.get('quantity')),
      unit: fd.get('unit'),
      pathway: fd.get('pathway'),
      authorisationChecked: fd.get('authorisationChecked') === 'on',
      notes: fd.get('notes').trim(),
    }, false);
    toast('Proposed zero-waste pathway saved.', 'ok');
    renderPathwaysTab(body);
  });

  body.querySelectorAll('[data-pw-del]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const ok = await confirmDialog({
        title: 'Delete pathway record?',
        message: 'Remove this record from storage?',
        confirmLabel: 'Delete',
        danger: true,
      });
      if (!ok) return;
      await deleteEntity('pathwayRecords', btn.dataset.pwDel);
      toast('Record removed.', 'ok');
      renderPathwaysTab(body);
    });
  });
}
