/* Spoiler Free – shared presets, settings and keyword matcher.
   Loaded by the content script, popup, options page and service worker. */
(function (g) {
  'use strict';

  const PRESETS = [
    {
      id: 'doomsday',
      name: 'Avengers: Doomsday',
      note: 'In theaters Dec 18, 2026',
      terms: ['Avengers: Doomsday', 'Doomsday', 'Avengers 5', 'Doctor Doom', 'Dr. Doom', 'Victor von Doom',
        'Von Doom', 'Latveria', 'Robert Downey Jr', 'RDJ', 'Russo Brothers', 'Russos']
    },
    {
      id: 'secretwars',
      name: 'Avengers: Secret Wars',
      note: 'In theaters Dec 17, 2027',
      terms: ['Avengers: Secret Wars', 'Secret Wars', 'Avengers 6', 'Battleworld', 'Beyonder', 'Molecule Man', 'Incursions']
    },
    {
      id: 'mcu',
      name: 'Marvel / MCU (broad)',
      note: 'Catches most Marvel movie news',
      terms: ['MCU', 'Marvel Studios', 'Marvel Cinematic Universe', 'Avengers', 'Kevin Feige', 'Multiverse Saga',
        'Thunderbolts', 'New Avengers']
    },
    {
      id: 'spiderman',
      name: 'Spider-Man: Brand New Day',
      note: 'Released Jul 31, 2026',
      terms: ['Spider-Man: Brand New Day', 'Brand New Day', 'Spider-Man 4', 'Spidey 4']
    },
    {
      id: 'xmen',
      name: 'X-Men',
      note: 'Mutants join the MCU in Doomsday',
      terms: ['X-Men', 'Professor X', 'Charles Xavier', 'Magneto', 'Cyclops', 'Nightcrawler', 'Mystique', 'Gambit',
        'Patrick Stewart', 'Ian McKellen']
    },
    {
      id: 'f4',
      name: 'Fantastic Four',
      note: 'First Family crossover',
      terms: ['Fantastic Four', 'Fantastic 4', 'Mister Fantastic', 'Reed Richards', 'Invisible Woman', 'Sue Storm',
        'Human Torch', 'Johnny Storm', 'Ben Grimm', 'Franklin Richards', 'Galactus', 'Silver Surfer']
    },
    {
      id: 'signals',
      name: 'Spoiler warning words',
      note: 'Any topic: “leaked”, “ending explained”…',
      terms: ['spoiler', 'spoilers', 'leaked', 'leaks', 'ending explained', 'post-credits', 'post credit scene',
        'mid-credits', 'end credits scene', 'plot twist', 'who dies', 'death scene', 'cameo', 'cameos']
    }
  ];

  const DEFAULTS = {
    enabled: true,
    customTerms: [],
    presets: { doomsday: true, secretwars: true },
    disabledPresetTerms: [],          // "presetId::term"
    ignoreTerms: ['Doomsday Clock', 'Doomsday prepper', 'Doomsday preppers', 'Doomsday vault', 'Doomsday Glacier'],
    scope: 'sentence',                // sentence | block | card
    textStyle: 'blur',                // blur | redact
    clickReveal: true,
    ytComments: true,                 // blur comments under spoiler videos
    thumbMode: 'matched',             // off | matched | all
    thumbStyle: 'blur',               // blur | hide
    thumbBlur: 60,                    // percent
    thumbHover: false,
    disabledSites: [],
    imageBlurSites: [],
    showBadge: true
  };

  // Keys whose change means the page has to be scanned again.
  const RESCAN_KEYS = ['enabled', 'customTerms', 'presets', 'disabledPresetTerms', 'ignoreTerms', 'scope',
    'disabledSites', 'ytComments'];

  function getSettings() {
    return new Promise(resolve => {
      chrome.storage.sync.get(DEFAULTS, s => {
        for (const k of ['customTerms', 'disabledPresetTerms', 'ignoreTerms', 'disabledSites', 'imageBlurSites']) {
          if (!Array.isArray(s[k])) s[k] = [];
        }
        if (!s.presets || typeof s.presets !== 'object') s.presets = {};
        resolve(s);
      });
    });
  }

  function save(patch) {
    return new Promise(resolve => chrome.storage.sync.set(patch, resolve));
  }

  function activeTerms(s) {
    const out = [];
    for (const p of PRESETS) {
      if (!s.presets[p.id]) continue;
      for (const t of p.terms) if (!s.disabledPresetTerms.includes(p.id + '::' + t)) out.push(t);
    }
    return out.concat(s.customTerms);
  }

  const escapeRe = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  // Words in a phrase may be joined by spaces, dashes, colons… or nothing,
  // so "Avengers: Doomsday" also catches "#AvengersDoomsday".
  const SEP = "[\\s\\-_:.,'’]*";

  function termSource(term) {
    term = String(term || '').trim();
    if (!term) return null;
    if (term.length > 2 && term.startsWith('/') && term.endsWith('/')) {
      const src = term.slice(1, -1);
      try { new RegExp(src, 'iu'); return '(?:' + src + ')'; } catch { return null; }
    }
    const words = term.split(/[\s\-_:.,'’]+/).filter(Boolean).map(escapeRe);
    return words.length ? words.join(SEP) : null;
  }

  function compile(terms) {
    const srcs = [...new Set(terms.map(termSource).filter(Boolean))].sort((a, b) => b.length - a.length);
    if (!srcs.length) return null;
    return new RegExp('(?<![\\p{L}\\p{N}])(?:' + srcs.join('|') + ')(?![\\p{L}\\p{N}])', 'giu');
  }

  function buildMatcher(s) {
    const re = compile(activeTerms(s));
    if (!re) return null;
    const ign = compile(s.ignoreTerms);
    const clean = t => (ign ? t.replace(ign, m => ' '.repeat(m.length)) : t);
    return {
      test(text) {
        re.lastIndex = 0;
        if (!re.test(text)) return false;
        if (!ign) return true;
        re.lastIndex = 0;
        return re.test(clean(text));
      },
      find(text) {
        const out = [];
        const c = clean(text);
        re.lastIndex = 0;
        for (let m; (m = re.exec(c));) {
          if (!m[0]) { re.lastIndex++; continue; }
          out.push({ start: m.index, end: m.index + m[0].length, text: m[0] });
        }
        return out;
      }
    };
  }

  const ABBR = /(?:\b(?:mr|mrs|ms|dr|jr|sr|st|vs|etc|inc|ltd|no|vol|fig|e\.g|i\.e|u\.s|u\.k)|\b\p{L})$/iu;

  // [start, end) ranges of each sentence; "Dr. Doom" is not a sentence break.
  function sentences(text) {
    const out = [];
    const re = /[.!?…。！？]+["'”’)\]]*(?=\s|$)|\n+/g;
    let start = 0;
    for (let m; (m = re.exec(text));) {
      if (m[0] === '.' && ABBR.test(text.slice(Math.max(0, m.index - 6), m.index))) continue;
      const end = m.index + m[0].length;
      out.push([start, end]);
      start = end;
    }
    if (start < text.length) out.push([start, text.length]);
    return out;
  }

  function cleanHost(h) {
    return String(h || '').trim().toLowerCase()
      .replace(/^[a-z]+:\/\//, '').replace(/[/?#].*$/, '').replace(/:\d+$/, '').replace(/^www\./, '');
  }

  function hostMatch(list, host) {
    host = cleanHost(host);
    return !!host && list.some(d => { d = cleanHost(d); return d && (host === d || host.endsWith('.' + d)); });
  }

  g.SpoilerFree = { PRESETS, DEFAULTS, RESCAN_KEYS, getSettings, save, activeTerms, buildMatcher, sentences, cleanHost, hostMatch };
})(globalThis);
