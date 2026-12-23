/* Spoiler Free – content script.
   Finds spoiler keywords in page text and hides the sentence, paragraph or
   whole card containing them, plus the thumbnails that go with them. */
(() => {
  'use strict';
  if (window.__spoilerFree) return;
  window.__spoilerFree = true;

  const SF = globalThis.SpoilerFree;
  const root = document.documentElement;
  const HOST = location.hostname;
  const IS_TOP = window === window.top;
  const IS_YT = /(^|\.)youtube(-nocookie)?\.com$/.test(HOST);
  // Framework-heavy sites re-render their own text nodes, so there we never
  // split text — only tag whole elements with an attribute (survives re-renders).
  const NO_SPLIT = IS_YT ||
    /(^|\.)(x|twitter|reddit|facebook|instagram|threads|tiktok|linkedin|discord)\.com$|(^|\.)threads\.net$/.test(HOST);

  const SHORT_LEN = 220;          // a block this short is treated as one "sentence" (headline, title, tweet)
  const HTML_NS = 'http://www.w3.org/1999/xhtml';
  const { FILTER_ACCEPT, FILTER_REJECT, FILTER_SKIP } = NodeFilter;

  const SKIP_TAGS = new Set(['SCRIPT', 'STYLE', 'NOSCRIPT', 'TEXTAREA', 'INPUT', 'SELECT', 'OPTION', 'TEMPLATE',
    'CODE', 'PRE', 'IFRAME', 'CANVAS', 'TITLE', 'HEAD']);
  const SKIP_CLOSEST = '[data-sf],script,style,noscript,textarea,select,option,template,code,pre,[contenteditable]';
  const BLOCK_TAGS = new Set(['P', 'LI', 'H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'TD', 'TH', 'BLOCKQUOTE', 'FIGCAPTION',
    'DD', 'DT', 'DIV', 'ARTICLE', 'SECTION', 'ASIDE', 'HEADER', 'FOOTER', 'SUMMARY', 'DETAILS', 'CAPTION', 'LEGEND',
    'FORM', 'UL', 'OL', 'DL', 'TABLE', 'TR', 'MAIN', 'NAV', 'BODY', 'HTML']);
  const INLINE_TAGS = new Set(['A', 'SPAN', 'B', 'I', 'EM', 'STRONG', 'SMALL', 'MARK', 'U', 'S', 'SUB', 'SUP', 'Q',
    'CITE', 'ABBR', 'TIME', 'FONT', 'BDI', 'BDO', 'DEL', 'INS', 'KBD', 'VAR', 'DFN', 'LABEL', 'BR', 'WBR',
    'YT-FORMATTED-STRING']);

  const MEDIA_SEL = 'img, video, canvas, [style*="background-image"]';
  const YT_CARD_SEL = [
    'ytd-rich-item-renderer', 'ytd-video-renderer', 'ytd-compact-video-renderer', 'ytd-grid-video-renderer',
    'ytd-playlist-video-renderer', 'ytd-playlist-panel-video-renderer', 'ytd-reel-item-renderer',
    'ytd-playlist-renderer', 'ytd-compact-playlist-renderer', 'ytd-grid-playlist-renderer', 'ytd-radio-renderer',
    'ytd-compact-radio-renderer', 'ytd-movie-renderer', 'ytd-channel-video-player-renderer', 'yt-lockup-view-model',
    'ytm-shorts-lockup-view-model', 'ytm-shorts-lockup-view-model-v2', '.ytp-videowall-still',
    '.ytp-modern-videowall-still', '.ytp-ce-element', '.ytp-autonav-endscreen-upnext-container'
  ].join(',');
  const CARD_SEL = [
    'article', '[role="article"]', 'li', '[data-testid="tweet"]', 'shreddit-post', '[class*="card" i]',
    '[class*="teaser" i]', '[class*="story" i]', '[class*="post" i]', '[class*="tile" i]', '[class*="item" i]',
    '[class*="result" i]'
  ].join(',');

  let settings = null;
  let matcher = null;
  let active = false;
  let revealAll = false;
  let dirty = false;
  let ytTitle = null;
  const spoilerVideoIds = new Set();

  const styleEl = document.createElement('style');
  styleEl.id = 'spoiler-free-vars';

  const OBSERVE = { childList: true, subtree: true, characterData: true };
  if (IS_YT) Object.assign(OBSERVE, { attributes: true, attributeFilter: ['href'] });
  const mo = new MutationObserver(onMutations);

  /* ---------------- DOM helpers ---------------- */

  function setAttr(name, on, value = '') {
    if (on) root.setAttribute(name, value);
    else root.removeAttribute(name);
  }

  function walkerFilter(node) {
    if (node.nodeType !== 1) return FILTER_ACCEPT;
    if (SKIP_TAGS.has(node.nodeName) || node.namespaceURI !== HTML_NS ||
        node.hasAttribute('data-sf') || node.hasAttribute('contenteditable')) return FILTER_REJECT;
    return FILTER_SKIP;
  }

  function isBlock(el) {
    if (BLOCK_TAGS.has(el.nodeName)) return true;
    if (INLINE_TAGS.has(el.nodeName)) return false;
    const d = getComputedStyle(el).display;
    return !!d && !d.startsWith('inline') && d !== 'contents' && d !== 'none';
  }

  function blockOf(textNode) {
    let el = textNode.parentElement;
    for (let i = 0; el && i < 12; i++, el = el.parentElement) if (isBlock(el)) return el;
    return textNode.parentElement;
  }

  function findCard(el, needMedia) {
    const sel = IS_YT ? YT_CARD_SEL : CARD_SEL;
    const maxArea = innerWidth * innerHeight * 0.6;
    for (let cur = el, i = 0; cur && cur !== document.body && i < 14; cur = cur.parentElement, i++) {
      if (!cur.matches(sel)) continue;
      const r = cur.getBoundingClientRect();
      if (r.width * r.height > maxArea || cur.textContent.length > 4000) return null;
      if (!needMedia || IS_YT || cur.querySelector(MEDIA_SEL)) return cur;
    }
    return null;
  }

  function videoId(href) {
    const m = /[?&]v=([\w-]{11})|\/shorts\/([\w-]{11})/.exec(href || '');
    return m ? m[1] || m[2] : null;
  }

  function cardVideoIds(card) {
    const ids = [];
    card.querySelectorAll('a[href]').forEach(a => { const id = videoId(a.getAttribute('href')); if (id) ids.push(id); });
    return ids;
  }

  /* ---------------- marking ---------------- */

  function mark(el, kind) {
    if (el.getAttribute('data-sf') === kind) return;
    el.setAttribute('data-sf', kind);
    dirty = true;
  }

  function markCard(card) {
    if (card.hasAttribute('data-sf-card')) return;
    card.setAttribute('data-sf-card', '');
    if (IS_YT) cardVideoIds(card).forEach(id => spoilerVideoIds.add(id));
    dirty = true;
  }

  function reveal(el) {
    el.setAttribute('data-sf-revealed', '');
    el.querySelectorAll('[data-sf]').forEach(n => n.setAttribute('data-sf-revealed', ''));
    if (IS_YT) cardVideoIds(el).forEach(id => spoilerVideoIds.delete(id));
    dirty = true;
  }

  // Elements get reused by SPAs (YouTube recycles video cards): drop a mark
  // once the element no longer contains a spoiler.
  function revalidate(node) {
    const el = node && (node.nodeType === 1 ? node : node.parentElement);
    if (!el || !matcher) return;
    const m = el.closest('[data-sf="m"]');
    if (m && !matcher.test(m.textContent)) {
      m.removeAttribute('data-sf');
      m.removeAttribute('data-sf-revealed');
      dirty = true;
    }
    const c = el.closest('[data-sf-card]');
    if (c && c.getAttribute('data-sf-card') !== 'v' && !matcher.test(c.textContent)) {
      c.removeAttribute('data-sf-card');
      c.removeAttribute('data-sf-revealed');
      dirty = true;
    }
  }

  function reset() {
    document.querySelectorAll('[data-sf="w"]').forEach(s => s.replaceWith(document.createTextNode(s.textContent)));
    document.querySelectorAll('[data-sf], [data-sf-card], [data-sf-revealed]').forEach(el => {
      el.removeAttribute('data-sf');
      el.removeAttribute('data-sf-card');
      el.removeAttribute('data-sf-revealed');
    });
    spoilerVideoIds.clear();
    root.removeAttribute('data-sf-ytwatch');
    ytTitle = null;
    dirty = true;
  }

  /* ---------------- scanning ---------------- */

  function scan(node) {
    if (!matcher || !node) return;
    const hits = new Map();       // block element -> first matching text node
    const check = tn => {
      if (tn.data.length > 1 && matcher.test(tn.data)) {
        const blk = blockOf(tn);
        if (blk && !hits.has(blk)) hits.set(blk, tn);
      }
    };
    if (node.nodeType === 3) {
      const p = node.parentElement;
      if (p && p.namespaceURI === HTML_NS && !p.closest(SKIP_CLOSEST)) check(node);
    } else if (node.nodeType === 1 || node.nodeType === 9) {
      if (node.nodeType === 1 && (walkerFilter(node) === FILTER_REJECT || node.parentElement?.closest(SKIP_CLOSEST))) return;
      const w = document.createTreeWalker(node, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, walkerFilter);
      for (let n; (n = w.nextNode());) if (n.nodeType === 3) check(n);
    }
    hits.forEach((tn, blk) => processBlock(blk, tn));
  }

  function processBlock(blk, tn) {
    if (!blk.isConnected || blk.closest('[data-sf]')) return;
    const text = (blk.textContent || '').trim();
    const huge = blk === document.body || blk === root || text.length > 5000;

    if (settings.scope === 'card') {
      const card = findCard(blk, false);
      if (card && !card.closest('[data-sf]')) { mark(card, 'm'); markCard(card); return; }
    }

    if (NO_SPLIT || (!huge && (settings.scope !== 'sentence' || text.length <= SHORT_LEN))) {
      const target = huge ? tn.parentElement : blk;
      if (!target || target === document.body || target === root) return;
      mark(target, 'm');
      // A spoiler headline/title: also hide the picture that goes with it.
      if (text.length <= SHORT_LEN || /^H[1-6]$/.test(blk.nodeName)) {
        const card = findCard(target, true);
        if (card && card !== target) markCard(card);
      }
      return;
    }
    splitSentences(blk);
  }

  // Hide only the sentence(s) holding a match, even when a sentence spans
  // several text nodes (links, bold text…).
  function splitSentences(blk) {
    const parts = [];
    let text = '';
    const w = document.createTreeWalker(blk, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, node => {
      if (node.nodeType !== 1) return FILTER_ACCEPT;
      const r = walkerFilter(node);
      return r === FILTER_REJECT || isBlock(node) ? FILTER_REJECT : FILTER_SKIP;
    });
    for (let n; (n = w.nextNode());) { parts.push([n, text.length]); text += n.data; }

    const hits = matcher.find(text);
    if (!hits.length) return;
    const ranges = [];
    for (const [s, e] of SF.sentences(text)) if (hits.some(h => s < h.end && e > h.start)) ranges.push([s, e]);

    for (const [n, start] of parts) {
      const end = start + n.data.length;
      const segs = [];
      for (const [s, e] of ranges) if (s < end && e > start) segs.push([Math.max(s, start) - start, Math.min(e, end) - start]);
      if (segs.length) wrap(n, segs);
    }
  }

  function wrap(node, segs) {
    const data = node.data;
    const frag = document.createDocumentFragment();
    let pos = 0;
    for (let [s, e] of segs) {
      while (s < e && /\s/.test(data[s])) s++;
      while (e > s && /\s/.test(data[e - 1])) e--;
      if (e <= s || s < pos) continue;
      if (s > pos) frag.append(data.slice(pos, s));
      const span = document.createElement('span');
      span.setAttribute('data-sf', 'w');
      span.title = 'Spoiler hidden — click to reveal';
      span.textContent = data.slice(s, e);
      frag.append(span);
      pos = e;
    }
    if (!pos) return;
    if (pos < data.length) frag.append(data.slice(pos));
    node.replaceWith(frag);
    dirty = true;
  }

  /* ---------------- YouTube extras ---------------- */

  // The hover preview player lives outside the card; blur it when it's
  // previewing a video we already flagged.
  function checkPreview(pv) {
    const a = pv.querySelector('a[href*="/watch"], a[href*="/shorts/"]');
    const id = a && videoId(a.getAttribute('href'));
    const spoil = !!id && spoilerVideoIds.has(id);
    if (spoil !== pv.hasAttribute('data-sf-card')) {
      if (spoil) pv.setAttribute('data-sf-card', 'v');
      else { pv.removeAttribute('data-sf-card'); pv.removeAttribute('data-sf-revealed'); }
    }
  }

  // On a watch page for a spoiler video, comments are a minefield even
  // without keywords, so blur the whole section.
  function ytWatchCheck() {
    if (!IS_YT || !IS_TOP || document.title === ytTitle) return;
    ytTitle = document.title;
    document.querySelectorAll('ytd-comments#comments, ytd-live-chat-frame')
      .forEach(el => el.removeAttribute('data-sf-revealed'));
    const spoil = !!matcher && settings.ytComments && location.pathname === '/watch' && matcher.test(ytTitle);
    setAttr('data-sf-ytwatch', spoil);
  }

  /* ---------------- observers & events ---------------- */

  function onMutations(muts) {
    if (!matcher) return;
    const toScan = new Set();
    const previews = new Set();
    for (const m of muts) {
      if (m.type === 'childList') {
        m.addedNodes.forEach(n => toScan.add(n));
        if (m.removedNodes.length || m.addedNodes.length) revalidate(m.target);
      } else if (m.type === 'characterData') {
        toScan.add(m.target);
        revalidate(m.target);
      } else if (m.type === 'attributes') {
        const pv = m.target.closest('ytd-video-preview');
        if (pv) previews.add(pv);
      }
    }
    toScan.forEach(n => { if (n.isConnected) scan(n); });
    previews.forEach(checkPreview);
    ytWatchCheck();
    mo.takeRecords();             // drop the records our own edits just produced
    if (dirty) scheduleCount();
  }

  function pointInMedia(card, e) {
    for (const m of card.querySelectorAll(MEDIA_SEL + ', ytd-thumbnail, yt-thumbnail-view-model')) {
      const r = m.getBoundingClientRect();
      if (e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom) return true;
    }
    return false;
  }

  function onClick(e) {
    if (!active || revealAll || !settings?.clickReveal) return;
    const t = e.target instanceof Element ? e.target : e.target?.parentElement;
    if (!t) return;
    let target = t.closest('[data-sf]:not([data-sf-revealed])');
    if (!target && root.hasAttribute('data-sf-ytwatch')) {
      target = t.closest('ytd-comments#comments:not([data-sf-revealed]), ytd-live-chat-frame:not([data-sf-revealed])');
    }
    let card = null;
    if (settings.thumbMode !== 'off') {
      card = (target || t).closest('[data-sf-card]:not([data-sf-revealed])');
      if (card && !target && !pointInMedia(card, e)) card = null;
    }
    if (!target && !card) return;
    e.preventDefault();
    e.stopPropagation();
    e.stopImmediatePropagation();
    reveal(card || target);       // card is always an ancestor of target, so this reveals both
    scheduleCount();
  }

  let countTimer = 0;
  function scheduleCount() {
    clearTimeout(countTimer);
    countTimer = setTimeout(sendCount, 600);
  }

  function countHidden() {
    if (!active || revealAll) return 0;
    return document.querySelectorAll(
      '[data-sf]:not([data-sf-revealed]), [data-sf-card]:not([data-sf]):not([data-sf-revealed]):not(:has([data-sf]))'
    ).length;
  }

  function sendCount() {
    dirty = false;
    if (!chrome.runtime?.id) return;   // extension was reloaded; this script is orphaned
    try { chrome.runtime.sendMessage({ type: 'sf:count', count: countHidden(), top: IS_TOP }).catch(() => {}); } catch {}
  }

  /* ---------------- settings ---------------- */

  function apply(rescan) {
    const s = settings;
    active = s.enabled && !SF.hostMatch(s.disabledSites, HOST);
    setAttr('data-sf-on', active && !revealAll);
    root.setAttribute('data-sf-text', s.textStyle);
    root.setAttribute('data-sf-thumbs', s.thumbMode);
    root.setAttribute('data-sf-thumbstyle', s.thumbStyle);
    setAttr('data-sf-hover', s.thumbHover);
    setAttr('data-sf-yt', IS_YT);
    setAttr('data-sf-allimg', SF.hostMatch(s.imageBlurSites, HOST));
    styleEl.textContent = `:root{--sf-thumb-blur:${Math.round(s.thumbBlur * 0.4)}px}`;
    if (!styleEl.isConnected) (document.head || root).appendChild(styleEl);

    if (rescan) {
      mo.disconnect();
      reset();
      matcher = active ? SF.buildMatcher(s) : null;
      if (matcher) {
        scan(document);
        ytWatchCheck();
        mo.observe(root, OBSERVE);
      }
    }
    scheduleCount();
  }

  window.addEventListener('click', onClick, true);

  chrome.runtime.onMessage.addListener((msg, sender, reply) => {
    if (!settings || !msg) return;
    if (msg.type === 'sf:revealAll') {
      revealAll = !!msg.value;
      apply(false);
    } else if (msg.type !== 'sf:status') return;
    if (!IS_TOP) return;
    reply({
      host: SF.cleanHost(HOST),
      count: countHidden(),
      revealAll,
      enabled: settings.enabled,
      siteOff: SF.hostMatch(settings.disabledSites, HOST)
    });
  });

  SF.getSettings().then(s => {
    settings = s;
    apply(true);
    chrome.storage.onChanged.addListener((changes, area) => {
      if (area !== 'sync') return;
      let rescan = false;
      for (const [k, { newValue }] of Object.entries(changes)) {
        settings[k] = newValue === undefined ? structuredClone(SF.DEFAULTS[k]) : newValue;
        if (SF.RESCAN_KEYS.includes(k)) rescan = true;
      }
      apply(rescan);
    });
    // The parser may grow text nodes without telling the observer; sweep once more when the page settles.
    const sweep = () => { if (matcher) { scan(document); scheduleCount(); } };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', sweep, { once: true });
    window.addEventListener('load', sweep, { once: true });
  });
})();
