/* Resakon · Juegos para practicar como músicos.
   1) Invasores de notas: leer notas en el pentagrama (clave de sol, de fa o las dos).
   2) Come-ritmos: tocar a tiempo con el metrónomo, contando «1 y 2 y 3 y 4 y».
   3) Compases: encajar figuras y silencios para completar compases de 4/4.
   4) Eco: repetir melodías cada vez más largas (oído musical). */
(function () {
  'use strict';
  const NOMBRES = ['Do', 'Re', 'Mi', 'Fa', 'Sol', 'La', 'Si'];
  const ESCALA = [0, 2, 4, 5, 7, 9, 11];
  const css = (v, def) => (getComputedStyle(document.documentElement).getPropertyValue(v) || def).trim() || def;
  const esc = (s) => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const guardado = (k, def) => { try { const v = localStorage.getItem('resakon:jg-' + k); return v == null ? def : JSON.parse(v); } catch { return def; } };
  const guardar = (k, v) => { try { localStorage.setItem('resakon:jg-' + k, JSON.stringify(v)); } catch { /* nada */ } };

  /* ---------- Audio ---------- */
  let actx = null;
  const ctx = () => { actx = actx || new (window.AudioContext || window.webkitAudioContext)(); if (actx.state === 'suspended') actx.resume(); return actx; };
  function tono(f, dur = 0.25, tipo = 'triangle', vol = 0.18, cuando = 0) {
    try {
      const c = ctx(), t = c.currentTime + cuando, o = c.createOscillator(), g = c.createGain();
      o.type = tipo; o.frequency.value = f; g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.01); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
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
  const freqMidi = (m) => 440 * Math.pow(2, (m - 69) / 12);

  /* ---------- Piezas comunes ---------- */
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

  // Barra de arriba con marcador y botón de pausa
  function cabecera(cont, alPausar) {
    const d = document.createElement('div'); d.className = 'jg-cab';
    d.innerHTML = '<div class="jg-hud"></div><button class="jg-pausa-b" aria-label="Pausa">⏸</button>';
    cont.appendChild(d);
    d.querySelector('.jg-pausa-b').addEventListener('click', alPausar);
    return d.querySelector('.jg-hud');
  }
  function menuPausa(cont, alSeguir, alReiniciar) {
    const o = document.createElement('div'); o.className = 'jg-capa';
    o.innerHTML = '<div class="jg-capa-in"><b>⏸ Pausa</b><button class="btn jg-seguir">▶ Seguir</button><button class="btn sec jg-reini">↻ Empezar de nuevo</button></div>';
    cont.appendChild(o);
    o.querySelector('.jg-seguir').addEventListener('click', () => { o.remove(); alSeguir(); });
    o.querySelector('.jg-reini').addEventListener('click', () => { o.remove(); alReiniciar(); });
  }
  // Cuenta atrás 3-2-1 encima del juego
  function cuentaAtras(cont, alAcabar, n = 3) {
    const o = document.createElement('div'); o.className = 'jg-capa jg-cuenta';
    cont.appendChild(o);
    let i = n;
    const paso = () => {
      if (!o.isConnected) return;
      if (i === 0) { o.innerHTML = '<span>¡YA!</span>'; tono(1047, 0.2, 'square', 0.1); setTimeout(() => { o.remove(); alAcabar(); }, 350); return; }
      o.innerHTML = `<span>${i}</span>`; tono(784, 0.1, 'square', 0.08); i--; setTimeout(paso, 600);
    };
    paso();
  }
  function aviso(cont, txt) {
    const a = document.createElement('div'); a.className = 'jg-banner'; a.textContent = txt;
    cont.appendChild(a); setTimeout(() => a.remove(), 1400);
  }
  function intro(cont, j, opciones, alJugar) {
    cont.innerHTML = `<div class="jg-intro"><div class="jg-emoji">${j.e}</div><h2>${esc(j.n)}</h2><p>${j.como}</p>
      ${opciones || ''}<button class="btn jg-go">▶ Jugar</button>
      ${j.record ? `<p class="hint">Tu récord: <b>${j.record}</b></p>` : ''}</div>`;
    cont.querySelector('.jg-go').addEventListener('click', () => { ctx(); alJugar(cont); });
  }
  const MAXNV = 10;
  function fin(cont, j, pts, stats, consejo, otraVez, onFin, nivel) {
    const nuevo = pts > (j.record || 0);
    if (nuevo) j.record = pts;
    nivel = Math.min(MAXNV, nivel || 1);
    const antes = guardado('nivmax-' + j.id, 1);
    const desbloquea = nivel > antes;
    if (desbloquea) guardar('nivmax-' + j.id, nivel);
    cont.innerHTML = `<div class="jg-intro"><div class="jg-emoji">${nuevo && pts ? '🏆' : '🎵'}</div><h2>${nuevo && pts ? '¡Nuevo récord!' : 'Fin de la partida'}</h2>
      <div class="jg-pts">${pts}</div>
      ${stats ? `<div class="jg-stats">${stats.map(([n, v]) => `<div><b>${v}</b><small>${esc(n)}</small></div>`).join('')}</div>` : ''}
      ${desbloquea ? `<div class="jg-desb">🔓 ¡Nivel ${nivel} desbloqueado! Ya puedes empezar desde ahí.</div>` : ''}
      <p>💡 ${consejo || ''}</p><button class="btn jg-go">↻ Otra vez</button></div>`;
    cont.querySelector('.jg-go').addEventListener('click', () => otraVez(cont));
    if (onFin) onFin(pts, nuevo, nivel, desbloquea);
    if (nuevo && pts) { tono(784, 0.15, 'square', 0.1); tono(1047, 0.3, 'square', 0.1, 0.15); }
  }
  const pct = (a, b) => (a + b ? Math.round(a / (a + b) * 100) : 0) + '%';

  /* ================= 1) INVASORES DE NOTAS ================= */
  const CLAVES = {
    sol: { n: 'Clave de sol', base: 4 * 7 + 2, simb: '𝄞' },   // línea de abajo = Mi4
    fa: { n: 'Clave de fa', base: 2 * 7 + 4, simb: '𝄢' }      // línea de abajo = Sol2
  };
  const freqDe = (dn) => { const l = ((dn % 7) + 7) % 7, oc = Math.floor(dn / 7); return freqMidi(12 * (oc + 1) + ESCALA[l]); };
  function invasores(cont, j, op) {
    cont.innerHTML = '';
    const st = { nivel: op.nivel || 1, vidas: 3, pts: 0, racha: 0, maxRacha: 0, ok: 0, mal: 0, carga: 0, enemigos: [], rayos: [], chispas: [], textos: [], nave: 0, vivo: true, pausa: true, ola: 0 };
    const hud = cabecera(cont, () => { if (!st.vivo || st.pausa) return; st.pausa = true; menuPausa(cont, () => { st.pausa = false; }, () => { limpiar(); invasores(cont, j, op); }); });
    const { g, W, H } = lienzo(cont, Math.min(440, Math.round(window.innerHeight * 0.48)));
    st.nave = W / 2;
    const bomba = document.createElement('button'); bomba.className = 'jg-bomba'; bomba.disabled = true; cont.appendChild(bomba);
    const pad = document.createElement('div'); pad.className = 'jg-notas';
    pad.innerHTML = NOMBRES.map((n, i) => `<button data-n="${i}">${n}</button>`).join('');
    cont.appendChild(pad);
    const COL = { fondo: css('--bg-2', '#f3f6ff'), texto: css('--text', '#0b1030'), acento: css('--accent', '#1f4fff'), linea: css('--muted', '#5d6684'), mal: '#d93025', ok: '#0f9d58' };
    const claves = op.clave === 'ambas' ? ['sol', 'fa'] : [op.clave === 'fa' ? 'fa' : 'sol'];
    const rango = () => [[2, 6], [0, 8], [0, 8], [-1, 9], [-1, 9], [-2, 10], [-2, 10], [-3, 11], [-3, 11], [-4, 12]][Math.min(st.nivel, MAXNV) - 1];
    const nombreDe = (e) => ((CLAVES[e.clave].base + e.paso) % 7 + 7) % 7;
    function nuevaOla() {
      st.ola++; const n = Math.min(2 + Math.ceil((st.nivel + st.ola) / 2), 9);
      const [a, b] = rango();
      for (let i = 0; i < n; i++) {
        const paso = a + Math.floor(Math.random() * (b - a + 1));
        st.enemigos.push({ paso, clave: claves[Math.floor(Math.random() * claves.length)], x: 34 + (W - 68) * (i + 0.5) / n, y: 36 - (i % 3) * 30 - Math.random() * 20, vx: (Math.random() - 0.5) * 0.4, fase: Math.random() * 6 });
      }
      if (st.ola > 1) aviso(cont, `Nivel ${st.nivel}`);
    }
    nuevaOla();
    const velocidad = () => 0.24 + Math.min(st.nivel, 14) * 0.065;
    const flotante = (x, y, txt, col) => st.textos.push({ x, y, txt, col, v: 1 });
    function pista() {
      const lo = st.enemigos.filter(e => e.y > -20).sort((a, b) => b.y - a.y)[0];
      if (!lo) return;
      const b = pad.querySelector(`[data-n="${nombreDe(lo)}"]`);
      b.classList.add('pista'); setTimeout(() => b.classList.remove('pista'), 700);
    }
    function explotar(e) {
      st.rayos.push({ x: e.x, y0: H - 40, y1: e.y, t: 1 });
      for (let k = 0; k < 14; k++) st.chispas.push({ x: e.x, y: e.y, vx: (Math.random() - .5) * 5, vy: (Math.random() - .5) * 5, v: 1 });
    }
    function disparar(i) {
      if (!st.vivo || st.pausa) return;
      const cand = st.enemigos.filter(e => nombreDe(e) === i && e.y > -20).sort((a, b) => b.y - a.y)[0];
      if (!cand) { st.racha = 0; st.mal++; ruido(); vibrar(40); st.shake = 8; st.pts = Math.max(0, st.pts - 5); flotante(W / 2, H - 80, `No hay ningún ${NOMBRES[i]}`, COL.mal); pista(); return; }
      st.nave = cand.x; explotar(cand);
      st.enemigos.splice(st.enemigos.indexOf(cand), 1);
      st.racha++; st.ok++; st.maxRacha = Math.max(st.maxRacha, st.racha); st.carga = Math.min(10, st.carga + 1);
      st.pts += 10 + Math.min(st.racha, 20) * 2 + st.nivel * 2;
      tono(freqDe(CLAVES[cand.clave].base + cand.paso), 0.35, 'triangle', 0.2);
      if (st.racha && st.racha % 10 === 0) flotante(W / 2, H / 2, `¡Racha de ${st.racha}! 🔥`, COL.acento);
      if (!st.enemigos.length) { st.nivel = Math.min(st.nivel + 1, MAXNV); setTimeout(() => st.vivo && nuevaOla(), 600); }
    }
    function usarBomba() {
      if (st.carga < 10 || !st.vivo || st.pausa) return;
      st.carga = 0;
      // acorde de Do mayor y todas las notas de la pantalla explotan
      [261.6, 329.6, 392, 523.3].forEach((f, k) => tono(f, 0.6, 'triangle', 0.14, k * 0.03));
      st.enemigos.forEach(e => { explotar(e); st.pts += 10; });
      st.enemigos = []; st.shake = 10; vibrar(80);
      st.nivel = Math.min(st.nivel + 1, MAXNV); setTimeout(() => st.vivo && nuevaOla(), 700);
    }
    bomba.addEventListener('click', usarBomba);
    pad.addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) { disparar(+b.dataset.n); b.classList.add('pulsado'); setTimeout(() => b.classList.remove('pulsado'), 120); } });
    const teclas = { c: 0, d: 1, e: 2, f: 3, g: 4, a: 5, b: 6 };
    const onKey = (e) => { const k = e.key.toLowerCase(); if (k in teclas) disparar(teclas[k]); else if (k === ' ') { e.preventDefault(); usarBomba(); } };
    document.addEventListener('keydown', onKey);
    function dibujarNota(e) {
      const w = 58, h = 78, x = e.x - w / 2, y = e.y - h / 2, esp = 8.5, base = y + 56;
      g.fillStyle = COL.fondo; g.strokeStyle = e.clave === 'fa' ? '#8e44ff' : COL.acento; g.lineWidth = 1.8;
      g.beginPath(); g.roundRect ? g.roundRect(x, y, w, h, 8) : g.rect(x, y, w, h); g.fill(); g.stroke();
      g.strokeStyle = COL.linea; g.lineWidth = 1;
      for (let i = 0; i < 5; i++) { g.beginPath(); g.moveTo(x + 5, base - i * esp); g.lineTo(x + w - 5, base - i * esp); g.stroke(); }
      const ny = base - e.paso * esp / 2;
      g.strokeStyle = COL.texto;
      for (let p = -2; p >= e.paso; p -= 2) { const ly = base - p * esp / 2; g.beginPath(); g.moveTo(e.x - 11, ly); g.lineTo(e.x + 11, ly); g.stroke(); }
      for (let p = 10; p <= e.paso; p += 2) { const ly = base - p * esp / 2; g.beginPath(); g.moveTo(e.x - 11, ly); g.lineTo(e.x + 11, ly); g.stroke(); }
      g.fillStyle = COL.texto; g.beginPath(); g.ellipse(e.x, ny, 6.2, 4.5, -0.35, 0, Math.PI * 2); g.fill();
      g.font = 'bold 10px sans-serif'; g.fillStyle = e.clave === 'fa' ? '#8e44ff' : COL.acento; g.fillText(e.clave === 'fa' ? 'FA' : 'SOL', x + 4, y + 11);
      if (op.ayuda && st.nivel - (op.nivel || 1) < 2) { g.font = 'bold 11px sans-serif'; g.fillStyle = COL.linea; g.textAlign = 'right'; g.fillText(NOMBRES[nombreDe(e)], x + w - 4, y + 11); g.textAlign = 'left'; }
    }
    let ult = performance.now(), raf;
    function bucle(ahora) {
      const dt = Math.min(50, ahora - ult) / 16.7; ult = ahora;
      g.save(); if (st.shake) { g.translate((Math.random() - .5) * st.shake, 0); st.shake *= 0.8; if (st.shake < .5) st.shake = 0; }
      g.clearRect(-10, 0, W + 20, H);
      g.fillStyle = COL.linea; g.globalAlpha = .25;
      for (let i = 0; i < 30; i++) { const sx = (i * 97) % W, sy = ((i * 53) + ahora / 40 * (1 + i % 3)) % H; g.fillRect(sx, sy, 1.5, 1.5); }
      g.globalAlpha = 1;
      st.enemigos.forEach(e => {
        if (!st.pausa) { e.fase += 0.04 * dt; e.y += velocidad() * dt; e.x += Math.sin(e.fase) * 0.4 * dt + e.vx * dt; e.x = Math.max(32, Math.min(W - 32, e.x)); }
        if (e.y > -34) dibujarNota(e);
      });
      const llegan = st.enemigos.filter(e => e.y > H - 70);
      if (llegan.length) {
        llegan.forEach(e => { st.enemigos.splice(st.enemigos.indexOf(e), 1); flotante(e.x, H - 90, `Era ${NOMBRES[nombreDe(e)]}`, COL.mal); tono(freqDe(CLAVES[e.clave].base + e.paso), 0.5, 'sine', 0.15); });
        st.vidas -= llegan.length; st.racha = 0; st.mal += llegan.length; vibrar(120); st.shake = 12;
        if (!st.enemigos.length && st.vidas > 0) setTimeout(() => st.vivo && nuevaOla(), 600);
      }
      st.rayos = st.rayos.filter(r => (r.t -= 0.08 * dt) > 0);
      st.rayos.forEach(r => { g.strokeStyle = COL.acento; g.globalAlpha = r.t; g.lineWidth = 4; g.beginPath(); g.moveTo(r.x, r.y0); g.lineTo(r.x, r.y1); g.stroke(); g.globalAlpha = 1; });
      st.chispas = st.chispas.filter(c => (c.v -= 0.03 * dt) > 0);
      st.chispas.forEach(c => { c.x += c.vx * dt; c.y += c.vy * dt; g.fillStyle = COL.acento; g.globalAlpha = c.v; g.fillRect(c.x, c.y, 3, 3); g.globalAlpha = 1; });
      st.textos = st.textos.filter(t => (t.v -= 0.015 * dt) > 0);
      st.textos.forEach(t => { t.y -= 0.4 * dt; g.globalAlpha = Math.min(1, t.v * 2); g.fillStyle = t.col; g.font = 'bold 16px sans-serif'; g.textAlign = 'center'; g.fillText(t.txt, t.x, t.y); g.textAlign = 'left'; g.globalAlpha = 1; });
      const nx = st.nave;
      g.fillStyle = COL.acento; g.beginPath(); g.moveTo(nx, H - 50); g.quadraticCurveTo(nx + 18, H - 46, nx + 14, H - 30); g.quadraticCurveTo(nx, H - 14, nx, H - 14); g.quadraticCurveTo(nx, H - 14, nx - 14, H - 30); g.quadraticCurveTo(nx - 18, H - 46, nx, H - 50); g.fill();
      g.strokeStyle = COL.linea; g.globalAlpha = .4; g.beginPath(); g.moveTo(0, H - 62); g.lineTo(W, H - 62); g.stroke(); g.globalAlpha = 1;
      g.restore();
      hud.innerHTML = `<span>⭐ ${st.pts}</span><span>Nv ${st.nivel}</span><span>${'❤️'.repeat(Math.max(0, st.vidas))}${'🖤'.repeat(Math.max(0, 3 - st.vidas))}</span><span>🔥 ${st.racha}</span>`;
      bomba.disabled = st.carga < 10;
      bomba.innerHTML = st.carga >= 10 ? '💥 ¡ACORDE! Borra todas las notas' : `<i style="width:${st.carga * 10}%"></i><span>💥 Acorde: acierta ${10 - st.carga} más</span>`;
      if (st.vidas <= 0) { st.vivo = false; terminar(); return; }
      raf = requestAnimationFrame(bucle);
    }
    raf = requestAnimationFrame(bucle);
    cuentaAtras(cont, () => { st.pausa = false; });
    function terminar() {
      limpiar();
      fin(cont, j, st.pts, [['nivel', st.nivel], ['aciertos', st.ok], ['precisión', pct(st.ok, st.mal)], ['mejor racha', st.maxRacha]],
        st.mal > st.ok ? 'Aprende primero las notas de las líneas y luego las de los espacios. Activa «Con ayuda» para ver los nombres al principio.' : 'Prueba «Las dos claves» para entrenar como un pianista.',
        (c) => invasores(c, j, op), op.onFin, st.nivel);
    }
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
    { n: 'Rock', p: [1, 0, 1, 1, 0, 1, 1, 0] },
    { n: 'Galope', p: [1, 0, 1, 1, 1, 0, 1, 1] },
    { n: 'Funky', p: [1, 0, 0, 1, 0, 1, 1, 0] }
  ];
  const CUENTA = ['1', 'y', '2', 'y', '3', 'y', '4', 'y'];
  function comeritmos(cont, j, op) {
    cont.innerHTML = '';
    const c = ctx();
    const st = { nivel: op.nivel || 1, bpm: Math.min(160, (op.bpm || 70) + ((op.nivel || 1) - 1) * 5), pts: 0, racha: 0, maxRacha: 0, perf: 0, bien: 0, fallos: 0, monstruo: 0, notas: [], compas: 0, vivo: true, pausa: false, msg: '', msgT: 0, boca: 0, compases: {} };
    const hud = cabecera(cont, () => {
      if (!st.vivo || st.pausa) return; st.pausa = true; c.suspend();
      menuPausa(cont, () => { st.pausa = false; c.resume(); }, () => { c.resume(); limpiar(); comeritmos(cont, j, op); });
    });
    const { g, W, H } = lienzo(cont, 250);
    const btn = document.createElement('button'); btn.className = 'jg-tap'; btn.textContent = '¡TOCA!'; cont.appendChild(btn);
    const COL = { fondo: css('--bg-2', '#f3f6ff'), texto: css('--text', '#0b1030'), acento: css('--accent', '#1f4fff'), linea: css('--muted', '#5d6684'), ok: '#0f9d58', mal: '#d93025' };
    const retraso = (guardado('retraso', 0) || 0) / 1000;    // ajuste para auriculares bluetooth
    const PX_POR_SEG = 140, XBOCA = 90;
    const dur8 = () => 60 / st.bpm / 2;
    // 4 golpes de cuenta antes de empezar
    let programado = c.currentTime + 0.6 + 8 * dur8();
    const inicio = programado;
    for (let k = 0; k < 4; k++) click(c.currentTime + 0.6 + k * 2 * dur8(), k === 0);
    function programarCompas() {
      const tope = Math.min(PATRONES.length - 1, st.nivel - 1 + Math.min(1, Math.floor(st.compas / 2)));
      const pat = st.compas < 1 && st.nivel === 1 ? PATRONES[0] : PATRONES[Math.floor(Math.random() * (tope + 1))];
      const d8 = dur8();
      for (let i = 0; i < 8; i++) {
        const t = programado + i * d8;
        if (i % 2 === 0) click(t, i === 0);
        if (pat.p[i]) st.notas.push({ t, estado: 0, compas: st.compas, hueco: i });
      }
      st.compases[st.compas] = { pat, t0: programado, d8 };
      programado += 8 * d8; st.compas++;
      if (st.compas % 4 === 0 && st.compas > 1) {
        st.bpm = Math.min(160, st.bpm + 5);
        if (st.nivel < MAXNV) { st.nivel++; const nv = st.nivel; setTimeout(() => st.vivo && aviso(cont, `Nivel ${nv} · ${st.bpm} bpm`), Math.max(0, (programado - c.currentTime) * 1000)); }
      }
    }
    programarCompas(); programarCompas();
    function golpe() {
      if (!st.vivo || st.pausa) return;
      const t = c.currentTime - retraso;
      const cand = st.notas.filter(n => n.estado === 0).sort((a, b) => Math.abs(a.t - t) - Math.abs(b.t - t))[0];
      const err = cand ? Math.abs(cand.t - t) : 9;
      st.boca = 1;
      if (cand && err < 0.07) { cand.estado = 1; st.racha++; st.perf++; st.pts += 20 + Math.min(st.racha, 30); st.monstruo = Math.max(0, st.monstruo - 1); decir('¡Perfecto!', COL.ok); tono(523, 0.08, 'square', 0.08); }
      else if (cand && err < 0.15) { cand.estado = 1; st.racha++; st.bien++; st.pts += 10; decir(cand.t > t ? 'Bien (un pelín antes)' : 'Bien (un pelín tarde)', COL.acento); tono(440, 0.08, 'square', 0.06); }
      else { st.racha = 0; st.fallos++; st.monstruo++; decir(cand && t < cand.t ? 'Te adelantas' : 'Sobra ese golpe', COL.mal); ruido(); vibrar(30); }
      st.maxRacha = Math.max(st.maxRacha, st.racha);
    }
    function decir(m, col) { st.msg = m; st.msgCol = col; st.msgT = 1; }
    btn.addEventListener('pointerdown', (e) => { e.preventDefault(); golpe(); btn.classList.add('pulsado'); setTimeout(() => btn.classList.remove('pulsado'), 90); });
    const onKey = (e) => { if (e.code === 'Space') { e.preventDefault(); golpe(); } };
    document.addEventListener('keydown', onKey);
    let raf;
    function bucle() {
      const t = c.currentTime;
      if (!st.pausa) {
        if (programado - t < 2.2) programarCompas();
        st.notas.forEach(n => { if (n.estado === 0 && t - retraso - n.t > 0.2) { n.estado = 2; st.racha = 0; st.fallos++; st.monstruo++; decir('¡Se escapa!', COL.mal); } });
        st.notas = st.notas.filter(n => t - n.t < 1.5);
      }
      g.clearRect(0, 0, W, H);
      // contador «1 y 2 y 3 y 4 y» del compás que suena
      const ca = Object.values(st.compases).find(x => t >= x.t0 && t < x.t0 + 8 * x.d8);
      const cw = (W - 20) / 8;
      CUENTA.forEach((txt, i) => {
        const activoH = ca && Math.floor((t - ca.t0) / ca.d8) === i;
        const lleno = ca && ca.pat.p[i];
        g.fillStyle = activoH ? COL.acento : COL.fondo;
        g.beginPath(); g.roundRect ? g.roundRect(10 + i * cw + 2, 8, cw - 4, 40, 8) : g.rect(10 + i * cw + 2, 8, cw - 4, 40); g.fill();
        g.fillStyle = activoH ? '#fff' : COL.texto; g.font = `bold ${i % 2 ? 12 : 15}px sans-serif`; g.textAlign = 'center';
        g.fillText(txt, 10 + i * cw + cw / 2, 24);
        g.fillStyle = activoH ? '#fff' : (lleno ? COL.acento : COL.linea);
        if (lleno) { g.beginPath(); g.arc(10 + i * cw + cw / 2, 38, 5, 0, 7); g.fill(); }
        else { g.globalAlpha = .5; g.fillRect(10 + i * cw + cw / 2 - 5, 37, 10, 2.5); g.globalAlpha = 1; }
        g.textAlign = 'left';
      });
      if (!ca && t < inicio) { g.fillStyle = COL.acento; g.font = 'bold 13px sans-serif'; g.textAlign = 'center'; g.fillText('Escucha la cuenta: 1… 2… 3… 4…', W / 2, 66); g.textAlign = 'left'; }
      // carril
      const yc = 150;
      g.fillStyle = COL.fondo; g.fillRect(0, yc - 34, W, 68);
      g.strokeStyle = COL.linea; g.globalAlpha = .25;
      const d4 = 60 / st.bpm;
      for (let k = Math.ceil((t - inicio) / d4) - 1; k < Math.ceil((t - inicio) / d4) + 12; k++) { const x = XBOCA + (inicio + k * d4 - t) * PX_POR_SEG; if (x > 0 && x < W) { g.beginPath(); g.moveTo(x, yc - 34); g.lineTo(x, yc + 34); g.stroke(); } }
      g.globalAlpha = 1;
      st.notas.forEach(n => {
        const x = XBOCA + (n.t - t) * PX_POR_SEG; if (x < -20 || x > W + 20 || n.estado === 1) return;
        g.fillStyle = n.estado === 2 ? COL.mal : COL.acento;
        g.beginPath(); g.ellipse(x, yc + 6, 9, 7, -0.35, 0, Math.PI * 2); g.fill();
        g.fillRect(x + 7, yc - 22, 2.5, 28);
      });
      const mx = 8 + Math.min(st.monstruo, 6) * 9;
      g.fillStyle = COL.mal; g.globalAlpha = .85; g.beginPath();
      for (let i = 0; i < 14; i++) { const a = i / 14 * Math.PI * 2, r = i % 2 ? 9 : 17 + Math.sin(t * 9 + i) * 2; g.lineTo(mx + Math.cos(a) * r, yc + Math.sin(a) * r); }
      g.closePath(); g.fill(); g.globalAlpha = 1;
      g.fillStyle = '#fff'; g.font = 'bold 13px sans-serif'; g.textAlign = 'center'; g.fillText('♯♭', mx, yc + 5); g.textAlign = 'left';
      st.boca = Math.max(0, st.boca - 0.12);
      g.fillStyle = '#fff'; g.strokeStyle = COL.acento; g.lineWidth = 5;
      g.beginPath(); g.arc(XBOCA, yc, 25, 0, Math.PI * 2); g.fill(); g.stroke();
      g.strokeStyle = COL.acento; g.lineWidth = 1.5; g.globalAlpha = .5; g.beginPath(); g.arc(XBOCA, yc, 15, 0, Math.PI * 2); g.stroke(); g.globalAlpha = 1;
      if (st.boca > 0.2) { g.globalAlpha = st.boca; g.beginPath(); g.arc(XBOCA, yc, 30 + (1 - st.boca) * 14, 0, Math.PI * 2); g.lineWidth = 3; g.strokeStyle = '#ffc933'; g.stroke(); g.globalAlpha = 1; }
      const ang = -0.9 + st.boca * 0.9;
      g.save(); g.translate(XBOCA + 18, yc - 30); g.rotate(ang);
      g.strokeStyle = COL.texto; g.lineWidth = 4; g.lineCap = 'round'; g.beginPath(); g.moveTo(0, 0); g.lineTo(-22, 22); g.stroke();
      g.fillStyle = '#ffc933'; g.beginPath(); g.arc(-24, 24, 7, 0, Math.PI * 2); g.fill(); g.restore();
      if (st.msgT > 0) { st.msgT -= 0.025; g.globalAlpha = Math.max(0, st.msgT); g.fillStyle = st.msgCol; g.font = 'bold 20px sans-serif'; g.textAlign = 'center'; g.fillText(st.msg, W / 2 + 30, 225); g.globalAlpha = 1; g.textAlign = 'left'; }
      hud.innerHTML = `<span>⭐ ${st.pts}</span><span>Nv ${st.nivel}</span><span>🥁 ${st.bpm}</span><span>🔥 ${st.racha}</span><span>${'●'.repeat(Math.min(st.monstruo, 6))}${'○'.repeat(Math.max(0, 6 - st.monstruo))}</span>`;
      if (st.monstruo >= 6) {
        st.vivo = false; limpiar();
        fin(cont, j, st.pts, [['nivel', st.nivel], ['perfectos', st.perf], ['bien', st.bien], ['fallos', st.fallos], ['tempo', st.bpm + ' bpm']],
          st.fallos > st.perf ? 'Cuenta «1 y 2 y 3 y 4 y» en voz baja: el contador de arriba te dice qué toca en cada momento.' : `Muy bien. Si siempre te dice «tarde» con auriculares bluetooth, ajusta el retraso en la pantalla de inicio. Mejor racha: ${st.maxRacha}.`,
          (cc) => comeritmos(cc, j, op), op.onFin, st.nivel);
        return;
      }
      raf = requestAnimationFrame(bucle);
    }
    raf = requestAnimationFrame(bucle);
    function limpiar() { cancelAnimationFrame(raf); document.removeEventListener('keydown', onKey); }
    activo = { parar: () => { st.vivo = false; limpiar(); try { c.resume(); } catch { /* nada */ } } };
  }

  /* ================= 3) COMPASES ================= */
  // Cada fila es un compás de 4/4 dividido en 8 corcheas
  const FIGURAS = [
    { n: 'Redonda', t: '4', c: 8, b: '4 tiempos', col: '#8e44ff' },
    { n: 'Blanca con puntillo', t: '3', c: 6, b: '3 tiempos', col: '#ff6a3d' },
    { n: 'Blanca', t: '2', c: 4, b: '2 tiempos', col: '#1f4fff' },
    { n: 'Negra con puntillo', t: '1½', c: 3, b: '1 y ½', col: '#00a8ff' },
    { n: 'Negra', t: '1', c: 2, b: '1 tiempo', col: '#0f9d58' },
    { n: 'Corchea', t: '½', c: 1, b: '½ tiempo', col: '#f2a900' },
    { n: 'Silencio de negra', t: '𝄽 1', c: 2, b: '1 tiempo callado', col: '#8a93a8', silencio: true },
    { n: 'Silencio de blanca', t: '𝄼 2', c: 4, b: '2 tiempos callados', col: '#6b7489', silencio: true }
  ];
  function compases(cont, j, op) {
    cont.innerHTML = '';
    const COLS = 8, FILAS = 12, ini = op.nivel || 1;
    const st = { tablero: Array.from({ length: FILAS }, () => Array(COLS).fill(null)), pts: 0, lineas: 0, vivo: true, pausa: true, nivel: ini, piezas: 0, combo: 0, giros: 0 };
    const hud = cabecera(cont, () => { if (!st.vivo || st.pausa) return; st.pausa = true; menuPausa(cont, () => { st.pausa = false; ult = performance.now(); }, () => { limpiar(); compases(cont, j, op); }); });
    const sig = document.createElement('div'); sig.className = 'jg-patron'; cont.appendChild(sig);
    const alto = Math.min(460, Math.round(window.innerHeight * 0.5));
    const { cv, g, W, H } = lienzo(cont, alto);
    const celda = Math.floor(Math.min(W / COLS, H / FILAS)), ox = Math.floor((W - celda * COLS) / 2), oy = H - celda * FILAS;
    const ctr = document.createElement('div'); ctr.className = 'jg-ctr c4';
    ctr.innerHTML = '<button data-m="-1" aria-label="Izquierda">◀</button><button data-m="gira" aria-label="Girar">↻</button><button data-m="baja" aria-label="Soltar">▼</button><button data-m="1" aria-label="Derecha">▶</button>';
    cont.appendChild(ctr);
    const COL = { fondo: css('--bg-2', '#f3f6ff'), texto: css('--text', '#0b1030'), linea: css('--line', '#d9e1f7'), muted: css('--muted', '#5d6684') };
    // Qué figuras caen en cada nivel (índices de FIGURAS)
    const POOL = [[0, 2, 2, 4, 4], [0, 2, 4, 4, 6], [0, 1, 2, 4, 4, 6], [0, 1, 2, 3, 4, 5, 6], [0, 1, 2, 3, 4, 5, 6, 7],
      [1, 2, 3, 4, 5, 5, 6, 7], [1, 2, 3, 3, 4, 5, 5, 6, 7], [1, 3, 3, 4, 5, 5, 5, 6, 7], [1, 3, 3, 5, 5, 5, 6, 7], [1, 3, 3, 5, 5, 5, 3, 7]];
    const azar = () => { const pool = POOL[Math.min(st.nivel, MAXNV) - 1]; return FIGURAS[pool[Math.floor(Math.random() * pool.length)]]; };
    // Una pieza tumbada ocupa c casillas de una fila; girada (de pie) se reparte en c corcheas ligadas, una por fila.
    const celdas = (p, x = p.x, y = p.y, v = p.v) => Array.from({ length: p.f.c }, (_, i) => v ? [x, y + i] : [x + i, y]);
    const choca = (x, y, v, p = pieza) => celdas(p, x, y, v).some(([cx, cy]) => cx < 0 || cx >= COLS || cy >= FILAS || (cy >= 0 && st.tablero[cy][cx]));
    let pieza, proxima = azar();
    function nueva() {
      pieza = { f: proxima, x: Math.floor((COLS - proxima.c) / 2), y: 0, v: false };
      proxima = azar(); st.piezas++;
      if (choca(pieza.x, pieza.y, false)) { st.vivo = false; }
      sig.innerHTML = `Ahora: <b style="color:${pieza.f.col}">${esc(pieza.f.n)}</b> (${pieza.f.b}) · Luego: <span class="jg-prox" style="background:${proxima.col};width:${proxima.c * 9}px"></span> ${esc(proxima.n)}`;
    }
    function fijar() {
      celdas(pieza).forEach(([cx, cy], i) => {
        if (cy < 0) { st.vivo = false; return; }
        st.tablero[cy][cx] = pieza.v ? { f: pieza.f, ini: true, dur: 1, lig: i > 0, et: pieza.f.silencio ? '𝄾' : '½' } : { f: pieza.f, ini: i === 0, dur: pieza.f.c, et: pieza.f.t };
      });
      tono(pieza.f.silencio ? 196 : 392, 0.06, 'square', 0.05);
      const llenas = st.tablero.map((r, i) => r.every(Boolean) ? i : -1).filter(i => i >= 0);
      if (llenas.length) {
        llenas.forEach((i, k) => sonarCompas(st.tablero[i], k));
        st.tablero = st.tablero.filter((r, i) => !llenas.includes(i));
        while (st.tablero.length < FILAS) st.tablero.unshift(Array(COLS).fill(null));
        st.combo++;
        st.lineas += llenas.length; st.pts += ([0, 100, 250, 450, 700][llenas.length] || 900) * st.nivel + (st.combo > 1 ? st.combo * 20 : 0);
        const antes = st.nivel; st.nivel = Math.min(MAXNV, ini + Math.floor(st.lineas / 4));
        if (st.nivel > antes) aviso(cont, `Nivel ${st.nivel} · más rápido`);
        else if (llenas.length > 1) aviso(cont, `¡${llenas.length} compases a la vez!`);
        vibrar(30);
      } else st.combo = 0;
      if (st.vivo) nueva();
    }
    function sonarCompas(fila, k) {
      const c = ctx(), d8 = 60 / 110 / 2, base = c.currentTime + 0.02 + k * 8 * d8;
      fila.forEach((cel, i) => { if (cel && cel.ini && !cel.f.silencio) tono(523 + (i % 3) * 66, cel.dur * d8 * 0.9, 'triangle', 0.14, base - c.currentTime + i * d8); });
      for (let i = 0; i < 4; i++) click(base + i * 2 * d8, i === 0);
    }
    function girar() {
      if (pieza.f.c < 2) return;
      const v = !pieza.v;
      // Prueba a girar en su sitio y, si no cabe, desplazándola un poco (como en los clásicos)
      const intentos = v ? [[0, 0], [0, -1], [0, -2], [0, -3]] : [[0, 0], [-1, 0], [-2, 0], [-3, 0], [-4, 0], [-5, 0], [-6, 0], [-7, 0], [1, 0]];
      for (const [dx, dy] of intentos) {
        const x = pieza.x + dx, y = Math.max(0, pieza.y + dy);
        if (!choca(x, y, v)) { pieza.x = x; pieza.y = y; pieza.v = v; st.giros++; tono(660, 0.04, 'square', 0.05); return; }
      }
      ruido();
    }
    function mover(m) {
      if (!st.vivo || st.pausa) return;
      if (m === 'gira') return girar();
      if (m === 'baja') { while (!choca(pieza.x, pieza.y + 1, pieza.v)) pieza.y++; st.pts += 2; fijar(); return; }
      const nx = pieza.x + m; if (!choca(nx, pieza.y, pieza.v)) pieza.x = nx;
    }
    ctr.addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) mover(isNaN(+b.dataset.m) ? b.dataset.m : +b.dataset.m); });
    // En la pantalla: toca para girar, desliza a los lados para mover y hacia abajo para soltar
    let x0 = null, y0 = null, movido = false;
    cv.addEventListener('pointerdown', (e) => { x0 = e.clientX; y0 = e.clientY; movido = false; });
    cv.addEventListener('pointermove', (e) => {
      if (x0 == null) return; const d = e.clientX - x0;
      if (Math.abs(d) > celda * 0.8) { mover(d > 0 ? 1 : -1); x0 = e.clientX; movido = true; }
      if (e.clientY - y0 > celda * 2.5 && !movido) { mover('baja'); x0 = null; movido = true; }
    });
    cv.addEventListener('pointerup', () => { if (x0 != null && !movido) mover('gira'); x0 = null; });
    const onKey = (e) => {
      if (e.key === 'ArrowLeft') mover(-1); else if (e.key === 'ArrowRight') mover(1);
      else if (e.key === 'ArrowUp' || e.key.toLowerCase() === 'r') { e.preventDefault(); mover('gira'); }
      else if (e.key === 'ArrowDown' || e.key === ' ') { e.preventDefault(); mover('baja'); }
    };
    document.addEventListener('keydown', onKey);
    nueva();
    let acum = 0, ult = performance.now(), raf;
    const fuente = () => `bold ${Math.max(10, Math.floor(celda * 0.42))}px sans-serif`;
    function caja(X, Y, w, h, f) {
      g.fillStyle = f.col; g.fillRect(X, Y, w, h);
      if (f.silencio) { g.save(); g.beginPath(); g.rect(X, Y, w, h); g.clip(); g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 2; for (let k = -h; k < w; k += 8) { g.beginPath(); g.moveTo(X + k, Y + h); g.lineTo(X + k + h, Y); g.stroke(); } g.restore(); }
      g.fillStyle = 'rgba(255,255,255,.25)'; g.fillRect(X, Y, w, 4);
    }
    function texto(t, X, Y, h) { if (!t) return; g.fillStyle = '#fff'; g.font = fuente(); g.textBaseline = 'middle'; g.fillText(t, X + 5, Y + h / 2 + 1); g.textBaseline = 'alphabetic'; }
    function dibPieza(p, y, fantasma) {
      const X = ox + p.x * celda + 1, Y = oy + y * celda + 1;
      if (p.v) {
        for (let i = 0; i < p.f.c; i++) { if (y + i < 0) continue; caja(X, Y + i * celda, celda - 2, celda - 2, p.f); if (!fantasma) texto(p.f.silencio ? '𝄾' : '½', X, Y + i * celda, celda - 2); }
        if (!fantasma && !p.f.silencio) { g.strokeStyle = '#fff'; g.lineWidth = 2; g.beginPath(); g.moveTo(X + celda - 8, Y + 6); g.lineTo(X + celda - 8, Y + p.f.c * celda - 8); g.stroke(); }
      } else { caja(X, Y, p.f.c * celda - 2, celda - 2, p.f); if (!fantasma) texto(p.f.c >= 6 ? p.f.n : p.f.t, X, Y, celda - 2); }
    }
    function bucle(ahora) {
      if (!st.pausa) {
        acum += ahora - ult;
        const paso = Math.max(110, 760 - st.nivel * 62);
        if (acum > paso) { acum = 0; if (!choca(pieza.x, pieza.y + 1, pieza.v)) pieza.y++; else fijar(); }
      }
      ult = ahora;
      g.clearRect(0, 0, W, H);
      g.fillStyle = COL.fondo; g.fillRect(ox, oy, celda * COLS, celda * FILAS);
      g.strokeStyle = COL.linea; g.lineWidth = 1;
      for (let i = 0; i <= COLS; i++) { g.globalAlpha = i % 2 === 0 ? .9 : .35; g.beginPath(); g.moveTo(ox + i * celda, oy); g.lineTo(ox + i * celda, oy + FILAS * celda); g.stroke(); }
      g.globalAlpha = 1;
      st.tablero.forEach((r, y) => r.forEach((c, x) => {
        if (!c) return; const X = ox + x * celda + 1, Y = oy + y * celda + 1;
        caja(X, Y, celda - 2, celda - 2, c.f);
        if (c.ini) texto(c.et, X, Y, celda - 2);
        if (c.lig) { g.strokeStyle = 'rgba(255,255,255,.8)'; g.lineWidth = 1.5; g.beginPath(); g.arc(X + celda / 2, Y - 1, celda * 0.3, Math.PI * 0.15, Math.PI * 0.85); g.stroke(); }
      }));
      if (st.vivo) {
        let sy = pieza.y; while (!choca(pieza.x, sy + 1, pieza.v)) sy++;
        g.globalAlpha = .22; dibPieza(pieza, sy, true); g.globalAlpha = 1;
        dibPieza(pieza, pieza.y);
      }
      g.fillStyle = COL.muted; g.font = 'bold 11px sans-serif'; g.textBaseline = 'top';
      ['1', '2', '3', '4'].forEach((n, i) => g.fillText(n, ox + i * 2 * celda + 4, oy + FILAS * celda - 14));
      g.textBaseline = 'alphabetic';
      hud.innerHTML = `<span>⭐ ${st.pts}</span><span>🎼 ${st.lineas}</span><span>Nv ${st.nivel}</span>`;
      if (!st.vivo) {
        limpiar();
        fin(cont, j, st.pts, [['compases', st.lineas], ['nivel', st.nivel], ['figuras', st.piezas], ['giros', st.giros]],
          'Redonda 4, blanca 2, negra 1, corchea ½. El puntillo suma la mitad (blanca con puntillo = 3). Gírala (↻) y se reparte en corcheas ligadas: suena igual de larga, pero ocupa una casilla en cada compás.',
          (cc) => compases(cc, j, op), op.onFin, st.nivel);
        return;
      }
      raf = requestAnimationFrame(bucle);
    }
    raf = requestAnimationFrame(bucle);
    cuentaAtras(cont, () => { st.pausa = false; ult = performance.now(); });
    function limpiar() { cancelAnimationFrame(raf); document.removeEventListener('keydown', onKey); }
    activo = { parar: () => { st.vivo = false; limpiar(); } };
  }

  /* ================= 4) ECO (repite la melodía) ================= */
  const PADS = {
    4: [{ n: 'Do', m: 60, col: '#ff4f5e' }, { n: 'Mi', m: 64, col: '#ffb800' }, { n: 'Sol', m: 67, col: '#0f9d58' }, { n: 'Do', m: 72, col: '#1f7bff' }],
    6: [{ n: 'Do', m: 60, col: '#ff4f5e' }, { n: 'Re', m: 62, col: '#ff8a3d' }, { n: 'Mi', m: 64, col: '#ffb800' }, { n: 'Fa', m: 65, col: '#0f9d58' }, { n: 'Sol', m: 67, col: '#1f7bff' }, { n: 'La', m: 69, col: '#8e44ff' }]
  };
  function eco(cont, j, op) {
    cont.innerHTML = '';
    const pads = PADS[op.pads || 4];
    const st = { seq: [], pos: 0, turno: 'escucha', vivo: true, pts: 0, ronda: 0, nivel: op.nivel || 1, timers: [] };
    for (let k = 1; k < st.nivel; k++) st.seq.push(Math.floor(Math.random() * pads.length));
    const hud = cabecera(cont, () => {});
    hud.parentElement.querySelector('.jg-pausa-b').style.visibility = 'hidden';
    const estado = document.createElement('div'); estado.className = 'jg-patron jg-eco-estado'; cont.appendChild(estado);
    const tablero = document.createElement('div'); tablero.className = `jg-eco p${pads.length}`;
    tablero.innerHTML = pads.map((p, i) => `<button data-p="${i}" style="--c:${p.col}"><span>${p.n}</span></button>`).join('');
    cont.appendChild(tablero);
    const repetir = document.createElement('button'); repetir.className = 'btn sec'; repetir.textContent = '🔁 Escuchar otra vez (−5 puntos)'; repetir.style.maxWidth = '460px';
    cont.appendChild(repetir);
    const luz = (i, ms) => { const b = tablero.children[i]; b.classList.add('on'); st.timers.push(setTimeout(() => b.classList.remove('on'), ms)); };
    const sonar = (i, dur) => tono(freqMidi(pads[i].m), dur, 'triangle', 0.22);
    function reproducir() {
      st.turno = 'escucha'; tablero.classList.add('bloqueado');
      estado.textContent = op.aciegas ? '👂 Escucha (sin luces)…' : '👀 Mira y escucha…';
      const vel = Math.max(0.2, 0.55 - (st.nivel - 1) * 0.035 - st.ronda * 0.01);
      st.seq.forEach((n, k) => st.timers.push(setTimeout(() => { sonar(n, vel * 0.9); if (!op.aciegas) luz(n, vel * 800); }, 500 + k * vel * 1000)));
      st.timers.push(setTimeout(() => { if (!st.vivo) return; st.turno = 'tuyo'; st.pos = 0; tablero.classList.remove('bloqueado'); estado.textContent = `🎹 Tu turno: repite ${st.seq.length} nota${st.seq.length > 1 ? 's' : ''}`; }, 500 + st.seq.length * vel * 1000));
    }
    function siguiente() {
      st.ronda++; st.seq.push(Math.floor(Math.random() * pads.length));
      hud.innerHTML = `<span>⭐ ${st.pts}</span><span>Nv ${st.nivel}</span><span>🎵 ${st.seq.length} notas</span><span>${op.aciegas ? '👂 A ciegas' : '👀 Con luces'}</span>`;
      reproducir();
    }
    tablero.addEventListener('pointerdown', (e) => {
      const b = e.target.closest('button'); if (!b || st.turno !== 'tuyo' || !st.vivo) return;
      const i = +b.dataset.p; sonar(i, 0.35); luz(i, 220); vibrar(10);
      if (i !== st.seq[st.pos]) {
        st.vivo = false; ruido(); vibrar(150);
        const ok = st.seq[st.pos];
        estado.innerHTML = `❌ Era <b>${pads[ok].n}</b>`; tablero.children[ok].classList.add('era');
        st.timers.push(setTimeout(() => terminar(), 1300));
        return;
      }
      st.pos++;
      if (st.pos === st.seq.length) {
        st.pts += st.seq.length * 10 * (op.aciegas ? 2 : 1) * (pads.length === 6 ? 1.5 : 1) | 0;
        st.turno = 'escucha'; estado.textContent = '✅ ¡Bien!';
        if (st.ronda % 3 === 0 && st.nivel < MAXNV) { st.nivel++; aviso(cont, `Nivel ${st.nivel}`); }
        st.timers.push(setTimeout(siguiente, 700));
      }
    });
    repetir.addEventListener('click', () => { if (st.turno === 'tuyo' && st.vivo) { st.pts = Math.max(0, st.pts - 5); reproducir(); } });
    function terminar() {
      limpiar();
      fin(cont, j, st.pts, [['nivel', st.nivel], ['notas recordadas', Math.max(0, st.seq.length - 1)], ['modo', op.aciegas ? 'a ciegas' : 'con luces'], ['teclas', pads.length]],
        op.aciegas ? 'Entrenar sin luces es entrenar el oído de verdad: intenta cantar la melodía por dentro antes de tocarla.' : 'Cuando llegues a 8 notas, prueba el modo «a ciegas»: solo con el oído.',
        (cc) => eco(cc, j, op), op.onFin, st.nivel);
    }
    function limpiar() { st.timers.forEach(clearTimeout); st.timers = []; }
    activo = { parar: () => { st.vivo = false; limpiar(); } };
    cuentaAtras(cont, siguiente);
  }

  /* ---------- Catálogo ---------- */
  const LISTA = [
    { id: 'invasores', n: 'Invasores de notas', e: '🛸', desc: 'Leer notas en el pentagrama',
      niveles: ['Notas del centro, despacio', 'Todo el pentagrama', 'Un poco más rápido', 'Primeras líneas adicionales', 'Más notas a la vez', 'Dos líneas adicionales', 'Rápido', 'Tres líneas adicionales', 'Muy rápido', 'Modo leyenda'],
      como: 'Bajan notas en un pentagrama. Pulsa su nombre (Do, Re, Mi…) para dispararles antes de que lleguen abajo. Cada acierto suena con su nota. Con 10 aciertos cargas el <b>💥 Acorde</b>, que borra toda la pantalla.' },
    { id: 'comeritmos', n: 'Come-ritmos', e: '🥁', desc: 'Tocar a tiempo con el metrónomo',
      niveles: ['Negras', 'Blancas y negras', 'Corcheas', 'Negra y corcheas', 'Silencios', 'Contratiempo', 'Síncopa', 'Ritmo de rock', 'Galope', 'Funky'],
      como: 'Tras la cuenta de 4, las notas vienen hacia el bombo. Toca justo cuando llegan. Arriba ves la cuenta <b>«1 y 2 y 3 y 4 y»</b> y qué hay que tocar en cada parte. Cada 4 compases sube el tempo.' },
    { id: 'compases', n: 'Compases', e: '🧱', desc: 'Encajar figuras y silencios en 4/4',
      niveles: ['Redondas, blancas y negras', 'Primer silencio', 'Blanca con puntillo', 'Corcheas y negra con puntillo', 'Silencio de blanca', 'Menos redondas', 'Más puntillos', 'Muchas corcheas', 'Piezas pequeñas', 'Modo leyenda'],
      como: 'Caen figuras (redonda 4, blanca 2, negra 1, corchea ½, con puntillo…) y también silencios. Encájalas para completar compases de 4/4 exactos: cada compás completo suena y desaparece. Toca la pantalla o ↻ para <b>girar</b> la pieza: de pie se reparte en corcheas ligadas, una por compás.' },
    { id: 'eco', n: 'Eco', e: '🎹', desc: 'Repetir melodías de oído',
      niveles: ['Empieza con 1 nota', 'Empieza con 2 notas', 'Empieza con 3 notas', 'Empieza con 4 notas', 'Empieza con 5 notas', 'Empieza con 6 notas', 'Empieza con 7 notas', 'Empieza con 8 notas', 'Empieza con 9 notas', 'Empieza con 10 notas'],
      como: 'La app toca una melodía y tú la repites en las teclas. Cada ronda suma una nota más y va un poco más rápida. En modo <b>a ciegas</b> no se encienden las luces: solo tu oído.' }
  ];
  function abrir(id, cont, op = {}) {
    parar();
    const j = LISTA.find(x => x.id === id); if (!j) return;
    j.record = op.record || 0;
    const seg = (pares, clave, actual) => `<div class="seg jg-op">${pares.map(([v, t]) => `<button data-${clave}="${v}" class="${String(actual) === String(v) ? 'on' : ''}">${t}</button>`).join('')}</div>`;
    op.ayuda = op.ayuda ?? guardado('ayuda', true);
    op.aciegas = op.aciegas ?? guardado('aciegas', false);
    op.pads = op.pads || guardado('pads', 4);
    let opciones = '';
    if (id === 'invasores') opciones = seg([['sol', 'Clave de sol'], ['fa', 'Clave de fa'], ['ambas', 'Las dos']], 'clave', op.clave || 'sol') + seg([[1, 'Con ayuda'], [0, 'Sin ayuda']], 'ayuda', op.ayuda ? 1 : 0);
    if (id === 'comeritmos') opciones = seg([[60, 'Tranqui · 60'], [70, 'Normal · 70'], [90, 'Rápido · 90']], 'bpm', op.bpm || 70)
      + `<label class="jg-retraso">Ajuste de retraso: <b id="jg-ret-v">${guardado('retraso', 0)} ms</b><input type="range" min="-200" max="200" step="10" value="${guardado('retraso', 0)}" id="jg-ret"><small>Solo si usas auriculares bluetooth y siempre te dice «tarde»: súbelo poco a poco.</small></label>`;
    if (id === 'eco') opciones = seg([[4, '4 teclas'], [6, '6 teclas']], 'pads', op.pads) + seg([[0, '👀 Con luces'], [1, '👂 A ciegas']], 'aciegas', op.aciegas ? 1 : 0);
    if ((op.nivelHoja || 1) > guardado('nivmax-' + id, 1)) guardar('nivmax-' + id, Math.min(MAXNV, op.nivelHoja));   // mismo nivel en el móvil y en la web
    const tope = Math.min(MAXNV, guardado('nivmax-' + id, 1));
    op.nivel = Math.min(op.nivel || guardado('nivel-' + id, 1), tope);
    opciones = `<div class="jg-niveles"><div class="jg-niv-t">Nivel de inicio <small>${tope}/${MAXNV} desbloqueados</small></div>
      <div class="jg-niv">${Array.from({ length: MAXNV }, (_, k) => k + 1).map(n => `<button data-nivel="${n}" class="${n === op.nivel ? 'on' : ''}" ${n > tope ? 'disabled aria-label="Bloqueado"' : ''}>${n > tope ? '🔒' : n}</button>`).join('')}</div>
      <small class="jg-niv-d">${esc(j.niveles[op.nivel - 1])}</small></div>` + opciones;
    const jugar = (c) => ({ invasores, comeritmos, compases, eco })[id](c, j, op);
    intro(cont, j, opciones, jugar);
    cont.querySelectorAll('[data-nivel]').forEach(b => b.addEventListener('click', () => {
      op.nivel = +b.dataset.nivel; guardar('nivel-' + id, op.nivel);
      cont.querySelectorAll('[data-nivel]').forEach(x => x.classList.toggle('on', x === b));
      cont.querySelector('.jg-niv-d').textContent = j.niveles[op.nivel - 1];
    }));
    cont.querySelectorAll('[data-clave], [data-bpm], [data-ayuda], [data-pads], [data-aciegas]').forEach(b => b.addEventListener('click', () => {
      const d = b.dataset;
      if (d.clave) op.clave = d.clave;
      if (d.bpm) op.bpm = +d.bpm;
      if (d.ayuda != null) { op.ayuda = d.ayuda === '1'; guardar('ayuda', op.ayuda); }
      if (d.pads) { op.pads = +d.pads; guardar('pads', op.pads); }
      if (d.aciegas != null) { op.aciegas = d.aciegas === '1'; guardar('aciegas', op.aciegas); }
      b.parentElement.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b));
    }));
    const r = cont.querySelector('#jg-ret');
    if (r) r.addEventListener('input', () => { guardar('retraso', +r.value); cont.querySelector('#jg-ret-v').textContent = r.value + ' ms'; });
  }
  window.JUEGOS = { lista: LISTA, abrir, parar, MAXNV, nivelMax: (id) => guardado('nivmax-' + id, 1) };
})();
