import {
  state,
  saveEntity,
  deleteEntity,
  filterBySite,
  getSiteName,
  getPartnerName,
  getVolunteerName,
  suggestPartnerMatches,
  pushNotification,
} from '../state.js';
import { requestRescueMatches } from '../services/api.js';
import { CONFIG } from '../config.js';
import { relDate, uid } from '../services/storage.js';
import {
  esc,
  fmtDate,
  pageHeader,
  renderTabs,
  notice,
  badge,
  rescueStatusBadge,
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
  { id: 'board', num: '#18', label: 'Rescue Task Board' },
  { id: 'emergency', num: '#9', label: 'Emergency Rescue' },
  { id: 'matching', num: '#6', label: 'NGO Matching' },
  { id: 'logistics', num: '#7', label: 'Logistics & Routes' },
  { id: 'exchange', num: '#8', label: 'Ingredient Exchange' },
  { id: 'volunteers', num: '#19', label: 'Volunteers & Drivers' },
];

export function renderRescueHubPage(container, activeTab = 'board') {
  const tab = TABS.some((t) => t.id === activeTab) ? activeTab : 'board';

  container.innerHTML = `
    ${pageHeader({
      breadcrumb: 'Meal Mitra / Rescue Hub',
      title: 'Rescue Hub',
      subtitle: 'Coordinate surplus food requests, transparent NGO matches, simulated route planning, ingredient exchanges, and volunteer profiles with human confirmation.',
      actionsHtml: `
        <button type="button" id="rh-new-req-btn" class="btn btn-primary btn-sm">${icon('plus', 14)} New Rescue Request</button>
        <a href="#/feature/9" class="btn btn-danger btn-sm">${icon('siren', 14)} Emergency Mode</a>
      `,
    })}
    ${renderTabs(TABS, tab, '#/rescue-hub')}
    <div id="rh-tab-body"></div>
  `;

  container.querySelectorAll('[data-tab-href]').forEach((btn) => {
    btn.addEventListener('click', () => navigate(btn.getAttribute('data-tab-href')));
  });
  container.querySelector('#rh-new-req-btn').addEventListener('click', () => openRescueRequestModal(null, () => renderRescueHubPage(container, 'board')));

  const body = container.querySelector('#rh-tab-body');
  switch (tab) {
    case 'board':
      renderTaskBoardTab(body);
      break;
    case 'emergency':
      renderEmergencyTab(body);
      break;
    case 'matching':
      renderMatchingTab(body);
      break;
    case 'logistics':
      renderLogisticsTab(body);
      break;
    case 'exchange':
      renderExchangeTab(body);
      break;
    case 'volunteers':
      renderVolunteersTab(body);
      break;
  }
}

/* ---------- #18 Rescue Task Board & Notifications ---------- */
let boardViewMode = 'board'; // 'board' | 'list'

function renderTaskBoardTab(body) {
  body.innerHTML = `
    <div class="stack">
      <div class="row-wrap">
        <h2 style="font-size:1.25rem;">Rescue Task Board &amp; Notifications</h2>
        ${sourceTag(state.isLive, state.isLive ? 'Live backend' : 'Simulated local workflow')}
        <span class="spacer"></span>
        <div class="row-wrap" style="gap:4px;">
          <button type="button" class="btn btn-sm ${boardViewMode === 'board' ? 'btn-primary' : ''}" id="view-board-btn">Board</button>
          <button type="button" class="btn btn-sm ${boardViewMode === 'list' ? 'btn-primary' : ''}" id="view-list-btn">Table</button>
        </div>
        <button type="button" class="btn btn-sm" id="tb-export-btn">${icon('download', 14)} CSV</button>
      </div>

      ${notice(
        'Human confirmation & simulation notice',
        'Consequential transitions (<strong>Approved</strong>, <strong>Pickup Arranged</strong>, <strong>Collected</strong>, <strong>Recipient Confirmed</strong>, <strong>Cancelled</strong>) require explicit human confirmation. In local demo mode, every transition is labelled as a <strong>simulation</strong> and no external SMS or email is sent.',
        'info'
      )}

      <div class="toolbar">
        <input type="search" id="tb-search" placeholder="Search title, batch ID, partner..." aria-label="Search rescue tasks">
        <select id="tb-status" aria-label="Filter by stage">
          <option value="all">All 9 stages</option>
          ${CONFIG.rescueStages.map((s) => `<option value="${esc(s)}">${esc(s)}</option>`).join('')}
        </select>
        <select id="tb-priority" aria-label="Filter by priority">
          <option value="all">All priorities</option>
          <option value="Urgent">Urgent / Emergency</option>
          <option value="Normal">Normal</option>
        </select>
      </div>

      <div id="tb-host"></div>
    </div>
  `;

  const searchEl = body.querySelector('#tb-search');
  const statusEl = body.querySelector('#tb-status');
  const prioEl = body.querySelector('#tb-priority');
  const host = body.querySelector('#tb-host');
  let lastFiltered = [];

  body.querySelector('#view-board-btn').addEventListener('click', () => {
    boardViewMode = 'board';
    renderTaskBoardTab(body);
  });
  body.querySelector('#view-list-btn').addEventListener('click', () => {
    boardViewMode = 'list';
    renderTaskBoardTab(body);
  });

  function draw() {
    const q = searchEl.value.trim().toLowerCase();
    const st = statusEl.value;
    const pr = prioEl.value;

    const tasks = filterBySite(state.data.rescueTasks).filter((t) => {
      if (st !== 'all' && t.status !== st) return false;
      if (pr === 'Urgent' && !t.isEmergency && t.priority !== 'Urgent') return false;
      if (pr === 'Normal' && (t.isEmergency || t.priority === 'Urgent')) return false;
      if (q && !`${t.title} ${t.batchId} ${t.category} ${getPartnerName(t.partnerId)} ${t.notes}`.toLowerCase().includes(q)) return false;
      return true;
    });
    lastFiltered = tasks;

    if (boardViewMode === 'board') {
      const stagesToRender = st === 'all' ? CONFIG.rescueStages : [st];
      host.innerHTML = `
        <div class="kanban-board" role="region" aria-label="Rescue task stages">
          ${stagesToRender
            .map((stage) => {
              const items = tasks.filter((t) => t.status === stage);
              return `
            <div class="kanban-col">
              <div class="kanban-col-header">
                <span class="kanban-col-title">${esc(stage)}</span>
                <span class="badge badge-neutral">${items.length}</span>
              </div>
              <div class="kanban-col-body">
                ${
                  items
                    .map(
                      (t) => `
                  <article class="task-card${t.isEmergency || t.priority === 'Urgent' ? ' urgent' : ''}">
                    <div class="row-wrap" style="gap:5px;">
                      ${t.isEmergency || t.priority === 'Urgent' ? badge('URGENT', 'red', 'siren') : ''}
                      ${t.batchId ? `<span class="badge badge-neutral">${esc(t.batchId)}</span>` : ''}
                    </div>
                    <div class="task-card-title">${esc(t.title)}</div>
                    <div class="task-card-meta">
                      <span><strong>${esc(t.quantity)} ${esc(t.unit)}</strong> · ${esc(t.category)}</span>
                      <span>${esc(getSiteName(t.siteId))}</span>
                      <span>Partner: ${esc(getPartnerName(t.partnerId))}</span>
                      <span>Window: ${esc(t.pickupWindow || 'TBD')}</span>
                    </div>
                    <div class="task-card-actions">
                      <button type="button" class="btn btn-secondary btn-sm" data-task-manage="${esc(t.id)}">Manage / Transition</button>
                    </div>
                  </article>`
                    )
                    .join('') || `<p class="cell-sub" style="text-align:center;padding:12px 4px;">Empty</p>`
                }
              </div>
            </div>`;
            })
            .join('')}
        </div>
      `;
    } else {
      host.innerHTML = `
        <div class="card">
          <div class="card-body" style="padding:0;">
            <div class="table-wrap" style="border:0;border-radius:0;">
              <table class="table">
                <thead>
                  <tr>
                    <th>Request</th>
                    <th>Site</th>
                    <th>Qty</th>
                    <th>Partner</th>
                    <th>Volunteer</th>
                    <th>Status</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  ${tasks
                    .map(
                      (t) => `
                    <tr>
                      <td>
                        <span class="cell-primary">${t.isEmergency ? '🚨 ' : ''}${esc(t.title)}</span>
                        <span class="cell-sub">${t.batchId ? 'Batch ' + esc(t.batchId) + ' · ' : ''}${esc(t.pickupWindow || '')}</span>
                      </td>
                      <td>${esc(getSiteName(t.siteId))}</td>
                      <td class="tabular">${esc(t.quantity)} ${esc(t.unit)}</td>
                      <td>${esc(getPartnerName(t.partnerId))}</td>
                      <td>${esc(getVolunteerName(t.volunteerId))}</td>
                      <td>${rescueStatusBadge(t.status)}</td>
                      <td>
                        <div class="cell-actions">
                          <button type="button" class="btn btn-sm" data-task-manage="${esc(t.id)}">Manage</button>
                          <button type="button" class="btn btn-danger-outline btn-sm" data-task-del="${esc(t.id)}">${icon('trash', 13)}</button>
                        </div>
                      </td>
                    </tr>`
                    )
                    .join('') || `<tr><td colspan="7" style="text-align:center;padding:24px;color:var(--ink-600);">No rescue requests match your filters.</td></tr>`}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      `;
    }

    host.querySelectorAll('[data-task-manage]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const task = state.data.rescueTasks.find((t) => t.id === btn.dataset.taskManage);
        if (task) openTaskTransitionModal(task, draw);
      });
    });
    host.querySelectorAll('[data-task-del]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const ok = await confirmDialog({
          title: 'Delete rescue request?',
          message: 'Remove this rescue task from local demo storage?',
          confirmLabel: 'Delete',
          danger: true,
        });
        if (!ok) return;
        await deleteEntity('rescueTasks', btn.dataset.taskDel);
        toast('Rescue task removed.', 'ok');
        draw();
      });
    });
  }

  [searchEl, statusEl, prioEl].forEach((el) => el.addEventListener('input', draw));
  body.querySelector('#tb-export-btn').addEventListener('click', () => {
    exportCsv(
      'meal-mitra-rescue-tasks.csv',
      [
        { label: 'ID', key: 'id' },
        { label: 'Title', key: 'title' },
        { label: 'Batch ID', key: 'batchId' },
        { label: 'Site', value: (r) => getSiteName(r.siteId) },
        { label: 'Category', key: 'category' },
        { label: 'Quantity', key: 'quantity' },
        { label: 'Unit', key: 'unit' },
        { label: 'Priority', key: 'priority' },
        { label: 'Status', key: 'status' },
        { label: 'Partner', value: (r) => getPartnerName(r.partnerId) },
        { label: 'Volunteer', value: (r) => getVolunteerName(r.volunteerId) },
        { label: 'Pickup Window', key: 'pickupWindow' },
        { label: 'Confirmed By', key: 'humanConfirmedBy' },
      ],
      lastFiltered
    );
  });

  draw();
}

function openTaskTransitionModal(task, onDone) {
  openModal({
    title: `Manage Rescue Task — ${task.id}`,
    subtitle: `${task.title} · Current stage: ${task.status}`,
    bodyHtml: `
      <form id="task-tr-form" novalidate>
        ${notice('Demo simulation notice', 'Updating status or assigning a partner/volunteer in local demo mode is a <strong>simulation</strong>. No real person or NGO is contacted.', 'amber')}
        <div class="form-grid" style="margin-top:14px;">
          <div class="field full">
            <label for="tr-status">Target Stage <span class="req">*</span></label>
            <select id="tr-status" name="status" required>
              ${CONFIG.rescueStages.map((s) => `<option value="${esc(s)}"${s === task.status ? ' selected' : ''}>${esc(s)}</option>`).join('')}
            </select>
            <span class="help">Consequential stages require human confirmation below.</span>
          </div>
          <div class="field">
            <label for="tr-partner">NGO / Community Partner</label>
            <select id="tr-partner" name="partnerId">
              <option value="">Unassigned</option>
              ${state.data.partners.map((p) => `<option value="${esc(p.id)}"${p.id === task.partnerId ? ' selected' : ''}>${esc(p.name)} (${esc(p.reviewStatus)})</option>`).join('')}
            </select>
          </div>
          <div class="field">
            <label for="tr-vol">Volunteer / Driver (demo)</label>
            <select id="tr-vol" name="volunteerId">
              <option value="">Unassigned</option>
              ${state.data.volunteers.map((v) => `<option value="${esc(v.id)}"${v.id === task.volunteerId ? ' selected' : ''}>${esc(v.name)} (${v.capacityKg} kg)</option>`).join('')}
            </select>
          </div>
          <div class="field full">
            <label for="tr-window">Pickup Window</label>
            <input id="tr-window" name="pickupWindow" value="${esc(task.pickupWindow || '')}">
          </div>
          <div class="field full">
            <label for="tr-by">Human Reviewer Name / Initials</label>
            <input id="tr-by" name="humanConfirmedBy" value="${esc(task.humanConfirmedBy || '')}" placeholder="e.g. Coordinator A (required for consequential stages)">
            <span class="error-msg"></span>
          </div>
          <div class="field full">
            <label class="checkbox-row">
              <input type="checkbox" id="tr-confirm" name="humanConfirm">
              <span><strong>I confirm this transition as a human reviewer</strong> (simulated demo record)</span>
            </label>
          </div>
          <div class="field full">
            <label for="tr-notes">Notes</label>
            <textarea id="tr-notes" name="notes">${esc(task.notes || '')}</textarea>
          </div>
        </div>
        <div class="form-actions">
          <button type="button" class="btn" data-close>Cancel</button>
          <button type="submit" class="btn btn-primary">Update Task (Demo Simulation)</button>
        </div>
      </form>
    `,
    onMount(modalBody, close) {
      modalBody.querySelector('[data-close]').addEventListener('click', close);
      const f = modalBody.querySelector('#task-tr-form');
      f.addEventListener('submit', async (e) => {
        e.preventDefault();
        const fd = new FormData(f);
        const nextStatus = fd.get('status');
        const by = fd.get('humanConfirmedBy').trim();
        const confirmed = fd.get('humanConfirm') === 'on';

        if (CONFIG.consequentialStages.includes(nextStatus) && (!confirmed || !by)) {
          toast(`Please enter your name/initials and check human confirmation to move to "${nextStatus}".`, 'amber');
          f.querySelector('#tr-by').focus();
          return;
        }

        const updatedPayload = {
          ...task,
          status: nextStatus,
          partnerId: fd.get('partnerId'),
          volunteerId: fd.get('volunteerId'),
          pickupWindow: fd.get('pickupWindow').trim(),
          notes: fd.get('notes').trim(),
          humanConfirmedBy: by || task.humanConfirmedBy || '',
        };

        try {
          const res = await saveEntity('rescueTasks', updatedPayload, true, { method: 'PATCH' });
          pushNotification({
            siteId: task.siteId,
            severity: nextStatus === 'Cancelled' ? 'amber' : 'info',
            title: `Task transition: ${task.id} → ${nextStatus}`,
            message: `${res.live ? 'Saved to FastAPI backend' : 'Recorded in local demo mode'}${by ? ` by ${by}` : ''}. No external message sent.`,
            link: '#/feature/18',
          });
          toast(`Task ${task.id} moved to "${nextStatus}".`, 'ok');
          close();
          onDone();
        } catch (err) {
          toast(err.message || 'Backend rejected stage transition.', 'red');
        }
      });
    },
  });
}

function openRescueRequestModal(prefill, onDone) {
  const defaultSite = prefill?.siteId || (state.siteId === 'all' ? state.data.sites[0]?.id || '' : state.siteId);
  openModal({
    title: prefill?.isEmergency ? 'Emergency Food Rescue Request' : 'New Rescue Request',
    bodyHtml: `
      <form id="rr-form" novalidate>
        <div class="form-grid">
          <div class="field full">
            <label for="rr-title">Request Title / Food Description <span class="req">*</span></label>
            <input id="rr-title" name="title" required placeholder="e.g. Unserved lunch trays — Vegetable Pulao">
            <span class="error-msg"></span>
          </div>
          <div class="field">
            <label for="rr-site">Site <span class="req">*</span></label>
            <select id="rr-site" name="siteId" required>${siteOptionsHtml(state.data.sites, defaultSite)}</select>
          </div>
          <div class="field">
            <label for="rr-cat">Food Category <span class="req">*</span></label>
            <select id="rr-cat" name="category" required>
              ${CONFIG.foodCategories.map((c) => `<option>${esc(c)}</option>`).join('')}
            </select>
          </div>
          <div class="field">
            <label for="rr-qty">Quantity <span class="req">*</span></label>
            <input type="number" id="rr-qty" name="quantity" min="0.5" step="0.5" required value="10">
            <span class="error-msg"></span>
          </div>
          <div class="field">
            <label for="rr-unit">Unit</label>
            <select id="rr-unit" name="unit">
              ${CONFIG.units.map((u) => `<option>${esc(u)}</option>`).join('')}
            </select>
          </div>
          <div class="field">
            <label for="rr-batch">Linked Batch ID (optional)</label>
            <select id="rr-batch" name="batchId">
              <option value="">None</option>
              ${state.data.batches.map((b) => `<option value="${esc(b.id)}">${esc(b.id)} — ${esc(b.dish)}</option>`).join('')}
            </select>
          </div>
          <div class="field">
            <label for="rr-win">Pickup Window <span class="req">*</span></label>
            <input id="rr-win" name="pickupWindow" required placeholder="e.g. Today 18:00 – 19:30" value="Today (confirm time)">
            <span class="error-msg"></span>
          </div>
          <div class="field full">
            <label for="rr-notes">Storage &amp; Handover Notes</label>
            <textarea id="rr-notes" name="notes" placeholder="Container count, prep time, allergen notes..."></textarea>
          </div>
        </div>
        <div class="form-actions">
          <button type="button" class="btn" data-close>Cancel</button>
          <button type="submit" class="btn btn-primary">Create as "Needs Human Review"</button>
        </div>
      </form>
    `,
    onMount(modalBody, close) {
      modalBody.querySelector('[data-close]').addEventListener('click', close);
      const f = modalBody.querySelector('#rr-form');
      f.addEventListener('submit', async (e) => {
        e.preventDefault();
        if (!validateForm(f)) return;
        const fd = new FormData(f);
        const id = uid('rsc');
        const res = await saveEntity('rescueTasks', {
          id,
          siteId: fd.get('siteId'),
          batchId: fd.get('batchId'),
          title: fd.get('title').trim(),
          category: fd.get('category'),
          quantity: Number(fd.get('quantity')),
          unit: fd.get('unit'),
          status: 'Needs Human Review',
          priority: prefill?.isEmergency ? 'Urgent' : 'Normal',
          isEmergency: Boolean(prefill?.isEmergency),
          partnerId: '',
          volunteerId: '',
          pickupWindow: fd.get('pickupWindow').trim(),
          notes: fd.get('notes').trim(),
          createdAt: new Date().toISOString(),
          humanConfirmedBy: '',
        }, false);
        toast(`Request ${res.item.id} created under "Needs Human Review".`, 'ok');
        close();
        if (onDone) onDone();
      });
    },
  });
}

/* ---------- #9 Emergency Food Rescue Mode ---------- */
function renderEmergencyTab(body) {
  const defaultSite = state.siteId === 'all' ? state.data.sites[0]?.id || '' : state.siteId;
  const urgent = filterBySite(state.data.rescueTasks).filter((t) => t.isEmergency || t.priority === 'Urgent');

  body.innerHTML = `
    <div class="stack">
      <div class="row-wrap">
        <h2 style="font-size:1.25rem;">Emergency Food Rescue Mode</h2>
        ${badge('High-priority human review queue', 'red', 'siren')}
      </div>

      ${notice(
        'Important safety boundary',
        'Submitting an urgent request places it immediately at the top of the Rescue Task Board with status <strong>Needs Human Review</strong>. It does <strong>not</strong> notify real NGOs or certify the food as safe for distribution.',
        'red'
      )}

      <div class="grid grid-asym">
        <section class="card" style="border-top:4px solid #E66F5D;">
          <div class="card-header">
            <div>
              <h3 class="card-title">Report Urgent Surplus Now</h3>
              <p class="card-subtitle">For unexpected event leftovers, sudden attendance drops, or short holding windows.</p>
            </div>
          </div>
          <div class="card-body">
            <form id="emg-form" novalidate>
              <div class="form-grid">
                <div class="field full">
                  <label for="emg-title">Urgent Surplus Description <span class="req">*</span></label>
                  <input id="emg-title" name="title" required placeholder="e.g. Conference dinner — 35 untouched meal boxes">
                  <span class="error-msg"></span>
                </div>
                <div class="field">
                  <label for="emg-site">Site / Pickup Location <span class="req">*</span></label>
                  <select id="emg-site" name="siteId" required>${siteOptionsHtml(state.data.sites, defaultSite)}</select>
                </div>
                <div class="field">
                  <label for="emg-cat">Food Category <span class="req">*</span></label>
                  <select id="emg-cat" name="category" required>
                    ${CONFIG.foodCategories.map((c) => `<option>${esc(c)}</option>`).join('')}
                  </select>
                </div>
                <div class="field">
                  <label for="emg-qty">Estimated Quantity <span class="req">*</span></label>
                  <input type="number" id="emg-qty" name="quantity" min="1" step="0.5" required value="15">
                  <span class="error-msg"></span>
                </div>
                <div class="field">
                  <label for="emg-unit">Unit</label>
                  <select id="emg-unit" name="unit">
                    ${CONFIG.units.map((u) => `<option>${esc(u)}</option>`).join('')}
                  </select>
                </div>
                <div class="field full">
                  <label for="emg-deadline">Urgent Collection Deadline <span class="req">*</span></label>
                  <input id="emg-deadline" name="pickupWindow" required placeholder="e.g. Today before 20:30">
                  <span class="error-msg"></span>
                </div>
                <div class="field full">
                  <label for="emg-notes">Holding Time, Storage &amp; Contact Notes <span class="req">*</span></label>
                  <textarea id="emg-notes" name="notes" required placeholder="When cooked, how stored, allergen note, gate contact..."></textarea>
                  <span class="error-msg"></span>
                </div>
              </div>
              <div class="form-actions">
                <button type="submit" class="btn btn-danger">${icon('siren', 15)} Submit Urgent Request (Needs Review)</button>
              </div>
            </form>
          </div>
        </section>

        <section class="card">
          <div class="card-header">
            <h3 class="card-title">Active Urgent Requests (${urgent.length})</h3>
          </div>
          <div class="card-body">
            <div class="stack" style="gap:10px;">
              ${urgent
                .map(
                  (u) => `
                <div class="task-card urgent">
                  <div class="row-wrap">
                    <strong style="font-size:0.88rem;">${esc(u.title)}</strong>
                    <span class="spacer"></span>
                    ${rescueStatusBadge(u.status)}
                  </div>
                  <div class="task-card-meta">
                    <span>${esc(u.quantity)} ${esc(u.unit)} · ${esc(getSiteName(u.siteId))}</span>
                    <span>Deadline: ${esc(u.pickupWindow)}</span>
                    <span>${esc(u.notes)}</span>
                  </div>
                  <div class="task-card-actions">
                    <a href="#/feature/18" class="btn btn-sm">Track on Board</a>
                    <a href="#/feature/6" class="btn btn-secondary btn-sm">View Matches</a>
                  </div>
                </div>`
                )
                .join('') || `<p class="cell-sub">No urgent requests active for this site.</p>`}
            </div>
          </div>
        </section>
      </div>
    </div>
  `;

  body.querySelector('#emg-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!validateForm(e.target)) return;
    const fd = new FormData(e.target);
    const id = uid('emg');
    const siteId = fd.get('siteId');
    const title = fd.get('title').trim();
    const res = await saveEntity('rescueTasks', {
      id,
      siteId,
      batchId: '',
      title,
      category: fd.get('category'),
      quantity: Number(fd.get('quantity')),
      unit: fd.get('unit'),
      status: 'Needs Human Review',
      priority: 'Urgent',
      isEmergency: true,
      partnerId: '',
      volunteerId: '',
      pickupWindow: fd.get('pickupWindow').trim(),
      notes: fd.get('notes').trim(),
      createdAt: new Date().toISOString(),
      humanConfirmedBy: '',
    }, false);
    pushNotification({
      siteId,
      severity: 'red',
      title: `URGENT rescue request: ${title}`,
      message: `ID ${res.item.id} requires immediate human review before dispatch.`,
      link: '#/feature/18',
    });
    toast(`Urgent request ${res.item.id} posted for human review.`, 'amber');
    renderEmergencyTab(body);
  });
}

/* ---------- #6 NGO Demand Prediction & Matching ---------- */
function renderMatchingTab(body) {
  const openTasks = filterBySite(state.data.rescueTasks).filter((t) => !['Cancelled', 'Recipient Confirmed', 'Collected'].includes(t.status));

  body.innerHTML = `
    <div class="stack">
      <div class="row-wrap">
        <h2 style="font-size:1.25rem;">NGO Demand Prediction &amp; Matching</h2>
        ${sourceTag(state.isLive, state.isLive ? 'Live FastAPI matching' : 'Transparent demo match rules')}
      </div>

      ${notice(
        'Why each match is suggested — human confirmation required',
        'Scores below combine three transparent rules: <strong>food category fit (45 pts)</strong>, <strong>declared partner capacity (30 pts)</strong>, and <strong>neighbourhood proximity (20 pts)</strong> + profile review note (5 pts). Allocation is never automatic; a person must confirm.',
        'info'
      )}

      <div class="card">
        <div class="card-body">
          <div class="field" style="max-width:460px;">
            <label for="match-req-select">Select Rescue Request to Match</label>
            <select id="match-req-select">
              ${openTasks.map((t) => `<option value="${esc(t.id)}">${esc(t.title)} (${esc(t.quantity)} ${esc(t.unit)} · ${esc(t.category)})</option>`).join('')}
            </select>
          </div>
        </div>
      </div>

      <div id="match-results" class="grid grid-3"></div>
    </div>
  `;

  const sel = body.querySelector('#match-req-select');
  const resEl = body.querySelector('#match-results');

  async function draw() {
    const req = openTasks.find((t) => t.id === sel.value);
    if (!req) {
      resEl.innerHTML = `<div class="card" style="grid-column:1/-1;"><div class="empty-state"><p>No open rescue requests available for matching.</p></div></div>`;
      return;
    }

    let suggestions = suggestPartnerMatches(req);
    if (state.isLive) {
      const apiMatches = await requestRescueMatches({
        rescueRequestId: req.id,
        siteId: req.siteId,
        category: req.category,
        quantity: req.quantity,
        unit: req.unit,
        pickupWindow: req.pickupWindow,
      });
      if (apiMatches.live && Array.isArray(apiMatches.data?.suggestions)) {
        suggestions = apiMatches.data.suggestions
          .map((s) => {
            const partner = state.data.partners.find((p) => p.id === s.partnerId);
            if (!partner) return null;
            return {
              partner,
              score: Math.min(100, Math.round(Number(s.score) || 0)),
              reasons: s.reasons || [],
              catMatch: (partner.categories || []).includes(req.category),
            };
          })
          .filter(Boolean);
      }
    }
    resEl.innerHTML = suggestions
      .map(
        ({ partner, score, reasons, catMatch }) => `
      <article class="card">
        <div class="card-header">
          <div>
            <h3 class="card-title">${esc(partner.name)}</h3>
            <p class="card-subtitle">${esc(partner.area)} · ${esc(partner.hours)}</p>
          </div>
          ${badge(`${score}/100 fit`, score >= 75 ? 'ok' : score >= 50 ? 'amber' : 'neutral', score >= 75 ? 'checkCircle' : 'info')}
        </div>
        <div class="card-body stack" style="gap:8px;">
          <p style="font-size:0.8rem;color:var(--ink-600);"><strong>Why suggested:</strong></p>
          <ul class="check-list">
            ${reasons.map((r) => `<li>${icon(catMatch ? 'check' : 'info', 14)}<span>${esc(r)}</span></li>`).join('')}
          </ul>
          <p class="cell-sub">${esc(partner.contact)}</p>
        </div>
        <div class="card-footer">
          <span class="cell-sub" style="margin:0;">Human check required</span>
          <button type="button" class="btn btn-primary btn-sm" data-confirm-match="${esc(partner.id)}">Propose Match (Demo)</button>
        </div>
      </article>`
      )
      .join('');

    resEl.querySelectorAll('[data-confirm-match]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const partner = state.data.partners.find((p) => p.id === btn.dataset.confirmMatch);
        if (!partner) return;
        const ok = await confirmDialog({
          title: 'Confirm Proposed Match?',
          message: `Associate "${partner.name}" with rescue request "${req.title}" and set stage to "Match Proposed"?`,
          confirmLabel: 'Confirm (Demo Simulation)',
          note: 'No external partner notification is sent in local demo mode. A human reviewer must still approve pickup.',
        });
        if (!ok) return;
        const nextStatus = ['Draft', 'Posted', 'Needs Human Review'].includes(req.status)
          ? 'Match Proposed'
          : req.status;
        await saveEntity('rescueTasks', { ...req, partnerId: partner.id, status: nextStatus }, true, { method: 'PATCH' });
        toast(`Match proposed with ${partner.name}.`, 'ok');
        draw();
      });
    });
  }

  sel.addEventListener('change', draw);
  draw();
}

/* ---------- #7 Intelligent Rescue Logistics Coordinator ---------- */
function renderLogisticsTab(body) {
  const tasks = filterBySite(state.data.rescueTasks).filter((t) => !['Cancelled', 'Recipient Confirmed'].includes(t.status));

  body.innerHTML = `
    <div class="stack">
      <div class="row-wrap">
        <h2 style="font-size:1.25rem;">Intelligent Rescue Logistics Coordinator</h2>
        ${badge('SIMULATED ROUTES — No live maps API', 'amber', 'mapPin')}
      </div>

      ${notice(
        'Simulated route information only',
        'No live mapping, GPS, or traffic API is connected. Estimated distances and travel durations below are <strong>illustrative demo placeholders</strong> for workflow planning.',
        'amber'
      )}

      <div class="grid grid-2">
        ${tasks
          .map((t, idx) => {
            const partner = state.data.partners.find((p) => p.id === t.partnerId);
            const vol = state.data.volunteers.find((v) => v.id === t.volunteerId);
            const simKm = 3.2 + (idx % 4) * 2.1;
            const simMins = Math.round(simKm * 4.5);
            return `
          <article class="card">
            <div class="card-header">
              <div>
                <h3 class="card-title">${esc(t.title)}</h3>
                <p class="card-subtitle">Window: ${esc(t.pickupWindow || 'TBD')} · ${esc(t.quantity)} ${esc(t.unit)}</p>
              </div>
              ${rescueStatusBadge(t.status)}
            </div>
            <div class="card-body">
              <div class="route-card">
                <div class="row-wrap" style="justify-content:space-between;">
                  <strong style="font-size:0.82rem;">Simulated Pickup Route</strong>
                  <span class="badge badge-amber">Estimated ~${simKm.toFixed(1)} km · ~${simMins} min (simulated)</span>
                </div>
                <div class="route-steps">
                  <div class="route-step">
                    <span class="route-dot"></span>
                    <div><strong>Pickup:</strong> ${esc(getSiteName(t.siteId))}</div>
                  </div>
                  <div class="route-step">
                    <span class="route-dot" style="background:var(--info-text);"></span>
                    <div><strong>Drop-off:</strong> ${partner ? esc(partner.name) + ' (' + esc(partner.area) + ')' : 'Partner not yet confirmed'}</div>
                  </div>
                </div>
                <p class="cell-sub" style="margin:0;"><strong>Volunteer/Driver:</strong> ${vol ? esc(vol.name) + ' · ' + esc(vol.vehicle) + ' (cap. ' + vol.capacityKg + ' kg)' : 'Unassigned — assign below or in Volunteer &amp; Driver Management'}</p>
              </div>
            </div>
            <div class="card-footer">
              <span class="cell-sub" style="margin:0;">Simulated — driver NOT contacted</span>
              <button type="button" class="btn btn-sm btn-secondary" data-log-assign="${esc(t.id)}">${icon('users', 13)} Assign Driver (Demo)</button>
            </div>
          </article>`;
          })
          .join('') || `<div class="card" style="grid-column:1/-1;"><div class="empty-state"><p>No active pickup tasks for this site.</p></div></div>`}
      </div>
    </div>
  `;

  body.querySelectorAll('[data-log-assign]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const task = state.data.rescueTasks.find((t) => t.id === btn.dataset.logAssign);
      if (task) openTaskTransitionModal(task, () => renderLogisticsTab(body));
    });
  });
}

/* ---------- #8 Smart Ingredient Exchange Network ---------- */
function renderExchangeTab(body) {
  const listings = filterBySite(state.data.exchanges);

  body.innerHTML = `
    <div class="stack">
      <div class="row-wrap">
        <h2 style="font-size:1.25rem;">Smart Ingredient Exchange Network</h2>
        ${sourceTag(false, 'Local demo listings')}
        <span class="spacer"></span>
        <button type="button" id="exc-add-btn" class="btn btn-primary btn-sm">${icon('plus', 14)} Post Exchange Listing</button>
      </div>

      ${notice(
        'Human eligibility check required',
        'Before transferring surplus ingredients between kitchens, staff on both sides must inspect packaging, storage conditions, and expiry/quality notes and confirm exchange details directly.',
        'info'
      )}

      <div class="grid grid-2">
        ${listings
          .map(
            (ex) => `
          <article class="card">
            <div class="card-header">
              <div>
                <h3 class="card-title">${esc(ex.item)}</h3>
                <p class="card-subtitle">${esc(getSiteName(ex.siteId))} · ${esc(ex.category)}</p>
              </div>
              ${badge(ex.status, ex.status.includes('Confirmed') ? 'ok' : 'amber', ex.status.includes('Confirmed') ? 'checkCircle' : 'exchange')}
            </div>
            <div class="card-body stack" style="gap:6px;">
              <p style="font-size:0.86rem;"><strong>Available:</strong> ${esc(ex.quantity)} ${esc(ex.unit)} · until ${fmtDate(ex.availableUntil)}</p>
              <p style="font-size:0.84rem;color:var(--ink-700);"><strong>Storage:</strong> ${esc(ex.storage)}</p>
              <p style="font-size:0.84rem;color:var(--ink-700);"><strong>Quality check notes:</strong> ${esc(ex.qualityNotes)}</p>
            </div>
            <div class="card-footer">
              <button type="button" class="btn btn-secondary btn-sm" data-exc-confirm="${esc(ex.id)}">Confirm Exchange (Demo)</button>
              <button type="button" class="btn btn-danger-outline btn-sm" data-exc-del="${esc(ex.id)}">${icon('trash', 13)}</button>
            </div>
          </article>`
          )
          .join('') || `<div class="card" style="grid-column:1/-1;"><div class="empty-state"><p>No ingredient exchange listings posted yet.</p></div></div>`}
      </div>
    </div>
  `;

  body.querySelector('#exc-add-btn').addEventListener('click', () => {
    const defaultSite = state.siteId === 'all' ? state.data.sites[0]?.id || '' : state.siteId;
    openModal({
      title: 'Post Ingredient Exchange Listing',
      bodyHtml: `
        <form id="exc-form" novalidate>
          <div class="form-grid">
            <div class="field full">
              <label for="ex-item">Ingredient <span class="req">*</span></label>
              <input id="ex-item" name="item" required placeholder="e.g. Unopened rice sacks, surplus onions">
              <span class="error-msg"></span>
            </div>
            <div class="field">
              <label for="ex-site">Offering Site <span class="req">*</span></label>
              <select id="ex-site" name="siteId" required>${siteOptionsHtml(state.data.sites, defaultSite)}</select>
            </div>
            <div class="field">
              <label for="ex-cat">Category</label>
              <select id="ex-cat" name="category">
                ${CONFIG.foodCategories.map((c) => `<option>${esc(c)}</option>`).join('')}
              </select>
            </div>
            <div class="field">
              <label for="ex-qty">Quantity <span class="req">*</span></label>
              <input type="number" id="ex-qty" name="quantity" min="0.5" step="0.5" value="5" required>
              <span class="error-msg"></span>
            </div>
            <div class="field">
              <label for="ex-unit">Unit</label>
              <select id="ex-unit" name="unit">${CONFIG.units.map((u) => `<option>${esc(u)}</option>`).join('')}</select>
            </div>
            <div class="field full">
              <label for="ex-until">Available Until <span class="req">*</span></label>
              <input type="date" id="ex-until" name="availableUntil" value="${relDate(2)}" required>
            </div>
            <div class="field full">
              <label for="ex-stor">Storage Details <span class="req">*</span></label>
              <input id="ex-stor" name="storage" required placeholder="Sealed bag, dry store, chilled...">
              <span class="error-msg"></span>
            </div>
            <div class="field full">
              <label for="ex-qual">Quality-check Notes <span class="req">*</span></label>
              <textarea id="ex-qual" name="qualityNotes" required placeholder="What recipient kitchen must check before accepting..."></textarea>
              <span class="error-msg"></span>
            </div>
          </div>
          <div class="form-actions">
            <button type="button" class="btn" data-close>Cancel</button>
            <button type="submit" class="btn btn-primary">Post Listing</button>
          </div>
        </form>
      `,
      onMount(modalBody, close) {
        modalBody.querySelector('[data-close]').addEventListener('click', close);
        const f = modalBody.querySelector('#exc-form');
        f.addEventListener('submit', async (e) => {
          e.preventDefault();
          if (!validateForm(f)) return;
          const fd = new FormData(f);
          await saveEntity('exchanges', {
            id: uid('exc'),
            siteId: fd.get('siteId'),
            item: fd.get('item').trim(),
            category: fd.get('category'),
            quantity: Number(fd.get('quantity')),
            unit: fd.get('unit'),
            availableUntil: fd.get('availableUntil'),
            storage: fd.get('storage').trim(),
            qualityNotes: fd.get('qualityNotes').trim(),
            status: 'Available (Human check required)',
          }, false);
          toast('Exchange listing posted.', 'ok');
          close();
          renderExchangeTab(body);
        });
      },
    });
  });

  body.querySelectorAll('[data-exc-confirm]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const ex = state.data.exchanges.find((x) => x.id === btn.dataset.excConfirm);
      if (!ex) return;
      const ok = await confirmDialog({
        title: 'Confirm Exchange Eligibility?',
        message: `Confirm that human staff have checked quality, storage, and transfer details for "${ex.item}"?`,
        confirmLabel: 'Confirm',
        note: 'Records human check on the exchange listing.',
      });
      if (!ok) return;
      await saveEntity('exchanges', { ...ex, status: 'Exchange Confirmed (Human Checked)' }, true, { method: 'PATCH' });
      toast('Exchange confirmed.', 'ok');
      renderExchangeTab(body);
    });
  });

  body.querySelectorAll('[data-exc-del]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const ok = await confirmDialog({
        title: 'Delete listing?',
        message: 'Remove this ingredient exchange listing?',
        confirmLabel: 'Delete',
        danger: true,
      });
      if (!ok) return;
      await deleteEntity('exchanges', btn.dataset.excDel);
      toast('Listing removed.', 'ok');
      renderExchangeTab(body);
    });
  });
}

/* ---------- #19 Volunteer & Driver Management ---------- */
function renderVolunteersTab(body) {
  const vols = state.data.volunteers;

  body.innerHTML = `
    <div class="stack">
      <div class="row-wrap">
        <h2 style="font-size:1.25rem;">Volunteer &amp; Driver Management</h2>
        ${sourceTag(false, 'Demo profiles — no live SMS/dispatch')}
        <span class="spacer"></span>
        <button type="button" id="vol-add-btn" class="btn btn-primary btn-sm">${icon('plus', 14)} Add Volunteer / Driver</button>
      </div>

      ${notice(
        'No real person is contacted',
        'Assigning a volunteer or driver here updates only your local browser demo records. Do <strong>not</strong> assume someone has been notified unless a real notification service is integrated.',
        'amber'
      )}

      <div class="card">
        <div class="card-body" style="padding:0;">
          <div class="table-wrap" style="border:0;border-radius:0;">
            <table class="table">
              <thead>
                <tr>
                  <th>Name &amp; Contact</th>
                  <th>Area</th>
                  <th>Vehicle / Mode</th>
                  <th>Declared Capacity</th>
                  <th>Availability</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                ${vols
                  .map(
                    (v) => `
                  <tr>
                    <td><span class="cell-primary">${esc(v.name)}</span><span class="cell-sub">${esc(v.phone)}</span></td>
                    <td>${esc(v.area)}</td>
                    <td>${esc(v.vehicle)}</td>
                    <td class="tabular">${esc(v.capacityKg)} kg</td>
                    <td>${esc(v.availability)}</td>
                    <td>${badge(v.status, v.status.includes('Available') ? 'ok' : 'amber', 'users')}</td>
                    <td>
                      <div class="cell-actions">
                        <button type="button" class="btn btn-sm" data-vol-edit="${esc(v.id)}">${icon('edit', 13)} Edit</button>
                        <button type="button" class="btn btn-danger-outline btn-sm" data-vol-del="${esc(v.id)}">${icon('trash', 13)}</button>
                      </div>
                    </td>
                  </tr>`
                  )
                  .join('') || `<tr><td colspan="7" style="text-align:center;padding:24px;color:var(--ink-600);">No volunteers registered.</td></tr>`}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  `;

  body.querySelector('#vol-add-btn').addEventListener('click', () => openVolunteerModal(null, () => renderVolunteersTab(body)));
  body.querySelectorAll('[data-vol-edit]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const rec = state.data.volunteers.find((v) => v.id === btn.dataset.volEdit);
      if (rec) openVolunteerModal(rec, () => renderVolunteersTab(body));
    });
  });
  body.querySelectorAll('[data-vol-del]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const ok = await confirmDialog({
        title: 'Remove volunteer profile?',
        message: 'Delete this volunteer/driver profile from local demo storage?',
        confirmLabel: 'Delete',
        danger: true,
      });
      if (!ok) return;
      await deleteEntity('volunteers', btn.dataset.volDel);
      toast('Volunteer profile removed.', 'ok');
      renderVolunteersTab(body);
    });
  });
}

function openVolunteerModal(existing, onDone) {
  const isEdit = Boolean(existing);
  const rec = existing || {
    name: '',
    phone: '',
    area: '',
    vehicle: 'Compact Hatchback',
    capacityKg: 25,
    availability: 'Weekdays 16:00–20:00',
    status: 'Available (demo)',
  };

  openModal({
    title: isEdit ? 'Edit Volunteer / Driver' : 'Add Volunteer / Driver',
    bodyHtml: `
      <form id="vol-form" novalidate>
        <div class="form-grid">
          <div class="field">
            <label for="vf-name">Full Name <span class="req">*</span></label>
            <input id="vf-name" name="name" value="${esc(rec.name)}" required>
            <span class="error-msg"></span>
          </div>
          <div class="field">
            <label for="vf-phone">Phone / Contact (sample placeholder) <span class="req">*</span></label>
            <input id="vf-phone" name="phone" value="${esc(rec.phone)}" required>
            <span class="error-msg"></span>
          </div>
          <div class="field">
            <label for="vf-area">Service Area <span class="req">*</span></label>
            <input id="vf-area" name="area" value="${esc(rec.area)}" required>
            <span class="error-msg"></span>
          </div>
          <div class="field">
            <label for="vf-veh">Vehicle / Transport Mode</label>
            <input id="vf-veh" name="vehicle" value="${esc(rec.vehicle)}">
          </div>
          <div class="field">
            <label for="vf-cap">Declared Pickup Capacity (kg) <span class="req">*</span></label>
            <input type="number" id="vf-cap" name="capacityKg" min="1" max="2000" value="${esc(rec.capacityKg)}" required>
            <span class="error-msg"></span>
          </div>
          <div class="field">
            <label for="vf-status">Status</label>
            <select id="vf-status" name="status">
              ${['Available (demo)', 'On Demo Task', 'Unavailable'].map((s) => `<option${s === rec.status ? ' selected' : ''}>${s}</option>`).join('')}
            </select>
          </div>
          <div class="field full">
            <label for="vf-avail">Availability Window</label>
            <input id="vf-avail" name="availability" value="${esc(rec.availability)}">
          </div>
        </div>
        <div class="form-actions">
          <button type="button" class="btn" data-close>Cancel</button>
          <button type="submit" class="btn btn-primary">${isEdit ? 'Save changes' : 'Add volunteer'}</button>
        </div>
      </form>
    `,
    onMount(modalBody, close) {
      modalBody.querySelector('[data-close]').addEventListener('click', close);
      const f = modalBody.querySelector('#vol-form');
      f.addEventListener('submit', async (e) => {
        e.preventDefault();
        if (!validateForm(f)) return;
        const fd = new FormData(f);
        const payload = {
          id: isEdit ? existing.id : uid('vol'),
          name: fd.get('name').trim(),
          phone: fd.get('phone').trim(),
          area: fd.get('area').trim(),
          vehicle: fd.get('vehicle').trim(),
          capacityKg: Number(fd.get('capacityKg')),
          availability: fd.get('availability').trim(),
          status: fd.get('status'),
        };
        await saveEntity('volunteers', payload, isEdit);
        toast('Volunteer profile saved.', 'ok');
        close();
        onDone();
      });
    },
  });
}
