import {
  state,
  deleteEntity,
  filterBySite,
  getExpiryStatus,
  evaluateBatchFlags,
  getSiteName,
} from '../state.js';
import { CONFIG } from '../config.js';
import {
  esc,
  fmtDate,
  pageHeader,
  notice,
  sourceTag,
  rescueStatusBadge,
  expiryBadge,
  badge,
  confirmDialog,
  toast,
} from '../components/ui.js';
import { icon } from '../components/icons.js';
import { renderChart } from '../components/charts.js';
import { featureHref } from '../router.js';
import { t } from '../i18n/index.js';
import { openInventoryModal } from './wasteInventory.js';

export function renderOverviewPage(container) {
  const isLive = state.isLive;
  const isRestaurantOwner = state.role === 'kitchen';
  const inventory = filterBySite(state.data.inventory);
  const wasteLogs = filterBySite(state.data.wasteLogs);
  const batches = filterBySite(state.data.batches);
  const rescueTasks = filterBySite(state.data.rescueTasks);
  const incidents = filterBySite(state.data.incidents).filter((i) => i.status !== 'Resolved');
  const events = filterBySite(state.data.events);

  const expiryStats = { expired: 0, today: 0, soon: 0, inDate: 0 };
  inventory.forEach((item) => {
    const st = getExpiryStatus(item.expiryDate).code;
    if (st in expiryStats) expiryStats[st] += 1;
  });

  const nearExpiryCount = expiryStats.today + expiryStats.soon;
  const nearExpiryItems = inventory
    .map((item) => ({ item, st: getExpiryStatus(item.expiryDate) }))
    .filter((x) => ['expired', 'today', 'soon'].includes(x.st.code))
    .sort((a, b) => (a.st.daysDiff ?? 999) - (b.st.daysDiff ?? 999));

  const recentItems = [...inventory].slice(0, 6);
  const flaggedBatches = batches.filter((b) => evaluateBatchFlags(b).flagCount > 0);
  const urgentTasks = rescueTasks.filter(
    (r) => (r.isEmergency || r.priority === 'Urgent') && r.status !== 'Cancelled' && r.status !== 'Recipient Confirmed'
  );
  const activeRescues = rescueTasks.filter((r) => !['Cancelled', 'Recipient Confirmed'].includes(r.status));
  const totalWasteLogged = wasteLogs.reduce((sum, w) => sum + (Number(w.quantity) || 0), 0);
  const currentRole = CONFIG.roles.find((r) => r.id === state.role) || CONFIG.roles[0];
  const siteLabel = state.siteId === 'all' ? 'All sites' : getSiteName(state.siteId);

  container.innerHTML = `
    <div class="overview-hero">
    ${pageHeader({
      breadcrumb: `Meal Mitra / ${siteLabel} / ${t(currentRole.labelKey)}`,
      title: isRestaurantOwner ? 'Restaurant Owner Dashboard' : 'Overview Dashboard',
      subtitle: isRestaurantOwner
        ? 'Track your restaurant stock, spot near-expiry items early, log waste, and share surplus safely.'
        : 'Food Reduction and Expiry System Management — calm, transparent monitoring across prevention, surplus rescue, and human-reviewed safety records.',
      actionsHtml: `
        ${isRestaurantOwner ? `<button type="button" id="ov-add-item-btn" class="btn btn-lime">${icon('plus', 15)} Add Food Item</button>` : ''}
        <a href="${featureHref(14)}" class="btn ${isRestaurantOwner ? 'btn-secondary' : 'btn-lime'}">${icon('plus', 15)} Log Waste</a>
        <a href="${featureHref(9)}" class="btn btn-danger">${icon('siren', 15)} Emergency Rescue</a>
      `,
    })}
    </div>

    ${
      isLive
        ? ''
        : notice(
            'Local Browser Storage Mode',
            'FastAPI backend is not connected. Records you add are saved in your browser (localStorage).',
            'amber'
          )
    }

    ${
      isRestaurantOwner
        ? `
      <!-- Restaurant Owner: Stock & Near-Expiry Summary Cards -->
      <div class="grid grid-4" style="margin-top:16px;">
        <div class="kpi-card accent-forest">
          <div class="kpi-top">
            <span>Total Food Items</span>
            <span class="kpi-icon">${icon('package', 17)}</span>
          </div>
          <div class="kpi-value">${inventory.length}</div>
          <div class="kpi-note"><span>Items currently tracked in stock</span></div>
          <a href="${featureHref(13)}" class="cell-sub" style="font-weight:700;color:var(--forest-800);">Manage Inventory &rarr;</a>
        </div>

        <div class="kpi-card accent-info">
          <div class="kpi-top">
            <span>Fresh Items</span>
            <span class="kpi-icon">${icon('checkCircle', 17)}</span>
          </div>
          <div class="kpi-value">${expiryStats.inDate}</div>
          <div class="kpi-note"><span>More than 3 days remaining</span></div>
          <a href="${featureHref(13)}" class="cell-sub" style="font-weight:700;color:var(--forest-800);">View Stock &rarr;</a>
        </div>

        <div class="kpi-card accent-amber">
          <div class="kpi-top">
            <span>Expiring Soon</span>
            <span class="kpi-icon">${icon('clock', 17)}</span>
          </div>
          <div class="kpi-value">${nearExpiryCount}</div>
          <div class="kpi-note"><span>${expiryStats.today} today · ${expiryStats.soon} within 3 days</span></div>
          <a href="${featureHref(13)}" class="cell-sub" style="font-weight:700;color:var(--forest-800);">Use First (FIFO) &rarr;</a>
        </div>

        <div class="kpi-card accent-red">
          <div class="kpi-top">
            <span>Expired Items</span>
            <span class="kpi-icon">${icon('alert', 17)}</span>
          </div>
          <div class="kpi-value">${expiryStats.expired}</div>
          <div class="kpi-note"><span>Check disposal or composting</span></div>
          <a href="${featureHref(10)}" class="cell-sub" style="font-weight:700;color:var(--forest-800);">Zero-Waste Pathways &rarr;</a>
        </div>
      </div>

      <!-- Restaurant Owner: Expiry Watch & Inventory Breakdown -->
      <div class="grid grid-asym" style="margin-top:18px;">
        <section class="card">
          <div class="card-header">
            <div>
              <h2 class="card-title">Expiry Watch — Near Expiry &amp; Expired</h2>
              <p class="card-subtitle">Restaurant owner alerts for items expiring within 3 days or past expiry.</p>
            </div>
            <div class="row-wrap" style="gap:8px;">
              ${nearExpiryItems.length ? badge(`${nearExpiryItems.length} item(s) need attention`, 'amber', 'clock') : badge('All items fresh', 'ok', 'checkCircle')}
              <a href="${featureHref(13)}" class="btn btn-sm">View all</a>
            </div>
          </div>
          <div class="card-body" style="padding:14px 18px;">
            <div class="stack" style="gap:9px;">
              ${
                nearExpiryItems
                  .slice(0, 6)
                  .map(
                    ({ item, st }) => `
                  <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;padding:10px 12px;border:1px solid var(--border);border-radius:var(--radius-md);background:var(--bg-subtle);">
                    <div style="min-width:0;">
                      <strong style="font-size:0.9rem;display:block;">${esc(item.item)}</strong>
                      <span class="cell-sub" style="margin:2px 0 0;">
                        <strong>${esc(st.countdownText)}</strong> · ${esc(item.quantity)} ${esc(item.unit)} · ${esc(item.category)}${item.storageNotes ? ` · ${esc(item.storageNotes)}` : ''}
                      </span>
                    </div>
                    ${expiryBadge(st)}
                  </div>`
                  )
                  .join('') ||
                `<div class="empty-state" style="padding:22px 12px;">
                  <p>${inventory.length ? 'All tracked items are fresh (more than 3 days left).' : 'No food items added yet. Click <strong>Add Food Item</strong> above to start tracking expiry.'}</p>
                </div>`
              }
            </div>
          </div>
        </section>

        <section class="card">
          <div class="card-header">
            <div>
              <h2 class="card-title">Inventory Expiry Breakdown</h2>
              <p class="card-subtitle">Status distribution across your tracked food stock.</p>
            </div>
            ${sourceTag(isLive)}
          </div>
          <div class="card-body">
            <div id="ov-chart-expiry" class="chart-box"></div>
          </div>
        </section>
      </div>

      <!-- Restaurant Owner: Recently Added Items Table + Stock by Category -->
      <div class="grid grid-asym" style="margin-top:18px;">
        <section class="card">
          <div class="card-header">
            <div>
              <h2 class="card-title">Recently Added Food Items (${inventory.length})</h2>
              <p class="card-subtitle">Latest items added to your restaurant inventory.</p>
            </div>
            <button type="button" id="ov-add-item-btn-2" class="btn btn-primary btn-sm">${icon('plus', 14)} Add Item</button>
          </div>
          <div class="card-body" style="padding:0;">
            <div class="table-wrap" style="border:0;border-radius:0;">
              <table class="table compact">
                <thead>
                  <tr>
                    <th>Food Item</th>
                    <th>Qty</th>
                    <th>Expiry</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  ${
                    recentItems
                      .map((item) => {
                        const st = getExpiryStatus(item.expiryDate);
                        return `
                      <tr>
                        <td>
                          <span class="cell-primary">${esc(item.item)}</span>
                          <span class="cell-sub">${esc(item.category)}${item.storageNotes ? ` · ${esc(item.storageNotes)}` : ''}</span>
                        </td>
                        <td class="tabular">${esc(item.quantity)} ${esc(item.unit)}</td>
                        <td class="tabular">
                          <div>${fmtDate(item.expiryDate)}</div>
                          <span class="cell-sub">${esc(st.countdownText)}</span>
                        </td>
                        <td>${expiryBadge(st)}</td>
                        <td>
                          <div class="cell-actions">
                            <button type="button" class="btn btn-sm" data-ov-inv-edit="${esc(item.id)}">${icon('edit', 13)}</button>
                            <button type="button" class="btn btn-danger-outline btn-sm" data-ov-inv-del="${esc(item.id)}">${icon('trash', 13)}</button>
                          </div>
                        </td>
                      </tr>`;
                      })
                      .join('') ||
                    `<tr><td colspan="5" style="text-align:center;color:var(--ink-600);padding:24px;">No food items added yet. Click <strong>Add Item</strong> to track your first item.</td></tr>`
                  }
                </tbody>
              </table>
            </div>
          </div>
        </section>

        <section class="card">
          <div class="card-header">
            <div>
              <h2 class="card-title">Food Stock by Category</h2>
              <p class="card-subtitle">Number of tracked items per food group.</p>
            </div>
            ${sourceTag(isLive)}
          </div>
          <div class="card-body">
            <div id="ov-chart-inv-cat" class="chart-box"></div>
          </div>
        </section>
      </div>
      `
        : `
      <!-- Non-Restaurant Roles (NGO, Event Coordinator, Volunteer, Admin) -->
      <div class="grid grid-4" style="margin-top:16px;">
        <div class="kpi-card accent-forest">
          <div class="kpi-top">
            <span>Active Rescue Requests</span>
            <span class="kpi-icon">${icon('truck', 17)}</span>
          </div>
          <div class="kpi-value">${activeRescues.length}</div>
          <div class="kpi-note">
            <span>${urgentTasks.length} urgent · ${rescueTasks.filter((r) => r.status === 'Needs Human Review').length} awaiting review</span>
          </div>
          <a href="${featureHref(18)}" class="cell-sub" style="font-weight:700;color:var(--forest-800);">Open Task Board &rarr;</a>
        </div>

        <div class="kpi-card accent-amber">
          <div class="kpi-top">
            <span>Logged Waste (${wasteLogs.length} entries)</span>
            <span class="kpi-icon">${icon('trash', 17)}</span>
          </div>
          <div class="kpi-value">${totalWasteLogged.toFixed(1)} <span style="font-size:0.95rem;font-weight:600;color:var(--ink-600);">units</span></div>
          <div class="kpi-note">${sourceTag(isLive)}</div>
          <a href="${featureHref(14)}" class="cell-sub" style="font-weight:700;color:var(--forest-800);">Open Waste Log &rarr;</a>
        </div>

        <div class="kpi-card accent-info">
          <div class="kpi-top">
            <span>Safety &amp; Incident Flags</span>
            <span class="kpi-icon">${icon('shield', 17)}</span>
          </div>
          <div class="kpi-value">${flaggedBatches.length + incidents.length}</div>
          <div class="kpi-note">
            <span>${flaggedBatches.length} batch flags · ${incidents.length} open incident(s)</span>
          </div>
          <a href="${featureHref(5)}" class="cell-sub" style="font-weight:700;color:var(--forest-800);">Open Safety Flags &rarr;</a>
        </div>

        <div class="kpi-card accent-red">
          <div class="kpi-top">
            <span>${state.role === 'event_coordinator' ? 'Planned Events' : 'Partners & Volunteers'}</span>
            <span class="kpi-icon">${icon(state.role === 'event_coordinator' ? 'calendar' : 'users', 17)}</span>
          </div>
          <div class="kpi-value">${state.role === 'event_coordinator' ? events.length : state.data.partners.length + state.data.volunteers.length}</div>
          <div class="kpi-note">
            <span>${state.role === 'event_coordinator' ? 'Community events tracked' : `${state.data.partners.length} NGOs · ${state.data.volunteers.length} volunteers`}</span>
          </div>
          <a href="${featureHref(state.role === 'event_coordinator' ? 17 : 20)}" class="cell-sub" style="font-weight:700;color:var(--forest-800);">Open Workspace &rarr;</a>
        </div>
      </div>
      `
    }

    <div class="grid grid-2" style="margin-top:18px;">
      <section class="card">
        <div class="card-header">
          <div>
            <h2 class="card-title">Logged Waste by Food Category</h2>
            <p class="card-subtitle">Aggregated from saved waste records.</p>
          </div>
          ${sourceTag(isLive)}
        </div>
        <div class="card-body">
          <div id="ov-chart-waste" class="chart-box"></div>
        </div>
      </section>

      <section class="card">
        <div class="card-header">
          <div>
            <h2 class="card-title">Rescue Request Statuses</h2>
            <p class="card-subtitle">Across active and completed rescue tasks.</p>
          </div>
          ${sourceTag(isLive)}
        </div>
        <div class="card-body">
          <div id="ov-chart-rescue" class="chart-box"></div>
        </div>
      </section>
    </div>

    <div class="grid grid-asym" style="margin-top:18px;">
      <section class="card">
        <div class="card-header">
          <div>
            <h2 class="card-title">Rescue Queue Requiring Attention</h2>
            <p class="card-subtitle">Human review required before consequential status transitions.</p>
          </div>
          <a href="${featureHref(18)}" class="btn btn-sm">View all</a>
        </div>
        <div class="card-body" style="padding:0;">
          <div class="table-wrap" style="border:0;border-radius:0;">
            <table class="table compact">
              <thead>
                <tr>
                  <th>Request</th>
                  <th>Qty</th>
                  <th>Status</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                ${rescueTasks.slice(0, 5).map((r) => `
                  <tr>
                    <td>
                      <span class="cell-primary">${esc(r.title)}</span>
                      <span class="cell-sub">${r.isEmergency ? '<strong style="color:var(--red-text);">URGENT</strong> · ' : ''}${esc(getSiteName(r.siteId))}</span>
                    </td>
                    <td class="tabular">${esc(r.quantity)} ${esc(r.unit)}</td>
                    <td>${rescueStatusBadge(r.status)}</td>
                    <td><a href="${featureHref(18)}" class="btn btn-sm">Review</a></td>
                  </tr>
                `).join('') || `<tr><td colspan="4" style="text-align:center;color:var(--ink-600);padding:20px;">No rescue requests for this site.</td></tr>`}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      <section class="card">
        <div class="card-header">
          <div>
            <h2 class="card-title">Predicted vs Actual Demand (Portions)</h2>
            <p class="card-subtitle">Comparison from logged services (prepared vs served).</p>
          </div>
          ${sourceTag(isLive, isLive ? 'Live data' : 'Local storage')}
        </div>
        <div class="card-body">
          <div id="ov-chart-demand" class="chart-box"></div>
        </div>
      </section>
    </div>

    <section class="card" style="margin-top:18px;">
      <div class="card-header">
        <div>
          <h2 class="card-title">Quick Launch — Key Workflows</h2>
          <p class="card-subtitle">Active role: <strong>${esc(t(currentRole.labelKey))}</strong> · ${esc(t(currentRole.descriptionKey))}</p>
        </div>
        <a href="#/features" class="btn btn-secondary btn-sm">Browse all 23 features</a>
      </div>
      <div class="card-body">
        <div class="grid grid-4">
          <a href="${featureHref(1)}" class="feature-card" style="text-decoration:none;">
            <div class="feature-card-head">${badge(isLive ? 'Live insights API' : 'Rule insights', isLive ? 'ok' : 'amber', isLive ? 'checkCircle' : 'info')}</div>
            <h3>AI Food Waste Detective</h3>
            <p>Rule-based patterns from saved waste logs.</p>
          </a>
          <a href="${featureHref(4)}" class="feature-card" style="text-decoration:none;">
            <div class="feature-card-head">${badge(isLive ? 'Live QR API' : 'QR needs API', isLive ? 'ok' : 'amber', 'qr')}</div>
            <h3>Digital Food Passport</h3>
            <p>Batch metadata, checklist, and handover status.</p>
          </a>
          <a href="${featureHref(6)}" class="feature-card" style="text-decoration:none;">
            <div class="feature-card-head">${badge('Human confirm', 'info', 'users')}</div>
            <h3>NGO Demand Matching</h3>
            <p>Transparent match scoring &amp; explanations.</p>
          </a>
          <a href="${featureHref(11)}" class="feature-card" style="text-decoration:none;">
            <div class="feature-card-head">${badge('Separated', 'ok', 'chart')}</div>
            <h3>Impact Ledger</h3>
            <p>Never merges predicted, measured &amp; confirmed.</p>
          </a>
        </div>
      </div>
    </section>
  `;

  // Restaurant Owner dashboard actions
  if (isRestaurantOwner) {
    const refresh = () => renderOverviewPage(container);
    container.querySelector('#ov-add-item-btn')?.addEventListener('click', () => openInventoryModal(null, refresh));
    container.querySelector('#ov-add-item-btn-2')?.addEventListener('click', () => openInventoryModal(null, refresh));
    container.querySelectorAll('[data-ov-inv-edit]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const rec = state.data.inventory.find((x) => x.id === btn.dataset.ovInvEdit);
        if (rec) openInventoryModal(rec, refresh);
      });
    });
    container.querySelectorAll('[data-ov-inv-del]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const rec = state.data.inventory.find((x) => x.id === btn.dataset.ovInvDel);
        if (!rec) return;
        const ok = await confirmDialog({
          title: `Remove "${rec.item}"?`,
          message: 'Delete this food item from your restaurant inventory?',
          confirmLabel: 'Remove',
          danger: true,
        });
        if (!ok) return;
        await deleteEntity('inventory', rec.id);
        toast('Food item removed.', 'ok');
        refresh();
      });
    });

    renderChart('ov-chart-expiry', {
      type: 'doughnut',
      labels: ['Expired', 'Expires today', 'Expires soon (1–3d)', 'Fresh (>3d)'],
      datasets: [
        {
          label: 'Inventory items',
          data: [expiryStats.expired, expiryStats.today, expiryStats.soon, expiryStats.inDate],
          colors: ['#BF4231', '#E66F5D', '#F4AD45', '#48A987'],
        },
      ],
      unit: 'items',
      ariaLabel: 'Inventory expiry status chart',
    });

    const invCatMap = new Map();
    inventory.forEach((item) => {
      invCatMap.set(item.category, (invCatMap.get(item.category) || 0) + 1);
    });
    renderChart('ov-chart-inv-cat', {
      type: 'bar',
      labels: [...invCatMap.keys()],
      datasets: [{ label: 'Tracked items', data: [...invCatMap.values()], color: '#48A987' }],
      unit: 'items',
      ariaLabel: 'Food stock by category bar chart',
    });
  }

  // Render shared charts
  const catMap = new Map();
  wasteLogs.forEach((w) => {
    catMap.set(w.category, (catMap.get(w.category) || 0) + (Number(w.quantity) || 0));
  });
  renderChart('ov-chart-waste', {
    type: 'bar',
    labels: [...catMap.keys()],
    datasets: [{ label: 'Logged waste (units)', data: [...catMap.values()].map((v) => Number(v.toFixed(1))), color: '#123B2F' }],
    unit: 'kg',
    ariaLabel: 'Logged waste by category bar chart',
  });

  const demandLogs = wasteLogs.filter((w) => w.prepared || w.mealsServed).slice(0, 6);
  renderChart('ov-chart-demand', {
    type: 'bar',
    labels: demandLogs.map((w) => w.dish.split(' ').slice(0, 2).join(' ')),
    datasets: [
      { label: 'Prepared / Forecast (portions)', data: demandLogs.map((w) => Number(w.prepared) || 0), color: '#48A987' },
      { label: 'Actual Served (portions)', data: demandLogs.map((w) => Number(w.mealsServed) || 0), color: '#123B2F' },
    ],
    unit: 'portions',
    ariaLabel: 'Prepared versus actual served demand chart',
  });

  const rescueStatusCounts = new Map();
  rescueTasks.forEach((r) => {
    rescueStatusCounts.set(r.status, (rescueStatusCounts.get(r.status) || 0) + 1);
  });
  renderChart('ov-chart-rescue', {
    type: 'bar',
    labels: [...rescueStatusCounts.keys()],
    datasets: [{ label: 'Requests', data: [...rescueStatusCounts.values()], color: '#48A987' }],
    unit: 'tasks',
    ariaLabel: 'Rescue request statuses chart',
  });
}
