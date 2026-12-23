/* Spoiler Free – toolbar popup. */
const SF = window.SpoilerFree;
const $ = id => document.getElementById(id);

let s;            // settings
let tab;          // active tab
let status;       // reply from the page's content script, or null

init();

async function init() {
  s = await SF.getSettings();
  [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  status = await getStatus();
  renderPresets();
  render();
  bind();
}

function getStatus() {
  return new Promise(resolve => {
    if (!tab?.id) return resolve(null);
    chrome.tabs.sendMessage(tab.id, { type: 'sf:status' }, reply => {
      void chrome.runtime.lastError;      // no content script on chrome:// pages etc.
      resolve(reply || null);
    });
  });
}

async function refreshStatus(delay = 350) {
  await new Promise(r => setTimeout(r, delay));
  status = await getStatus();
  render();
}

function save(patch) {
  Object.assign(s, patch);
  render();
  SF.save(patch);
}

let blurTimer = 0;
function saveBlurLater(value) {
  clearTimeout(blurTimer);
  blurTimer = setTimeout(() => SF.save({ thumbBlur: value }), 250);  // storage.sync has a write quota
}

function toggleIn(list, item) {
  const host = SF.cleanHost(item);
  const rest = list.filter(d => SF.cleanHost(d) !== host);
  return rest.length === list.length ? [...rest, host] : rest;
}

/* ---------------- render ---------------- */

function render() {
  document.body.classList.toggle('off', !s.enabled);
  $('enabled').checked = s.enabled;

  const host = status?.host;
  const siteOff = !!host && SF.hostMatch(s.disabledSites, host);
  $('tagline').textContent = !s.enabled ? 'Protection is off'
    : siteOff ? `Paused on ${host}` : 'Protection is on';

  // page status
  if (!status) {
    $('count').textContent = '–';
    $('countLabel').textContent = 'Not available on this page';
    $('pageBtns').hidden = true;
  } else {
    $('count').textContent = status.count;
    $('countLabel').replaceChildren(status.count === 1 ? 'spoiler hidden on ' : 'spoilers hidden on ',
      Object.assign(document.createElement('b'), { textContent: host }));
    $('pageBtns').hidden = false;
    $('revealAll').textContent = status.revealAll ? 'Hide again' : 'Reveal all';
    $('revealAll').disabled = !s.enabled || siteOff;
    $('siteToggle').textContent = siteOff ? 'Resume on this site' : 'Pause on this site';
  }
  document.querySelectorAll('.host-name').forEach(el => { el.textContent = host || 'this site'; });

  // thumbnails
  setSeg('thumbMode', s.thumbMode);
  setSeg('thumbStyle', s.thumbStyle);
  $('thumbBlur').value = s.thumbBlur;
  $('blurOut').textContent = s.thumbBlur + '%';
  $('blurRow').classList.toggle('disabled', s.thumbStyle !== 'blur');
  $('thumbBlur').disabled = s.thumbStyle !== 'blur';
  $('thumbHover').checked = s.thumbHover;
  $('imageBlurSite').checked = !!host && SF.hostMatch(s.imageBlurSites, host);
  $('imageBlurSite').disabled = !host;
  renderPreview();

  // keywords
  $('chips').replaceChildren(...s.customTerms.map(term => {
    const chip = document.createElement('span');
    chip.className = 'chip';
    const x = document.createElement('button');
    x.textContent = '×';
    x.title = 'Remove';
    x.addEventListener('click', () => save({ customTerms: s.customTerms.filter(t => t !== term) }));
    chip.append(term, x);
    return chip;
  }));

  // presets
  document.querySelectorAll('#presets input').forEach(cb => { cb.checked = !!s.presets[cb.dataset.id]; });
}

function renderPreview() {
  const art = $('pvArt');
  if (s.thumbMode === 'off') art.style.filter = 'none';
  else if (s.thumbStyle === 'hide') art.style.filter = 'brightness(0)';
  else art.style.filter = `blur(${Math.round($('thumbBlur').value * 0.4 * 0.35)}px)`;  // scaled to the small preview
}

function setSeg(id, value) {
  $(id).querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.v === value));
}

function renderPresets() {
  $('presets').replaceChildren(...SF.PRESETS.map(p => {
    const row = document.createElement('label');
    row.className = 'preset';
    const info = document.createElement('div');
    const name = Object.assign(document.createElement('div'), { className: 'name', textContent: p.name });
    const note = Object.assign(document.createElement('div'), { className: 'note', textContent: `${p.note} · ${p.terms.length} terms` });
    info.append(name, note);
    const sw = document.createElement('span');
    sw.className = 'switch';
    const cb = Object.assign(document.createElement('input'), { type: 'checkbox' });
    cb.dataset.id = p.id;
    cb.addEventListener('change', () => save({ presets: { ...s.presets, [p.id]: cb.checked } }));
    sw.append(cb, document.createElement('span'));
    row.append(info, sw);
    return row;
  }));
}

/* ---------------- events ---------------- */

function bind() {
  $('enabled').addEventListener('change', e => { save({ enabled: e.target.checked }); refreshStatus(); });

  $('revealAll').addEventListener('click', () => {
    chrome.tabs.sendMessage(tab.id, { type: 'sf:revealAll', value: !status.revealAll }, reply => {
      void chrome.runtime.lastError;
      if (reply) { status = reply; render(); }
    });
  });

  $('siteToggle').addEventListener('click', () => {
    save({ disabledSites: toggleIn(s.disabledSites, status.host) });
    refreshStatus();
  });

  $('thumbMode').addEventListener('click', e => {
    const v = e.target.closest('button')?.dataset.v;
    if (v) save({ thumbMode: v });
  });
  $('thumbStyle').addEventListener('click', e => {
    const v = e.target.closest('button')?.dataset.v;
    if (v) save({ thumbStyle: v });
  });
  $('thumbBlur').addEventListener('input', e => {
    const v = Number(e.target.value);
    s.thumbBlur = v;
    $('blurOut').textContent = v + '%';
    renderPreview();
    saveBlurLater(v);
  });
  $('thumbHover').addEventListener('change', e => save({ thumbHover: e.target.checked }));
  $('imageBlurSite').addEventListener('change', () => save({ imageBlurSites: toggleIn(s.imageBlurSites, status.host) }));

  $('addForm').addEventListener('submit', e => {
    e.preventDefault();
    const term = $('term').value.replace(/\s+/g, ' ').trim();
    if (term && !s.customTerms.some(t => t.toLowerCase() === term.toLowerCase())) {
      save({ customTerms: [...s.customTerms, term] });
      refreshStatus(500);
    }
    $('term').value = '';
  });

  $('openOptions').addEventListener('click', e => { e.preventDefault(); chrome.runtime.openOptionsPage(); });

  // Keep in sync with changes made elsewhere (shortcuts, context menu, options page).
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== 'sync') return;
    for (const [k, { newValue }] of Object.entries(changes)) {
      if (k === 'thumbBlur' && document.activeElement === $('thumbBlur')) continue;
      s[k] = newValue === undefined ? structuredClone(SF.DEFAULTS[k]) : newValue;
    }
    render();
  });
}
