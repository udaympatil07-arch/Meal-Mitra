import { state, filterBySite, getExpiryStatus, evaluateBatchFlags, getSiteName } from '../state.js';
import { CONFIG } from '../config.js';
import { esc, pageHeader, notice, sourceTag, rescueStatusBadge, expiryBadge, badge } from '../components/ui.js';
import { icon } from '../components/icons.js';
import { renderChart, CHART_COLORS } from '../components/charts.js';
import { featureHref } from '../router.js';
import { t } from '../i18n/index.js';

export function renderOverviewPage(container) {
  const isLive = state.isLive;
  const inventory = filterBySite(state.data.inventory);
  const wasteLogs = filterBySite(state.data.wasteLogs);
  const batches = filterBySite(state.data.batches);
  const rescueTasks = filterBySite(state.data.rescueTasks);
  const incidents = filterBySite(state.data.incidents).filter((i) => i.status !== 'Resolved');

  const expiryStats = { expired: 0, today: 0, soon: 0, inDate: 0 };
  inventory.forEach((item) => {
    const st = getExpiryStatus(item.expiryDate).code;
    if (st in expiryStats) expiryStats[st] += 1;
  });

  const flaggedBatches = batches.filter((b) => evaluateBatchFlags(b).flagCount > 0);
  const urgentTasks = rescueTasks.filter((r) => (r.isEmergency || r.priority === 'Urgent') && r.status !== 'Cancelled' && r.status !== 'Recipient Confirmed');
  const activeRescues = rescueTasks.filter((r) => !['Cancelled', 'Recipient Confirmed'].includes(r.status));
  const totalWasteLogged = wasteLogs.reduce((sum, w) => sum + (Number(w.quantity) || 0), 0);
  const currentRole = CONFIG.roles.find((r) => r.id === state.role) || CONFIG.roles[0];
  const siteLabel = state.siteId === 'all' ? (isLive ? 'All sites' : 'All sites (demo)') : getSiteName(state.siteId);

  container.innerHTML = `
    <div class="overview-hero">
    ${pageHeader({
      breadcrumb: `Meal Mitra / ${siteLabel} / ${t(currentRole.labelKey)}`,
      title: 'Overview Dashboard',
      subtitle: 'Food Reduction and Expiry System Management — calm, transparent monitoring across prevention, expiry tracking, surplus rescue, and human-reviewed safety records.',
      actionsHtml: `
        <a href="${featureHref(14)}" class="btn btn-lime">${icon('plus', 15)} Log Waste</a>
        <a href="${featureHref(9)}" class="btn btn-danger">${icon('siren', 15)} Emergency Rescue</a>
      `,
    })}
    </div>

    ${
      isLive
        ? notice('Connected to FastAPI backend', 'Live endpoints are active where available. Any module without a live response remains explicitly labelled.', 'ok')
        : notice(
            'Honest measurement notice — Local Demo Mode',
            'All numbers, charts, and records below are <strong>sample demo data</strong> saved in your browser (localStorage). They are <strong>not</strong> live AI output, certified food-safety checks, or achieved community impact.',
            'amber'
          )
    }

    <div class="grid grid-4" style="margin-top:16px;">
      <div class="kpi-card accent-red">
        <div class="kpi-top">
          <span>Expiry Alerts</span>
          <span class="kpi-icon">${icon('clock', 17)}</span>
        </div>
        <div class="kpi-value">${expiryStats.expired + expiryStats.today}</div>
        <div class="kpi-note">
          <span>${expiryStats.expired} expired · ${expiryStats.today} today · ${expiryStats.soon} soon</span>
        </div>
        <a href="${featureHref(13)}" class="cell-sub" style="font-weight:700;color:var(--forest-800);">Review Inventory &rarr;</a>
      </div>

      <div class="kpi-card accent-amber">
        <div class="kpi-top">
          <span>Logged Waste (${wasteLogs.length} entries)</span>
          <span class="kpi-icon">${icon('trash', 17)}</span>
        </div>
        <div class="kpi-value">${totalWasteLogged.toFixed(1)} <span style="font-size:0.95rem;font-weight:600;color:var(--ink-600);">units</span></div>
        <div class="kpi-note">
          ${sourceTag(isLive)}
        </div>
        <a href="${featureHref(14)}" class="cell-sub" style="font-weight:700;color:var(--forest-800);">Open Waste Log &rarr;</a>
      </div>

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
    </div>

    <div class="grid grid-asym" style="margin-top:18px;">
      <section class="card">
        <div class="card-header">
          <div>
            <h2 class="card-title">Logged Waste by Food Category</h2>
            <p class="card-subtitle">Aggregated from saved waste records (unit varies if mixed; sample records are kg).</p>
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
            <h2 class="card-title">Inventory Expiry Breakdown</h2>
            <p class="card-subtitle">Reminder counts only — not a food-safety certification.</p>
          </div>
          ${sourceTag(isLive)}
        </div>
        <div class="card-body">
          <div id="ov-chart-expiry" class="chart-box"></div>
        </div>
      </section>
    </div>

    <div class="grid grid-2" style="margin-top:18px;">
      <section class="card">
        <div class="card-header">
          <div>
            <h2 class="card-title">Predicted vs Actual Demand (Portions)</h2>
            <p class="card-subtitle">Illustrative comparison from recent logged services (prepared vs served).</p>
          </div>
          ${sourceTag(isLive, isLive ? 'Live data' : 'Sample demo data')}
        </div>
        <div class="card-body">
          <div id="ov-chart-demand" class="chart-box"></div>
        </div>
      </section>

      <section class="card">
        <div class="card-header">
          <div>
            <h2 class="card-title">Rescue Request Statuses</h2>
            <p class="card-subtitle">Across all active and completed demo tasks.</p>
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
            <h2 class="card-title">Priority Inventory Reminders</h2>
            <p class="card-subtitle">Items expired, expiring today, or within 3 days.</p>
          </div>
          <a href="${featureHref(13)}" class="btn btn-sm">Manage</a>
        </div>
        <div class="card-body" style="padding:12px 16px;">
          <div class="stack" style="gap:9px;">
            ${
              inventory
                .map((item) => ({ item, st: getExpiryStatus(item.expiryDate) }))
                .filter((x) => ['expired', 'today', 'soon'].includes(x.st.code))
                .slice(0, 5)
                .map(
                  ({ item, st }) => `
                <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;padding:9px 10px;border:1px solid var(--border);border-radius:var(--radius-md);background:var(--bg-subtle);">
                  <div style="min-width:0;">
                    <strong style="font-size:0.86rem;display:block;">${esc(item.item)}</strong>
                    <span class="cell-sub" style="margin:0;">${esc(item.quantity)} ${esc(item.unit)} · ${esc(getSiteName(item.siteId))}</span>
                  </div>
                  ${expiryBadge(st)}
                </div>`
                )
                .join('') || `<p class="cell-sub">No immediate expiry reminders for this site.</p>`
            }
          </div>
        </div>
      </section>
    </div>

    <section class="card" style="margin-top:18px;">
      <div class="card-header">
        <div>
          <h2 class="card-title">Quick Launch — Key Workflows</h2>
          <p class="card-subtitle">Role preview: <strong>${esc(t(currentRole.labelKey))}</strong> · ${esc(t(currentRole.descriptionKey))}</p>
        </div>
        <a href="#/features" class="btn btn-secondary btn-sm">Browse all 23 features</a>
      </div>
      <div class="card-body">
        <div class="grid grid-4">
          <a href="${featureHref(1)}" class="feature-card" style="text-decoration:none;">
            <div class="feature-card-head">${badge(isLive ? 'Live insights API' : 'Demo insights', isLive ? 'ok' : 'amber', isLive ? 'checkCircle' : 'info')}</div>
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

  // Render charts
  const catMap = new Map();
  wasteLogs.forEach((w) => {
    catMap.set(w.category, (catMap.get(w.category) || 0) + (Number(w.quantity) || 0));
  });
  renderChart('ov-chart-waste', {
    type: 'bar',
    labels: [...catMap.keys()],
    datasets: [{ label: 'Logged waste (sample kg/units)', data: [...catMap.values()].map((v) => Number(v.toFixed(1))), color: '#123B2F' }],
    unit: 'kg',
    ariaLabel: 'Logged waste by category bar chart',
  });

  renderChart('ov-chart-expiry', {
    type: 'doughnut',
    labels: ['Expired', 'Expires today', 'Expires soon (1–3d)', 'In date'],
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
