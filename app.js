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

  /* =========================================================
   * Desenho do braço
   * ======================================================= */
  const G = { W: 1400, H: 262, openW: 58, nutW: 10, top: 20, bot: 222, end: 14, gutter: 26 };
  let geo = null;

  function computeGeo() {
    const F = S.frets;
    const x0 = G.openW + G.nutW;
    const len = G.W - x0 - G.end - 10;
    const total = 1 - Math.pow(2, -F / 12);
    const fx = [];
    for (let n = 0; n <= F; n++) {
      // mistura espaçamento real (12ª raiz de 2) com linear, pra casas agudas não ficarem minúsculas
      const real = (1 - Math.pow(2, -n / 12)) / total;
      fx.push(x0 + (0.55 * real + 0.45 * (n / F)) * len);
    }
    const pad = 17;
    const step = (G.bot - G.top - 2 * pad) / 5;
    const sy = STRINGS.map((_, i) => G.top + pad + i * step);
    geo = {
      F, x0, fx, sy, spacing: step,
      cx: (f) => (f === 0 ? G.openW / 2 : (fx[f - 1] + fx[f]) / 2),
      cw: (f) => (f === 0 ? G.openW : fx[f] - fx[f - 1]),
      // x final na tela (canhoto espelha)
      mx: (x) => (S.lefty ? G.W - x : x),
    };
  }

  function rng(seed) {
    let s = seed % 2147483647 || 1;
    return () => (s = (s * 16807) % 2147483647) / 2147483647;
  }

  function renderInlays(sk) {
    const { F } = geo;
    const by = G.top, bh = G.bot - G.top;
    let h = '';
    if (sk.inlay === 'dots') {
      DOT_FRETS.filter((f) => f <= F).forEach((f) => {
        const x = geo.cx(f);
        const r = Math.min(8.5, geo.cw(f) * 0.2);
        const ys = (f === 12 || f === 24)
          ? [(geo.sy[1] + geo.sy[2]) / 2, (geo.sy[3] + geo.sy[4]) / 2]
          : [by + bh / 2];
        ys.forEach((y) => {
          h += `<circle cx="${x}" cy="${y}" r="${r}" fill="${sk.dot}"/>`;
          h += `<circle cx="${x - r * 0.3}" cy="${y - r * 0.3}" r="${r * 0.38}" fill="#fff" opacity="${sk.dotShine}"/>`;
        });
      });
    } else {
      FIN_FRETS.filter((f) => f <= F).forEach((f) => {
        const xa = geo.fx[f - 1], xb = geo.fx[f], w = xb - xa;
        const l = xa + w * 0.17, r = xb - w * 0.17;
        const top = by + bh * 0.09, bot = by + bh * 0.91;
        const tip = (r - l) * 0.16;
        // "barbatana": base larga do lado dos bordões, curva côncava subindo até a ponta
        const mx = (l + r - tip) / 2 + (r - l) * 0.14;
        const my = (top + bot) / 2 + (bot - top) * 0.12;
        h += `<path d="M${l} ${bot} L${r} ${bot} L${r} ${top} L${r - tip} ${top} Q${mx} ${my} ${l} ${bot} Z" fill="url(#gPearl)" stroke="#00000040" stroke-width=".8"/>`;
      });
    }
    return h;
  }

  function renderBoard() {
    computeGeo();
    const sk = SKINS[S.skin];
    const { fx, sy, F } = geo;
    const bx = geo.x0, bw = G.W - G.end - bx, by = G.top, bh = G.bot - G.top;
    const strEnd = G.W - G.end;
    let h = `
      <defs>
        <linearGradient id="gBoard" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="${sk.board[0]}"/><stop offset="1" stop-color="${sk.board[1]}"/>
        </linearGradient>
        <linearGradient id="gFret" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stop-color="#7f8388"/><stop offset=".45" stop-color="#f4f6f8"/><stop offset="1" stop-color="#6f7378"/>
        </linearGradient>
        <linearGradient id="gNut" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stop-color="#d6c9ad"/><stop offset=".5" stop-color="#f6eedc"/><stop offset="1" stop-color="#cbbd9f"/>
        </linearGradient>
        <linearGradient id="gPearl" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stop-color="#fbf8f1"/><stop offset=".35" stop-color="#dbe5ea"/>
          <stop offset=".62" stop-color="#f7eadb"/><stop offset="1" stop-color="#cfd9e0"/>
        </linearGradient>
        <filter id="fShadow" x="-5%" y="-20%" width="110%" height="150%">
          <feDropShadow dx="0" dy="6" stdDeviation="6" flood-color="#000" flood-opacity=".5"/>
        </filter>
      </defs>`;

    // tudo que é "desenho" vai num grupo que espelha no modo canhoto
    h += `<g${S.lefty ? ` transform="translate(${G.W} 0) scale(-1 1)"` : ''}>`;
    h += `<rect x="${bx}" y="${by}" width="${bw}" height="${bh}" rx="3" fill="url(#gBoard)" filter="url(#fShadow)"/>`;

    // veios da madeira (seed fixa por skin pra não mudar a cada render)
    const r = rng(S.skin.length * 977 + S.skin.charCodeAt(0) * 31);
    h += `<g opacity="${sk.grainOpacity}" stroke="${sk.grain}" fill="none">`;
    for (let i = 0; i < 48; i++) {
      const y = by + 3 + r() * (bh - 6);
      const amp = 1 + r() * 3;
      const sw = 0.4 + r() * 1.3;
      const x1 = bx + r() * bw * 0.7;
      const x2 = Math.min(bx + bw, x1 + 150 + r() * 700);
      const d = (x2 - x1) / 3;
      h += `<path d="M${x1} ${y} C${x1 + d} ${y - amp} ${x1 + 2 * d} ${y + amp} ${x2} ${y + (r() - 0.5) * 2}" stroke-width="${sw}"/>`;
    }
    h += '</g>';

    h += renderInlays(sk);

    if (sk.binding) {
      h += `<rect x="${bx}" y="${by}" width="${bw}" height="3" fill="${sk.binding}"/>`;
      h += `<rect x="${bx}" y="${by + bh - 3}" width="${bw}" height="3" fill="${sk.binding}"/>`;
    }

    for (let n = 1; n <= F; n++) {
      h += `<rect x="${fx[n] - 2}" y="${by}" width="4" height="${bh}" fill="url(#gFret)"/>`;
    }
    h += `<rect x="${G.openW}" y="${by - 3}" width="${G.nutW}" height="${bh + 6}" rx="2" fill="url(#gNut)"/>`;

    const widths = [1.1, 1.45, 1.9, 2.4, 2.9, 3.4];
    sy.forEach((y, i) => {
      const w = widths[i];
      const wound = i >= 3;
      h += `<line x1="0" y1="${y + 2.4}" x2="${strEnd}" y2="${y + 2.4}" stroke="#000" stroke-opacity=".4" stroke-width="${w}"/>`;
      h += `<line x1="0" y1="${y}" x2="${strEnd}" y2="${y}" stroke="${wound ? '#c9c2b4' : '#e4e6e9'}" stroke-width="${w}"/>`;
      if (wound) h += `<line x1="0" y1="${y}" x2="${strEnd}" y2="${y}" stroke="#5f594e" stroke-width="${w}" stroke-dasharray=".8 1.1" opacity=".55"/>`;
      h += `<line x1="0" y1="${y - w * 0.25}" x2="${strEnd}" y2="${y - w * 0.25}" stroke="#fff" stroke-opacity=".55" stroke-width="${w * 0.3}"/>`;
    });
    h += '</g>';

    // textos (não espelham)
    const labelX = S.lefty ? G.W + G.gutter / 2 : -G.gutter / 2;
    sy.forEach((y, i) => { h += `<text class="str-label" x="${labelX}" y="${y + 4.5}">${STRINGS[i].label}</text>`; });
    for (let f = 0; f <= F; f++) {
      h += `<text class="fret-num${MARKER_FRETS.has(f) ? ' mk' : ''}" x="${geo.mx(geo.cx(f))}" y="${G.bot + 27}">${f}</text>`;
    }

    h += '<g id="marks"></g>';

    // áreas clicáveis
    h += `<g id="hits"${S.lefty ? ` transform="translate(${G.W} 0) scale(-1 1)"` : ''}>`;
    for (let s = 0; s < 6; s++) {
      for (let f = 0; f <= F; f++) {
        const x = f === 0 ? 0 : fx[f - 1];
        h += `<rect class="hit" data-s="${s}" data-f="${f}" x="${x}" y="${sy[s] - geo.spacing / 2}" width="${geo.cw(f)}" height="${geo.spacing}"/>`;
      }
    }
    h += '</g>';

    svg.setAttribute('viewBox', `${-G.gutter} 0 ${G.W + G.gutter * 2} ${G.H}`);
    svg.innerHTML = h;
    const sc = svg.parentElement;
    sc.scrollLeft = S.lefty ? sc.scrollWidth : 0; // pestana sempre visível de início
    renderMarks();
  }

  /* ---------- marcadores de nota ---------- */
  let marks = []; // { s, f, cls, label, pop }
  let lane = null; // { s, lo, hi }: faixa destacada numa corda (exercício de localizar)

  function markSvg({ s, f, cls, label = '', pop = false }) {
    const x = geo.mx(geo.cx(f)), y = geo.sy[s];
    const r = Math.min(13.5, geo.cw(f) * 0.4, geo.spacing * 0.44);
    const fs = label.length > 2 ? r * 0.7 : r * 0.92;
    const ring = (cls === 'target' || cls === 'selected') ? `<circle class="ring" r="${r}"/>` : '';
    const text = label ? `<text y="${fs * 0.36}" font-size="${fs}">${label}</text>` : '';
    return `<g transform="translate(${x} ${y})"><g class="mark ${cls}${pop ? ' pop' : ''}">${ring}<circle r="${r}"/>${text}</g></g>`;
  }

  function renderMarks() {
    const g = svg.querySelector('#marks');
    if (!g) return;
    const taken = new Set(marks.map((m) => `${m.s}-${m.f}`));
    let h = '';
    if (lane && lane.s < 6) {
      const lo = Math.min(lane.lo, geo.F), hi = Math.min(lane.hi, geo.F);
      const a = geo.mx(lo === 0 ? 0 : geo.fx[lo - 1]), b = geo.mx(geo.fx[hi]);
      h += `<rect class="lane" x="${Math.min(a, b)}" y="${geo.sy[lane.s] - geo.spacing / 2 + 2}" width="${Math.abs(b - a)}" height="${geo.spacing - 4}" rx="8"/>`;
    }
    if (mode === 'free' && S.showAll) {
      for (let s = 0; s < 6; s++) {
        for (let f = 0; f <= geo.F; f++) {
          if (!taken.has(`${s}-${f}`)) h += markSvg({ s, f, cls: 'ghost', label: noteName(pcAt(s, f)) });
        }
      }
    }
    marks.forEach((m) => { h += markSvg(m); });
    g.innerHTML = h;
  }

  function setMarks(list, laneArg = null) {
    marks = list;
    lane = laneArg;
    renderMarks();
    const focus = list.find((m) => m.cls === 'target' || m.cls === 'selected');
    if (focus) ensureVisible(focus.f);
    else if (laneArg) ensureVisible(laneArg.lo);
  }

  // em tela estreita o braço rola na horizontal: garante que a casa ativa fique visível
  function ensureVisible(f) {
    const sc = svg.parentElement;
    if (sc.scrollWidth <= sc.clientWidth) return;
    const sr = svg.getBoundingClientRect();
    const cr = sc.getBoundingClientRect();
    const x = sr.left + ((geo.mx(geo.cx(f)) + G.gutter) / (G.W + G.gutter * 2)) * sr.width;
    if (x < cr.left + 50 || x > cr.right - 50) {
      sc.scrollBy({ left: x - (cr.left + cr.width / 2), behavior: 'smooth' });
    }
  }

  /* =========================================================
   * Teclado de notas
   * ======================================================= */
  // [linha, coluna] num grid de 14 colunas: naturais embaixo, sustenidos em cima (tipo piano)
  const PAD_POS = {
    0: [2, 1], 2: [2, 3], 4: [2, 5], 5: [2, 7], 7: [2, 9], 9: [2, 11], 11: [2, 13],
    1: [1, 2], 3: [1, 4], 6: [1, 8], 8: [1, 10], 10: [1, 12],
  };

  function renderPad() {
    const sharp = S.names === 'solfege' ? SOL_SHARP : PC_SHARP;
    const flat = S.names === 'solfege' ? SOL_FLAT : PC_FLAT;
    let h = '';
    for (let pc = 0; pc < 12; pc++) {
      const [row, col] = PAD_POS[pc];
      const nat = NATURAL.has(pc);
      let label;
      if (nat) label = sharp[pc];
      else if (S.acc === 'both') label = `${sharp[pc]}<small>${flat[pc]}</small>`;
      else label = S.acc === 'flat' ? flat[pc] : sharp[pc];
      h += `<button class="key ${nat ? 'natural' : 'sharp'}" data-pc="${pc}" style="grid-row:${row};grid-column:${col} / span 2">${label}</button>`;
    }
    padEl.innerHTML = h;
  }

  function flashKey(pc, cls, ms = 700) {
    const b = padEl.querySelector(`[data-pc="${pc}"]`);
    if (!b) return;
    b.classList.add(cls);
    setTimeout(() => b.classList.remove(cls), ms);
  }

  padEl.addEventListener('click', (e) => {
    const b = e.target.closest('.key');
    if (b) answer(Number(b.dataset.pc));
  });

  /* =========================================================
   * Som (Karplus-Strong, corda dedilhada sintetizada)
   * ======================================================= */
  let actx = null;
  function audioCtx() {
    if (!actx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) throw new Error('este navegador não tem Web Audio');
      // iPhone/iPad: toca mesmo com a chave de silencioso ligada (Safari 16.4+)
      try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch { /* ok */ }
      actx = new AC();
    }
    return actx;
  }

  // o navegador só libera áudio depois de um gesto do usuário: destrava no primeiro toque/tecla
  const UNLOCK_EVENTS = ['pointerdown', 'keydown', 'touchend'];
  function unlockAudio() {
    try {
      const ctx = audioCtx();
      if (ctx.state !== 'running') ctx.resume();
      const src = ctx.createBufferSource();
      src.buffer = ctx.createBuffer(1, 1, ctx.sampleRate);
      src.connect(ctx.destination);
      src.start();
    } catch { /* o erro aparece no "Testar som" */ }
    if (actx && actx.state === 'running') {
      UNLOCK_EVENTS.forEach((ev) => document.removeEventListener(ev, unlockAudio, true));
    }
  }
  UNLOCK_EVENTS.forEach((ev) => document.addEventListener(ev, unlockAudio, true));

  // retorna uma Promise com o estado do áudio; force ignora a opção de som desligado
  function pluck(midi, force = false) {
    if (!S.sound && !force) return Promise.resolve('off');
    let ctx;
    try { ctx = audioCtx(); } catch (e) { return force ? Promise.reject(e) : Promise.resolve('erro'); }
    const play = () => {
      const sr = ctx.sampleRate;
      const freq = 440 * Math.pow(2, (midi - 69) / 12);
      const dur = 1.8;
      const n = Math.floor(sr * dur);
      const buf = ctx.createBuffer(1, n, sr);
      const d = buf.getChannelData(0);
      const period = Math.max(2, Math.round(sr / freq));
      const ring = new Float32Array(period);
      // excitação rica em harmônicos (ruído + dente de serra): sem isso as cordas
      // graves ficam quase inaudíveis em alto-falante de notebook/celular
      for (let i = 0; i < period; i++) ring[i] = (Math.random() * 2 - 1) * 0.6 + (1 - (2 * i) / period) * 0.4;
      let idx = 0;
      let peak = 0;
      for (let i = 0; i < n; i++) {
        const nx = (idx + 1) % period;
        const v = ring[idx];
        d[i] = v;
        if (Math.abs(v) > peak) peak = Math.abs(v);
        ring[idx] = 0.996 * 0.5 * (v + ring[nx]);
        idx = nx;
      }
      const norm = peak > 0 ? 0.95 / peak : 1;
      for (let i = 0; i < n; i++) d[i] *= norm;
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const gain = ctx.createGain();
      const t = ctx.currentTime;
      gain.gain.setValueAtTime(0.9, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
      src.connect(gain).connect(ctx.destination);
      src.start();
      return ctx.state;
    };
    const p = ctx.state === 'running' ? Promise.resolve().then(play) : ctx.resume().then(play);
    return force ? p : p.catch(() => 'erro');
  }

  function testSound() {
    status('Tocando um Lá…');
    const blocked = new Promise((_, rej) => setTimeout(() => rej(new Error('o navegador deixou o áudio suspenso')), 1500));
    Promise.race([pluck(57, true), blocked])
      .then((st) => status(`Som enviado (áudio ${st === 'running' ? 'ativo' : st}). Não ouviu? Confira o volume e se a aba não está silenciada.${S.sound ? '' : ' Obs.: o som ao responder está desligado.'}`, 'good'))
      .catch((e) => status(`Não deu pra tocar: ${e.message}.`, 'bad'));
  }

  /* =========================================================
   * Modos
   * ======================================================= */
  let mode = 'free';

  function answer(pc) {
    if (mode === 'free') freeAnswer(pc);
    else if (mode === 'quiz') quizAnswer(pc);
    else if (mode === 'plan') planAnswerPc(pc);
  }

  /* ---------- modo livre ---------- */
  const free = { sel: null, result: null, ok: 0, total: 0, streak: 0, t0: 0 };

  function freeMarks() {
    const list = [];
    if (free.result) {
      const { s, f, ok, real } = free.result;
      list.push({ s, f, cls: ok ? 'correct' : 'wrong', label: noteName(real), pop: true });
    }
    if (free.sel) list.push({ s: free.sel.s, f: free.sel.f, cls: 'selected', pop: true });
    setMarks(list);
  }

  function freeSelect(s, f) {
    if (S.showAll) {
      // modo estudo: só mostra e toca
      free.sel = null;
      free.result = null;
      setMarks([{ s, f, cls: 'selected', label: noteName(pcAt(s, f)), pop: true }]);
      status(`${posName(s, f)} = ${noteNameLong(pcAt(s, f))}`);
      pluck(midiAt(s, f));
      return;
    }
    free.sel = { s, f };
    free.result = null;
    free.t0 = performance.now();
    padEl.classList.remove('idle');
    status(`${posName(s, f)} — que nota é essa?`);
    freeMarks();
  }

  function freeAnswer(pc) {
    if (S.showAll) {
      status('Desligue “Mostrar todas as notas” pra responder.', 'warn');
      return;
    }
    if (!free.sel) {
      status('Primeiro clique numa casa do braço (ou em “Casa aleatória”).', 'warn');
      return;
    }
    const { s, f } = free.sel;
    const real = pcAt(s, f);
    const ok = pc === real;
    free.total++;
    if (ok) { free.ok++; free.streak++; } else free.streak = 0;
    free.result = { s, f, ok, real };
    free.sel = null;
    record('identify', s, f, ok, (performance.now() - free.t0) / 1000);
    padEl.classList.add('idle');
    flashKey(pc, ok ? 'good' : 'bad');
    if (!ok) flashKey(real, 'good', 1100);
    pluck(midiAt(s, f));
    status(ok
      ? `Isso! ${noteNameLong(real)} ✓`
      : `Não é ${noteNameLong(pc)} — é ${noteNameLong(real)}.`, ok ? 'good' : 'bad');
    updateFreeStats();
    freeMarks();
  }

  function freeRandom() {
    let s, f;
    do {
      s = Math.floor(Math.random() * 6);
      f = Math.floor(Math.random() * (S.frets + 1));
    } while (free.sel && free.sel.s === s && free.sel.f === f);
    freeSelect(s, f);
  }

  function updateFreeStats() {
    $('#fOk').textContent = free.ok;
    $('#fTotal').textContent = free.total;
    $('#fPct').textContent = free.total ? `${Math.round((free.ok / free.total) * 100)}%` : '–';
    $('#fStreak').textContent = free.streak;
  }

  function enterFree() {
    free.sel = null;
    free.result = null;
    padEl.classList.add('idle');
    hudEl.innerHTML = '';
    status(S.showAll
      ? 'Modo estudo: clique numa casa pra ouvir a nota.'
      : 'Clique numa casa do braço e diga que nota é.');
    freeMarks();
  }

  svg.addEventListener('click', (e) => {
    const hit = e.target.closest('.hit');
    if (!hit) return;
    const s = Number(hit.dataset.s), f = Number(hit.dataset.f);
    if (mode === 'free') freeSelect(s, f);
    else if (mode === 'plan') planLocate(s, f);
    else if (mode === 'prog') progInspect(s, f);
  });

  /* ---------- desafio ---------- */
  const quiz = {
    running: false, locked: false, target: null, round: 0,
    ok: 0, bad: 0, streak: 0, bestRun: 0, log: [],
    tStart: 0, deadline: 0, raf: 0, timeout: 0,
  };
  let bestStreak = store.get('fbt.bestStreak', 0);

  function quizPool() {
    const q = S.quiz;
    const to = Math.min(q.to, S.frets);
    const out = [];
    q.strings.forEach((n) => {
      for (let f = q.from; f <= to; f++) {
        const pc = pcAt(n - 1, f);
        if (q.naturals && !NATURAL.has(pc)) continue;
        out.push({ s: n - 1, f, pc });
      }
    });
    return out;
  }

  function quizHud() {
    const total = S.quiz.rounds ? `/${S.quiz.rounds}` : '';
    hudEl.innerHTML = `
      <span>rodada <b>${quiz.round}${total}</b></span>
      <span class="ok">✓ <b>${quiz.ok}</b></span>
      <span class="ko">✗ <b>${quiz.bad}</b></span>
      <span>sequência <b>${quiz.streak}</b></span>`;
  }

  function quizStart() {
    const pool = quizPool();
    if (!pool.length) {
      status('Nenhuma casa possível — escolha ao menos uma corda e um intervalo de casas válido.', 'warn');
      return;
    }
    closeSummary();
    Object.assign(quiz, { running: true, round: 0, ok: 0, bad: 0, streak: 0, bestRun: 0, log: [], target: null });
    quiz.pool = pool;
    $('#quizSettings').disabled = true;
    $('#fretsSeg').classList.add('locked');
    const btn = $('#startQuiz');
    btn.textContent = 'Parar';
    btn.classList.remove('primary');
    btn.classList.add('danger');
    if (document.activeElement) document.activeElement.blur();
    timerEl.hidden = false;
    const card = $('.board-card');
    if (card.getBoundingClientRect().top < 0 || card.getBoundingClientRect().bottom > window.innerHeight) {
      card.scrollIntoView({ block: 'start', behavior: 'smooth' });
    }
    quizNext();
  }

  function quizNext() {
    clearTimeout(quiz.timeout);
    if (S.quiz.rounds && quiz.round >= S.quiz.rounds) { quizFinish(); return; }
    const pool = quiz.pool;
    let t;
    do { t = pool[Math.floor(Math.random() * pool.length)]; }
    while (pool.length > 1 && quiz.target && t.s === quiz.target.s && t.f === quiz.target.f);
    quiz.target = t;
    quiz.round++;
    quiz.locked = false;
    setMarks([{ s: t.s, f: t.f, cls: 'target', label: '?', pop: true }]);
    status(`${posName(t.s, t.f)} — que nota é?`);
    quizHud();
    quiz.tStart = performance.now();
    quiz.deadline = quiz.tStart + S.quiz.time * 1000;
    cancelAnimationFrame(quiz.raf);
    quiz.raf = requestAnimationFrame(quizTick);
  }

  function quizTick(now) {
    if (!quiz.running || quiz.locked) return;
    const left = Math.max(0, quiz.deadline - now);
    const frac = left / (S.quiz.time * 1000);
    timerFill.style.transform = `scaleX(${frac})`;
    timerFill.style.background = frac > 0.5 ? 'var(--good)' : frac > 0.22 ? 'var(--accent)' : 'var(--bad)';
    if (left <= 0) { quizResolve(null); return; }
    quiz.raf = requestAnimationFrame(quizTick);
  }

  function quizAnswer(pc) {
    if (!quiz.running) {
      status('Aperte “Começar desafio” (ou Enter).', 'warn');
      return;
    }
    if (quiz.locked) return;
    quizResolve(pc);
  }

  // pc === null => tempo esgotado
  function quizResolve(pc) {
    quiz.locked = true;
    cancelAnimationFrame(quiz.raf);
    const t = quiz.target;
    const ok = pc === t.pc;
    const rt = performance.now() - quiz.tStart;
    quiz.log.push({ s: t.s, f: t.f, pc: t.pc, answered: pc, ok, rt });
    record('identify', t.s, t.f, ok, rt / 1000);
    if (ok) {
      quiz.ok++;
      quiz.streak++;
      quiz.bestRun = Math.max(quiz.bestRun, quiz.streak);
      if (quiz.streak > bestStreak) { bestStreak = quiz.streak; store.set('fbt.bestStreak', bestStreak); updateBest(); }
    } else {
      quiz.bad++;
      quiz.streak = 0;
    }
    if (pc !== null) flashKey(pc, ok ? 'good' : 'bad');
    if (!ok) flashKey(t.pc, 'good', 1100);
    pluck(midiAt(t.s, t.f));
    setMarks([{ s: t.s, f: t.f, cls: ok ? 'correct' : 'wrong', label: noteName(t.pc), pop: true }]);
    if (ok) status(`${noteNameLong(t.pc)} ✓ (${(rt / 1000).toFixed(1)}s)`, 'good');
    else if (pc === null) status(`Tempo! Era ${noteNameLong(t.pc)}.`, 'bad');
    else status(`Não é ${noteNameLong(pc)} — é ${noteNameLong(t.pc)}.`, 'bad');
    quizHud();
    quiz.timeout = setTimeout(quizNext, ok ? 450 : 1300);
  }

  function quizHalt() {
    quiz.running = false;
    cancelAnimationFrame(quiz.raf);
    clearTimeout(quiz.timeout);
    $('#quizSettings').disabled = false;
    $('#fretsSeg').classList.remove('locked');
    const btn = $('#startQuiz');
    btn.textContent = 'Começar desafio';
    btn.classList.add('primary');
    btn.classList.remove('danger');
    timerEl.hidden = true;
    timerFill.style.transform = 'scaleX(1)';
  }

  function quizFinish() {
    quizHalt();
    if (!quiz.log.length) { enterQuiz(); return; }
    // deixa no braço só as casas que você errou
    const missed = new Map();
    quiz.log.filter((l) => !l.ok).forEach((l) => {
      const k = `${l.s}-${l.f}`;
      const m = missed.get(k) || { ...l, count: 0 };
      m.count++;
      missed.set(k, m);
    });
    setMarks([...missed.values()].map((m) => ({ s: m.s, f: m.f, cls: 'wrong', label: noteName(m.pc) })));
    status(missed.size ? 'Em vermelho: as casas que você errou.' : 'Gabaritou! 🎸', missed.size ? '' : 'good');
    showSummary([...missed.values()].sort((a, b) => b.count - a.count));
  }

  function enterQuiz() {
    padEl.classList.remove('idle');
    hudEl.innerHTML = '';
    setMarks([]);
    status('Configure abaixo e aperte “Começar desafio”.');
  }

  function updateBest() {
    $('#bestStreak').textContent = bestStreak ? `Recorde de sequência: ${bestStreak}.` : '';
  }

  /* ---------- resumo ---------- */
  const summaryEl = $('#summary');

  function showSummary(missList) {
    const total = quiz.log.length;
    const hits = quiz.log.filter((l) => l.ok);
    $('#sumPct').textContent = `${Math.round((quiz.ok / total) * 100)}%`;
    $('#sumOk').textContent = quiz.ok;
    $('#sumBad').textContent = quiz.bad;
    $('#sumTime').textContent = hits.length
      ? `${(hits.reduce((a, l) => a + l.rt, 0) / hits.length / 1000).toFixed(1)}s` : '–';
    $('#sumStreak').textContent = quiz.bestRun;
    $('#sumMissWrap').hidden = !missList.length;
    $('#sumMiss').innerHTML = missList.slice(0, 8).map((m) => `
      <li><span>${posName(m.s, m.f)}</span><span><b>${noteNameLong(m.pc)}</b>${m.count > 1 ? ` ×${m.count}` : ''}</span></li>`).join('');
    summaryEl.hidden = false;
    $('#againSum').focus();
  }
  function closeSummary() { summaryEl.hidden = true; }

  $('#closeSum').addEventListener('click', closeSummary);
  $('#againSum').addEventListener('click', () => { closeSummary(); quizStart(); });
  summaryEl.addEventListener('click', (e) => { if (e.target === summaryEl) closeSummary(); });

  /* =========================================================
   * Progresso: repetição espaçada + domínio por posição
   * (mesmo formato do TRASTE 2.0, então backups de lá importam aqui)
   * ======================================================= */
  const MIN = 60000, DAY = 86400000;
  const INTERVALS = [10 * MIN, DAY, 3 * DAY, 7 * DAY, 14 * DAY];
  const PKEY = 'fbt.progress';
  const ALL = [0, 1, 2, 3, 4, 5];
  const freshProg = () => ({ version: 2, days: {}, cards: {}, positions: {}, stages: {}, unlocked: 1, tests: [] });

  function validProg(d) {
    const obj = (v) => v && typeof v === 'object' && !Array.isArray(v);
    const num = (v) => Number.isFinite(v) && v >= 0;
    const POS = /^[0-5]:(?:[0-9]|1[0-9]|2[0-4])$/;
    return obj(d) && d.version === 2 && obj(d.days) && obj(d.cards) && obj(d.positions) && obj(d.stages)
      && Number.isInteger(d.unlocked) && d.unlocked >= 1 && d.unlocked <= 14 && Array.isArray(d.tests)
      && Object.entries(d.days).every(([k, v]) => /^\d{4}-\d{2}-\d{2}$/.test(k) && obj(v) && num(v.total) && num(v.hits) && v.hits <= v.total && num(v.timed || 0) && num(v.time || 0))
      && Object.entries(d.cards).every(([k, v]) => /^[IL]:/.test(k) && POS.test(k.slice(2)) && obj(v) && num(v.due) && num(v.level) && num(v.misses))
      && Object.entries(d.positions).every(([k, v]) => POS.test(k) && obj(v) && num(v.attempts) && num(v.hits) && v.hits <= v.attempts && num(v.recall) && num(v.fast) && Array.isArray(v.dates) && v.dates.every((x) => typeof x === 'string') && typeof v.last === 'boolean')
      && Object.entries(d.stages).every(([k, v]) => /^([1-9]|1[0-4])$/.test(k) && Array.isArray(v) && v.length <= 20 && v.every((x) => typeof x === 'boolean'))
      && d.tests.every((v) => obj(v) && typeof v.date === 'string' && num(v.total) && v.total > 0 && num(v.hits) && v.hits <= v.total && num(v.time) && typeof v.scope === 'string');
  }

  let prog = freshProg();
  let progSaved = true;
  try {
    const raw = localStorage.getItem(PKEY);
    if (raw) { const d = JSON.parse(raw); if (validProg(d)) prog = d; }
  } catch { progSaved = false; }
  function saveProg() {
    try { localStorage.setItem(PKEY, JSON.stringify(prog)); progSaved = true; } catch { progSaved = false; }
  }

  function today() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }
  const cardKey = (type, s, f) => `${type === 'locate' ? 'L' : 'I'}:${s}:${f}`;
  const pick = (a) => a[Math.floor(Math.random() * a.length)];
  const fmtSec = (sec) => `${sec.toFixed(1)}s`;
  const fmtDate = (d) => d.split('-').reverse().join('/');
  function shuffle(a) {
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }

  // registra uma resposta: estatística do dia, domínio da posição e cartão de revisão
  function record(type, s, f, ok, sec) {
    const t = today();
    const day = prog.days[t] || (prog.days[t] = { total: 0, hits: 0, time: 0, timed: 0 });
    day.total++;
    if (ok) { day.hits++; day.time += sec; day.timed++; }

    const k = `${s}:${f}`;
    const r = prog.positions[k] || (prog.positions[k] = { attempts: 0, hits: 0, recall: 0, fast: 0, dates: [], last: false });
    r.attempts++;
    r.last = ok;
    if (ok) {
      r.hits++;
      r.recall++;
      if (!r.dates.includes(t)) r.dates = [...r.dates, t].slice(-5);
      r.fast = sec < 2 ? r.fast + 1 : 0;
    } else {
      r.recall = 0; r.fast = 0; r.dates = [];
    }

    const ck = cardKey(type, s, f);
    const c = prog.cards[ck] || (prog.cards[ck] = { due: 0, level: 0, misses: 0 });
    const now = Date.now();
    if (!ok) {
      c.level = 0; c.misses++; c.due = now + 2 * MIN;
    } else if (c.due <= now) {
      // só sobe de nível se a revisão estava vencida (acertar de novo cedo não adianta o relógio)
      c.due = now + INTERVALS[Math.min(c.level, 4)];
      c.level = Math.min(c.level + 1, 4);
    }
    saveProg();
  }

  function mastery(s, f) {
    const r = prog.positions[`${s}:${f}`];
    if (!r || !r.attempts) return 'new';
    if (!r.last) return 'weak';
    if (r.recall >= 3 && r.dates.length >= 2 && r.fast >= 2) return 'master';
    return 'learning';
  }

  const dueCards = () => Object.entries(prog.cards)
    .filter(([, c]) => c.due <= Date.now())
    .map(([k, c]) => { const [t, s, f] = k.split(':'); return { m: t === 'L' ? 'locate' : 'identify', s: +s, f: +f, pc: pcAt(+s, +f), due: c.due }; })
    .filter((p) => p.f <= S.frets);

  /* =========================================================
   * Método: 14 etapas, cada uma com cordas, região e exercício
   * ======================================================= */
  const STAGES = [
    ['Mi · primeiras casas', [0, 5], '5', true, 'identify'],
    ['Mi · braço inteiro', [0, 5], '12', true, 'mix'],
    ['Lá · primeiras casas', [4], '7', true, 'identify'],
    ['Mi + Lá', [0, 4, 5], '12', true, 'mix'],
    ['Ré + revisão', [0, 3, 4, 5], '12', true, 'mix'],
    ['Sol + revisão', [0, 2, 3, 4, 5], '12', true, 'mix'],
    ['Si + todas as cordas', ALL, '12', true, 'mix'],
    ['Naturais · identificar', ALL, '12', true, 'identify'],
    ['Naturais · seis cordas', ALL, '12', true, 'six'],
    ['Acidentes · Mi e Lá', [0, 4, 5], '12', false, 'mix'],
    ['Acidentes · todas as cordas', ALL, '12', false, 'mix'],
    ['Segunda oitava', ALL, '24', false, 'mix'],
    ['Todas as notas · seis cordas', ALL, '12', false, 'six'],
    ['Consolidação · todas as notas', ALL, '12', false, 'mix'],
  ];
  const DIR_LABEL = { identify: 'dizer a nota', mix: 'dizer + achar', six: 'mesma nota nas 6 cordas' };

  const plan = {
    stage: 0, review: false, test: null, lastTest: null, six: null,
    q: null, answered: false, chosen: null, ok: false, unlockedNow: 0,
    total: 0, hits: 0, time: 0, timed: 0,
    label: '', elapsed: 0, started: null, answerTime: 0,
  };

  function scope() {
    const [name, strings, range, nat, dir] = STAGES[plan.stage - 1];
    let [lo, hi] = range === '24' ? [12, 24] : [0, Number(range)];
    hi = Math.min(hi, S.frets);
    lo = Math.min(lo, hi);
    return { name, strings: dir === 'six' ? ALL : strings, lo, hi, nat, dir, range };
  }
  function planPool(type, sc = scope()) {
    const out = [];
    sc.strings.forEach((s) => {
      for (let f = sc.lo; f <= sc.hi; f++) {
        const pc = pcAt(s, f);
        if (sc.nat && !NATURAL.has(pc)) continue;
        out.push({ s, f, pc, m: type, lo: sc.lo, hi: sc.hi });
      }
    });
    return out;
  }
  const isDue = (p) => { const c = prog.cards[cardKey(p.m, p.s, p.f)]; return c && c.due <= Date.now(); };
  const sameQ = (a, b) => a && b && a.s === b.s && a.f === b.f && a.m === b.m;

  // 70% revisões vencidas, senão posições novas, senão prática extra
  function pickAdaptive(list) {
    const other = list.filter((p) => !sameQ(p, plan.q));
    if (other.length) list = other;
    const due = list.filter(isDue);
    const fresh = list.filter((p) => !prog.cards[cardKey(p.m, p.s, p.f)]);
    if (due.length && (!fresh.length || Math.random() < 0.7)) { plan.label = 'revisão'; return pick(due); }
    if (fresh.length) { plan.label = 'posição nova'; return pick(fresh); }
    plan.label = 'prática extra'; return pick(list);
  }

  // cronômetro (pausa se trocar de aba/modo)
  const clockSec = () => (plan.elapsed + (plan.started === null ? 0 : performance.now() - plan.started)) / 1000;
  function pauseClock() {
    if (plan.started !== null) { plan.elapsed += performance.now() - plan.started; plan.started = null; }
  }
  function resumeClock() {
    if (mode === 'plan' && plan.q && !plan.answered && !document.hidden && plan.started === null) plan.started = performance.now();
  }
  setInterval(() => {
    if (mode !== 'plan' || !plan.q || plan.answered) return;
    const el = document.getElementById('planClock');
    if (el) el.textContent = fmtSec(clockSec());
  }, 100);
  document.addEventListener('visibilitychange', () => (document.hidden ? pauseClock() : resumeClock()));

  function planNext() {
    if (plan.test && plan.test.i >= plan.test.items.length) { finishTest(); return; }
    let q = null;
    plan.unlockedNow = 0;

    if (plan.test) {
      q = plan.test.items[plan.test.i];
      plan.label = `questão ${plan.test.i + 1} de ${plan.test.items.length}`;
    } else if (plan.review) {
      const due = dueCards();
      if (due.length) {
        const other = due.filter((p) => !sameQ(p, plan.q));
        q = { ...pick(other.length ? other : due), lo: 0, hi: S.frets };
        plan.label = `${due.length} pendente${due.length > 1 ? 's' : ''}`;
      } else {
        plan.review = false;
        status('Nenhuma revisão pendente. Voltando pra etapa.', 'good');
      }
    }

    if (!q) {
      const sc = scope();
      if (sc.dir === 'six') {
        if (!plan.six || plan.six.i >= 6) {
          const pool = planPool('locate', sc);
          const common = [...Array(12).keys()].filter((n) => ALL.every((s) => pool.some((p) => p.s === s && p.pc === n)));
          plan.six = null;
          if (common.length) {
            const p = pickAdaptive(pool.filter((x) => common.includes(x.pc)));
            plan.six = { pc: p.pc, i: 0, order: [p.s, ...ALL.filter((s) => s !== p.s)] };
          }
        }
        if (plan.six) {
          const s = plan.six.order[plan.six.i];
          q = pick(planPool('locate', sc).filter((p) => p.s === s && p.pc === plan.six.pc));
          plan.label = `mesma nota · corda ${plan.six.i + 1}/6`;
        } else {
          q = pickAdaptive(planPool('locate', sc));
        }
      } else {
        const list = sc.dir === 'mix' ? [...planPool('identify', sc), ...planPool('locate', sc)] : planPool(sc.dir, sc);
        q = pickAdaptive(list);
      }
    }

    plan.q = q;
    plan.answered = false;
    plan.chosen = null;
    plan.ok = false;
    plan.elapsed = 0;
    plan.started = null;
    plan.answerTime = 0;
    renderPlan(true);
    resumeClock();
  }

  function where(s, pc) {
    const fs = [];
    for (let f = 0; f <= S.frets; f++) if (pcAt(s, f) === pc) fs.push(f === 0 ? 'solta' : f);
    return fs.join(' ou ');
  }

  function renderPlan(fresh = false) {
    const q = plan.q;
    renderPlanPanel();
    if (!q) {
      svg.classList.remove('interactive');
      padEl.classList.add('idle');
      return;
    }
    const loc = q.m === 'locate';
    const strName = `${q.s + 1}ª corda (${STRINGS[q.s].label})`;
    svg.classList.toggle('interactive', loc && !plan.answered);
    padEl.classList.toggle('idle', loc || plan.answered);

    if (!plan.answered) {
      if (loc) {
        setMarks([], { s: q.s, lo: q.lo, hi: q.hi });
        const reg = q.lo === 0 && q.hi >= S.frets ? '' : ` (casas ${q.lo}–${q.hi})`;
        if (fresh || !msgEl.classList.contains('good')) status(`Onde está ${noteNameLong(q.pc)} na ${strName}${reg}? Toque no braço.`);
      } else {
        setMarks([{ s: q.s, f: q.f, cls: 'target', label: '?', pop: fresh }]);
        if (fresh || !msgEl.classList.contains('good')) status(`${posName(q.s, q.f)} — que nota é?`);
      }
    } else {
      const extra = plan.unlockedNow ? ` 🔓 Etapa ${plan.unlockedNow} liberada!` : '';
      if (loc) {
        const list = [];
        for (let f = 0; f <= S.frets; f++) if (pcAt(q.s, f) === q.pc) list.push({ s: q.s, f, cls: 'correct', label: noteName(q.pc), pop: true });
        if (plan.chosen !== null && !plan.ok) list.push({ s: q.s, f: plan.chosen, cls: 'wrong', label: noteName(pcAt(q.s, plan.chosen)), pop: true });
        setMarks(list);
        if (plan.ok) status(`${noteNameLong(q.pc)} ✓ (${fmtSec(plan.answerTime)})${extra}`, 'good');
        else if (plan.chosen === null) status(`${noteNameLong(q.pc)} na ${strName}: casa ${where(q.s, q.pc)}.`, 'bad');
        else status(`Ali é ${noteNameLong(pcAt(q.s, plan.chosen))}. ${noteNameLong(q.pc)} fica na casa ${where(q.s, q.pc)}.`, 'bad');
      } else {
        setMarks([{ s: q.s, f: q.f, cls: plan.ok ? 'correct' : 'wrong', label: noteName(q.pc), pop: true }]);
        if (plan.ok) status(`${noteNameLong(q.pc)} ✓ (${fmtSec(plan.answerTime)})${extra}`, 'good');
        else if (plan.chosen === null) status(`Era ${noteNameLong(q.pc)}.`, 'bad');
        else status(`Não é ${noteNameLong(plan.chosen)} — é ${noteNameLong(q.pc)}.`, 'bad');
      }
    }

    const what = plan.test ? '<b>Simulado</b>' : plan.review ? '<b>Revisões</b>' : `etapa <b>${plan.stage}</b>`;
    hudEl.innerHTML = `
      <span>${what}</span>
      <span>${plan.label}</span>
      <span class="ok">✓ <b>${plan.hits}</b>/${plan.total}</span>
      <span>⏱ <b id="planClock">${fmtSec(plan.answered ? plan.answerTime : clockSec())}</b></span>`;
  }

  function renderPlanPanel() {
    $('#pOk').textContent = plan.hits;
    $('#pTotal').textContent = plan.total;
    $('#pPct').textContent = plan.total ? `${Math.round((plan.hits / plan.total) * 100)}%` : '–';
    $('#pAvg').textContent = plan.timed ? fmtSec(plan.time / plan.timed) : '–';
    $('#planReveal').disabled = !plan.q || plan.answered || !!plan.test;
    $('#planNext').disabled = !!plan.q && !plan.answered;
    $('#planReview').disabled = !!plan.test;
    const due = dueCards().length;
    $('#dueCount').textContent = due ? String(due) : '';
    $('#planTest').textContent = plan.test ? 'Cancelar simulado' : 'Simulado (30)';
    const lt = plan.lastTest;
    $('#planTestStatus').textContent = plan.test
      ? `Simulado: ${plan.test.i}/${plan.test.items.length} respondidas · sem revelar, sem priorizar erros.`
      : lt ? `Último simulado: ${lt.hits}/${lt.total} (${Math.round((lt.hits / lt.total) * 100)}%) · ${fmtSec(lt.time / lt.total)} por resposta.` : '';
  }

  function renderStages() {
    $('#stageList').innerHTML = STAGES.map(([name, strings, range, nat, dir], i) => {
      const n = i + 1;
      const a = prog.stages[n] || [];
      const h = a.filter(Boolean).length;
      const done = a.length === 20 && h >= 16;
      const locked = n > prog.unlocked;
      const on = n === plan.stage && !plan.review && !plan.test;
      const strs = strings.length === 6 ? 'todas' : strings.map((s) => STRINGS[s].label).join(' ');
      const region = range === '24' ? '12–24' : `0–${range}`;
      const warn = range === '24' && S.frets < 24 ? ` · ⚠ coloque ${S.frets <= 12 ? '' : 'de preferência '}24 casas no braço (Aparência)` : '';
      const info = (locked ? '🔒 bloqueada'
        : done ? `✓ meta atingida · ${h}/20`
        : `${a.length}/20 respostas · ${h} acertos`) + warn;
      return `<li class="stage${on ? ' on' : ''}${locked ? ' locked' : ''}${done ? ' done' : ''}">
        <span class="num">${String(n).padStart(2, '0')}</span>
        <div><b>${name}</b><small>${strs} · casas ${region} · ${nat ? 'naturais' : '12 notas'} · ${DIR_LABEL[dir]}<br>${info}</small></div>
        <button class="btn${on ? ' primary' : ''}" data-stage="${n}"${locked || plan.test ? ' disabled' : ''}>${on ? 'Treinando' : done ? 'Revisar' : 'Treinar'}</button>
      </li>`;
    }).join('');
  }

  function planScore(ok, chosen, credit) {
    if (plan.answered || !plan.q) return;
    pauseClock();
    plan.answerTime = clockSec();
    plan.answered = true;
    plan.chosen = chosen;
    plan.ok = ok;
    plan.total++;
    if (ok) { plan.hits++; plan.time += plan.answerTime; plan.timed++; }
    const q = plan.q;
    const c = credit || q; // localizar: uma oitava alternativa certa conta pra casa que você tocou
    record(q.m, c.s, c.f, ok, plan.answerTime);

    if (plan.test) {
      plan.test.i++;
      plan.test.hits += Number(ok);
      plan.test.time += plan.answerTime;
    } else if (!plan.review) {
      const a = prog.stages[plan.stage] || (prog.stages[plan.stage] = []);
      a.push(ok);
      if (a.length > 20) a.shift();
      if (a.length === 20 && a.filter(Boolean).length >= 16 && plan.stage === prog.unlocked && prog.unlocked < 14) {
        prog.unlocked++;
        plan.unlockedNow = prog.unlocked;
      }
      saveProg();
      if (plan.six) plan.six.i++;
    }

    if (q.m === 'identify' && chosen !== null) {
      flashKey(chosen, ok ? 'good' : 'bad');
      if (!ok) flashKey(q.pc, 'good', 1100);
    } else if (q.m === 'identify') flashKey(q.pc, 'good', 1100);
    pluck(midiAt(c.s, c.f));
    renderPlan();
    renderStages();
  }

  function planAnswerPc(pc) {
    const q = plan.q;
    if (!q || plan.answered) return;
    if (q.m === 'locate') { status('Aqui é pra achar a nota: toque na casa certa no braço.', 'warn'); return; }
    planScore(pc === q.pc, pc);
  }

  function planLocate(s, f) {
    const q = plan.q;
    if (!q || plan.answered || q.m !== 'locate') return;
    if (s !== q.s) { status(`Essa é a ${s + 1}ª corda. Procure na ${q.s + 1}ª (${STRINGS[q.s].label}).`, 'warn'); return; }
    const ok = pcAt(s, f) === q.pc;
    planScore(ok, f, ok ? { s, f } : null);
  }

  function startTest() {
    if (plan.test) { plan.test = null; plan.six = null; planNext(); renderStages(); return; }
    const sc = scope();
    const base = planPool('identify', sc).flatMap((p) => [p, { ...p, m: 'locate' }]);
    if (!base.length) return;
    const items = [];
    while (items.length < 30) items.push(...shuffle([...base]).slice(0, 30 - items.length));
    plan.test = { items, i: 0, hits: 0, time: 0, scope: `Etapa ${plan.stage} · ${sc.name}` };
    plan.review = false;
    plan.six = null;
    plan.total = plan.hits = plan.time = plan.timed = 0;
    planNext();
    renderStages();
  }

  function finishTest() {
    const t = plan.test;
    plan.lastTest = { date: today(), total: t.items.length, hits: t.hits, time: t.time, scope: t.scope };
    prog.tests.push(plan.lastTest);
    if (prog.tests.length > 100) prog.tests.shift();
    saveProg();
    plan.test = null;
    plan.q = null;
    setMarks([]);
    hudEl.innerHTML = '';
    const pct = Math.round((t.hits / t.items.length) * 100);
    status(`Simulado: ${t.hits}/${t.items.length} (${pct}%) · ${fmtSec(t.time / t.items.length)} por resposta. Enter continua o treino.`, pct >= 80 ? 'good' : 'warn');
    renderPlan();
    renderStages();
  }

  function enterPlan() {
    if (!plan.stage) plan.stage = prog.unlocked;
    renderStages();
    if (!plan.q || plan.q.f > S.frets) planNext();
    else { renderPlan(); resumeClock(); }
  }

  $('#stageList').addEventListener('click', (e) => {
    const b = e.target.closest('[data-stage]');
    if (!b || b.disabled) return;
    plan.stage = Number(b.dataset.stage);
    plan.review = false;
    plan.test = null;
    plan.six = null;
    plan.total = plan.hits = plan.time = plan.timed = 0;
    planNext();
    renderStages();
    $('.board-card').scrollIntoView({ block: 'start', behavior: 'smooth' });
  });
  $('#planNext').addEventListener('click', planNext);
  $('#planReveal').addEventListener('click', () => { if (!plan.test) planScore(false, null); });
  $('#planReview').addEventListener('click', () => {
    if (!dueCards().length) { status('Nenhuma revisão pendente agora. 👌', 'good'); return; }
    plan.review = true;
    plan.six = null;
    planNext();
    renderStages();
  });
  $('#planTest').addEventListener('click', startTest);

  /* =========================================================
   * Tela de progresso
   * ======================================================= */
  const MASTERY_LABEL = { new: 'não estudada', weak: 'errou a última', learning: 'aprendendo', master: 'dominada' };

  function enterProg() {
    padEl.classList.add('idle');
    hudEl.innerHTML = '';
    const list = [];
    for (let s = 0; s < 6; s++) {
      for (let f = 0; f <= S.frets; f++) list.push({ s, f, cls: `heat-${mastery(s, f)}`, label: noteName(pcAt(s, f)) });
    }
    setMarks(list);
    status('Mapa de domínio. Toque numa casa pra ver os números.');
    renderProg();
  }

  function progInspect(s, f) {
    const r = prog.positions[`${s}:${f}`];
    const pc = pcAt(s, f);
    if (!r) { status(`${posName(s, f)} = ${noteNameLong(pc)} · ainda não estudada.`); return; }
    status(`${posName(s, f)} = ${noteNameLong(pc)} · ${r.hits}/${r.attempts} acertos · ${MASTERY_LABEL[mastery(s, f)]}.`);
  }

  function renderProg() {
    const days = Object.entries(prog.days).sort((a, b) => b[0].localeCompare(a[0]));
    const sum = (k) => days.reduce((a, [, v]) => a + (v[k] || 0), 0);
    const tot = sum('total'), hit = sum('hits'), timed = sum('timed'), time = sum('time');
    $('#lifeTotal').textContent = tot;
    $('#lifeAcc').textContent = tot ? `${Math.round((hit / tot) * 100)}%` : '–';
    $('#lifeTime').textContent = timed ? fmtSec(time / timed) : '–';
    let mastered = 0;
    for (let s = 0; s < 6; s++) for (let f = 0; f <= 24; f++) if (mastery(s, f) === 'master') mastered++;
    $('#mastered').textContent = mastered;

    const d = prog.days[today()] || { total: 0 };
    $('#dailyBar').style.width = `${Math.min(100, (d.total / 50) * 100)}%`;
    $('#dailyText').textContent = `${d.total}/50`;
    const avg = timed ? time / timed : 0;
    $('#speedLevel').textContent = timed
      ? `Velocidade média dos acertos: ${avg < 2 ? 'automatizada' : avg < 3 ? 'avançada' : avg <= 5 ? 'intermediária' : 'iniciante'}.${progSaved ? '' : ' ⚠ Não foi possível salvar no navegador: exporte antes de fechar.'}`
      : '';

    $('#days').innerHTML = days.length
      ? days.slice(0, 14).map(([date, v]) => `<tr><td>${fmtDate(date)}</td><td>${v.total}</td><td>${v.hits}</td><td>${v.timed ? fmtSec(v.time / v.timed) : '–'}</td></tr>`).join('')
      : '<tr><td colspan="4">Nenhum treino registrado ainda.</td></tr>';

    $('#tests').innerHTML = prog.tests.length
      ? prog.tests.slice(-10).reverse().map((t) => `<li><span>${fmtDate(t.date)} · ${t.scope}</span><span><b>${t.hits}/${t.total}</b> · ${fmtSec(t.time / t.total)}</span></li>`).join('')
      : '<li class="empty">Nenhum simulado ainda (fica na aba Método).</li>';

    const due = dueCards().sort((a, b) => a.due - b.due);
    $('#dueTotal').textContent = due.length ? String(due.length) : '';
    $('#dueList').innerHTML = due.length
      ? due.slice(0, 20).map((p) => `<li><span>${posName(p.s, p.f)} · ${p.m === 'locate' ? 'achar' : 'dizer'}</span><span><b>${noteNameLong(p.pc)}</b></span></li>`).join('')
      : '<li class="empty">Nada vencido. 👌</li>';
  }

  function resetSession() {
    plan.q = null; plan.six = null; plan.test = null; plan.review = false; plan.lastTest = null;
    plan.stage = Math.min(plan.stage || 1, prog.unlocked);
    plan.total = plan.hits = plan.time = plan.timed = 0;
  }

  $('#exportData').addEventListener('click', () => {
    const blob = new Blob([JSON.stringify(prog, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `fretboard-progresso-${today()}.json`;
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    $('#backupStatus').textContent = 'Arquivo de progresso gerado.';
  });
  $('#importBtn').addEventListener('click', () => $('#importData').click());
  $('#importData').addEventListener('change', async () => {
    const file = $('#importData').files[0];
    if (!file) return;
    try {
      const data = JSON.parse(await file.text());
      if (!validProg(data)) throw new Error('formato inválido');
      if (!confirm('Substituir seu progresso atual pelo arquivo importado?')) return;
      prog = data;
      saveProg();
      resetSession();
      enterProg();
      $('#backupStatus').textContent = 'Progresso importado.';
    } catch {
      $('#backupStatus').textContent = 'Não deu pra importar: arquivo inválido.';
    } finally {
      $('#importData').value = '';
    }
  });
  $('#clearData').addEventListener('click', () => {
    if (!confirm('Apagar todo o histórico de progresso e as etapas liberadas?')) return;
    prog = freshProg();
    saveProg();
    resetSession();
    plan.stage = 1;
    enterProg();
    $('#backupStatus').textContent = 'Histórico apagado.';
  });

  /* ---------- troca de modo ---------- */
  function setMode(m) {
    if (quiz.running) quizHalt();
    closeSummary();
    pauseClock();
    mode = m;
    document.querySelectorAll('.modes button').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.mode === m)));
    $('#panel-free').hidden = m !== 'free';
    $('#panel-quiz').hidden = m !== 'quiz';
    $('#panel-plan').hidden = m !== 'plan';
    $('#panel-stages').hidden = m !== 'plan';
    $('#panel-prog').hidden = m !== 'prog';
    $('#panel-hist').hidden = m !== 'prog';
    $('.pad-wrap').hidden = m === 'prog';
    svg.classList.toggle('interactive', m === 'free' || m === 'prog');
    if (m === 'free') enterFree();
    else if (m === 'quiz') enterQuiz();
    else if (m === 'plan') enterPlan();
    else enterProg();
  }
  document.querySelectorAll('.modes button').forEach((b) => b.addEventListener('click', () => setMode(b.dataset.mode)));

  /* =========================================================
   * Controles de configuração
   * ======================================================= */
  function syncSegs() {
    document.querySelectorAll('.seg[data-setting]').forEach((seg) => {
      const v = String(getPath(seg.dataset.setting));
      seg.querySelectorAll('button').forEach((b) => b.classList.toggle('on', b.dataset.v === v));
    });
    document.querySelectorAll('#timePresets button').forEach((b) => b.classList.toggle('on', Number(b.dataset.v) === S.quiz.time));
    $('#timeRange').value = S.quiz.time;
    $('#timeVal').textContent = `${S.quiz.time}s`;
  }

  document.querySelectorAll('.seg[data-setting]').forEach((seg) => {
    seg.addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (!b || seg.classList.contains('locked')) return;
      const key = seg.dataset.setting;
      setPath(key, seg.dataset.type === 'num' ? Number(b.dataset.v) : b.dataset.v);
      save();
      syncSegs();
      onSettingChange(key);
    });
  });

  function onSettingChange(key) {
    if (key === 'frets') {
      if (S.quiz.to > S.frets) S.quiz.to = S.frets;
      if (S.quiz.from > S.quiz.to) S.quiz.from = 0;
      save();
      renderFretSelects();
      // se a casa selecionada sumiu do braço, limpa
      if (free.sel && free.sel.f > S.frets) free.sel = null;
      if (free.result && free.result.f > S.frets) free.result = null;
      marks = marks.filter((m) => m.f <= S.frets);
      renderBoard();
      if (mode === 'plan') { plan.q = null; plan.six = null; enterPlan(); }
      else if (mode === 'prog') enterProg();
    } else if (key === 'names' || key === 'acc') {
      renderPad();
      if (mode === 'free') padEl.classList.toggle('idle', !free.sel);
      if (mode === 'free') freeMarks();
      else if (mode === 'plan') renderPlan();
      else if (mode === 'prog') enterProg();
      else renderMarks();
    }
  }

  // tempo
  $('#timePresets').addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    S.quiz.time = Number(b.dataset.v);
    save();
    syncSegs();
  });
  $('#timeRange').addEventListener('input', (e) => {
    S.quiz.time = Number(e.target.value);
    save();
    syncSegs();
  });

  // cordas
  function renderChips() {
    $('#strChips').innerHTML = STRINGS.map((st, i) => {
      const n = i + 1;
      const on = S.quiz.strings.includes(n);
      return `<button class="chip${on ? ' on' : ''}" data-n="${n}" aria-pressed="${on}"><b>${st.label}</b><small>${n}ª</small></button>`;
    }).join('');
  }
  $('#strChips').addEventListener('click', (e) => {
    const b = e.target.closest('.chip');
    if (!b) return;
    const n = Number(b.dataset.n);
    const set = new Set(S.quiz.strings);
    if (set.has(n)) set.delete(n); else set.add(n);
    S.quiz.strings = [...set].sort();
    save();
    renderChips();
  });
  $('#strAll').addEventListener('click', () => { S.quiz.strings = [1, 2, 3, 4, 5, 6]; save(); renderChips(); });
  $('#strNone').addEventListener('click', () => { S.quiz.strings = []; save(); renderChips(); });

  // casas de/até
  function renderFretSelects() {
    const opts = (sel) => Array.from({ length: S.frets + 1 }, (_, f) =>
      `<option value="${f}"${f === sel ? ' selected' : ''}>${f === 0 ? '0 (solta)' : f}</option>`).join('');
    $('#fretFrom').innerHTML = opts(S.quiz.from);
    $('#fretTo').innerHTML = opts(Math.min(S.quiz.to, S.frets));
  }
  $('#fretFrom').addEventListener('change', (e) => {
    S.quiz.from = Number(e.target.value);
    if (S.quiz.from > S.quiz.to) S.quiz.to = S.quiz.from;
    save();
    renderFretSelects();
  });
  $('#fretTo').addEventListener('change', (e) => {
    S.quiz.to = Number(e.target.value);
    if (S.quiz.to < S.quiz.from) S.quiz.from = S.quiz.to;
    save();
    renderFretSelects();
  });

  // switches
  function bindSwitch(id, get, set) {
    const el = $(id);
    el.checked = get();
    el.addEventListener('change', () => { set(el.checked); save(); });
  }
  bindSwitch('#naturals', () => S.quiz.naturals, (v) => { S.quiz.naturals = v; });
  bindSwitch('#sound', () => S.sound, (v) => { S.sound = v; });
  bindSwitch('#lefty', () => S.lefty, (v) => { S.lefty = v; renderBoard(); });
  bindSwitch('#showAll', () => S.showAll, (v) => { S.showAll = v; if (mode === 'free') enterFree(); });

  // skins
  function skinPreview(key) {
    const sk = SKINS[key];
    const id = `pv-${key}`;
    let inlay = '';
    if (sk.inlay === 'dots') {
      inlay = `<circle cx="66" cy="22" r="4.2" fill="${sk.dot}"/><circle cx="104" cy="15" r="3.6" fill="${sk.dot}"/><circle cx="104" cy="29" r="3.6" fill="${sk.dot}"/>`;
    } else {
      inlay = `<path d="M56 38 L77 38 L77 6 L73 6 Q68 26 56 38 Z" fill="url(#${id}p)"/><path d="M97 38 L112 38 L112 6 L109 6 Q105 26 97 38 Z" fill="url(#${id}p)"/>`;
    }
    const binding = sk.binding ? `<rect x="0" y="2" width="130" height="1.6" fill="${sk.binding}"/><rect x="0" y="40.4" width="130" height="1.6" fill="${sk.binding}"/>` : '';
    return `<svg viewBox="0 0 130 44" aria-hidden="true">
      <defs>
        <linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${sk.board[0]}"/><stop offset="1" stop-color="${sk.board[1]}"/></linearGradient>
        <linearGradient id="${id}p" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fbf8f1"/><stop offset=".5" stop-color="#dbe5ea"/><stop offset="1" stop-color="#f3e6d6"/></linearGradient>
      </defs>
      <rect width="130" height="44" fill="url(#${id})"/>
      ${inlay}${binding}
      <rect x="0" y="2" width="5" height="40" fill="#efe6d2"/>
      <rect x="44" y="2" width="2.4" height="40" fill="#c9ccd0"/><rect x="88" y="2" width="2.4" height="40" fill="#c9ccd0"/><rect x="122" y="2" width="2" height="40" fill="#c9ccd0"/>
      ${[8, 14, 20, 26, 32, 38].map((y, i) => `<line x1="0" x2="130" y1="${y}" y2="${y}" stroke="${i > 2 ? '#c9c2b4' : '#e4e6e9'}" stroke-width="${0.6 + i * 0.22}"/>`).join('')}
    </svg>`;
  }
  function renderSkins() {
    $('#skins').innerHTML = Object.keys(SKINS).map((k) => `
      <button class="skin${S.skin === k ? ' on' : ''}" data-skin="${k}" aria-pressed="${S.skin === k}">
        ${skinPreview(k)}<b>${SKINS[k].name}</b><span>${SKINS[k].sub}</span>
      </button>`).join('');
  }
  $('#skins').addEventListener('click', (e) => {
    const b = e.target.closest('.skin');
    if (!b) return;
    S.skin = b.dataset.skin;
    save();
    renderSkins();
    renderBoard();
  });

  // botões
  $('#testSound').addEventListener('click', testSound);
  $('#randomCell').addEventListener('click', freeRandom);
  $('#resetFree').addEventListener('click', () => {
    Object.assign(free, { ok: 0, total: 0, streak: 0 });
    updateFreeStats();
  });
  $('#startQuiz').addEventListener('click', () => {
    if (quiz.running) { quizHalt(); quizFinish(); } else quizStart();
  });

  /* =========================================================
   * Atalhos de teclado
   * ======================================================= */
  const KEY_PC = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 };
  let focusByPointer = false;
  document.addEventListener('pointerdown', () => { focusByPointer = true; }, true);
  document.addEventListener('keydown', (e) => { if (e.key === 'Tab') focusByPointer = false; }, true);
  document.addEventListener('keydown', (e) => {
    if (e.target.closest?.('input, select, textarea')) return;
    if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
    const k = e.key.toLowerCase();
    const modalOpen = !summaryEl.hidden;

    if (k === 'escape') {
      if (modalOpen) closeSummary();
      else if (quiz.running) { quizHalt(); quizFinish(); }
      return;
    }
    if (modalOpen) return;

    if (k in KEY_PC) {
      if (mode === 'prog') return;
      e.preventDefault();
      const pc = (KEY_PC[k] + (e.shiftKey ? 1 : 0)) % 12;
      flashKey(pc, 'pressed', 120);
      answer(pc);
      return;
    }
    if (k === 'r' && mode === 'free') { freeRandom(); return; }
    if ((k === 'enter' || k === ' ') && mode === 'plan' && (plan.answered || !plan.q)) {
      // botão focado com Tab age normalmente; focado por clique não prende o Enter
      if (e.target.closest?.('button, summary') && !focusByPointer) return;
      e.preventDefault();
      planNext();
      return;
    }
    if ((k === 'enter' || k === ' ') && mode === 'quiz' && !quiz.running) {
      if (e.target.closest?.('button')) return; // deixa o botão focado agir normalmente
      e.preventDefault();
      quizStart();
    }
  });

  /* =========================================================
   * Init
   * ======================================================= */
  renderSkins();
  renderPad();
  renderChips();
  renderFretSelects();
  syncSegs();
  updateBest();
  renderBoard();
  setMode('free');
})();
