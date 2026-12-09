/* Resakon · Juegos para practicar como músicos.
   1) Invasores de notas: leer notas en el pentagrama (clave de sol o de fa).
   2) Come-ritmos: tocar a tiempo con el metrónomo.
   3) Compases: encajar figuras (redonda, blanca, negra…) para completar compases de 4/4. */
(function () {
  'use strict';
  const NOMBRES = ['Do', 'Re', 'Mi', 'Fa', 'Sol', 'La', 'Si'];
  const ESCALA = [0, 2, 4, 5, 7, 9, 11];
  const sinMov = () => window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const css = (v, def) => (getComputedStyle(document.documentElement).getPropertyValue(v) || def).trim() || def;
  const esc = (s) => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  /* ---------- Audio ---------- */
  let actx = null;
  const ctx = () => { actx = actx || new (window.AudioContext || window.webkitAudioContext)(); if (actx.state === 'suspended') actx.resume(); return actx; };
  function tono(f, dur = 0.25, tipo = 'triangle', vol = 0.18, cuando = 0) {
    try {
      const c = ctx(), t = c.currentTime + cuando, o = c.createOscillator(), g = c.createGain();
      o.type = tipo; o.frequency.value = f; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      o.connect(g).connect(c.destination); o.start(t); o.stop(t + dur + 0.02);
    } catch { /* sin audio */ }
  }
  function click(t, fuerte) {
    const c = ctx(), o = c.createOscillator(), g = c.createGain();
    o.frequency.value = fuerte ? 1500 : 1000; g.gain.setValueAtTime(fuerte ? 0.25 : 0.15, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.05);
    o.connect(g).connect(c.destination); o.start(t); o.stop(t + 0.06);
  }
  const ruido = () => tono(110, 0.18, 'sawtooth', 0.12);
  const vibrar = (ms) => { try { navigator.vibrate && navigator.vibrate(ms); } catch { /* nada */ } };

  /* ---------- Lienzo ---------- */
  function lienzo(cont, alto) {
    const cv = document.createElement('canvas'); cv.className = 'jg-canvas';
    cont.appendChild(cv);
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const W = Math.min(cont.clientWidth || 360, 460), H = alto;
    cv.width = W * dpr; cv.height = H * dpr; cv.style.width = W + 'px'; cv.style.height = H + 'px';
    const g = cv.getContext('2d'); g.scale(dpr, dpr);
    return { cv, g, W, H };
  }
  let activo = null;     // juego en marcha: { parar() }
  function parar() { if (activo) { try { activo.parar(); } catch { /* nada */ } activo = null; } }

  /* Pantallas comunes */
  function intro(cont, j, opciones, alJugar) {
    cont.innerHTML = `<div class="jg-intro"><div class="jg-emoji">${j.e}</div><h2>${esc(j.n)}</h2><p>${j.como}</p>
      ${opciones || ''}<button class="btn jg-go">▶ Jugar</button>
      ${j.record ? `<p class="hint">Tu récord: <b>${j.record}</b></p>` : ''}</div>`;
    cont.querySelector('.jg-go').addEventListener('click', () => { ctx(); alJugar(cont); });
  }
  function fin(cont, j, pts, extra, otraVez, onFin) {
    const nuevo = pts > (j.record || 0);
    if (nuevo) j.record = pts;
    cont.innerHTML = `<div class="jg-intro"><div class="jg-emoji">${nuevo && pts ? '🏆' : '🎵'}</div><h2>${nuevo && pts ? '¡Nuevo récord!' : 'Fin de la partida'}</h2>
      <div class="jg-pts">${pts}</div><p>${extra || ''}</p><button class="btn jg-go">↻ Otra vez</button></div>`;
    cont.querySelector('.jg-go').addEventListener('click', () => otraVez(cont));
    if (onFin) onFin(pts, nuevo);
    if (nuevo && pts) tono(784, 0.15, 'square', 0.1), tono(1047, 0.3, 'square', 0.1, 0.15);
  }
  function marcador(cont) {
    const d = document.createElement('div'); d.className = 'jg-hud'; cont.appendChild(d); return d;
  }

  /* ================= 1) INVASORES DE NOTAS ================= */
  const CLAVES = {
    sol: { n: 'Clave de sol', base: 4 * 7 + 2, min: -2, max: 10 },   // línea de abajo = Mi4
    fa: { n: 'Clave de fa', base: 2 * 7 + 4, min: -2, max: 10 }     // línea de abajo = Sol2
  };
  const freqDe = (dn) => { const l = ((dn % 7) + 7) % 7, oc = Math.floor(dn / 7); return 440 * Math.pow(2, (12 * (oc + 1) + ESCALA[l] - 69) / 12); };
  function invasores(cont, j, op) {
    const clave = CLAVES[op.clave] || CLAVES.sol;
    cont.innerHTML = '';
    const hud = marcador(cont);
    const { cv, g, W, H } = lienzo(cont, Math.min(440, Math.round(window.innerHeight * 0.5)));
    const pad = document.createElement('div'); pad.className = 'jg-notas';
    pad.innerHTML = NOMBRES.map((n, i) => `<button data-n="${i}">${n}</button>`).join('');
    cont.appendChild(pad);
    const COL = { fondo: css('--bg-2', '#f3f6ff'), texto: css('--text', '#0b1030'), acento: css('--accent', '#1f4fff'), linea: css('--muted', '#5d6684') };
    const st = { nivel: 1, vidas: 3, pts: 0, racha: 0, enemigos: [], rayos: [], chispas: [], nave: W / 2, t0: performance.now(), sig: 0, vivo: true, ola: 0 };
    const rango = () => st.nivel <= 2 ? [0, 8] : st.nivel <= 4 ? [-1, 9] : [clave.min, clave.max];
    function nuevaOla() {
      st.ola++; const n = Math.min(3 + st.ola, 8);
      const [a, b] = rango();
      for (let i = 0; i < n; i++) {
        const paso = a + Math.floor(Math.random() * (b - a + 1));
        st.enemigos.push({ paso, x: 34 + (W - 68) * (i + 0.5) / n, y: 36 - (i % 3) * 30 - Math.random() * 20, vx: (Math.random() - 0.5) * 0.4, fase: Math.random() * 6 });
      }
    }
    nuevaOla();
    const velocidad = () => 0.28 + st.nivel * 0.07;
    function disparar(i) {
      if (!st.vivo) return;
      const cand = st.enemigos.filter(e => ((clave.base + e.paso) % 7 + 7) % 7 === i && e.y > -20).sort((a, b) => b.y - a.y)[0];
      if (!cand) { st.racha = 0; ruido(); vibrar(40); st.shake = 8; st.pts = Math.max(0, st.pts - 5); return; }
      st.rayos.push({ x: cand.x, y0: H - 40, y1: cand.y, t: 1 });
      st.nave = cand.x;
      st.enemigos.splice(st.enemigos.indexOf(cand), 1);
      st.racha++; st.pts += 10 + Math.min(st.racha, 20) * 2 + st.nivel * 2;
      tono(freqDe(clave.base + cand.paso), 0.35, 'triangle', 0.2);
      for (let k = 0; k < 14; k++) st.chispas.push({ x: cand.x, y: cand.y, vx: (Math.random() - .5) * 5, vy: (Math.random() - .5) * 5, v: 1 });
      if (!st.enemigos.length) { st.nivel = Math.min(st.nivel + 1, 12); setTimeout(() => st.vivo && nuevaOla(), 600); }
    }
    pad.addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) { disparar(+b.dataset.n); b.classList.add('pulsado'); setTimeout(() => b.classList.remove('pulsado'), 120); } });
    const teclas = { c: 0, d: 1, e: 2, f: 3, g: 4, a: 5, b: 6 };
    const onKey = (e) => { if (e.key.toLowerCase() in teclas) disparar(teclas[e.key.toLowerCase()]); };
    document.addEventListener('keydown', onKey);
    function dibujarNota(e) {
      const w = 58, h = 78, x = e.x - w / 2, y = e.y - h / 2, esp = 8.5, base = y + 56;
      g.fillStyle = COL.fondo; g.strokeStyle = COL.acento; g.lineWidth = 1.5;
      g.beginPath(); g.roundRect ? g.roundRect(x, y, w, h, 8) : g.rect(x, y, w, h); g.fill(); g.stroke();
      g.strokeStyle = COL.linea; g.lineWidth = 1;
      for (let i = 0; i < 5; i++) { g.beginPath(); g.moveTo(x + 5, base - i * esp); g.lineTo(x + w - 5, base - i * esp); g.stroke(); }
      const ny = base - e.paso * esp / 2;
      g.strokeStyle = COL.texto;
      for (let p = -2; p >= e.paso; p -= 2) { const ly = base - p * esp / 2; g.beginPath(); g.moveTo(e.x - 11, ly); g.lineTo(e.x + 11, ly); g.stroke(); }
      for (let p = 10; p <= e.paso; p += 2) { const ly = base - p * esp / 2; g.beginPath(); g.moveTo(e.x - 11, ly); g.lineTo(e.x + 11, ly); g.stroke(); }
      g.fillStyle = COL.texto; g.beginPath(); g.ellipse(e.x, ny, 6.2, 4.5, -0.35, 0, Math.PI * 2); g.fill();
      g.font = 'bold 11px sans-serif'; g.fillStyle = COL.acento; g.fillText(clave === CLAVES.sol ? '𝄞' : '𝄢', x + 3, y + 12);
    }
    let ult = performance.now(), raf;
    function bucle(ahora) {
      const dt = Math.min(50, ahora - ult) / 16.7; ult = ahora;
      g.save(); if (st.shake) { g.translate((Math.random() - .5) * st.shake, 0); st.shake *= 0.8; if (st.shake < .5) st.shake = 0; }
      g.clearRect(-10, 0, W + 20, H);
      // estrellas de fondo
      g.fillStyle = COL.linea; g.globalAlpha = .25;
      for (let i = 0; i < 30; i++) { const sx = (i * 97) % W, sy = ((i * 53) + ahora / 40 * (1 + i % 3)) % H; g.fillRect(sx, sy, 1.5, 1.5); }
      g.globalAlpha = 1;
      st.enemigos.forEach(e => {
        e.fase += 0.04 * dt; e.y += velocidad() * dt; e.x += Math.sin(e.fase) * 0.4 * dt + e.vx * dt;
        e.x = Math.max(32, Math.min(W - 32, e.x));
        if (e.y > -34) dibujarNota(e);
      });
      const llegan = st.enemigos.filter(e => e.y > H - 70);
      if (llegan.length) {
        llegan.forEach(e => st.enemigos.splice(st.enemigos.indexOf(e), 1));
        st.vidas -= llegan.length; st.racha = 0; ruido(); vibrar(120); st.shake = 12;
        if (!st.enemigos.length && st.vidas > 0) setTimeout(() => st.vivo && nuevaOla(), 600);
      }
      st.rayos = st.rayos.filter(r => (r.t -= 0.08 * dt) > 0);
      st.rayos.forEach(r => { g.strokeStyle = COL.acento; g.globalAlpha = r.t; g.lineWidth = 4; g.beginPath(); g.moveTo(r.x, r.y0); g.lineTo(r.x, r.y1); g.stroke(); g.globalAlpha = 1; });
      st.chispas = st.chispas.filter(c => (c.v -= 0.03 * dt) > 0);
      st.chispas.forEach(c => { c.x += c.vx * dt; c.y += c.vy * dt; g.fillStyle = COL.acento; g.globalAlpha = c.v; g.fillRect(c.x, c.y, 3, 3); g.globalAlpha = 1; });
      // nave (una púa)
      const nx = st.nave;
      g.fillStyle = COL.acento; g.beginPath(); g.moveTo(nx, H - 50); g.quadraticCurveTo(nx + 18, H - 46, nx + 14, H - 30); g.quadraticCurveTo(nx, H - 14, nx, H - 14); g.quadraticCurveTo(nx, H - 14, nx - 14, H - 30); g.quadraticCurveTo(nx - 18, H - 46, nx, H - 50); g.fill();
      g.strokeStyle = COL.linea; g.globalAlpha = .4; g.beginPath(); g.moveTo(0, H - 62); g.lineTo(W, H - 62); g.stroke(); g.globalAlpha = 1;
      g.restore();
      hud.innerHTML = `<span>⭐ ${st.pts}</span><span>Nivel ${st.nivel}</span><span>${'❤️'.repeat(Math.max(0, st.vidas))}</span><span>🔥 ${st.racha}</span>`;
      if (st.vidas <= 0) { st.vivo = false; terminar(); return; }
      raf = requestAnimationFrame(bucle);
    }
    raf = requestAnimationFrame(bucle);
    function terminar() { limpiar(); fin(cont, j, st.pts, `Has llegado al nivel ${st.nivel}. Consejo: aprende primero las notas de las líneas y luego las de los espacios.`, (c) => invasores(c, j, op), op.onFin); }
    function limpiar() { cancelAnimationFrame(raf); document.removeEventListener('keydown', onKey); }
    activo = { parar: () => { st.vivo = false; limpiar(); } };
  }

  /* ================= 2) COME-RITMOS ================= */
  // Patrones en corcheas de un compás de 4/4 (8 huecos): 1 = nota, 0 = silencio
  const PATRONES = [
    { n: 'Negras', p: [1, 0, 1, 0, 1, 0, 1, 0] },
    { n: 'Blanca y negras', p: [1, 0, 0, 0, 1, 0, 1, 0] },
    { n: 'Corcheas', p: [1, 1, 1, 1, 1, 1, 1, 1] },
    { n: 'Negra y corcheas', p: [1, 0, 1, 1, 1, 0, 1, 1] },
    { n: 'Con silencio', p: [1, 0, 0, 0, 1, 1, 1, 0] },
    { n: 'Contratiempo', p: [0, 1, 0, 1, 0, 1, 0, 1] },
    { n: 'Síncopa', p: [1, 1, 0, 1, 1, 0, 1, 0] },
    { n: 'Rock', p: [1, 0, 1, 1, 0, 1, 1, 0] }
  ];
  function comeritmos(cont, j, op) {
    cont.innerHTML = '';
    const hud = marcador(cont);
    const nombre = document.createElement('div'); nombre.className = 'jg-patron'; cont.appendChild(nombre);
    const { cv, g, W, H } = lienzo(cont, 240);
    const btn = document.createElement('button'); btn.className = 'jg-tap'; btn.textContent = '¡TOCA!'; cont.appendChild(btn);
    const COL = { fondo: css('--bg-2', '#f3f6ff'), texto: css('--text', '#0b1030'), acento: css('--accent', '#1f4fff'), linea: css('--muted', '#5d6684'), ok: '#0f9d58', mal: '#d93025' };
    const c = ctx();
    const st = { bpm: op.bpm || 70, pts: 0, racha: 0, fallos: 0, monstruo: 0, notas: [], compas: 0, vivo: true, msg: '', msgT: 0, boca: 0 };
    const PX_POR_SEG = 140, XBOCA = 90;
    let inicio = c.currentTime + 1.0, programado = inicio;
    const dur8 = () => 60 / st.bpm / 2;
    function programarCompas() {
      const nivel = Math.min(PATRONES.length - 1, Math.floor(st.compas / 2));
      const pat = st.compas < 1 ? PATRONES[0] : PATRONES[Math.floor(Math.random() * (nivel + 1))];
      const d8 = dur8();
      for (let i = 0; i < 8; i++) {
        const t = programado + i * d8;
        if (i % 2 === 0) click(t, i === 0);
        if (pat.p[i]) st.notas.push({ t, estado: 0, compas: st.compas });
      }
      st.patrones = st.patrones || {}; st.patrones[st.compas] = pat.n;
      programado += 8 * d8; st.compas++;
      if (st.compas % 4 === 0) st.bpm = Math.min(150, st.bpm + 6);
    }
    programarCompas(); programarCompas();
    function golpe() {
      if (!st.vivo) return;
      const t = ctx().currentTime;
      const cand = st.notas.filter(n => n.estado === 0).sort((a, b) => Math.abs(a.t - t) - Math.abs(b.t - t))[0];
      const err = cand ? Math.abs(cand.t - t) : 9;
      st.boca = 1;
      if (cand && err < 0.09) { cand.estado = 1; st.racha++; st.pts += 20 + Math.min(st.racha, 30); st.monstruo = Math.max(0, st.monstruo - 1); aviso('¡Perfecto!', COL.ok); tono(523, 0.08, 'square', 0.08); }
      else if (cand && err < 0.17) { cand.estado = 1; st.racha++; st.pts += 10; aviso('Bien', COL.acento); tono(440, 0.08, 'square', 0.06); }
      else { st.racha = 0; st.monstruo++; aviso(t < (cand ? cand.t : t) ? 'Te adelantas' : 'Tarde', COL.mal); ruido(); vibrar(30); }
    }
    function aviso(m, col) { st.msg = m; st.msgCol = col; st.msgT = 1; }
    btn.addEventListener('pointerdown', (e) => { e.preventDefault(); golpe(); btn.classList.add('pulsado'); setTimeout(() => btn.classList.remove('pulsado'), 90); });
    const onKey = (e) => { if (e.code === 'Space') { e.preventDefault(); golpe(); } };
    document.addEventListener('keydown', onKey);
    let raf;
    function bucle() {
      const t = c.currentTime;
      if (programado - t < 2.2) programarCompas();
      st.notas.forEach(n => { if (n.estado === 0 && t - n.t > 0.2) { n.estado = 2; st.racha = 0; st.monstruo++; aviso('¡Se escapa!', COL.mal); } });
      st.notas = st.notas.filter(n => t - n.t < 1.5);
      g.clearRect(0, 0, W, H);
      // carril
      const yc = H / 2;
      g.fillStyle = COL.fondo; g.fillRect(0, yc - 34, W, 68);
      // pulsos
      g.strokeStyle = COL.linea; g.globalAlpha = .25;
      const d4 = 60 / st.bpm;
      for (let k = Math.ceil((t - inicio) / d4) - 1; k < Math.ceil((t - inicio) / d4) + 12; k++) { const x = XBOCA + (inicio + k * d4 - t) * PX_POR_SEG; if (x > 0 && x < W) { g.beginPath(); g.moveTo(x, yc - 34); g.lineTo(x, yc + 34); g.stroke(); } }
      g.globalAlpha = 1;
      // notas
      st.notas.forEach(n => {
        const x = XBOCA + (n.t - t) * PX_POR_SEG; if (x < -20 || x > W + 20 || n.estado === 1) return;
        g.fillStyle = n.estado === 2 ? COL.mal : COL.acento;
        g.beginPath(); g.ellipse(x, yc + 6, 9, 7, -0.35, 0, Math.PI * 2); g.fill();
        g.fillRect(x + 7, yc - 22, 2.5, 28);
      });
      // el «desafine»: una nube de pinchos que se acerca con los fallos
      const mx = 8 + Math.min(st.monstruo, 6) * 9;
      g.fillStyle = COL.mal; g.globalAlpha = .85; g.beginPath();
      for (let i = 0; i < 14; i++) { const a = i / 14 * Math.PI * 2, r = i % 2 ? 9 : 17 + Math.sin(t * 9 + i) * 2; g.lineTo(mx + Math.cos(a) * r, yc + Math.sin(a) * r); }
      g.closePath(); g.fill(); g.globalAlpha = 1;
      g.fillStyle = '#fff'; g.font = 'bold 13px sans-serif'; g.textAlign = 'center'; g.fillText('♯♭', mx, yc + 5); g.textAlign = 'left';
      // el bombo que «se come» los ritmos: la maza lo golpea al tocar
      st.boca = Math.max(0, st.boca - 0.12);
      g.fillStyle = '#fff'; g.strokeStyle = COL.acento; g.lineWidth = 5;
      g.beginPath(); g.arc(XBOCA, yc, 25, 0, Math.PI * 2); g.fill(); g.stroke();
      g.strokeStyle = COL.acento; g.lineWidth = 1.5; g.globalAlpha = .5; g.beginPath(); g.arc(XBOCA, yc, 15, 0, Math.PI * 2); g.stroke(); g.globalAlpha = 1;
      if (st.boca > 0.2) { g.fillStyle = '#ffc933'; g.globalAlpha = st.boca; g.beginPath(); g.arc(XBOCA, yc, 30 + (1 - st.boca) * 14, 0, Math.PI * 2); g.lineWidth = 3; g.strokeStyle = '#ffc933'; g.stroke(); g.globalAlpha = 1; }
      const ang = -0.9 + st.boca * 0.9;
      g.save(); g.translate(XBOCA + 18, yc - 30); g.rotate(ang);
      g.strokeStyle = COL.texto; g.lineWidth = 4; g.lineCap = 'round'; g.beginPath(); g.moveTo(0, 0); g.lineTo(-22, 22); g.stroke();
      g.fillStyle = '#ffc933'; g.beginPath(); g.arc(-24, 24, 7, 0, Math.PI * 2); g.fill(); g.restore();
      if (st.msgT > 0) { st.msgT -= 0.025; g.globalAlpha = Math.max(0, st.msgT); g.fillStyle = st.msgCol; g.font = 'bold 22px sans-serif'; g.textAlign = 'center'; g.fillText(st.msg, W / 2 + 30, 34); g.globalAlpha = 1; g.textAlign = 'left'; }
      const actual = st.notas.find(n => n.t > t);
      nombre.textContent = actual && st.patrones ? `Ritmo: ${st.patrones[actual.compas]} · ${st.bpm} bpm` : '';
      hud.innerHTML = `<span>⭐ ${st.pts}</span><span>🥁 ${st.bpm} bpm</span><span>🔥 ${st.racha}</span><span>👾 ${'●'.repeat(Math.min(st.monstruo, 6))}${'○'.repeat(Math.max(0, 6 - st.monstruo))}</span>`;
      if (st.monstruo >= 6) { st.vivo = false; limpiar(); fin(cont, j, st.pts, `Llegaste a ${st.bpm} bpm. Consejo: cuenta «1 y 2 y 3 y 4 y» en voz baja y toca justo cuando la nota llega al bombo.`, (cc) => comeritmos(cc, j, op), op.onFin); return; }
      raf = requestAnimationFrame(bucle);
    }
    raf = requestAnimationFrame(bucle);
    function limpiar() { cancelAnimationFrame(raf); document.removeEventListener('keydown', onKey); }
    activo = { parar: () => { st.vivo = false; limpiar(); } };
  }

  /* ================= 3) COMPASES ================= */
  // Cada fila es un compás de 4/4 dividido en 8 corcheas
  const FIGURAS = [
    { n: 'Redonda', t: '4', c: 8, b: '4 tiempos', col: '#8e44ff' },
    { n: 'Blanca con puntillo', t: '3', c: 6, b: '3 tiempos', col: '#ff6a3d' },
    { n: 'Blanca', t: '2', c: 4, b: '2 tiempos', col: '#1f4fff' },
    { n: 'Negra con puntillo', t: '1½', c: 3, b: '1 y ½', col: '#00a8ff' },
    { n: 'Negra', t: '1', c: 2, b: '1 tiempo', col: '#0f9d58' },
    { n: 'Corchea', t: '½', c: 1, b: '½ tiempo', col: '#f2a900' }
  ];
  function compases(cont, j, op) {
    cont.innerHTML = '';
    const hud = marcador(cont);
    const sig = document.createElement('div'); sig.className = 'jg-patron'; cont.appendChild(sig);
    const COLS = 8, FILAS = 12;
    const alto = Math.min(460, Math.round(window.innerHeight * 0.52));
    const { cv, g, W, H } = lienzo(cont, alto);
    const celda = Math.floor(Math.min(W / COLS, H / FILAS)), ox = Math.floor((W - celda * COLS) / 2), oy = H - celda * FILAS;
    const ctr = document.createElement('div'); ctr.className = 'jg-ctr';
    ctr.innerHTML = '<button data-m="-1">◀</button><button data-m="baja">▼</button><button data-m="1">▶</button>';
    cont.appendChild(ctr);
    const COL = { fondo: css('--bg-2', '#f3f6ff'), texto: css('--text', '#0b1030'), linea: css('--line', '#d9e1f7'), muted: css('--muted', '#5d6684') };
    const st = { tablero: Array.from({ length: FILAS }, () => Array(COLS).fill(null)), pts: 0, lineas: 0, vivo: true, nivel: 1 };
    const azar = () => { const pool = st.lineas < 3 ? [0, 2, 4, 4, 2] : [0, 1, 2, 3, 4, 4, 5, 2, 3]; return FIGURAS[pool[Math.floor(Math.random() * pool.length)]]; };
    let pieza, proxima = azar();
    function nueva() {
      pieza = { f: proxima, x: Math.floor((COLS - proxima.c) / 2), y: 0 };
      proxima = azar();
      if (choca(pieza.x, pieza.y)) { st.vivo = false; }
      sig.innerHTML = `Ahora: <b style="color:${pieza.f.col}">${pieza.f.n}</b> (${pieza.f.b}) · Luego: ${proxima.n}`;
    }
    const choca = (x, y) => x < 0 || x + pieza.f.c > COLS || y >= FILAS || st.tablero[y].slice(x, x + pieza.f.c).some(Boolean);
    function fijar() {
      for (let i = 0; i < pieza.f.c; i++) st.tablero[pieza.y][pieza.x + i] = { col: pieza.f.col, ini: i === 0, f: pieza.f };
      tono(392, 0.06, 'square', 0.06);
      // compases completos
      const llenas = st.tablero.map((r, i) => r.every(Boolean) ? i : -1).filter(i => i >= 0);
      if (llenas.length) {
        llenas.forEach(i => sonarCompas(st.tablero[i]));
        st.tablero = st.tablero.filter((r, i) => !llenas.includes(i));
        while (st.tablero.length < FILAS) st.tablero.unshift(Array(COLS).fill(null));
        st.lineas += llenas.length; st.pts += [0, 100, 250, 450, 700][llenas.length] * st.nivel;
        st.nivel = 1 + Math.floor(st.lineas / 4);
        vibrar(30);
      }
      nueva();
    }
    function sonarCompas(fila) {
      const c = ctx(), d8 = 60 / 100 / 2; let t = c.currentTime + 0.02;
      fila.forEach((cel, i) => { if (cel && cel.ini) { tono(523 + (i % 3) * 66, cel.f.c * d8 * 0.9, 'triangle', 0.14, t - c.currentTime + i * d8); } });
    }
    function mover(m) {
      if (!st.vivo) return;
      if (m === 'baja') { while (!choca(pieza.x, pieza.y + 1)) pieza.y++; st.pts += 2; fijar(); return; }
      const nx = pieza.x + m; if (!choca(nx, pieza.y)) pieza.x = nx;
    }
    ctr.addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) mover(b.dataset.m === 'baja' ? 'baja' : +b.dataset.m); });
    // deslizar el dedo sobre el tablero también mueve la pieza
    let x0 = null;
    cv.addEventListener('pointerdown', (e) => { x0 = e.clientX; });
    cv.addEventListener('pointermove', (e) => { if (x0 == null) return; const d = e.clientX - x0; if (Math.abs(d) > celda * 0.8) { mover(d > 0 ? 1 : -1); x0 = e.clientX; } });
    cv.addEventListener('pointerup', (e) => { if (x0 != null && Math.abs(e.clientX - x0) < 6) mover('baja'); x0 = null; });
    const onKey = (e) => { if (e.key === 'ArrowLeft') mover(-1); else if (e.key === 'ArrowRight') mover(1); else if (e.key === 'ArrowDown' || e.key === ' ') { e.preventDefault(); mover('baja'); } };
    document.addEventListener('keydown', onKey);
    nueva();
    let acum = 0, ult = performance.now(), raf;
    function bloque(x, y, col, etiqueta, ancho) {
      g.fillStyle = col; g.fillRect(ox + x * celda + 1, oy + y * celda + 1, ancho * celda - 2, celda - 2);
      g.fillStyle = 'rgba(255,255,255,.25)'; g.fillRect(ox + x * celda + 1, oy + y * celda + 1, ancho * celda - 2, 4);
      if (etiqueta) { g.fillStyle = '#fff'; g.font = `bold ${Math.max(10, Math.floor(celda * 0.42))}px sans-serif`; g.textBaseline = 'middle'; g.fillText(etiqueta, ox + x * celda + 6, oy + y * celda + celda / 2 + 1); }
    }
    function bucle(ahora) {
      acum += ahora - ult; ult = ahora;
      const paso = Math.max(120, 700 - st.nivel * 60);
      if (acum > paso) { acum = 0; if (!choca(pieza.x, pieza.y + 1)) pieza.y++; else fijar(); }
      g.clearRect(0, 0, W, H);
      g.fillStyle = COL.fondo; g.fillRect(ox, oy, celda * COLS, celda * FILAS);
      g.strokeStyle = COL.linea; g.lineWidth = 1;
      for (let i = 0; i <= COLS; i++) { g.globalAlpha = i % 2 === 0 ? .9 : .35; g.beginPath(); g.moveTo(ox + i * celda, oy); g.lineTo(ox + i * celda, oy + FILAS * celda); g.stroke(); }
      g.globalAlpha = 1;
      g.fillStyle = COL.muted; g.font = '10px sans-serif'; g.textBaseline = 'top';
      ['1', '2', '3', '4'].forEach((n, i) => g.fillText(n, ox + i * 2 * celda + 3, oy + 2));
      st.tablero.forEach((r, y) => r.forEach((c, x) => { if (c) bloque(x, y, c.col, c.ini ? c.f.t : '', 1); }));
      // sombra de caída
      let sy = pieza.y; while (!choca(pieza.x, sy + 1)) sy++;
      g.globalAlpha = .2; bloque(pieza.x, sy, pieza.f.col, '', pieza.f.c); g.globalAlpha = 1;
      bloque(pieza.x, pieza.y, pieza.f.col, pieza.f.c >= 3 ? pieza.f.n : pieza.f.t, pieza.f.c);
      hud.innerHTML = `<span>⭐ ${st.pts}</span><span>🎼 ${st.lineas} ${st.lineas === 1 ? "compás" : "compases"}</span><span>Nivel ${st.nivel}</span>`;
      if (!st.vivo) { limpiar(); fin(cont, j, st.pts, `Completaste ${st.lineas} compás${st.lineas === 1 ? '' : 'es'} de 4/4. Recuerda: redonda 4, blanca 2, negra 1, corchea ½. El puntillo suma la mitad.`, (cc) => compases(cc, j, op), op.onFin); return; }
      raf = requestAnimationFrame(bucle);
    }
    raf = requestAnimationFrame(bucle);
    function limpiar() { cancelAnimationFrame(raf); document.removeEventListener('keydown', onKey); }
    activo = { parar: () => { st.vivo = false; limpiar(); } };
  }

  /* ---------- Catálogo ---------- */
  const LISTA = [
    { id: 'invasores', n: 'Invasores de notas', e: '🛸', desc: 'Leer notas en el pentagrama',
      como: 'Bajan notas en un pentagrama. Pulsa su nombre (Do, Re, Mi…) para dispararles antes de que lleguen abajo. Cada acierto suena con su nota.' },
    { id: 'comeritmos', n: 'Come-ritmos', e: '🥁', desc: 'Tocar a tiempo con el metrónomo',
      como: 'Las notas vienen hacia el bombo al ritmo del metrónomo. Toca justo cuando llegan al bombo. Si fallas, el «desafine» se acerca. Cada 4 compases sube el tempo.' },
    { id: 'compases', n: 'Compases', e: '🧱', desc: 'Encajar figuras en compases de 4/4',
      como: "Caen figuras musicales: redonda (4 tiempos), blanca (2), negra (1), corchea (½)… Cada bloque lleva escritos sus tiempos. Muévelas para completar filas de 4/4 exactas: cada compás completo suena y desaparece." }
  ];
  function abrir(id, cont, op = {}) {
    parar();
    const j = LISTA.find(x => x.id === id); if (!j) return;
    j.record = op.record || 0;
    const opciones = id === 'invasores'
      ? `<div class="seg jg-op">${Object.entries(CLAVES).map(([k, c]) => `<button data-clave="${k}" class="${(op.clave || 'sol') === k ? 'on' : ''}">${c.n}</button>`).join('')}</div>`
      : id === 'comeritmos' ? `<div class="seg jg-op">${[60, 70, 90].map(b => `<button data-bpm="${b}" class="${(op.bpm || 70) === b ? 'on' : ''}">${b === 60 ? 'Tranqui' : b === 70 ? 'Normal' : 'Rápido'} · ${b}</button>`).join('')}</div>` : '';
    const jugar = (c) => (id === 'invasores' ? invasores : id === 'comeritmos' ? comeritmos : compases)(c, j, op);
    intro(cont, j, opciones, jugar);
    cont.querySelectorAll('[data-clave], [data-bpm]').forEach(b => b.addEventListener('click', () => {
      if (b.dataset.clave) op.clave = b.dataset.clave; if (b.dataset.bpm) op.bpm = +b.dataset.bpm;
      b.parentElement.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b));
    }));
  }
  window.JUEGOS = { lista: LISTA, abrir, parar };
})();
