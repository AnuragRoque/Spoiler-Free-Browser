/* Spoiler Free – settings page. */
const SF = window.SpoilerFree;
const $ = id => document.getElementById(id);

const SWITCHES = ['enabled', 'clickReveal', 'ytComments', 'showBadge', 'thumbHover'];
const SEGS = ['scope', 'textStyle', 'thumbMode', 'thumbStyle'];
const LISTS = {
  customTerms: lines => dedupe(lines),
  ignoreTerms: lines => dedupe(lines),
  disabledSites: lines => dedupe(lines.map(SF.cleanHost)),
  imageBlurSites: lines => dedupe(lines.map(SF.cleanHost))
};
const THUMB_HINTS = {
  off: 'Thumbnails are always shown. Spoiler titles are still hidden.',
  matched: 'Thumbnails are hidden only when the video / article next to them matches a spoiler keyword.',
  all: 'Every YouTube thumbnail and hover-preview is hidden, so stills from leaked scenes can’t catch your eye. Other sites: spoiler matches only.'
};

let s;

init();

async function init() {
  s = await SF.getSettings();
  renderPresets();
  render();
  bind();
}

function dedupe(lines) {
  const seen = new Set();
  return lines.map(l => l.trim()).filter(l => {
    const k = l.toLowerCase();
    if (!l || seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}

let toastTimer = 0;
function save(patch) {
  Object.assign(s, patch);
  SF.save(patch);
  render();
  $('saved').classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => $('saved').classList.remove('show'), 1000);
}

/* ---------------- render ---------------- */

function render() {
  SWITCHES.forEach(k => { $(k).checked = !!s[k]; });
  SEGS.forEach(k => $(k).querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.v === s[k])));
  for (const k of Object.keys(LISTS)) {
    if (document.activeElement !== $(k)) $(k).value = s[k].join('\n');
  }

  $('sampleHit').className = 'sample-hit ' + s.textStyle;
  $('thumbHint').textContent = THUMB_HINTS[s.thumbMode];
  if (document.activeElement !== $('thumbBlur')) $('thumbBlur').value = s.thumbBlur;
  $('blurOut').textContent = s.thumbBlur + '%';
  $('blurRow').classList.toggle('disabled', s.thumbStyle !== 'blur');
  $('thumbBlur').disabled = s.thumbStyle !== 'blur';
  renderPreview();

  document.querySelectorAll('.preset').forEach(el => {
    const id = el.dataset.id;
    el.classList.toggle('on', !!s.presets[id]);
    el.querySelector('input').checked = !!s.presets[id];
    el.querySelectorAll('.term').forEach(t => t.classList.toggle('off', s.disabledPresetTerms.includes(id + '::' + t.dataset.term)));
  });

  renderTest();
}

function renderPreview() {
  const art = $('pvArt');
  if (s.thumbMode === 'off') art.style.filter = 'none';
  else if (s.thumbStyle === 'hide') art.style.filter = 'brightness(0)';
  else art.style.filter = `blur(${Math.round(s.thumbBlur * 0.4 * 0.6)}px)`;   // scaled to the preview size
}

function renderPresets() {
  $('presets').replaceChildren(...SF.PRESETS.map(p => {
    const box = document.createElement('div');
    box.className = 'preset';
    box.dataset.id = p.id;

    const head = document.createElement('label');
    head.className = 'preset-head';
    const title = document.createElement('div');
    title.append(Object.assign(document.createElement('b'), { textContent: p.name }),
      Object.assign(document.createElement('small'), { textContent: p.note }));
    const sw = document.createElement('span');
    sw.className = 'switch';
    const cb = Object.assign(document.createElement('input'), { type: 'checkbox' });
    cb.addEventListener('change', () => save({ presets: { ...s.presets, [p.id]: cb.checked } }));
    sw.append(cb, document.createElement('span'));
    head.append(title, sw);

    const terms = document.createElement('div');
    terms.className = 'terms';
    for (const term of p.terms) {
      const b = Object.assign(document.createElement('button'), { className: 'term', textContent: term, title: 'Click to include / exclude' });
      b.dataset.term = term;
      b.addEventListener('click', () => {
        const key = p.id + '::' + term;
        const list = s.disabledPresetTerms.includes(key)
          ? s.disabledPresetTerms.filter(k => k !== key)
          : [...s.disabledPresetTerms, key];
        save({ disabledPresetTerms: list });
      });
      terms.append(b);
    }
    box.append(head, terms);
    return box;
  }));
}

// Same matcher + sentence logic as the content script, shown inline.
function renderTest() {
  const text = $('testInput').value;
  const out = $('testOut');
  const matcher = SF.buildMatcher(s);
  const hits = matcher ? matcher.find(text) : [];
  const nodes = [];
  let hidden = 0;

  for (const [start, end] of SF.sentences(text)) {
    const inside = hits.filter(h => h.start < end && h.end > start);
    if (!inside.length) { nodes.push(text.slice(start, end)); continue; }
    hidden++;
    const span = document.createElement('span');
    span.className = 'hide';
    let pos = start;
    for (const h of inside) {
      const hs = Math.max(h.start, start);
      const he = Math.min(h.end, end);
      if (hs > pos) span.append(text.slice(pos, hs));
      span.append(Object.assign(document.createElement('mark'), { textContent: text.slice(hs, he) }));
      pos = he;
    }
    if (pos < end) span.append(text.slice(pos, end));
    nodes.push(span);
  }

  const verdict = document.createElement('span');
  verdict.className = 'verdict';
  verdict.textContent = !matcher ? 'No keywords active — nothing would be hidden.'
    : hidden ? `${hidden} sentence${hidden > 1 ? 's' : ''} would be hidden (outlined). Matched: ${[...new Set(hits.map(h => h.text))].join(', ')}`
      : 'Nothing here would be hidden.';
  out.replaceChildren(...nodes, verdict);
}

/* ---------------- events ---------------- */

function bind() {
  SWITCHES.forEach(k => $(k).addEventListener('change', e => save({ [k]: e.target.checked })));

  SEGS.forEach(k => $(k).addEventListener('click', e => {
    const v = e.target.closest('button')?.dataset.v;
    if (v) save({ [k]: v });
  }));

  let blurTimer = 0;
  $('thumbBlur').addEventListener('input', e => {
    s.thumbBlur = Number(e.target.value);
    $('blurOut').textContent = s.thumbBlur + '%';
    renderPreview();
    clearTimeout(blurTimer);
    blurTimer = setTimeout(() => save({ thumbBlur: s.thumbBlur }), 300);
  });

  for (const [k, parse] of Object.entries(LISTS)) {
    let timer = 0;
    const commit = () => {
      clearTimeout(timer);
      const value = parse($(k).value.split('\n'));
      if (JSON.stringify(value) !== JSON.stringify(s[k])) save({ [k]: value });
    };
    $(k).addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(commit, 800); });
    $(k).addEventListener('blur', () => { commit(); $(k).value = s[k].join('\n'); });
  }

  $('sampleHit').addEventListener('click', e => e.currentTarget.classList.toggle(s.textStyle));
  $('testInput').addEventListener('input', renderTest);

  $('exportBtn').addEventListener('click', async () => {
    const data = await SF.getSettings();
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: 'spoiler-free-settings.json' });
    a.click();
    URL.revokeObjectURL(a.href);
  });

  $('importFile').addEventListener('change', async e => {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    try {
      const data = JSON.parse(await file.text());
      const patch = {};
      for (const k of Object.keys(SF.DEFAULTS)) {
        if (k in data && typeof data[k] === typeof SF.DEFAULTS[k] && Array.isArray(data[k]) === Array.isArray(SF.DEFAULTS[k])) patch[k] = data[k];
      }
      save(patch);
      $('backupMsg').textContent = `Imported ${Object.keys(patch).length} settings from ${file.name}.`;
    } catch {
      $('backupMsg').textContent = 'That file isn’t a valid Spoiler Free backup.';
    }
  });

  $('resetBtn').addEventListener('click', () => {
    if (!confirm('Reset all Spoiler Free settings, including your keywords?')) return;
    chrome.storage.sync.clear(async () => {
      s = await SF.getSettings();
      render();
      $('backupMsg').textContent = 'Settings reset to defaults.';
    });
  });

  // Changes from the popup, context menu or shortcuts.
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== 'sync') return;
    for (const [k, { newValue }] of Object.entries(changes)) {
      s[k] = newValue === undefined ? structuredClone(SF.DEFAULTS[k]) : newValue;
    }
    render();
  });
}
