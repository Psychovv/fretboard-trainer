(() => {
  'use strict';

  /* =========================================================
   * Teoria
   * ======================================================= */
  const PC_SHARP = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
  const PC_FLAT = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];
  const SOL_SHARP = ['Dó', 'Dó#', 'Ré', 'Ré#', 'Mi', 'Fá', 'Fá#', 'Sol', 'Sol#', 'Lá', 'Lá#', 'Si'];
  const SOL_FLAT = ['Dó', 'Réb', 'Ré', 'Mib', 'Mi', 'Fá', 'Solb', 'Sol', 'Láb', 'Lá', 'Sib', 'Si'];
  const NATURAL = new Set([0, 2, 4, 5, 7, 9, 11]);

  // índice 0 = 1ª corda (mi agudo). midi = nota da corda solta, afinação padrão.
  const STRINGS = [
    { label: 'e', midi: 64 },
    { label: 'B', midi: 59 },
    { label: 'G', midi: 55 },
    { label: 'D', midi: 50 },
    { label: 'A', midi: 45 },
    { label: 'E', midi: 40 },
  ];

  const midiAt = (s, f) => STRINGS[s].midi + f;
  const pcAt = (s, f) => midiAt(s, f) % 12;

  /* =========================================================
   * Skins
   * ======================================================= */
  const SKINS = {
    jackson: {
      name: 'Jackson', sub: 'Ébano · shark fin',
      board: ['#231d1a', '#110d0b'], grain: '#4a3d34', grainOpacity: 0.35,
      inlay: 'sharkfin', binding: '#efeae0',
    },
    fender: {
      name: 'Fender', sub: 'Rosewood · bolinhas',
      board: ['#5b3321', '#3a1f13'], grain: '#26130b', grainOpacity: 0.55,
      inlay: 'dots', dot: '#eee3cb', dotShine: 0.5,
    },
    maple: {
      name: 'Fender Maple', sub: 'Maple · bolinhas',
      board: ['#efd49f', '#d5ab6c'], grain: '#b4874b', grainOpacity: 0.45,
      inlay: 'dots', dot: '#1d1815', dotShine: 0.15,
    },
  };
  const DOT_FRETS = [3, 5, 7, 9, 12, 15, 17, 19, 21, 24];
  const FIN_FRETS = [1, 3, 5, 7, 9, 12, 15, 17, 19, 21, 24];
  const MARKER_FRETS = new Set(DOT_FRETS);

  /* =========================================================
   * Configurações (persistidas)
   * ======================================================= */
  const store = {
    get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* sem storage */ } },
  };

  const DEFAULTS = {
    skin: 'jackson', frets: 22, names: 'letters', acc: 'sharp',
    sound: true, showAll: false, lefty: false,
    quiz: { time: 5, strings: [1, 2, 3, 4, 5, 6], from: 0, to: 12, naturals: false, rounds: 20 },
  };
  const saved = store.get('fbt.settings', {});
  const S = { ...DEFAULTS, ...saved, quiz: { ...DEFAULTS.quiz, ...(saved.quiz || {}) } };
  if (!SKINS[S.skin]) S.skin = DEFAULTS.skin;
  const save = () => store.set('fbt.settings', S);

  const getPath = (path) => path.split('.').reduce((o, k) => o[k], S);
  const setPath = (path, v) => {
    const keys = path.split('.');
    const last = keys.pop();
    keys.reduce((o, k) => o[k], S)[last] = v;
  };

  function noteName(pc) {
    const sharp = S.names === 'solfege' ? SOL_SHARP : PC_SHARP;
    const flat = S.names === 'solfege' ? SOL_FLAT : PC_FLAT;
    if (NATURAL.has(pc) || S.acc !== 'flat') return sharp[pc];
    return flat[pc];
  }
  // Nome completo pra textos ("C#/Db" quando "ambos")
  function noteNameLong(pc) {
    if (NATURAL.has(pc) || S.acc !== 'both') return noteName(pc);
    const sharp = S.names === 'solfege' ? SOL_SHARP : PC_SHARP;
    const flat = S.names === 'solfege' ? SOL_FLAT : PC_FLAT;
    return `${sharp[pc]}/${flat[pc]}`;
  }
  const posName = (s, f) => `${s + 1}ª corda (${STRINGS[s].label}) · ${f === 0 ? 'solta' : `casa ${f}`}`;

  /* =========================================================
   * DOM
   * ======================================================= */
  const $ = (sel) => document.querySelector(sel);
  const svg = $('#fretboard');
  const padEl = $('#pad');
  const msgEl = $('#msg');
  const hudEl = $('#hud');
  const timerEl = $('#timer');
  const timerFill = $('#timerFill');

  function status(text, tone = '') {
    msgEl.textContent = text;
    msgEl.className = `msg ${tone}`;
  }

})();
