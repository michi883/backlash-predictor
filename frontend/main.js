// ── State ────────────────────────────────────────────────────────
let currentResults = null;
let previousResults = null;
let currentText = '';
let selectedFile = null;
let samplesData = [];

// ── DOM Refs ────────────────────────────────────────────────────
const $ = (sel) => document.querySelector(sel);
const inputSection = $('#input-section');
const loadingSection = $('#loading-section');
const resultsSection = $('#results-section');
const analyzeBtn = $('#analyze-btn');
const btnText = $('#btn-text');
const btnLoadingBar = $('#btn-loading-bar');
const textInput = $('#text-input');
const fileInput = $('#file-input');
const uploadArea = $('#upload-area');
const filePreview = $('#file-preview');
const previewImage = $('#preview-image');
const previewName = $('#preview-name');
const clearFileBtn = $('#clear-file');
const demoButtons = $('#demo-buttons');
const loadingStage = $('#loading-stage');
const stepExtract = $('#step-extract');
const stepEvaluate = $('#step-evaluate');
const exportBtn = $('#export-btn');
const shareBtn = $('#share-btn');
const newAnalysisBtn = $('#new-analysis-btn');
const charCount = $('#char-count');
const stickyBadge = $('#sticky-badge');
const stickyScore = $('#sticky-score');

// ── Init ─────────────────────────────────────────────────────────
async function init() {
    loadSamples();
    setupTabs();
    setupUpload();
    setupInputWatcher();
    setupStickyBadge();
    analyzeBtn.addEventListener('click', runAnalysis);
    exportBtn.addEventListener('click', exportReport);
    shareBtn.addEventListener('click', shareResults);
    newAnalysisBtn.addEventListener('click', resetToInput);
}

// ── Load Demo Samples ────────────────────────────────────────────
async function loadSamples() {
    try {
        const res = await fetch('/api/samples');
        samplesData = await res.json();
        const riskPreview = { low: '18', high: '78', borderline: '55' };
        const riskIcons = { low: '🟢', high: '🔴', borderline: '🟡' };

        samplesData.forEach(sample => {
            const chip = document.createElement('button');
            chip.className = 'demo-chip';
            chip.title = sample.description;
            chip.innerHTML = `
                <span class="chip-dot risk-${sample.risk_level}"></span>
                <span>${sample.name}</span>
                <span class="chip-score">~${riskPreview[sample.risk_level]} risk</span>`;
            chip.addEventListener('click', () => {
                textInput.value = sample.text;
                clearFile();
                updateAnalyzeButton();
                updateCharCount();
                // Switch to text tab
                activateTab('text');
            });
            demoButtons.appendChild(chip);
        });
    } catch (e) {
        console.warn('Failed to load demo samples:', e);
    }
}

// ── Tabs ─────────────────────────────────────────────────────────
function setupTabs() {
    const tabText = $('#tab-text');
    const tabUpload = $('#tab-upload');
    const indicator = $('#tab-indicator');

    tabText.addEventListener('click', () => activateTab('text'));
    tabUpload.addEventListener('click', () => activateTab('upload'));
}

function activateTab(tab) {
    const tabText = $('#tab-text');
    const tabUpload = $('#tab-upload');
    const indicator = $('#tab-indicator');
    const panelText = $('#panel-text');
    const panelUpload = $('#panel-upload');

    if (tab === 'text') {
        tabText.classList.add('active');
        tabUpload.classList.remove('active');
        panelText.classList.add('active');
        panelUpload.classList.remove('active');
        indicator.classList.remove('right');
    } else {
        tabUpload.classList.add('active');
        tabText.classList.remove('active');
        panelUpload.classList.add('active');
        panelText.classList.remove('active');
        indicator.classList.add('right');
    }
}

// ── File Upload ──────────────────────────────────────────────────
function setupUpload() {
    uploadArea.addEventListener('click', () => fileInput.click());
    uploadArea.addEventListener('dragover', e => { e.preventDefault(); uploadArea.style.borderColor = 'var(--accent)'; });
    uploadArea.addEventListener('dragleave', () => { uploadArea.style.borderColor = ''; });
    uploadArea.addEventListener('drop', e => {
        e.preventDefault();
        uploadArea.style.borderColor = '';
        if (e.dataTransfer.files.length) handleFile(e.dataTransfer.files[0]);
    });
    fileInput.addEventListener('change', () => {
        if (fileInput.files.length) handleFile(fileInput.files[0]);
    });
    clearFileBtn.addEventListener('click', clearFile);
}

function handleFile(file) {
    const allowed = ['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'application/pdf'];
    if (!allowed.includes(file.type)) {
        showError('Unsupported file type. Please upload an image or PDF.');
        return;
    }
    if (file.size > 10 * 1024 * 1024) {
        showError('File too large. Maximum size is 10MB.');
        return;
    }
    selectedFile = file;
    previewName.textContent = file.name;
    if (file.type.startsWith('image/')) {
        previewImage.src = URL.createObjectURL(file);
        previewImage.style.display = 'block';
    } else {
        previewImage.style.display = 'none';
    }
    filePreview.classList.remove('hidden');
    uploadArea.style.display = 'none';
    updateAnalyzeButton();
}

function clearFile() {
    selectedFile = null;
    fileInput.value = '';
    filePreview.classList.add('hidden');
    previewImage.src = '';
    uploadArea.style.display = '';
    updateAnalyzeButton();
}

// ── Input Watcher ────────────────────────────────────────────────
function setupInputWatcher() {
    textInput.addEventListener('input', () => {
        updateAnalyzeButton();
        updateCharCount();
    });
}

function updateAnalyzeButton() {
    const hasInput = textInput.value.trim().length > 0 || selectedFile;
    analyzeBtn.disabled = !hasInput;
}

function updateCharCount() {
    const len = textInput.value.length;
    charCount.textContent = `${len.toLocaleString()} character${len !== 1 ? 's' : ''}`;
}

// ── Sticky Badge ─────────────────────────────────────────────────
function setupStickyBadge() {
    window.addEventListener('scroll', () => {
        if (!currentResults) {
            stickyBadge.classList.remove('visible');
            return;
        }
        const hero = $('#hero-score');
        if (!hero) return;
        const rect = hero.getBoundingClientRect();
        if (rect.bottom < 0) {
            stickyBadge.classList.add('visible');
        } else {
            stickyBadge.classList.remove('visible');
        }
    });
}

// ── Streaming Analysis ───────────────────────────────────────────
async function runAnalysis() {
    const text = textInput.value.trim();
    currentText = text;

    showSection('loading');
    resetLoadingSteps();
    analyzeBtn.classList.add('loading');

    const formData = new FormData();
    if (selectedFile) formData.append('file', selectedFile);
    if (text) formData.append('text', text);

    try {
        const response = await fetch('/api/analyze', { method: 'POST', body: formData });
        await processStream(response);
    } catch (err) {
        showError('Analysis failed: ' + err.message);
        showSection('input');
    }
    analyzeBtn.classList.remove('loading');
    btnLoadingBar.style.width = '0';
}

async function runReanalysis(revisedText) {
    previousResults = { ...currentResults };
    currentText = revisedText;

    showSection('loading');
    resetLoadingSteps();

    try {
        const response = await fetch('/api/rewrite', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ text: revisedText })
        });
        await processStream(response, true);
    } catch (err) {
        showError('Re-analysis failed: ' + err.message);
        showSection('results');
    }
}

async function processStream(response, isReanalysis = false) {
    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';

    while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop();
        for (const line of lines) {
            if (!line.trim()) continue;
            try {
                const msg = JSON.parse(line);
                handleStreamMessage(msg, isReanalysis);
            } catch (e) {
                console.warn('Parse error:', e, line);
            }
        }
    }
}

function handleStreamMessage(msg, isReanalysis) {
    switch (msg.stage) {
        case 'extracting':
            loadingStage.textContent = 'Extracting content...';
            stepExtract.classList.add('active');
            break;
        case 'extracted':
            stepExtract.classList.remove('active');
            stepExtract.classList.add('done');
            break;
        case 'evaluating':
            loadingStage.textContent = 'Evaluating audiences & scoring risks...';
            stepEvaluate.classList.add('active');
            break;
        case 'complete':
            stepEvaluate.classList.remove('active');
            stepEvaluate.classList.add('done');
            currentResults = msg.data;
            renderResults(isReanalysis);
            showSection('results');
            break;
        case 'error':
            showError(`${msg.data.error}: ${msg.data.detail}`);
            showSection('input');
            break;
    }
}

// ── Section Visibility ───────────────────────────────────────────
function showSection(name) {
    inputSection.classList.toggle('hidden', name !== 'input');
    loadingSection.classList.toggle('hidden', name !== 'loading');
    resultsSection.classList.toggle('hidden', name !== 'results');
    stickyBadge.classList.toggle('hidden', name !== 'results');
    if (name !== 'results') stickyBadge.classList.remove('visible');
    if (name === 'results') window.scrollTo({ top: 0, behavior: 'smooth' });
}

function resetLoadingSteps() {
    loadingStage.textContent = 'Initializing analysis...';
    [stepExtract, stepEvaluate].forEach(el => el.classList.remove('active', 'done'));
}

// ── Render Results ───────────────────────────────────────────────
function renderResults(isReanalysis = false) {
    if (!currentResults) return;

    const scores = currentResults.risk_scores;
    renderHeroScore(scores);
    renderVerdict(scores);
    renderRadarChart(scores);
    renderGauges(scores);
    renderExtraction(currentResults.extraction);
    renderAudiences(currentResults.audiences);
    renderPhrasesWithRewrites(currentResults.high_risk_phrases, currentResults.rewrite_suggestions);

    // Update sticky badge
    stickyScore.textContent = Math.round(scores.backlash_score);
    stickyScore.style.color = riskColorValue(scores.backlash_score);

    if (isReanalysis && previousResults) {
        renderComparison(previousResults.risk_scores, currentResults.risk_scores);
    } else {
        $('#comparison-section').classList.add('hidden');
    }
}

// ── Hero Score ────────────────────────────────────────────────────
function renderHeroScore(scores) {
    const hero = $('#hero-score');
    const value = Math.round(scores.backlash_score);
    const el = $('#hero-score-value');

    animateNumber(el, 0, value, 1200);

    // Dynamic gradient color
    const color = riskColorValue(value);
    el.style.color = color;

    // Subtle glow behind score
    hero.style.boxShadow = `inset 0 0 80px ${color}11`;
    hero.style.borderColor = `${color}25`;

    hero.classList.add('reveal');
}

function animateNumber(el, from, to, duration) {
    const start = performance.now();
    const update = (now) => {
        const progress = Math.min((now - start) / duration, 1);
        const eased = 1 - Math.pow(1 - progress, 3);
        const current = Math.round(from + (to - from) * eased);
        el.textContent = current;
        // Dynamic color transition as number counts up
        el.style.color = riskColorValue(current);
        if (progress < 1) requestAnimationFrame(update);
    };
    requestAnimationFrame(update);
}

// ── Verdict Banner ───────────────────────────────────────────────
function renderVerdict(scores) {
    const el = $('#verdict-text');
    const s = scores.backlash_score;

    const dims = [
        { key: 'overclaim_risk', name: 'overclaims' },
        { key: 'tone_mismatch_risk', name: 'tone' },
        { key: 'authenticity_risk', name: 'authenticity' },
        { key: 'inclusivity_sensitivity', name: 'inclusivity framing' }
    ];

    // Find the highest risk dimension
    const highest = dims.reduce((a, b) => (scores[a.key] > scores[b.key] ? a : b));

    if (s <= 20) {
        el.textContent = 'This campaign will land. Clean messaging across the board.';
    } else if (s <= 40) {
        el.textContent = `This campaign is solid. Watch the ${highest.name}.`;
    } else if (s <= 60) {
        el.textContent = `Proceed with caution. The ${highest.name} needs attention before launch.`;
    } else if (s <= 80) {
        el.textContent = `This campaign has real exposure. Fix the ${highest.name} before it becomes a story.`;
    } else {
        el.textContent = `Do not launch. The ${highest.name} alone could dominate the conversation.`;
    }

    el.style.color = riskColorValue(s);
    $('#verdict-banner').classList.add('reveal', 'reveal-delay-1');
}

// ── Radar Chart ──────────────────────────────────────────────────
function renderRadarChart(scores) {
    const canvas = $('#radar-canvas');
    const ctx = canvas.getContext('2d');
    const dpr = window.devicePixelRatio || 1;

    canvas.width = 420 * dpr;
    canvas.height = 420 * dpr;
    canvas.style.width = '420px';
    canvas.style.height = '420px';
    ctx.scale(dpr, dpr);

    const cx = 210, cy = 210, maxR = 110;
    const dims = [
        { key: 'overclaim_risk', label: 'Overclaim' },
        { key: 'tone_mismatch_risk', label: 'Tone' },
        { key: 'authenticity_risk', label: 'Authenticity' },
        { key: 'inclusivity_sensitivity', label: 'Inclusivity' }
    ];

    ctx.clearRect(0, 0, 420, 420);

    // Grid circles
    for (let i = 1; i <= 4; i++) {
        const r = (maxR / 4) * i;
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(255,255,255,0.06)';
        ctx.lineWidth = 1;
        ctx.stroke();
    }

    // Axis lines + labels
    const n = dims.length;
    dims.forEach((d, i) => {
        const angle = (Math.PI * 2 * i) / n - Math.PI / 2;
        const ex = cx + Math.cos(angle) * maxR;
        const ey = cy + Math.sin(angle) * maxR;

        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(ex, ey);
        ctx.strokeStyle = 'rgba(255,255,255,0.05)';
        ctx.lineWidth = 1;
        ctx.stroke();

        // Labels
        const lx = cx + Math.cos(angle) * (maxR + 24);
        const ly = cy + Math.sin(angle) * (maxR + 24);
        ctx.fillStyle = '#8b8b9e';
        ctx.font = '11px Plus Jakarta Sans, sans-serif';

        // Alignment based on position
        if (Math.abs(Math.cos(angle)) < 0.1) {
            ctx.textAlign = 'center';
        } else {
            ctx.textAlign = Math.cos(angle) > 0 ? 'left' : 'right';
        }

        ctx.textBaseline = 'middle';
        ctx.fillText(d.label, lx, ly);
    });

    // Animate the shape
    animateRadar(ctx, cx, cy, maxR, dims, scores, n);
}

function animateRadar(ctx, cx, cy, maxR, dims, scores, n) {
    const duration = 800;
    const start = performance.now();

    function draw(now) {
        const progress = Math.min((now - start) / duration, 1);
        const eased = 1 - Math.pow(1 - progress, 3);

        // Clear only the data area (preserve grid)
        ctx.save();
        ctx.globalCompositeOperation = 'destination-out';
        ctx.fillStyle = 'rgba(0,0,0,1)';
        ctx.beginPath();
        ctx.arc(cx, cy, maxR - 1, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        // Redraw grid
        for (let i = 1; i <= 4; i++) {
            const r = (maxR / 4) * i;
            ctx.beginPath();
            ctx.arc(cx, cy, r, 0, Math.PI * 2);
            ctx.strokeStyle = 'rgba(255,255,255,0.06)';
            ctx.lineWidth = 1;
            ctx.stroke();
        }

        dims.forEach((d, i) => {
            const angle = (Math.PI * 2 * i) / n - Math.PI / 2;
            ctx.beginPath();
            ctx.moveTo(cx, cy);
            ctx.lineTo(cx + Math.cos(angle) * maxR, cy + Math.sin(angle) * maxR);
            ctx.strokeStyle = 'rgba(255,255,255,0.05)';
            ctx.stroke();
        });

        // Data shape
        ctx.beginPath();
        dims.forEach((d, i) => {
            const angle = (Math.PI * 2 * i) / n - Math.PI / 2;
            const val = ((scores[d.key] || 0) / 100) * maxR * eased;
            const x = cx + Math.cos(angle) * val;
            const y = cy + Math.sin(angle) * val;
            if (i === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
        });
        ctx.closePath();
        ctx.fillStyle = 'rgba(99, 102, 241, 0.15)';
        ctx.fill();
        ctx.strokeStyle = '#6366f1';
        ctx.lineWidth = 2;
        ctx.stroke();

        // Data points
        dims.forEach((d, i) => {
            const angle = (Math.PI * 2 * i) / n - Math.PI / 2;
            const val = ((scores[d.key] || 0) / 100) * maxR * eased;
            const x = cx + Math.cos(angle) * val;
            const y = cy + Math.sin(angle) * val;
            ctx.beginPath();
            ctx.arc(x, y, 3.5, 0, Math.PI * 2);
            ctx.fillStyle = riskColorValue(scores[d.key] || 0);
            ctx.fill();
        });

        if (progress < 1) requestAnimationFrame(draw);
    }

    requestAnimationFrame(draw);
}

// ── Radial Gauges ────────────────────────────────────────────────
function renderGauges(scores) {
    const gauges = [
        { id: 'gauge-overclaim', val: 'gval-overclaim', key: 'overclaim_risk', delay: 0 },
        { id: 'gauge-tone', val: 'gval-tone', key: 'tone_mismatch_risk', delay: 150 },
        { id: 'gauge-authenticity', val: 'gval-authenticity', key: 'authenticity_risk', delay: 300 },
        { id: 'gauge-inclusivity', val: 'gval-inclusivity', key: 'inclusivity_sensitivity', delay: 450 }
    ];

    gauges.forEach(g => {
        const score = Math.round(scores[g.key] || 0);
        const valEl = $(`#${g.val}`);
        setTimeout(() => {
            drawGauge(`#${g.id}`, score);
            animateNumber(valEl, 0, score, 800);
        }, g.delay);
    });

    $('.risk-visual-row').classList.add('reveal', 'reveal-delay-2');
}

function drawGauge(selector, score) {
    const canvas = $(selector);
    const ctx = canvas.getContext('2d');
    const dpr = window.devicePixelRatio || 1;

    canvas.width = 120 * dpr;
    canvas.height = 120 * dpr;
    canvas.style.width = '120px';
    canvas.style.height = '120px';
    ctx.scale(dpr, dpr);

    const cx = 60, cy = 65, r = 44;
    const startAngle = Math.PI * 0.8;
    const endAngle = Math.PI * 2.2;
    const totalArc = endAngle - startAngle;

    // Background arc
    ctx.beginPath();
    ctx.arc(cx, cy, r, startAngle, endAngle);
    ctx.strokeStyle = 'rgba(255,255,255,0.06)';
    ctx.lineWidth = 7;
    ctx.lineCap = 'round';
    ctx.stroke();

    // Animated fill arc
    const duration = 800;
    const start = performance.now();
    const color = riskColorValue(score);

    function draw(now) {
        const progress = Math.min((now - start) / duration, 1);
        const eased = 1 - Math.pow(1 - progress, 3);
        const fillAngle = startAngle + totalArc * (score / 100) * eased;

        // Clear and redraw background
        ctx.clearRect(0, 0, 120, 120);
        ctx.beginPath();
        ctx.arc(cx, cy, r, startAngle, endAngle);
        ctx.strokeStyle = 'rgba(255,255,255,0.06)';
        ctx.lineWidth = 7;
        ctx.lineCap = 'round';
        ctx.stroke();

        // Fill arc
        if (score > 0) {
            ctx.beginPath();
            ctx.arc(cx, cy, r, startAngle, fillAngle);
            ctx.strokeStyle = color;
            ctx.lineWidth = 7;
            ctx.lineCap = 'round';
            ctx.stroke();
        }

        if (progress < 1) requestAnimationFrame(draw);
    }

    requestAnimationFrame(draw);
}

// ── Risk Color ───────────────────────────────────────────────────
function riskColorValue(score) {
    if (score <= 25) return '#34d399';
    if (score <= 50) return '#fbbf24';
    if (score <= 75) return '#fb923c';
    return '#f87171';
}

// ── Extraction (Accordion) ───────────────────────────────────────
function renderExtraction(extraction) {
    const container = $('#extraction-content');
    if (!extraction) { container.innerHTML = '<p style="color:var(--text-muted)">No content extracted</p>'; return; }

    const fields = [
        { key: 'headline', label: 'Headline', open: true },
        { key: 'claims', label: 'Claims', isList: true },
        { key: 'calls_to_action', label: 'Calls to Action', isList: true },
        { key: 'tone_summary', label: 'Tone Summary' },
        { key: 'visual_theme_summary', label: 'Visual Theme' },
        { key: 'disclaimers', label: 'Disclaimers', isList: true }
    ];

    container.innerHTML = fields.map(f => {
        const val = extraction[f.key];
        let content;
        if (f.isList && Array.isArray(val)) {
            content = val.length > 0
                ? `<ul>${val.map(item => `<li>${esc(item)}</li>`).join('')}</ul>`
                : '<span style="color:var(--text-muted)">None detected</span>';
        } else {
            content = val ? esc(val) : '<span style="color:var(--text-muted)">Not found</span>';
        }
        return `
        <div class="accordion-item ${f.open ? 'open' : ''}">
            <div class="accordion-header" onclick="this.parentElement.classList.toggle('open')">
                <span class="accordion-label">${f.label}</span>
                <span class="accordion-chevron">▼</span>
            </div>
            <div class="accordion-body">
                <div class="accordion-value">${content}</div>
            </div>
        </div>`;
    }).join('');

    $('#extraction-panel').classList.add('reveal', 'reveal-delay-3');
}

// ── Audience Cards ───────────────────────────────────────────────
function renderAudiences(audiences) {
    const container = $('#audience-cards');
    if (!audiences || !audiences.length) {
        container.innerHTML = '<p style="color:var(--text-muted)">No audience analysis available</p>';
        return;
    }

    container.innerHTML = audiences.map((a, i) => {
        const trustClass = a.trust_level <= 3 ? 'trust-low' : a.trust_level <= 6 ? 'trust-medium' : 'trust-high';
        const triggers = (a.backlash_triggers || []).map(t => `<span class="trigger-tag">${esc(t)}</span>`).join('');

        return `
        <div class="audience-card reveal reveal-delay-${Math.min(i + 3, 6)}" onclick="this.classList.toggle('expanded')">
            <div class="audience-header">
                <span class="audience-name">${esc(a.persona_name)}</span>
                <div class="audience-trust">
                    Trust
                    <span class="trust-badge ${trustClass}">${a.trust_level}</span>
                </div>
            </div>
            <div class="audience-intent">${esc(a.perceived_intent)}</div>
            <div class="audience-details">
                <div class="audience-detail-item">
                    <div class="audience-detail-label">Authenticity Perception</div>
                    <div>${esc(a.authenticity_perception)}</div>
                </div>
                <div class="audience-detail-item">
                    <div class="audience-detail-label">Overclaim Detection</div>
                    <div>${esc(a.overclaim_detection)}</div>
                </div>
                <div class="audience-detail-item">
                    <div class="audience-detail-label">Tone Alignment</div>
                    <div>${esc(a.tone_alignment)}</div>
                </div>
                ${triggers ? `
                <div class="audience-detail-item">
                    <div class="audience-detail-label">Backlash Triggers</div>
                    <div class="audience-triggers">${triggers}</div>
                </div>` : ''}
            </div>
        </div>`;
    }).join('');
}

// ── Phrases with Inline Rewrites ─────────────────────────────────
function renderPhrasesWithRewrites(phrases, suggestions) {
    const container = $('#phrases-list');
    if (!phrases || !phrases.length) {
        container.innerHTML = '<p style="color:var(--text-muted)">No high-risk phrases detected</p>';
        return;
    }

    // Map suggestions by original phrase
    const rewriteMap = {};
    if (suggestions) {
        suggestions.forEach((s, i) => {
            const key = s.original.toLowerCase().trim();
            rewriteMap[key] = { ...s, index: i };
        });
    }

    container.innerHTML = phrases.map((p, pi) => {
        const sevClass = p.severity >= 7 ? 'sev-high' : p.severity >= 4 ? 'sev-medium' : 'sev-low';
        const itemClass = p.severity >= 7 ? 'severity-high' : p.severity >= 4 ? 'severity-medium' : '';
        const match = rewriteMap[p.phrase.toLowerCase().trim()];

        let rewriteHTML = '';
        if (match) {
            rewriteHTML = `
            <button class="phrase-rewrite-toggle" onclick="event.stopPropagation(); this.nextElementSibling.classList.toggle('visible'); this.textContent = this.nextElementSibling.classList.contains('visible') ? 'Hide Fix' : 'Suggested Fix'">Suggested Fix</button>
            <div class="phrase-rewrite">
                <div class="phrase-rewrite-label">Suggested Rewrite</div>
                <div class="phrase-rewrite-text">${esc(match.suggested)}</div>
                <div class="phrase-rewrite-rationale">${esc(match.rationale)}</div>
                <div class="phrase-rewrite-actions">
                    <button class="btn-apply" onclick="event.stopPropagation(); applyRewrite(${match.index})">Apply (−${match.expected_risk_reduction || '?'} pts)</button>
                    <button class="btn-reanalyze" onclick="event.stopPropagation(); confirmReanalysis(${match.index})">Re-analyze</button>
                </div>
            </div>`;
        }

        return `
        <div class="phrase-item ${itemClass}">
            <div class="phrase-top">
                <div class="phrase-severity ${sevClass}">${p.severity}</div>
                <div class="phrase-content">
                    <div class="phrase-text">"${esc(p.phrase)}"</div>
                    <div class="phrase-explanation">${esc(p.explanation)}</div>
                    <div class="phrase-type">${esc(p.risk_type)}</div>
                    ${rewriteHTML}
                </div>
            </div>
        </div>`;
    }).join('');

    $('#phrases-section').classList.add('reveal', 'reveal-delay-5');
}

// ── Apply Rewrite ────────────────────────────────────────────────
window.applyRewrite = function (index) {
    const suggestion = currentResults.rewrite_suggestions[index];
    if (!suggestion) return;

    let newText = currentText.replace(suggestion.original, suggestion.suggested);
    currentText = newText;
    textInput.value = newText;

    const reduction = suggestion.expected_risk_reduction || 5;
    const newScores = { ...currentResults.risk_scores };
    newScores.backlash_score = Math.max(0, newScores.backlash_score - reduction);

    // Visual feedback
    renderHeroScore(newScores);
    renderVerdict(newScores);
    stickyScore.textContent = Math.round(newScores.backlash_score);

    showToast('Rewrite applied. Click "Re-analyze" for verified scoring.');
};

window.confirmReanalysis = function (index) {
    runReanalysis(currentText);
};

// ── Comparison ───────────────────────────────────────────────────
function renderComparison(before, after) {
    const section = $('#comparison-section');
    const container = $('#comparison-content');
    section.classList.remove('hidden');

    const dims = [
        { key: 'overclaim_risk', label: 'Overclaim' },
        { key: 'tone_mismatch_risk', label: 'Tone Mismatch' },
        { key: 'authenticity_risk', label: 'Authenticity' },
        { key: 'inclusivity_sensitivity', label: 'Inclusivity' }
    ];

    const delta = Math.round(after.backlash_score - before.backlash_score);
    const deltaClass = delta <= 0 ? 'delta-improved' : 'delta-worsened';
    const deltaSign = delta <= 0 ? '' : '+';

    container.innerHTML = `
    <div class="comparison-col comparison-before">
        <span class="comparison-label">Before</span>
        <div class="comparison-score">${Math.round(before.backlash_score)}</div>
        ${dims.map(d => `<div class="comparison-dim"><span>${d.label}</span><span>${Math.round(before[d.key])}</span></div>`).join('')}
    </div>
    <div class="comparison-col comparison-after">
        <span class="comparison-label">After</span>
        <div class="comparison-score">${Math.round(after.backlash_score)}</div>
        ${dims.map(d => {
        const dd = Math.round(after[d.key] - before[d.key]);
        const arrow = dd < 0 ? '↓' : dd > 0 ? '↑' : '—';
        return `<div class="comparison-dim"><span>${d.label}</span><span>${Math.round(after[d.key])} ${arrow}</span></div>`;
    }).join('')}
        <div class="delta-badge ${deltaClass}">${deltaSign}${delta} overall</div>
    </div>`;
}

// ── Export Report ────────────────────────────────────────────────
function exportReport() {
    if (!currentResults) return;
    const r = currentResults;
    const s = r.risk_scores;

    let report = `BACKLASH PREDICTOR — RISK REPORT\n${'═'.repeat(40)}\n\n`;
    report += `OVERALL BACKLASH SCORE: ${Math.round(s.backlash_score)}/100\n\n`;
    report += `RISK BREAKDOWN:\n`;
    report += `  Overclaim Risk:          ${Math.round(s.overclaim_risk)}/100\n`;
    report += `  Tone Mismatch Risk:      ${Math.round(s.tone_mismatch_risk)}/100\n`;
    report += `  Authenticity Risk:       ${Math.round(s.authenticity_risk)}/100\n`;
    report += `  Inclusivity Sensitivity: ${Math.round(s.inclusivity_sensitivity)}/100\n\n`;

    if (r.extraction) {
        report += `CAMPAIGN ANATOMY:\n${'-'.repeat(30)}\n`;
        report += `Headline: ${r.extraction.headline || 'N/A'}\n`;
        if (r.extraction.claims?.length) report += `Claims:\n${r.extraction.claims.map(c => `  • ${c}`).join('\n')}\n`;
        if (r.extraction.calls_to_action?.length) report += `CTAs:\n${r.extraction.calls_to_action.map(c => `  • ${c}`).join('\n')}\n`;
        report += `Tone: ${r.extraction.tone_summary || 'N/A'}\n\n`;
    }

    if (r.high_risk_phrases?.length) {
        report += `HIGH-RISK PHRASES:\n${'-'.repeat(30)}\n`;
        r.high_risk_phrases.forEach(p => {
            report += `  [${p.severity}/10] "${p.phrase}" — ${p.explanation}\n`;
        });
        report += '\n';
    }

    if (r.rewrite_suggestions?.length) {
        report += `REWRITE SUGGESTIONS:\n${'-'.repeat(30)}\n`;
        r.rewrite_suggestions.forEach((s, i) => {
            report += `  ${i + 1}. "${s.original}" → "${s.suggested}"\n     ${s.rationale}\n\n`;
        });
    }

    if (navigator.clipboard) {
        navigator.clipboard.writeText(report).then(() => showToast('Report copied to clipboard!')).catch(() => downloadReport(report));
    } else {
        downloadReport(report);
    }
}

function downloadReport(text) {
    const blob = new Blob([text], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'backlash-report.txt';
    a.click();
    URL.revokeObjectURL(url);
    showToast('Report downloaded!');
}

// ── Share Results (Card Image) ───────────────────────────────────
function shareResults() {
    if (!currentResults) return;
    const scores = currentResults.risk_scores;
    const canvas = $('#share-canvas');
    const ctx = canvas.getContext('2d');
    const w = 1200, h = 630;

    // Background
    ctx.fillStyle = '#0D0F12';
    ctx.fillRect(0, 0, w, h);

    // Subtle grid
    ctx.strokeStyle = 'rgba(255,255,255,0.03)';
    ctx.lineWidth = 1;
    for (let x = 0; x < w; x += 48) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke(); }
    for (let y = 0; y < h; y += 48) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke(); }

    // Header
    ctx.fillStyle = '#e4e4eb';
    ctx.font = '600 20px Plus Jakarta Sans, sans-serif';
    ctx.fillText('🛡️ Backlash Predictor — Risk Report', 60, 60);

    // Score
    ctx.font = '800 140px DM Sans, sans-serif';
    ctx.fillStyle = riskColorValue(scores.backlash_score);
    ctx.fillText(Math.round(scores.backlash_score), 60, 220);

    ctx.font = '400 48px DM Sans, sans-serif';
    ctx.fillStyle = '#55556a';
    ctx.fillText('/100', 60 + ctx.measureText(Math.round(scores.backlash_score).toString()).width + 8, 220);

    ctx.font = '600 14px Plus Jakarta Sans, sans-serif';
    ctx.fillStyle = '#8b8b9e';
    ctx.fillText('OVERALL BACKLASH RISK', 60, 250);

    // Dimensions
    const dims = [
        { key: 'overclaim_risk', label: 'Overclaim' },
        { key: 'tone_mismatch_risk', label: 'Tone Mismatch' },
        { key: 'authenticity_risk', label: 'Authenticity' },
        { key: 'inclusivity_sensitivity', label: 'Inclusivity' }
    ];

    dims.forEach((d, i) => {
        const y = 310 + i * 50;
        const val = Math.round(scores[d.key] || 0);

        ctx.font = '500 14px Plus Jakarta Sans, sans-serif';
        ctx.fillStyle = '#8b8b9e';
        ctx.fillText(d.label, 60, y);

        // Bar background
        ctx.fillStyle = 'rgba(255,255,255,0.06)';
        roundRect(ctx, 200, y - 12, 400, 16, 8);
        ctx.fill();

        // Bar fill
        ctx.fillStyle = riskColorValue(val);
        roundRect(ctx, 200, y - 12, (val / 100) * 400, 16, 8);
        ctx.fill();

        ctx.font = '700 14px DM Sans, sans-serif';
        ctx.fillStyle = riskColorValue(val);
        ctx.fillText(val.toString(), 620, y);
    });

    // Headline
    if (currentResults.extraction?.headline) {
        ctx.font = '500 16px Plus Jakarta Sans, sans-serif';
        ctx.fillStyle = '#55556a';
        ctx.fillText('Campaign: ' + currentResults.extraction.headline.substring(0, 60), 60, 550);
    }

    // Footer
    ctx.font = '400 12px Plus Jakarta Sans, sans-serif';
    ctx.fillStyle = '#55556a';
    ctx.fillText('Built for teams who\'d rather be ready than sorry', 60, 600);

    // Download
    canvas.toBlob(blob => {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'backlash-report-card.png';
        a.click();
        URL.revokeObjectURL(url);
        showToast('Share card downloaded!');
    });
}

function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
}

// ── Reset ────────────────────────────────────────────────────────
function resetToInput() {
    currentResults = null;
    previousResults = null;
    currentText = '';
    textInput.value = '';
    clearFile();
    showSection('input');
    updateCharCount();
    stickyBadge.classList.remove('visible');
}

// ── Utilities ────────────────────────────────────────────────────
function esc(str) {
    if (!str) return '';
    const div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
}

function showError(message) {
    const toast = document.createElement('div');
    toast.className = 'toast toast-error';
    toast.textContent = message;
    document.body.appendChild(toast);
    setTimeout(() => toast.remove(), 5000);
}

function showToast(message) {
    const toast = document.createElement('div');
    toast.className = 'toast toast-success';
    toast.textContent = message;
    document.body.appendChild(toast);
    setTimeout(() => toast.remove(), 3000);
}

// ── Boot ─────────────────────────────────────────────────────────
init();
