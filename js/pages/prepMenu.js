import {
  state,
  saveEntity,
  deleteEntity,
  filterBySite,
  computeWasteDetectiveInsights,
  getSiteName,
  pushNotification,
} from '../state.js';
import { requestPrepPrediction, fetchWasteInsights } from '../services/api.js';
import { relDate, uid } from '../services/storage.js';
import {
  esc,
  fmtDate,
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
import { renderChart } from '../components/charts.js';
import { navigate } from '../router.js';

const TABS = [
  { id: 'detective', num: '#1', label: 'AI Food Waste Detective' },
  { id: 'optimiser', num: '#2', label: 'Predictive Prep Optimiser' },
  { id: 'experiment', num: '#3', label: 'Experiment Lab' },
  { id: 'simulator', num: '#12', label: 'Scenario Simulator' },
  { id: 'purchase', num: '#15', label: 'Purchase Planner' },
  { id: 'menu-insights', num: '#16', label: 'Menu & Portion Insights' },
  { id: 'events', num: '#17', label: 'Event Pre-Planning' },
];

export function renderPrepMenuPage(container, activeTab = 'detective') {
  const tab = TABS.some((t) => t.id === activeTab) ? activeTab : 'detective';

  container.innerHTML = `
    ${pageHeader({
      breadcrumb: 'Meal Mitra / Prep & Menu',
      title: 'Prep & Menu Planning',
      subtitle: 'Prevent avoidable surplus before service using saved records, transparent estimates, scenario comparisons, and event planning.',
    })}
    ${renderTabs(TABS, tab, '#/prep-menu')}
    <div id="prep-tab-body"></div>
  `;

  container.querySelectorAll('[data-tab-href]').forEach((btn) => {
    btn.addEventListener('click', () => navigate(btn.getAttribute('data-tab-href')));
  });

  const body = container.querySelector('#prep-tab-body');
  switch (tab) {
    case 'detective':
      renderDetectiveTab(body);
      break;
    case 'optimiser':
      renderOptimiserTab(body);
      break;
    case 'experiment':
      renderExperimentTab(body);
      break;
    case 'simulator':
      renderSimulatorTab(body);
      break;
    case 'purchase':
      renderPurchaseTab(body);
      break;
    case 'menu-insights':
      renderMenuInsightsTab(body);
      break;
    case 'events':
      renderEventsTab(body);
      break;
  }
}

/* ---------- #1 AI Food Waste Detective ---------- */
function renderDetectiveTab(body) {
  const logs = filterBySite(state.data.wasteLogs);
  const insights = computeWasteDetectiveInsights(logs);

  const byReason = new Map();
  logs.forEach((w) => byReason.set(w.reason, (byReason.get(w.reason) || 0) + (Number(w.quantity) || 0)));

  body.innerHTML = `
    <div class="stack">
      <div class="row-wrap">
        <h2 style="font-size:1.25rem;">AI Food Waste Detective</h2>
        ${sourceTag(state.isLive, state.isLive ? 'Live API available' : 'Demo insights — not AI output')}
        <span class="spacer"></span>
        <a href="#/feature/14" class="btn btn-secondary btn-sm">${icon('plus', 14)} Add waste log</a>
      </div>

      ${notice(
        'Transparent rule-based demo insights (NOT AI output)',
        'Because no FastAPI / AI endpoint is connected in local demo mode, the findings below are calculated with simple deterministic rules directly from your saved waste entries. Treat them as advisory starting points for staff discussion.',
        'amber'
      )}

      <div class="grid grid-asym">
        <section class="card">
          <div class="card-header">
            <div>
              <h3 class="card-title">Recurring Patterns Found (${insights.length})</h3>
              <p class="card-subtitle">Computed from ${logs.length} saved waste log(s) for the selected site filter.</p>
            </div>
          </div>
          <div class="card-body">
            ${
              insights.length
                ? `<div class="stack" style="gap:12px;">
                    ${insights
                      .map(
                        (ins) => `
                      <div class="insight-item ${ins.severity}">
                        <div class="row-wrap" style="margin-bottom:4px;">
                          <strong>${esc(ins.title)}</strong>
                          <span class="spacer"></span>
                          ${badge(ins.severity === 'high' ? 'High recurrence' : ins.severity === 'medium' ? 'Review pattern' : 'Observation', ins.severity === 'high' ? 'red' : ins.severity === 'medium' ? 'amber' : 'info', ins.severity === 'high' ? 'alert' : 'info')}
                        </div>
                        <p style="font-size:0.84rem;color:var(--ink-700);margin-bottom:4px;"><strong>Evidence:</strong> ${esc(ins.evidence)}</p>
                        <p style="font-size:0.82rem;color:var(--ink-600);"><strong>Advisory check:</strong> ${esc(ins.suggestion)}</p>
                      </div>`
                      )
                      .join('')}
                  </div>`
                : `<p class="cell-sub">Log at least one waste entry in Quick Waste Logging Assistant to see rule-based patterns.</p>`
            }
          </div>
        </section>

        <section class="card">
          <div class="card-header">
            <div>
              <h3 class="card-title">Logged Waste by Reason</h3>
              <p class="card-subtitle">Summed quantity from saved records.</p>
            </div>
            ${sourceTag(state.isLive, state.isLive ? 'Live backend' : 'Local storage')}
          </div>
          <div class="card-body">
            <div id="detective-chart" class="chart-box"></div>
          </div>
        </section>
      </div>
    </div>
  `;

  renderChart('detective-chart', {
    type: 'bar',
    labels: [...byReason.keys()],
    datasets: [{ label: 'Logged quantity', data: [...byReason.values()].map((v) => Number(v.toFixed(1))), color: '#F4AD45' }],
    unit: 'units',
    ariaLabel: 'Waste by reason chart',
  });

  if (state.isLive) {
    fetchWasteInsights(state.siteId).then((res) => {
      if (!body.isConnected || !res.live || !res.data) return;
      const box = body.querySelector('.card-body');
      if (!box) return;
      const serverInsights = Array.isArray(res.data.insights) ? res.data.insights : [];
      const gemNote = res.data.geminiAdvisory;
      if (serverInsights.length || gemNote) {
        const extra = document.createElement('div');
        extra.className = 'insight-item';
        extra.style.marginTop = '12px';
        extra.innerHTML = `
          <div class="row-wrap" style="margin-bottom:4px;">
            <strong>Backend Detective Summary (${esc(res.data.mode || 'rule-based')})</strong>
            <span class="spacer"></span>
            ${badge('Live FastAPI', 'ok', 'checkCircle')}
          </div>
          ${serverInsights.map((s) => `<p style="font-size:0.82rem;color:var(--ink-700);margin-bottom:4px;">• ${esc(s)}</p>`).join('')}
          ${gemNote ? `<p style="font-size:0.82rem;color:var(--ink-600);margin-top:6px;"><strong>Gemini advisory note:</strong> ${esc(gemNote)}</p>` : ''}
        `;
        box.appendChild(extra);
      }
    });
  }
}

/* ---------- #2 Predictive Food Preparation Optimiser ---------- */
function renderOptimiserTab(body) {
  const defaultSite = state.siteId === 'all' ? state.data.sites[0]?.id || '' : state.siteId;

  body.innerHTML = `
    <div class="stack">
      <div class="row-wrap">
        <h2 style="font-size:1.25rem;">Predictive Food Preparation Optimiser</h2>
        ${sourceTag(state.isLive, state.isLive ? 'Live backend endpoint' : 'Illustrative estimate — not trained AI')}
      </div>

      ${notice(
        'Advisory estimate only',
        'When FastAPI is connected, this form posts to <code>/api/predictions/prep</code>. In local demo mode, it runs a transparent illustrative formula using your expected attendance, attendance variance, and buffer percentage — <strong>not</strong> a trained ML model.',
        'amber'
      )}

      <div class="grid grid-asym">
        <section class="card">
          <div class="card-header">
            <div>
              <h3 class="card-title">Service Input Parameters</h3>
              <p class="card-subtitle">Review and adjust inputs before relying on any estimate.</p>
            </div>
          </div>
          <div class="card-body">
            <form id="opt-form" novalidate>
              <div class="form-grid">
                <div class="field">
                  <label for="opt-site">Site <span class="req">*</span></label>
                  <select id="opt-site" name="siteId" required>${siteOptionsHtml(state.data.sites, defaultSite)}</select>
                  <span class="error-msg"></span>
                </div>
                <div class="field">
                  <label for="opt-date">Service Date <span class="req">*</span></label>
                  <input type="date" id="opt-date" name="serviceDate" value="${relDate(1)}" required>
                  <span class="error-msg"></span>
                </div>
                <div class="field">
                  <label for="opt-dish">Menu Item <span class="req">*</span></label>
                  <input type="text" id="opt-dish" name="menuItem" value="Vegetable Pulao" required>
                  <span class="error-msg"></span>
                </div>
                <div class="field">
                  <label for="opt-att">Expected Attendance <span class="req">*</span></label>
                  <input type="number" id="opt-att" name="expectedAttendance" min="1" max="50000" value="220" required>
                  <span class="help">Headcount expected for this meal service.</span>
                  <span class="error-msg"></span>
                </div>
                <div class="field">
                  <label for="opt-noshow">Historical Show-up / Context (%)</label>
                  <input type="number" id="opt-noshow" name="showupPct" min="40" max="120" value="94">
                  <span class="help">e.g. 94% on rainy weekday evenings.</span>
                  <span class="error-msg"></span>
                </div>
                <div class="field">
                  <label for="opt-buffer">Safety Prep Buffer (%)</label>
                  <input type="number" id="opt-buffer" name="bufferPct" min="0" max="30" value="5">
                  <span class="help">Extra margin added to prevent shortages.</span>
                  <span class="error-msg"></span>
                </div>
                <div class="field full">
                  <label for="opt-notes">Historical Context Notes</label>
                  <textarea id="opt-notes" name="contextNotes" placeholder="Holiday, exam week, weather forecast, event overlap..."></textarea>
                </div>
              </div>
              <div class="form-actions">
                <button type="reset" class="btn">Reset inputs</button>
                <button type="submit" class="btn btn-primary">${icon('chart', 15)} Calculate Estimate</button>
              </div>
            </form>
          </div>
        </section>

        <section class="card">
          <div class="card-header">
            <div>
              <h3 class="card-title">Output &amp; Breakdown</h3>
              <p class="card-subtitle">Human staff must approve final kitchen prep targets.</p>
            </div>
          </div>
          <div class="card-body" id="opt-result">
            <p class="cell-sub">Enter service details and click <strong>Calculate Estimate</strong> to view the illustrative breakdown.</p>
          </div>
        </section>
      </div>
    </div>
  `;

  const form = body.querySelector('#opt-form');
  const resultEl = body.querySelector('#opt-result');

  async function runEstimate() {
    if (!validateForm(form)) return;
    const fd = new FormData(form);
    const payload = {
      siteId: fd.get('siteId'),
      serviceDate: fd.get('serviceDate'),
      menuItem: fd.get('menuItem'),
      expectedAttendance: Number(fd.get('expectedAttendance')),
      showupPct: Number(fd.get('showupPct') || 100),
      bufferPct: Number(fd.get('bufferPct') || 0),
      contextNotes: fd.get('contextNotes') || '',
    };

    const apiRes = await requestPrepPrediction(payload);
    if (apiRes.live && apiRes.data) {
      resultEl.innerHTML = `
        <div class="stack">
          ${badge('Live backend prediction (advisory)', 'ok', 'checkCircle')}
          <div class="compare-box highlight">
            <span class="cell-sub">Backend suggested portions</span>
            <div class="compare-stat">${esc(apiRes.data.recommended_portions)} portions</div>
            <span class="cell-sub">Confidence/notes: ${esc(apiRes.data.notes || 'Verify with kitchen team')}</span>
          </div>
        </div>
      `;
      return;
    }

    const expectedDiners = Math.round((payload.expectedAttendance * payload.showupPct) / 100);
    const bufferPortions = Math.ceil((expectedDiners * payload.bufferPct) / 100);
    const illustrativeTotal = expectedDiners + bufferPortions;
    const lowBand = Math.max(1, Math.round(expectedDiners * 0.96));
    const highBand = illustrativeTotal;

    const matchingLogs = state.data.wasteLogs.filter(
      (w) => w.dish.toLowerCase().includes(payload.menuItem.toLowerCase()) || payload.menuItem.toLowerCase().includes(w.dish.toLowerCase())
    );
    const avgPastWaste = matchingLogs.length
      ? matchingLogs.reduce((a, b) => a + (Number(b.quantity) || 0), 0) / matchingLogs.length
      : 0;

    resultEl.innerHTML = `
      <div class="stack" style="gap:12px;">
        ${badge('Illustrative demo estimate — NOT trained AI', 'amber', 'alert')}
        <div class="compare-box highlight">
          <span class="cell-sub">Illustrative prep figure for ${esc(payload.menuItem)}</span>
          <div class="compare-stat">${illustrativeTotal} portions</div>
          <span class="cell-sub">Formula: ${payload.expectedAttendance} × ${payload.showupPct}% = ${expectedDiners} expected diners + ${bufferPortions} buffer (${payload.bufferPct}%)</span>
        </div>
        <div class="grid grid-2">
          <div class="compare-box">
            <span class="cell-sub">Conservative batch</span>
            <strong style="font-size:1.15rem;" class="tabular">${lowBand} portions</strong>
          </div>
          <div class="compare-box">
            <span class="cell-sub">Upper buffered batch</span>
            <strong style="font-size:1.15rem;" class="tabular">${highBand} portions</strong>
          </div>
        </div>
        ${
          matchingLogs.length
            ? notice(
                `Context from ${matchingLogs.length} saved waste log(s)`,
                `Average logged waste for similar dish names is <strong>${avgPastWaste.toFixed(1)} units</strong> (sample data). Consider cooking the final ${Math.max(10, Math.round(illustrativeTotal * 0.15))} portions as a staggered batch.`,
                'info'
              )
            : ''
        }
        <p class="cell-sub">Staff must verify menu yield, portion size, and dietary needs before cooking.</p>
      </div>
    `;
  }

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    runEstimate();
  });
  runEstimate();
}

/* ---------- #3 AI Food Waste Experiment Lab ---------- */
function renderExperimentTab(body) {
  const experiments = filterBySite(state.data.experiments);

  body.innerHTML = `
    <div class="stack">
      <div class="row-wrap">
        <h2 style="font-size:1.25rem;">AI Food Waste Experiment Lab</h2>
        ${sourceTag(false, 'Comparison tool (sample data)')}
        <span class="spacer"></span>
        <button type="button" id="exp-add-btn" class="btn btn-primary btn-sm">${icon('plus', 14)} New Experiment</button>
      </div>

      ${notice(
        'Causation caution',
        'Comparing baseline and post-intervention periods normalises waste by <strong>waste per meal served</strong>. Even when waste per meal drops, differences in attendance, weather, menu changes, or holidays mean you should <strong>not</strong> claim an intervention caused a reduction without controlled measured data.',
        'info'
      )}

      <div class="stack" id="exp-list">
        ${
          experiments.length
            ? experiments
                .map((exp) => {
                  const basePerMeal = exp.baselineMealsServed > 0 ? (exp.baselineWasteKg * 1000) / exp.baselineMealsServed : 0;
                  const postPerMeal = exp.postMealsServed > 0 ? (exp.postWasteKg * 1000) / exp.postMealsServed : 0;
                  const diffG = postPerMeal - basePerMeal;
                  const attChangePct =
                    exp.baselineMealsServed > 0
                      ? ((exp.postMealsServed - exp.baselineMealsServed) / exp.baselineMealsServed) * 100
                      : 0;
                  return `
              <section class="card">
                <div class="card-header">
                  <div>
                    <h3 class="card-title">${esc(exp.title)}</h3>
                    <p class="card-subtitle">${esc(getSiteName(exp.siteId))} · Dish: ${esc(exp.dish)}</p>
                  </div>
                  <div class="cell-actions">
                    <button type="button" class="btn btn-sm" data-exp-edit="${esc(exp.id)}">${icon('edit', 13)} Edit</button>
                    <button type="button" class="btn btn-danger-outline btn-sm" data-exp-del="${esc(exp.id)}">${icon('trash', 13)} Delete</button>
                  </div>
                </div>
                <div class="card-body">
                  <div class="grid grid-3">
                    <div class="compare-box">
                      <span class="cell-sub">Baseline (${fmtDate(exp.baselineStart)} – ${fmtDate(exp.baselineEnd)})</span>
                      <div class="compare-stat">${basePerMeal.toFixed(1)} g<span style="font-size:0.85rem;font-weight:500;">/meal</span></div>
                      <span class="cell-sub">${exp.baselineWasteKg} kg ÷ ${exp.baselineMealsServed} meals served</span>
                    </div>
                    <div class="compare-box highlight">
                      <span class="cell-sub">Post-intervention (${fmtDate(exp.postStart)} – ${fmtDate(exp.postEnd)})</span>
                      <div class="compare-stat">${postPerMeal.toFixed(1)} g<span style="font-size:0.85rem;font-weight:500;">/meal</span></div>
                      <span class="cell-sub">${exp.postWasteKg} kg ÷ ${exp.postMealsServed} meals served</span>
                    </div>
                    <div class="compare-box">
                      <span class="cell-sub">Observed change (NOT proven causation)</span>
                      <div class="compare-stat" style="color:${diffG <= 0 ? 'var(--ok-text)' : 'var(--red-text)'};">${diffG >= 0 ? '+' : ''}${diffG.toFixed(1)} g/meal</div>
                      <span class="cell-sub">Attendance shift: ${attChangePct >= 0 ? '+' : ''}${attChangePct.toFixed(1)}%</span>
                    </div>
                  </div>
                  ${exp.notes ? `<p class="cell-sub" style="margin-top:12px;"><strong>Notes:</strong> ${esc(exp.notes)}</p>` : ''}
                </div>
              </section>`;
                })
                .join('')
            : `<div class="card"><div class="empty-state"><p>No experiments logged yet. Click "New Experiment" to record a baseline and follow-up period.</p></div></div>`
        }
      </div>
    </div>
  `;

  body.querySelector('#exp-add-btn').addEventListener('click', () => openExperimentModal(null, () => renderExperimentTab(body)));
  body.querySelectorAll('[data-exp-edit]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const rec = state.data.experiments.find((e) => e.id === btn.dataset.expEdit);
      if (rec) openExperimentModal(rec, () => renderExperimentTab(body));
    });
  });
  body.querySelectorAll('[data-exp-del]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const ok = await confirmDialog({
        title: 'Delete experiment?',
        message: 'This removes the experiment comparison record from local demo storage.',
        confirmLabel: 'Delete',
        danger: true,
      });
      if (!ok) return;
      await deleteEntity('experiments', btn.dataset.expDel);
      toast('Experiment deleted.', 'ok');
      renderExperimentTab(body);
    });
  });
}

function openExperimentModal(existing, onDone) {
  const isEdit = Boolean(existing);
  const rec = existing || {
    siteId: state.siteId === 'all' ? state.data.sites[0]?.id || '' : state.siteId,
    title: '',
    dish: '',
    baselineStart: relDate(-14),
    baselineEnd: relDate(-8),
    baselineMealsServed: 500,
    baselineWasteKg: 20,
    postStart: relDate(-7),
    postEnd: relDate(-1),
    postMealsServed: 500,
    postWasteKg: 18,
    notes: '',
  };

  openModal({
    title: isEdit ? 'Edit Experiment' : 'New Food Waste Experiment',
    wide: true,
    bodyHtml: `
      <form id="exp-modal-form" novalidate>
        <div class="form-grid">
          <div class="field full">
            <label for="em-title">Experiment Title <span class="req">*</span></label>
            <input id="em-title" name="title" value="${esc(rec.title)}" required placeholder="e.g. Smaller serving scoop trial">
            <span class="error-msg"></span>
          </div>
          <div class="field">
            <label for="em-site">Site <span class="req">*</span></label>
            <select id="em-site" name="siteId" required>${siteOptionsHtml(state.data.sites, rec.siteId)}</select>
            <span class="error-msg"></span>
          </div>
          <div class="field">
            <label for="em-dish">Dish / Focus Area <span class="req">*</span></label>
            <input id="em-dish" name="dish" value="${esc(rec.dish)}" required>
            <span class="error-msg"></span>
          </div>
          <div class="field">
            <label for="em-bs">Baseline Start</label>
            <input type="date" id="em-bs" name="baselineStart" value="${esc(rec.baselineStart)}">
          </div>
          <div class="field">
            <label for="em-be">Baseline End</label>
            <input type="date" id="em-be" name="baselineEnd" value="${esc(rec.baselineEnd)}">
          </div>
          <div class="field">
            <label for="em-bm">Baseline Meals Served <span class="req">*</span></label>
            <input type="number" id="em-bm" name="baselineMealsServed" min="1" value="${esc(rec.baselineMealsServed)}" required>
            <span class="error-msg"></span>
          </div>
          <div class="field">
            <label for="em-bw">Baseline Waste (kg) <span class="req">*</span></label>
            <input type="number" id="em-bw" name="baselineWasteKg" min="0" step="0.1" value="${esc(rec.baselineWasteKg)}" required>
            <span class="error-msg"></span>
          </div>
          <div class="field">
            <label for="em-ps">Post Period Start</label>
            <input type="date" id="em-ps" name="postStart" value="${esc(rec.postStart)}">
          </div>
          <div class="field">
            <label for="em-pe">Post Period End</label>
            <input type="date" id="em-pe" name="postEnd" value="${esc(rec.postEnd)}">
          </div>
          <div class="field">
            <label for="em-pm">Post Meals Served <span class="req">*</span></label>
            <input type="number" id="em-pm" name="postMealsServed" min="1" value="${esc(rec.postMealsServed)}" required>
            <span class="error-msg"></span>
          </div>
          <div class="field">
            <label for="em-pw">Post Waste (kg) <span class="req">*</span></label>
            <input type="number" id="em-pw" name="postWasteKg" min="0" step="0.1" value="${esc(rec.postWasteKg)}" required>
            <span class="error-msg"></span>
          </div>
          <div class="field full">
            <label for="em-notes">Confounders &amp; Observation Notes</label>
            <textarea id="em-notes" name="notes" placeholder="Note weather, holidays, menu swaps, or attendance shifts...">${esc(rec.notes)}</textarea>
          </div>
        </div>
        <div class="form-actions">
          <button type="button" class="btn" data-close>Cancel</button>
          <button type="submit" class="btn btn-primary">${isEdit ? 'Save changes' : 'Save experiment'}</button>
        </div>
      </form>
    `,
    onMount(modalBody, close) {
      modalBody.querySelector('[data-close]').addEventListener('click', close);
      const f = modalBody.querySelector('#exp-modal-form');
      f.addEventListener('submit', async (e) => {
        e.preventDefault();
        if (!validateForm(f)) return;
        const fd = new FormData(f);
        const payload = {
          id: isEdit ? existing.id : uid('exp'),
          siteId: fd.get('siteId'),
          title: fd.get('title').trim(),
          dish: fd.get('dish').trim(),
          baselineStart: fd.get('baselineStart'),
          baselineEnd: fd.get('baselineEnd'),
          baselineMealsServed: Number(fd.get('baselineMealsServed')),
          baselineWasteKg: Number(fd.get('baselineWasteKg')),
          postStart: fd.get('postStart'),
          postEnd: fd.get('postEnd'),
          postMealsServed: Number(fd.get('postMealsServed')),
          postWasteKg: Number(fd.get('postWasteKg')),
          notes: fd.get('notes').trim(),
        };
        await saveEntity('experiments', payload, isEdit);
        toast(isEdit ? 'Experiment updated.' : 'Experiment saved.', 'ok');
        close();
        onDone();
      });
    },
  });
}

/* ---------- #12 Food Waste Digital Twin & Scenario Simulator ---------- */
function renderSimulatorTab(body) {
  body.innerHTML = `
    <div class="stack">
      <div class="row-wrap">
        <h2 style="font-size:1.25rem;">Food Waste Digital Twin &amp; Scenario Simulator</h2>
        ${sourceTag(false, 'Scenario estimate — NOT a live digital twin')}
      </div>

      ${notice(
        'Scenario estimate only',
        'Adjust the sliders below to compare two hypothetical preparation plans (e.g., <strong>100 portions vs 90 portions</strong>). Results are simple arithmetic estimates — <strong>not</strong> a live digital twin, sensor feed, or achieved impact.',
        'amber'
      )}

      <div class="grid grid-asym">
        <section class="card">
          <div class="card-header">
            <h3 class="card-title">Scenario Controls</h3>
          </div>
          <div class="card-body stack" style="gap:16px;">
            <div class="field slider-field">
              <div class="slider-head"><label for="sim-a">Scenario A: Prepared portions</label><span class="slider-val" id="sim-a-val">100</span></div>
              <input type="range" id="sim-a" min="30" max="400" step="5" value="100">
            </div>
            <div class="field slider-field">
              <div class="slider-head"><label for="sim-b">Scenario B: Prepared portions</label><span class="slider-val" id="sim-b-val">90</span></div>
              <input type="range" id="sim-b" min="30" max="400" step="5" value="90">
            </div>
            <div class="field slider-field">
              <div class="slider-head"><label for="sim-demand">Assumed actual diners</label><span class="slider-val" id="sim-demand-val">86</span></div>
              <input type="range" id="sim-demand" min="20" max="400" step="2" value="86">
            </div>
            <div class="field slider-field">
              <div class="slider-head"><label for="sim-kg">Average portion weight (kg)</label><span class="slider-val" id="sim-kg-val">0.35 kg</span></div>
              <input type="range" id="sim-kg" min="0.15" max="0.8" step="0.05" value="0.35">
            </div>
          </div>
        </section>

        <section class="card">
          <div class="card-header">
            <h3 class="card-title">Estimated Comparison</h3>
            ${sourceTag(false, 'Scenario estimate')}
          </div>
          <div class="card-body stack" style="gap:12px;">
            <div id="sim-output" class="grid grid-2"></div>
            <div id="sim-chart" class="chart-box short"></div>
          </div>
        </section>
      </div>
    </div>
  `;

  const sA = body.querySelector('#sim-a');
  const sB = body.querySelector('#sim-b');
  const sD = body.querySelector('#sim-demand');
  const sKg = body.querySelector('#sim-kg');

  function recalc() {
    const a = Number(sA.value);
    const b = Number(sB.value);
    const demand = Number(sD.value);
    const kg = Number(sKg.value);

    body.querySelector('#sim-a-val').textContent = `${a} portions`;
    body.querySelector('#sim-b-val').textContent = `${b} portions`;
    body.querySelector('#sim-demand-val').textContent = `${demand} diners`;
    body.querySelector('#sim-kg-val').textContent = `${kg.toFixed(2)} kg`;

    const surplusA = Math.max(0, a - demand);
    const shortA = Math.max(0, demand - a);
    const surplusB = Math.max(0, b - demand);
    const shortB = Math.max(0, demand - b);

    body.querySelector('#sim-output').innerHTML = `
      <div class="compare-box">
        <span class="cell-sub">Scenario A (${a} portions)</span>
        <div class="compare-stat">${(surplusA * kg).toFixed(1)} kg</div>
        <span class="cell-sub">Est. unserved: ${surplusA} portions · Shortfall risk: ${shortA} portions</span>
      </div>
      <div class="compare-box highlight">
        <span class="cell-sub">Scenario B (${b} portions)</span>
        <div class="compare-stat">${(surplusB * kg).toFixed(1)} kg</div>
        <span class="cell-sub">Est. unserved: ${surplusB} portions · Shortfall risk: ${shortB} portions</span>
      </div>
    `;

    renderChart('sim-chart', {
      type: 'bar',
      labels: ['Scenario A', 'Scenario B'],
      datasets: [
        { label: 'Est. Unserved (kg)', data: [Number((surplusA * kg).toFixed(1)), Number((surplusB * kg).toFixed(1))], color: '#F4AD45' },
        { label: 'Est. Shortfall (kg)', data: [Number((shortA * kg).toFixed(1)), Number((shortB * kg).toFixed(1))], color: '#E66F5D' },
      ],
      unit: 'kg',
      ariaLabel: 'Scenario A versus Scenario B comparison chart',
    });
  }

  [sA, sB, sD, sKg].forEach((el) => el.addEventListener('input', recalc));
  recalc();
}

/* ---------- #15 Ingredient Purchase Planner ---------- */
function renderPurchaseTab(body) {
  const plans = filterBySite(state.data.purchasePlans);

  body.innerHTML = `
    <div class="stack">
      <div class="row-wrap">
        <h2 style="font-size:1.25rem;">Ingredient Purchase Planner</h2>
        ${sourceTag(state.isLive, state.isLive ? 'Live backend' : 'Illustrative calculation')}
        <span class="spacer"></span>
        <button type="button" id="pur-export-btn" class="btn btn-sm">${icon('download', 14)} Export CSV</button>
        <button type="button" id="pur-add-btn" class="btn btn-primary btn-sm">${icon('plus', 14)} Add Plan</button>
      </div>

      ${notice(
        'Review & edit before ordering',
        'Illustrative suggestion formula: <code>max(0, Forecast need + Safety buffer − Current stock)</code>. Always verify physical pantry stock and upcoming events before placing orders.',
        'amber'
      )}

      <div class="card">
        <div class="card-body" style="padding:0;">
          <div class="table-wrap" style="border:0;border-radius:0;">
            <table class="table">
              <thead>
                <tr>
                  <th>Ingredient</th>
                  <th>Site</th>
                  <th>Current Stock</th>
                  <th>Forecast Need</th>
                  <th>Buffer</th>
                  <th>Formula Est.</th>
                  <th>Proposed Purchase</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                ${plans
                  .map((p) => {
                    const est = Math.max(0, (Number(p.forecastNeed) || 0) + (Number(p.safetyBuffer) || 0) - (Number(p.currentStock) || 0));
                    return `
                  <tr>
                    <td><span class="cell-primary">${esc(p.ingredient)}</span><span class="cell-sub">${esc(p.notes || '')}</span></td>
                    <td>${esc(getSiteName(p.siteId))}</td>
                    <td class="tabular">${esc(p.currentStock)} ${esc(p.unit)}</td>
                    <td class="tabular">${esc(p.forecastNeed)} ${esc(p.unit)}</td>
                    <td class="tabular">${esc(p.safetyBuffer)} ${esc(p.unit)}</td>
                    <td class="tabular" style="color:var(--ink-600);">${est} ${esc(p.unit)}</td>
                    <td class="tabular"><strong>${esc(p.proposedPurchase)} ${esc(p.unit)}</strong></td>
                    <td>
                      <div class="cell-actions">
                        <button type="button" class="btn btn-sm" data-pur-edit="${esc(p.id)}">${icon('edit', 13)} Edit</button>
                        <button type="button" class="btn btn-danger-outline btn-sm" data-pur-del="${esc(p.id)}">${icon('trash', 13)}</button>
                      </div>
                    </td>
                  </tr>`;
                  })
                  .join('') || `<tr><td colspan="8" style="text-align:center;padding:24px;color:var(--ink-600);">No purchase plans saved for this site.</td></tr>`}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  `;

  body.querySelector('#pur-add-btn').addEventListener('click', () => openPurchaseModal(null, () => renderPurchaseTab(body)));
  body.querySelector('#pur-export-btn').addEventListener('click', () => {
    exportCsv(
      'meal-mitra-purchase-planner.csv',
      [
        { label: 'Ingredient', key: 'ingredient' },
        { label: 'Site', value: (r) => getSiteName(r.siteId) },
        { label: 'Current Stock', key: 'currentStock' },
        { label: 'Forecast Need', key: 'forecastNeed' },
        { label: 'Safety Buffer', key: 'safetyBuffer' },
        { label: 'Proposed Purchase', key: 'proposedPurchase' },
        { label: 'Unit', key: 'unit' },
        { label: 'Notes', key: 'notes' },
      ],
      plans
    );
  });
  body.querySelectorAll('[data-pur-edit]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const rec = state.data.purchasePlans.find((x) => x.id === btn.dataset.purEdit);
      if (rec) openPurchaseModal(rec, () => renderPurchaseTab(body));
    });
  });
  body.querySelectorAll('[data-pur-del]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const ok = await confirmDialog({
        title: 'Delete purchase plan?',
        message: 'Remove this ingredient purchase plan entry?',
        confirmLabel: 'Delete',
        danger: true,
      });
      if (!ok) return;
      await deleteEntity('purchasePlans', btn.dataset.purDel);
      toast('Purchase plan removed.', 'ok');
      renderPurchaseTab(body);
    });
  });
}

function openPurchaseModal(existing, onDone) {
  const isEdit = Boolean(existing);
  const rec = existing || {
    siteId: state.siteId === 'all' ? state.data.sites[0]?.id || '' : state.siteId,
    ingredient: '',
    unit: 'kg',
    currentStock: 0,
    forecastNeed: 20,
    safetyBuffer: 2,
    proposedPurchase: 22,
    notes: '',
  };

  openModal({
    title: isEdit ? 'Edit Purchase Plan' : 'Add Ingredient Purchase Plan',
    bodyHtml: `
      <form id="pur-form" novalidate>
        <div class="form-grid">
          <div class="field">
            <label for="pf-ing">Ingredient <span class="req">*</span></label>
            <input id="pf-ing" name="ingredient" value="${esc(rec.ingredient)}" required>
            <span class="error-msg"></span>
          </div>
          <div class="field">
            <label for="pf-site">Site <span class="req">*</span></label>
            <select id="pf-site" name="siteId" required>${siteOptionsHtml(state.data.sites, rec.siteId)}</select>
            <span class="error-msg"></span>
          </div>
          <div class="field">
            <label for="pf-stock">Current Stock <span class="req">*</span></label>
            <input type="number" id="pf-stock" name="currentStock" min="0" step="0.5" value="${esc(rec.currentStock)}" required>
            <span class="error-msg"></span>
          </div>
          <div class="field">
            <label for="pf-need">Forecast Need <span class="req">*</span></label>
            <input type="number" id="pf-need" name="forecastNeed" min="0" step="0.5" value="${esc(rec.forecastNeed)}" required>
            <span class="error-msg"></span>
          </div>
          <div class="field">
            <label for="pf-buf">Safety Buffer</label>
            <input type="number" id="pf-buf" name="safetyBuffer" min="0" step="0.5" value="${esc(rec.safetyBuffer)}">
            <span class="error-msg"></span>
          </div>
          <div class="field">
            <label for="pf-unit">Unit</label>
            <select id="pf-unit" name="unit">
              ${['kg', 'litres', 'packets', 'boxes'].map((u) => `<option${u === rec.unit ? ' selected' : ''}>${u}</option>`).join('')}
            </select>
          </div>
          <div class="field full">
            <label for="pf-prop">Proposed Purchase Amount (editable) <span class="req">*</span></label>
            <input type="number" id="pf-prop" name="proposedPurchase" min="0" step="0.5" value="${esc(rec.proposedPurchase)}" required>
            <span class="help" id="pf-formula-hint">Formula suggestion updates automatically as you type; you can override manually.</span>
            <span class="error-msg"></span>
          </div>
          <div class="field full">
            <label for="pf-notes">Notes</label>
            <textarea id="pf-notes" name="notes">${esc(rec.notes)}</textarea>
          </div>
        </div>
        <div class="form-actions">
          <button type="button" class="btn" data-close>Cancel</button>
          <button type="submit" class="btn btn-primary">${isEdit ? 'Update plan' : 'Save plan'}</button>
        </div>
      </form>
    `,
    onMount(modalBody, close) {
      modalBody.querySelector('[data-close]').addEventListener('click', close);
      const f = modalBody.querySelector('#pur-form');
      const hint = modalBody.querySelector('#pf-formula-hint');
      const stock = f.querySelector('#pf-stock');
      const need = f.querySelector('#pf-need');
      const buf = f.querySelector('#pf-buf');
      const prop = f.querySelector('#pf-prop');

      const updateHint = () => {
        const calc = Math.max(0, (Number(need.value) || 0) + (Number(buf.value) || 0) - (Number(stock.value) || 0));
        hint.textContent = `Illustrative formula suggestion: ${calc} ${f.querySelector('#pf-unit').value}. You may override Proposed Purchase above.`;
        if (!isEdit) prop.value = calc;
      };
      [stock, need, buf].forEach((el) => el.addEventListener('input', updateHint));

      f.addEventListener('submit', async (e) => {
        e.preventDefault();
        if (!validateForm(f)) return;
        const fd = new FormData(f);
        const payload = {
          id: isEdit ? existing.id : uid('pur'),
          siteId: fd.get('siteId'),
          ingredient: fd.get('ingredient').trim(),
          unit: fd.get('unit'),
          currentStock: Number(fd.get('currentStock')),
          forecastNeed: Number(fd.get('forecastNeed')),
          safetyBuffer: Number(fd.get('safetyBuffer') || 0),
          proposedPurchase: Number(fd.get('proposedPurchase')),
          notes: fd.get('notes').trim(),
        };
        await saveEntity('purchasePlans', payload, isEdit);
        toast('Purchase plan saved.', 'ok');
        close();
        onDone();
      });
    },
  });
}

/* ---------- #16 Menu & Portion Insights ---------- */
function renderMenuInsightsTab(body) {
  const logs = filterBySite(state.data.wasteLogs);
  const byDish = new Map();
  logs.forEach((w) => {
    const key = w.dish;
    const entry = byDish.get(key) || { dish: key, category: w.category, entries: 0, totalWaste: 0, prepared: 0, served: 0, unit: w.unit };
    entry.entries += 1;
    entry.totalWaste += Number(w.quantity) || 0;
    entry.prepared += Number(w.prepared) || 0;
    entry.served += Number(w.mealsServed) || 0;
    byDish.set(key, entry);
  });
  const rows = [...byDish.values()].sort((a, b) => b.totalWaste - a.totalWaste);

  body.innerHTML = `
    <div class="stack">
      <div class="row-wrap">
        <h2 style="font-size:1.25rem;">Menu &amp; Portion Insights</h2>
        ${sourceTag(false, 'Derived from saved logs')}
      </div>

      <div class="card">
        <div class="card-body" style="padding:0;">
          <div class="table-wrap" style="border:0;border-radius:0;">
            <table class="table">
              <thead>
                <tr>
                  <th>Dish / Menu Item</th>
                  <th>Category</th>
                  <th>Logs</th>
                  <th>Prepared vs Served</th>
                  <th>Total Waste Logged</th>
                  <th>Investigation Status</th>
                  <th>Staff Notes</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                ${rows
                  .map((r) => {
                    const meta = state.data.menuFlags.find((m) => m.dish === r.dish) || { flagged: false, notes: '' };
                    return `
                  <tr>
                    <td><span class="cell-primary">${esc(r.dish)}</span></td>
                    <td>${esc(r.category)}</td>
                    <td class="tabular">${r.entries}</td>
                    <td class="tabular">${r.prepared || '—'} / ${r.served || '—'}</td>
                    <td class="tabular"><strong>${r.totalWaste.toFixed(1)} ${esc(r.unit)}</strong></td>
                    <td>${meta.flagged ? badge('Flagged for review', 'red', 'flag') : badge('Normal', 'neutral', 'check')}</td>
                    <td style="max-width:240px;"><span class="cell-sub" style="margin:0;">${esc(meta.notes || '—')}</span></td>
                    <td><button type="button" class="btn btn-sm" data-menu-edit="${esc(r.dish)}">${icon('flag', 13)} Note / Flag</button></td>
                  </tr>`;
                  })
                  .join('') || `<tr><td colspan="8" style="text-align:center;padding:24px;color:var(--ink-600);">No waste logs saved yet for this site.</td></tr>`}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  `;

  body.querySelectorAll('[data-menu-edit]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const dish = btn.dataset.menuEdit;
      const existing = state.data.menuFlags.find((m) => m.dish === dish) || { dish, flagged: false, notes: '' };
      openModal({
        title: `Menu Investigation Note — ${dish}`,
        bodyHtml: `
          <form id="menu-flag-form">
            <div class="stack" style="gap:12px;">
              <label class="checkbox-row">
                <input type="checkbox" name="flagged"${existing.flagged ? ' checked' : ''}>
                <span><strong>Flag this menu item for investigation</strong><br><small style="color:var(--ink-600);">Highlights this dish for kitchen review of portion size, batch timing, or recipe yield.</small></span>
              </label>
              <div class="field">
                <label for="mf-notes">Staff Notes</label>
                <textarea id="mf-notes" name="notes">${esc(existing.notes)}</textarea>
              </div>
            </div>
            <div class="form-actions">
              <button type="button" class="btn" data-close>Cancel</button>
              <button type="submit" class="btn btn-primary">Save note</button>
            </div>
          </form>
        `,
        onMount(modalBody, close) {
          modalBody.querySelector('[data-close]').addEventListener('click', close);
          modalBody.querySelector('#menu-flag-form').addEventListener('submit', async (e) => {
            e.preventDefault();
            const fd = new FormData(e.target);
            const flagged = fd.get('flagged') === 'on';
            const notes = fd.get('notes').trim();
            const prev = state.data.menuFlags.find((m) => m.dish === dish);
            const payload = {
              id: prev?.id || uid('mflag'),
              dish,
              flagged,
              notes,
            };
            await saveEntity('menuFlags', payload, Boolean(prev?.id));
            toast('Menu investigation note saved.', 'ok');
            close();
            renderMenuInsightsTab(body);
          });
        },
      });
    });
  });
}

/* ---------- #17 Event Pre-Planning ---------- */
function renderEventsTab(body) {
  const events = filterBySite(state.data.events);

  body.innerHTML = `
    <div class="stack">
      <div class="row-wrap">
        <h2 style="font-size:1.25rem;">Event Pre-Planning</h2>
        ${sourceTag(state.isLive, state.isLive ? 'Live FastAPI CRUD' : 'Local demo CRUD')}
        <span class="spacer"></span>
        <button type="button" id="evt-add-btn" class="btn btn-primary btn-sm">${icon('plus', 14)} Plan Event</button>
      </div>

      <div class="grid grid-2">
        ${
          events.length
            ? events
                .map(
                  (ev) => `
            <article class="card">
              <div class="card-header">
                <div>
                  <h3 class="card-title">${esc(ev.name)}</h3>
                  <p class="card-subtitle">${icon('calendar', 13)} ${fmtDate(ev.date)} · ${esc(getSiteName(ev.siteId))}</p>
                </div>
                ${badge(ev.status || 'Planned', ev.status === 'Rescue Requested' ? 'amber' : 'info', ev.status === 'Rescue Requested' ? 'truck' : 'calendar')}
              </div>
              <div class="card-body stack" style="gap:8px;">
                <p style="font-size:0.86rem;"><strong>Expected attendance:</strong> <span class="tabular">${esc(ev.expectedAttendance)}</span> guests</p>
                <p style="font-size:0.84rem;color:var(--ink-700);"><strong>Menu / prep notes:</strong> ${esc(ev.menuNotes || '—')}</p>
                <p style="font-size:0.84rem;color:var(--ink-700);"><strong>Pickup plan:</strong> ${esc(ev.pickupPlan || '—')}</p>
              </div>
              <div class="card-footer">
                <button type="button" class="btn btn-secondary btn-sm" data-evt-rescue="${esc(ev.id)}">${icon('truck', 13)} Post Rescue Request</button>
                <div class="cell-actions">
                  <button type="button" class="btn btn-sm" data-evt-edit="${esc(ev.id)}">${icon('edit', 13)} Edit</button>
                  <button type="button" class="btn btn-danger-outline btn-sm" data-evt-del="${esc(ev.id)}">${icon('trash', 13)}</button>
                </div>
              </div>
            </article>`
                )
                .join('')
            : `<div class="card" style="grid-column:1/-1;"><div class="empty-state"><p>No community events planned for this site.</p></div></div>`
        }
      </div>
    </div>
  `;

  body.querySelector('#evt-add-btn').addEventListener('click', () => openEventModal(null, () => renderEventsTab(body)));
  body.querySelectorAll('[data-evt-edit]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const ev = state.data.events.find((e) => e.id === btn.dataset.evtEdit);
      if (ev) openEventModal(ev, () => renderEventsTab(body));
    });
  });
  body.querySelectorAll('[data-evt-del]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const ok = await confirmDialog({
        title: 'Delete event plan?',
        message: 'Remove this event pre-plan from local demo storage?',
        confirmLabel: 'Delete',
        danger: true,
      });
      if (!ok) return;
      await deleteEntity('events', btn.dataset.evtDel);
      toast('Event deleted.', 'ok');
      renderEventsTab(body);
    });
  });
  body.querySelectorAll('[data-evt-rescue]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const ev = state.data.events.find((e) => e.id === btn.dataset.evtRescue);
      if (!ev) return;
      const ok = await confirmDialog({
        title: 'Create Rescue Request from Event?',
        message: `Draft a rescue request linked to "${ev.name}" on the Rescue Task Board? It will start as "Needs Human Review".`,
        confirmLabel: 'Create Request',
        note: 'Places request in "Needs Human Review" for human confirmation.',
      });
      if (!ok) return;
      await saveEntity('rescueTasks', {
        id: uid('rsc'),
        siteId: ev.siteId,
        batchId: '',
        title: `Event Surplus Plan: ${ev.name}`,
        category: 'Packed Meals',
        quantity: Math.max(5, Math.round(ev.expectedAttendance * 0.08)),
        unit: 'kg',
        status: 'Needs Human Review',
        priority: 'Normal',
        isEmergency: false,
        partnerId: '',
        volunteerId: '',
        pickupWindow: `${ev.date} (TBD — confirm post-event)`,
        notes: `Created from Event Pre-Planning. Pickup plan: ${ev.pickupPlan}`,
        createdAt: new Date().toISOString(),
        humanConfirmedBy: '',
      }, false);
      await saveEntity('events', { ...ev, status: 'Rescue Requested' }, true);
      pushNotification({
        siteId: ev.siteId,
        severity: 'amber',
        title: `Event rescue draft created: ${ev.name}`,
        message: 'Please review estimated surplus and assign details on Task Board.',
        link: '#/feature/18',
      });
      toast('Draft rescue request added to Task Board.', 'ok');
      renderEventsTab(body);
    });
  });
}

function openEventModal(existing, onDone) {
  const isEdit = Boolean(existing);
  const rec = existing || {
    siteId: state.siteId === 'all' ? state.data.sites[0]?.id || '' : state.siteId,
    name: '',
    date: relDate(3),
    expectedAttendance: 100,
    menuNotes: '',
    pickupPlan: '',
    status: 'Planned',
  };

  openModal({
    title: isEdit ? 'Edit Event Plan' : 'New Community Event Plan',
    bodyHtml: `
      <form id="evt-form" novalidate>
        <div class="form-grid">
          <div class="field full">
            <label for="ev-name">Event Name <span class="req">*</span></label>
            <input id="ev-name" name="name" value="${esc(rec.name)}" required>
            <span class="error-msg"></span>
          </div>
          <div class="field">
            <label for="ev-site">Site <span class="req">*</span></label>
            <select id="ev-site" name="siteId" required>${siteOptionsHtml(state.data.sites, rec.siteId)}</select>
            <span class="error-msg"></span>
          </div>
          <div class="field">
            <label for="ev-date">Event Date <span class="req">*</span></label>
            <input type="date" id="ev-date" name="date" value="${esc(rec.date)}" required>
            <span class="error-msg"></span>
          </div>
          <div class="field full">
            <label for="ev-att">Expected Attendance <span class="req">*</span></label>
            <input type="number" id="ev-att" name="expectedAttendance" min="1" max="50000" value="${esc(rec.expectedAttendance)}" required>
            <span class="error-msg"></span>
          </div>
          <div class="field full">
            <label for="ev-menu">Menu &amp; Preparation Notes</label>
            <textarea id="ev-menu" name="menuNotes">${esc(rec.menuNotes)}</textarea>
          </div>
          <div class="field full">
            <label for="ev-pick">Proposed Pickup Plan</label>
            <textarea id="ev-pick" name="pickupPlan" placeholder="When to call partners, containers needed, contact person...">${esc(rec.pickupPlan)}</textarea>
          </div>
        </div>
        <div class="form-actions">
          <button type="button" class="btn" data-close>Cancel</button>
          <button type="submit" class="btn btn-primary">${isEdit ? 'Save changes' : 'Create event'}</button>
        </div>
      </form>
    `,
    onMount(modalBody, close) {
      modalBody.querySelector('[data-close]').addEventListener('click', close);
      const f = modalBody.querySelector('#evt-form');
      f.addEventListener('submit', async (e) => {
        e.preventDefault();
        if (!validateForm(f)) return;
        const fd = new FormData(f);
        const payload = {
          id: isEdit ? existing.id : uid('evt'),
          siteId: fd.get('siteId'),
          name: fd.get('name').trim(),
          date: fd.get('date'),
          expectedAttendance: Number(fd.get('expectedAttendance')),
          menuNotes: fd.get('menuNotes').trim(),
          pickupPlan: fd.get('pickupPlan').trim(),
          status: rec.status || 'Planned',
        };
        await saveEntity('events', payload, isEdit);
        toast('Event plan saved.', 'ok');
        close();
        onDone();
      });
    },
  });
}
