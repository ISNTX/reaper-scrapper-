'use strict';

// ============================================================
// Reaper Scrapper — Frontend App
// ============================================================

const CATEGORY_META = {
  seo:           { icon: '🔍', label: 'SEO' },
  performance:   { icon: '⚡', label: 'Performance' },
  accessibility: { icon: '♿', label: 'Accessibility' },
  security:      { icon: '🔒', label: 'Security' },
  links:         { icon: '🔗', label: 'Links' },
  mobile:        { icon: '📱', label: 'Mobile' },
};

let currentAuditData = null;

// ── DOM refs ──────────────────────────────────────────────
const auditForm       = document.getElementById('auditForm');
const urlInput        = document.getElementById('urlInput');
const auditBtn        = document.getElementById('auditBtn');
const btnText         = document.getElementById('btnText');
const btnSpinner      = document.getElementById('btnSpinner');
const formError       = document.getElementById('formError');
const progressSection = document.getElementById('progressSection');
const progressBar     = document.getElementById('progressBar');
const progressLabel   = document.getElementById('progressLabel');
const resultsSection  = document.getElementById('results');
const overallNumber   = document.getElementById('overallNumber');
const ringFill        = document.getElementById('ringFill');
const auditedUrl      = document.getElementById('auditedUrl');
const overallStats    = document.getElementById('overallStats');
const categoriesGrid  = document.getElementById('categoriesGrid');
const exportBtn       = document.getElementById('exportBtn');

// ── Event Listeners ───────────────────────────────────────
auditForm.addEventListener('submit', (e) => {
  e.preventDefault();
  startAudit();
});

exportBtn.addEventListener('click', () => {
  if (!currentAuditData) return;
  const blob = new Blob([JSON.stringify(currentAuditData, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  const domain = safeHostname(currentAuditData.url);
  a.download = `audit-${domain}-${Date.now()}.json`;
  a.click();
  URL.revokeObjectURL(a.href);
});

// ── Main Audit Flow ───────────────────────────────────────
async function startAudit() {
  const url = urlInput.value.trim();
  if (!url) {
    showError('Please enter a URL to audit.');
    return;
  }

  hideError();
  setLoading(true);
  showProgress();
  hideResults();

  const progressSteps = [
    { pct: 10, msg: 'Fetching page…' },
    { pct: 30, msg: 'Analyzing SEO…' },
    { pct: 50, msg: 'Checking performance…' },
    { pct: 65, msg: 'Running accessibility checks…' },
    { pct: 78, msg: 'Auditing security headers…' },
    { pct: 88, msg: 'Checking links…' },
    { pct: 95, msg: 'Finishing up…' },
  ];

  let stepIdx = 0;
  const progressInterval = setInterval(() => {
    if (stepIdx < progressSteps.length) {
      const step = progressSteps[stepIdx++];
      setProgress(step.pct, step.msg);
    }
  }, 600);

  try {
    const response = await fetch('/api/audit', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url }),
    });

    clearInterval(progressInterval);
    setProgress(100, 'Audit complete!');

    if (!response.ok) {
      const err = await response.json().catch(() => ({ error: 'Unknown error' }));
      throw new Error(err.error || `Server error: ${response.status}`);
    }

    const data = await response.json();
    currentAuditData = data;

    setTimeout(() => {
      hideProgress();
      renderResults(data);
      setLoading(false);
    }, 400);

  } catch (err) {
    clearInterval(progressInterval);
    hideProgress();
    showError(err.message || 'Audit failed. Please check the URL and try again.');
    setLoading(false);
  }
}

// ── Render Results ────────────────────────────────────────
function renderResults(data) {
  // Overall score
  const score = data.overallScore;
  overallNumber.textContent = score;
  overallNumber.style.color = scoreColor(score);

  // Ring animation
  const circumference = 326.7;
  const offset = circumference - (score / 100) * circumference;
  ringFill.style.strokeDashoffset = offset;
  ringFill.style.stroke = scoreColor(score);

  // Meta info
  auditedUrl.textContent = data.finalUrl || data.url;
  overallStats.innerHTML = buildStatBadges(data);

  // Categories
  categoriesGrid.innerHTML = '';
  for (const [key, meta] of Object.entries(CATEGORY_META)) {
    const catData = data.categories[key];
    if (!catData) continue;
    categoriesGrid.appendChild(buildCategoryCard(key, meta, catData));
  }

  // Show section
  resultsSection.classList.remove('hidden');
  resultsSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function buildStatBadges(data) {
  const { meta } = data;
  const parts = [];
  if (meta.responseTime) parts.push(`<div class="stat-badge">Response: <span>${meta.responseTime}ms</span></div>`);
  if (meta.contentLength) parts.push(`<div class="stat-badge">HTML Size: <span>${(meta.contentLength / 1024).toFixed(1)} KB</span></div>`);
  if (meta.statusCode) parts.push(`<div class="stat-badge">HTTP: <span>${meta.statusCode}</span></div>`);
  if (data.auditedAt) {
    const d = new Date(data.auditedAt);
    parts.push(`<div class="stat-badge">Audited: <span>${d.toLocaleTimeString()}</span></div>`);
  }
  return parts.join('');
}

function buildCategoryCard(key, meta, catData) {
  const card = document.createElement('div');
  card.className = 'cat-card';
  card.setAttribute('data-category', key);

  const score = catData.score ?? 0;
  const pillClass = score >= 70 ? 'score-green' : score >= 40 ? 'score-yellow' : 'score-red';
  const barColor = score >= 70 ? 'var(--green)' : score >= 40 ? 'var(--orange)' : 'var(--red)';

  const findingsHTML = (catData.findings || []).map(f => {
    const icon = f.status === 'pass' ? '✅' : f.status === 'fail' ? '❌' : '⚠️';
    return `<li class="finding-item">
      <span class="finding-icon">${icon}</span>
      <div class="finding-text">
        <span class="finding-label">${escapeHTML(f.label || '')}</span>
        <span class="finding-desc">${escapeHTML(f.description || '')}</span>
      </div>
    </li>`;
  }).join('');

  const suggestionsHTML = (catData.suggestions || []).length > 0
    ? `<div class="suggestions-section">
        <div class="suggestions-title">💡 Suggestions</div>
        <ul class="suggestions-list">
          ${catData.suggestions.map(s => `<li class="suggestion-item">${escapeHTML(s)}</li>`).join('')}
        </ul>
      </div>`
    : '';

  card.innerHTML = `
    <div class="cat-header" role="button" tabindex="0" aria-expanded="false">
      <div class="cat-header-left">
        <span class="cat-icon">${meta.icon}</span>
        <span class="cat-name">${meta.label}</span>
      </div>
      <div style="display:flex;align-items:center;gap:10px;">
        <span class="cat-score-pill ${pillClass}">${score}/100</span>
        <span class="cat-chevron">▼</span>
      </div>
    </div>
    <div class="cat-score-bar-wrap">
      <div class="cat-score-bar" style="width:0%;background:${barColor};"></div>
    </div>
    <div class="cat-body">
      <ul class="findings-list">${findingsHTML}</ul>
      ${suggestionsHTML}
    </div>`;

  // Toggle open/close
  const header = card.querySelector('.cat-header');
  header.addEventListener('click', () => toggleCard(card));
  header.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggleCard(card); }
  });

  // Animate bar after a tick
  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      card.querySelector('.cat-score-bar').style.width = `${score}%`;
    });
  });

  return card;
}

function toggleCard(card) {
  const isOpen = card.classList.contains('open');
  card.classList.toggle('open', !isOpen);
  card.querySelector('.cat-header').setAttribute('aria-expanded', String(!isOpen));
}

// ── Helpers ───────────────────────────────────────────────
function scoreColor(score) {
  if (score >= 70) return 'var(--green)';
  if (score >= 40) return 'var(--orange)';
  return 'var(--red)';
}

function escapeHTML(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function safeHostname(url) {
  try { return new URL(url).hostname.replace(/[^a-z0-9.-]/gi, '_'); }
  catch { return 'page'; }
}

function setLoading(loading) {
  auditBtn.disabled = loading;
  btnText.classList.toggle('hidden', loading);
  btnSpinner.classList.toggle('hidden', !loading);
}

function showProgress() { progressSection.classList.remove('hidden'); setProgress(5, 'Starting audit…'); }
function hideProgress() { progressSection.classList.add('hidden'); }
function setProgress(pct, msg) {
  progressBar.style.width = `${pct}%`;
  progressLabel.textContent = msg;
}

function showError(msg) {
  formError.textContent = msg;
  formError.classList.remove('hidden');
}
function hideError() { formError.classList.add('hidden'); }

function hideResults() { resultsSection.classList.add('hidden'); }
