import { icon } from './icons.js';
import { getSiteName } from '../state.js';

export function esc(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function fmtDate(dateStr) {
  if (!dateStr) return '—';
  const d = new Date(dateStr.includes('T') ? dateStr : `${dateStr}T12:00:00`);
  if (Number.isNaN(d.getTime())) return esc(dateStr);
  return d.toLocaleDateString(document.documentElement.lang === 'kn' ? 'kn-IN' : 'en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function fmtDateTime(dtStr) {
  if (!dtStr) return '—';
  const d = new Date(dtStr);
  if (Number.isNaN(d.getTime())) return esc(dtStr);
  return d.toLocaleString(document.documentElement.lang === 'kn' ? 'kn-IN' : 'en-IN', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function badge(label, variant = 'neutral', iconName = 'info') {
  return `<span class="badge badge-${variant}">${icon(iconName, 13)}<span>${esc(label)}</span></span>`;
}

export function rescueStatusBadge(status) {
  const map = {
    Draft: ['neutral', 'edit'],
    Posted: ['info', 'flag'],
    'Needs Human Review': ['red', 'alert'],
    'Match Proposed': ['amber', 'users'],
    Approved: ['forest', 'check'],
    'Pickup Arranged': ['info', 'truck'],
    Collected: ['amber', 'package'],
    'Recipient Confirmed': ['ok', 'checkCircle'],
    Cancelled: ['neutral', 'x'],
  };
  const [variant, ico] = map[status] || ['neutral', 'info'];
  return badge(status, variant, ico);
}

export function expiryBadge(expiryObj) {
  const iconMap = {
    expired: 'alert',
    today: 'clock',
    soon: 'clock',
    inDate: 'checkCircle',
    unknown: 'info',
  };
  const variantMap = {
    expired: 'red',
    today: 'red',
    soon: 'amber',
    inDate: 'ok',
    unknown: 'neutral',
  };
  return badge(expiryObj.label, variantMap[expiryObj.code] || 'neutral', iconMap[expiryObj.code] || 'info');
}

export function partnerReviewBadge(status) {
  if (status === 'Profile reviewed') return badge(status, 'ok', 'checkCircle');
  if (status === 'Review pending') return badge(status, 'amber', 'clock');
  return badge(status || 'Profile entered', 'neutral', 'info');
}

export function notice(title, body, variant = 'info', iconName = null) {
  const ico = iconName || (variant === 'red' || variant === 'amber' ? 'alert' : variant === 'ok' ? 'checkCircle' : 'info');
  return `
    <div class="notice ${variant}" role="note">
      <span class="notice-icon">${icon(ico, 18)}</span>
      <div class="notice-content">
        ${title ? `<strong>${esc(title)}</strong>` : ''}
        <span>${body}</span>
      </div>
    </div>
  `;
}

export function sourceTag(isLive = false, customLabel = null) {
  const label = customLabel || (isLive ? 'Live backend data' : 'Local browser storage');
  return `<span class="source-tag${isLive ? ' live' : ''}">${esc(label)}</span>`;
}

export function emptyState(title, message, actionHtml = '', iconName = 'package') {
  return `
    <div class="empty-state">
      <span class="empty-state-icon">${icon(iconName, 22)}</span>
      <h3>${esc(title)}</h3>
      <p>${esc(message)}</p>
      ${actionHtml}
    </div>
  `;
}

export function pageHeader({ breadcrumb = '', featureNum = null, title, subtitle = '', actionsHtml = '' }) {
  return `
    <div class="page-header">
      <div class="page-header-copy">
        ${breadcrumb ? `<div class="breadcrumb">${esc(breadcrumb)}</div>` : ''}
        <h1 class="page-title">
          <span>${esc(title)}</span>
        </h1>
        ${subtitle ? `<p class="page-subtitle">${esc(subtitle)}</p>` : ''}
      </div>
      ${actionsHtml ? `<div class="page-actions">${actionsHtml}</div>` : ''}
    </div>
  `;
}

export function renderTabs(tabs, activeTab, baseHash) {
  return `
    <div class="tabs" role="tablist">
      ${tabs
        .map(
          (tab) => `
        <button
          type="button"
          class="tab-btn${tab.id === activeTab ? ' active' : ''}"
          role="tab"
          aria-selected="${tab.id === activeTab ? 'true' : 'false'}"
          data-tab-target="${esc(tab.id)}"
          data-tab-href="${esc(`${baseHash}/${tab.id}`)}"
        >
          <span>${esc(tab.label)}</span>
        </button>`
        )
        .join('')}
    </div>
  `;
}

export function siteOptionsHtml(sites, selectedId = '', includeAll = false) {
  let html = includeAll ? `<option value="all"${selectedId === 'all' ? ' selected' : ''}>All sites</option>` : '';
  html += sites
    .map((s) => `<option value="${esc(s.id)}"${s.id === selectedId ? ' selected' : ''}>${esc(s.name)}</option>`)
    .join('');
  return html;
}

export function siteNameSafe(siteId) {
  return esc(getSiteName(siteId));
}

/* ==========================================================================
   Toast Notifications
   ========================================================================== */

export function toast(message, variant = 'ok', durationMs = 4200) {
  const container = document.getElementById('toast-container');
  if (!container) return;
  const el = document.createElement('div');
  el.className = `toast ${variant}`;
  el.setAttribute('role', 'status');
  const ico = variant === 'error' || variant === 'amber' ? 'alert' : 'checkCircle';
  el.innerHTML = `
    <span>${icon(ico, 17)}</span>
    <span>${esc(message)}</span>
    <button type="button" aria-label="Dismiss notification">&times;</button>
  `;
  const dismiss = () => {
    if (el.parentNode) el.parentNode.removeChild(el);
  };
  el.querySelector('button').addEventListener('click', dismiss);
  container.appendChild(el);
  setTimeout(dismiss, durationMs);
}

/* ==========================================================================
   Accessible Modal & Confirm Dialog
   ========================================================================== */

let activeModalCloseCb = null;
let lastFocusedEl = null;

export function openModal({ title, subtitle = '', bodyHtml = '', wide = false, onMount = null, onClose = null }) {
  const root = document.getElementById('modal-root');
  const dialog = document.getElementById('modal-dialog');
  const titleEl = document.getElementById('modal-title');
  const subEl = document.getElementById('modal-subtitle');
  const bodyEl = document.getElementById('modal-body');
  const closeBtn = document.getElementById('modal-close-btn');

  if (!root || !dialog) return;

  lastFocusedEl = document.activeElement;
  activeModalCloseCb = onClose;

  titleEl.textContent = title;
  if (subtitle) {
    subEl.textContent = subtitle;
    subEl.hidden = false;
  } else {
    subEl.textContent = '';
    subEl.hidden = true;
  }
  closeBtn.innerHTML = icon('x', 18);
  dialog.classList.toggle('wide', Boolean(wide));
  bodyEl.innerHTML = bodyHtml;

  root.hidden = false;
  document.body.style.overflow = 'hidden';

  if (typeof onMount === 'function') {
    onMount(bodyEl, closeModal);
  }

  // Focus first interactive element inside modal or the dialog itself
  requestAnimationFrame(() => {
    const focusable = bodyEl.querySelector('input, select, textarea, button:not([disabled]), [tabindex]:not([tabindex="-1"])');
    (focusable || dialog).focus();
  });
}

export function closeModal() {
  const root = document.getElementById('modal-root');
  if (!root || root.hidden) return;
  root.hidden = true;
  document.body.style.overflow = '';
  const cb = activeModalCloseCb;
  activeModalCloseCb = null;
  if (typeof cb === 'function') cb();
  if (lastFocusedEl && typeof lastFocusedEl.focus === 'function') {
    try {
      lastFocusedEl.focus();
    } catch {
      // ignore
    }
  }
}

export function confirmDialog({
  title,
  message,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  danger = false,
  note = '',
}) {
  return new Promise((resolve) => {
    let decided = false;
    openModal({
      title,
      bodyHtml: `
        <p style="color:var(--ink-700);margin-bottom:12px;">${esc(message)}</p>
        ${note ? notice('Important', esc(note), danger ? 'red' : 'amber') : ''}
        <div class="form-actions">
          <button type="button" class="btn" data-role="cancel">${esc(cancelLabel)}</button>
          <button type="button" class="btn ${danger ? 'btn-danger' : 'btn-primary'}" data-role="ok">${esc(confirmLabel)}</button>
        </div>
      `,
      onMount(body, close) {
        body.querySelector('[data-role="cancel"]').addEventListener('click', () => {
          decided = true;
          close();
          resolve(false);
        });
        body.querySelector('[data-role="ok"]').addEventListener('click', () => {
          decided = true;
          close();
          resolve(true);
        });
      },
      onClose() {
        if (!decided) resolve(false);
      },
    });
  });
}

/* ==========================================================================
   Form Validation Helper
   ========================================================================== */

export function validateForm(formEl) {
  let valid = true;
  formEl.querySelectorAll('.field.invalid').forEach((f) => f.classList.remove('invalid'));

  const controls = formEl.querySelectorAll('input[name], select[name], textarea[name]');
  controls.forEach((ctrl) => {
    const field = ctrl.closest('.field');
    if (!field || ctrl.disabled) return;
    const errEl = field.querySelector('.error-msg');
    let msg = '';

    const val = ctrl.value.trim();
    if (ctrl.required && !val) {
      msg = 'This field is required.';
    } else if (ctrl.type === 'number' && val !== '') {
      const num = Number(val);
      if (Number.isNaN(num)) {
        msg = 'Enter a valid number.';
      } else if (ctrl.min !== '' && num < Number(ctrl.min)) {
        msg = `Value must be at least ${ctrl.min}.`;
      } else if (ctrl.max !== '' && num > Number(ctrl.max)) {
        msg = `Value must be at most ${ctrl.max}.`;
      }
    } else if (ctrl.minLength > 0 && val && val.length < ctrl.minLength) {
      msg = `Enter at least ${ctrl.minLength} characters.`;
    }

    if (msg) {
      valid = false;
      field.classList.add('invalid');
      if (errEl) errEl.textContent = msg;
    }
  });

  if (!valid) {
    const firstBad = formEl.querySelector('.field.invalid input, .field.invalid select, .field.invalid textarea');
    if (firstBad) firstBad.focus();
  }
  return valid;
}

/* ==========================================================================
   CSV Export Helper (with formula-injection protection)
   ========================================================================== */

function csvSafeCell(v) {
  const s = String(v ?? '');
  const neutralized = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
  return `"${neutralized.replace(/"/g, '""')}"`;
}

export function exportCsv(filename, columns, rows) {
  const header = columns.map((c) => csvSafeCell(c.label)).join(',');
  const body = rows.map((row) =>
    columns
      .map((c) => {
        const val = typeof c.value === 'function' ? c.value(row) : row[c.key];
        return csvSafeCell(val);
      })
      .join(',')
  );
  const csv = [header, ...body].join('\r\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  toast(`Exported ${rows.length} row(s) to ${filename}.`, 'ok');
}

export function downloadJson(filename, payload) {
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
