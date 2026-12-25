/* Resakon app — JavaScript sin dependencias ni compilación.
 * Funciona igual dentro de la APK (Capacitor) que en un navegador. */
(() => {
  'use strict';

  const CFG = window.RESAKON_CONFIG || { urls: {}, miembros: [] };
  // Miembros de config.js; Samuel puede añadir, cambiar o quitar desde la app (cambios firmados)
  const MIEMBROS_BASE = JSON.parse(JSON.stringify(CFG.miembros || []));
  const CHAT_ON = CFG.chat === true;      // el chat está apagado por ahora (config.js → chat: true para volver a ponerlo)
  const DEF = window.RESAKON_DEFAULT || { canciones: [], recursos: [], eventos: [] };

  const INSTR = [
    { id: 'voz',      label: 'Voz',      en: 'vocals',   yt: 'vocal cover',       sin: 'karaoke instrumental' },
    { id: 'guitarra', label: 'Guitarra', en: 'guitar',   yt: 'guitar lesson',     sin: 'backing track no guitar' },
    { id: 'bajo',     label: 'Bajo',     en: 'bass',     yt: 'bass tutorial',     sin: 'bassless backing track' },
    { id: 'bateria',  label: 'Batería',  en: 'drums',    yt: 'drum cover',        sin: 'drumless backing track' },
    { id: 'teclado',  label: 'Piano',    en: 'piano',    yt: 'piano tutorial',    sin: 'backing track no piano' }
  ];
  const INSTR_BY_ID = Object.fromEntries(INSTR.map(i => [i.id, i]));

  const TIPOS = {
    tutorial: { label: 'Tutoriales y explicaciones', icon: 'play' },
    aislada:  { label: 'Pista aislada (solo este instrumento)', icon: 'solo' },
    sin:      { label: 'Pista sin este instrumento (para tocar encima)', icon: 'mute' },
    acordes:  { label: 'Acordes, tablaturas y partituras', icon: 'doc' },
    original: { label: 'Versión original', icon: 'music' },
    otro:     { label: 'Otros enlaces', icon: 'link' }
  };

  const ICONS = {
    play:  '<path d="M7 4v16l13-8z"/>',
    solo:  '<path d="M3 12h3l3-7 4 14 3-7h5"/>',
    mute:  '<path d="M11 5 6 9H3v6h3l5 4z"/><path d="m22 9-6 6M16 9l6 6"/>',
    doc:   '<path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><path d="M14 3v6h6M8 13h8M8 17h5"/>',
    music: '<path d="M9 18V5l11-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="17" cy="16" r="3"/>',
    link:  '<path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7"/><path d="M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7"/>',
    search:'<circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/>',
    back:  '<path d="m15 18-6-6 6-6"/>',
    refresh:'<path d="M21 12a9 9 0 1 1-2.6-6.4L21 8"/><path d="M21 3v5h-5"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    pin:   '<path d="M12 22s7-6.2 7-12a7 7 0 1 0-14 0c0 5.8 7 12 7 12z"/><circle cx="12" cy="10" r="2.5"/>',
    left:  '<path d="m15 18-6-6 6-6"/>',
    right: '<path d="m9 18 6-6-6-6"/>',
    split: '<path d="M4 6h16M4 12h10M4 18h6"/><circle cx="18" cy="15" r="3"/>'
  };
  const svg = (name) => `<svg viewBox="0 0 24 24" aria-hidden="true">${ICONS[name] || ''}</svg>`;

  /* ---------------- Utilidades ---------------- */
  const $ = (s, el = document) => el.querySelector(s);
  const esc = (v) => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const norm = (s) => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
  const slug = (s) => norm(s).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const safeUrl = (u) => { const s = String(u || '').trim(); return /^https?:\/\//i.test(s) ? s : ''; };
  const pad = (n) => String(n).padStart(2, '0');
  const isoDay = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

  const memoria = {};      // copia en memoria por si el móvil no deja guardar (navegación privada, sin espacio…)
  const store = {
    get(k, fb) { try { const v = localStorage.getItem('resakon:' + k); if (v != null) return JSON.parse(v); } catch { /* sin almacenamiento */ } return k in memoria ? memoria[k] : fb; },
    set(k, v) { memoria[k] = v; try { localStorage.setItem('resakon:' + k, JSON.stringify(v)); } catch { /* sin almacenamiento */ } }
  };

  const cap = window.Capacitor;
  const isNative = !!(cap && cap.isNativePlatform && cap.isNativePlatform());
  const plugin = (name) => {
    if (!isNative) return null;
    try { return (cap.Plugins && cap.Plugins[name]) || (cap.registerPlugin && cap.registerPlugin(name)) || null; }
    catch { return null; }
  };

  function abrir(url) {
    const u = safeUrl(url);
    if (!u) return;
    // En la APK, navegar a una web externa abre la app correspondiente (YouTube, Maps, navegador...)
    if (isNative) window.location.href = u;
    else window.open(u, '_blank', 'noopener');
  }

  let toastTimer;
  let colaAviso = 0;          // hora en que algo se quedó guardado sin red (para avisarlo en el siguiente mensaje)
  function toast(msg) {
    const t = $('#toast');
    if (colaAviso && Date.now() - colaAviso < 2500 && !/^(📴|No se pudo|📶)/.test(msg)) { msg = msg + ' · 📴 sin red: se enviará al volver la conexión'; colaAviso = 0; }
    t.textContent = msg; t.classList.add('show');
    clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), 2400);
  }

  /* ---------------- CSV (Google Sheets) ---------------- */
  function parseCSV(text) {
    const rows = []; let row = []; let f = ''; let q = false;
    text = String(text).replace(/^﻿/, '');
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (q) {
        if (c === '"') { if (text[i + 1] === '"') { f += '"'; i++; } else q = false; }
        else f += c;
      } else if (c === '"') q = true;
      else if (c === ',') { row.push(f); f = ''; }
      else if (c === '\n' || c === '\r') {
        if (c === '\r' && text[i + 1] === '\n') i++;
        row.push(f); rows.push(row); row = []; f = '';
      } else f += c;
    }
    if (f !== '' || row.length) { row.push(f); rows.push(row); }
    if (!rows.length) { const v = []; v.cols = []; return v; }
    const head = rows.shift().map(h => norm(h).replace(/\s+/g, '_'));
    const out = rows
      .filter(r => r.some(x => String(x).trim() !== ''))
      .map(r => Object.fromEntries(head.map((h, i) => [h, (r[i] ?? '').trim()])));
    out.cols = head;
    return out;
  }

  /* ---------------- Fechas ---------------- */
  // Entiende 2026-12-16, 16/12/2026, 16-12-26, «mié 16/12», «16 de diciembre (de 2026)» y el número de serie de Sheets
  const MESES_ES = { ene: 1, feb: 2, mar: 3, abr: 4, may: 5, jun: 6, jul: 7, ago: 8, sep: 9, set: 9, oct: 10, nov: 11, dic: 12 };
  function anioProbable(mes, dia) {
    const hoy = new Date(), y = hoy.getFullYear();
    const f = new Date(y, mes - 1, dia);
    return (hoy - f) / 86400000 > 120 ? y + 1 : y;      // sin año: la próxima vez que llegue esa fecha
  }
  function fechaValida(y, mo, d) { const f = new Date(y, mo - 1, d); return y > 2000 && y < 2100 && f.getMonth() === mo - 1 && f.getDate() === d ? `${y}-${pad(mo)}-${pad(d)}` : ''; }
  function parseFecha(s) {
    s = String(s || '').trim();
    if (!s) return '';
    let m = s.match(/(\d{4})-(\d{1,2})-(\d{1,2})/);
    if (m) return fechaValida(+m[1], +m[2], +m[3]);
    m = s.match(/(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{2,4})/);
    if (m) { let y = +m[3]; if (y < 100) y += 2000; return fechaValida(y, +m[2], +m[1]); }
    m = norm(s).match(/(\d{1,2})\s*(?:de\s+)?(ene|feb|mar|abr|may|jun|jul|ago|sep|set|oct|nov|dic)[a-z]*\.?(?:\s*(?:de\s+)?(\d{4}))?/);
    if (m) { const mo = MESES_ES[m[2]], d = +m[1]; return fechaValida(m[3] ? +m[3] : anioProbable(mo, d), mo, d); }
    m = s.match(/(?:^|\D)(\d{1,2})[\/.\-](\d{1,2})(?!\d|[\/.\-]\d)/);
    if (m) { const d = +m[1], mo = +m[2]; return fechaValida(anioProbable(mo, d), mo, d); }
    if (/^\d{5}(\.\d+)?$/.test(s)) { const f = new Date(Date.UTC(1899, 11, 30) + Math.floor(+s) * 86400000); return fechaValida(f.getUTCFullYear(), f.getUTCMonth() + 1, f.getUTCDate()); }
    return '';
  }
  function parseHora(s) {
    const m = String(s || '').match(/(\d{1,2})[:.h](\d{2})/i);
    return m ? `${pad(m[1])}:${m[2]}` : '';
  }
  const toDate = (iso, hora) => { const [y, mo, d] = iso.split('-').map(Number); const [h, mi] = (hora || '00:00').split(':').map(Number); return new Date(y, mo - 1, d, h, mi); };
  const fmt = (d, o) => d.toLocaleDateString('es-ES', o);
  const cap1 = (s) => s.charAt(0).toUpperCase() + s.slice(1);

  function cuentaAtras(ev) {
    const hoy = new Date(); hoy.setHours(0, 0, 0, 0);
    const dia = toDate(ev.fecha); dia.setHours(0, 0, 0, 0);
    const n = Math.round((dia - hoy) / 86400000);
    if (n === 0) return 'Hoy';
    if (n === 1) return 'Mañana';
    if (n < 0) return n === -1 ? 'Ayer' : `Hace ${-n} días`;
    return `En ${n} días`;
  }

  /* ---------------- Datos ---------------- */
  function normalizar(raw) {
    const canciones = (raw.canciones || [])
      .map((c, i) => ({
        orden: parseInt(c.orden, 10) || i + 1,
        titulo: String(c.titulo || c.cancion || '').trim(),
        artista: String(c.artista || c.grupo || '').trim(),
        tono: String(c.tono || c.tonalidad || '').trim(),
        bpm: String(c.bpm || c.tempo || '').trim(),
        duracion: String(c.duracion || '').trim(),
        estado: String(c.estado || c.etiqueta || '').trim(),
        explicacion: String(c.explicacion || c.notas || '').trim(),
        letra: String(c.letra || c.acordes || '').replace(/\r/g, ''),
        _id: c._id || '', app: !!c._app
      }))
      .filter(c => c.titulo)
      .sort((a, b) => a.orden - b.orden)
      .map((c, i) => ({ ...c, id: c._id || slug(c.titulo), pos: i + 1 }));

    const porTitulo = Object.fromEntries(canciones.map(c => [c.id, c]));
    const porOrden = Object.fromEntries(canciones.map(c => [String(c.orden), c]));
    const buscarCancion = (ref) => {
      const r = String(ref || '').trim();
      if (!r) return null;
      return porTitulo[slug(r)] || porOrden[r] || canciones.find(c => c.id.startsWith(slug(r))) || null;
    };

    const instAlias = { voz: 'voz', cantante: 'voz', vocal: 'voz', guitarra: 'guitarra', guitarras: 'guitarra', bajo: 'bajo', bateria: 'bateria', drums: 'bateria', teclado: 'teclado', teclados: 'teclado', piano: 'teclado', 'guitarra solista': 'guitarra', 'guitarra ritmica': 'guitarra', solista: 'guitarra', ritmica: 'guitarra', todos: 'todos', general: 'todos', banda: 'todos', '': 'todos' };
    const tipoAlias = { tutorial: 'tutorial', tutoriales: 'tutorial', explicacion: 'tutorial', video: 'tutorial', aislada: 'aislada', aislado: 'aislada', solo: 'aislada', pista: 'aislada', sin: 'sin', backing: 'sin', acompanamiento: 'sin', acordes: 'acordes', tablatura: 'acordes', tab: 'acordes', partitura: 'acordes', letra: 'acordes', original: 'original', otro: 'otro' };

    const recursos = (raw.recursos || []).map(r => {
      const c = buscarCancion(r.cancion || r.titulo_cancion || r.orden);
      const url = safeUrl(r.enlace || r.url || r.link);
      if (!c || !url) return null;
      return {
        cancion: c.id,
        instrumento: instAlias[norm(r.instrumento)] || 'todos',
        tipo: tipoAlias[norm(r.tipo)] || 'otro',
        titulo: String(r.titulo || r.descripcion || '').trim(),
        url
      };
    }).filter(Boolean);

    const ignorados = [];
    const eventos = (raw.eventos || []).map((e, i) => {
      const fecha = parseFecha(e.fecha);
      if (!fecha) { if (Object.values(e).some(v => String(v || '').trim())) ignorados.push({ fila: i + 2, fecha: String(e.fecha || '').trim(), tipo: String(e.tipo || '').trim(), lugar: String(e.lugar || '').trim() }); return null; }
      const tipo = norm(e.tipo).startsWith('concier') || norm(e.tipo) === 'bolo' ? 'concierto' : (norm(e.tipo) || 'ensayo');
      const refs = String(e.canciones || '').split(/[;\n]/).map(s => s.trim()).filter(Boolean);
      return {
        id: `${fecha}-${i}`,
        rid: e._id || `h:${fecha} ${parseHora(e.inicio || e.hora || e.hora_inicio) || ''}`.trim(),
        fecha,
        inicio: parseHora(e.inicio || e.hora || e.hora_inicio),
        fin: parseHora(e.fin || e.hora_fin),
        tipo,
        tipoLabel: String(e.tipo || 'Ensayo').trim() || 'Ensayo',
        lugar: String(e.lugar || '').trim(),
        canciones: refs.map(buscarCancion).filter(Boolean).map(c => c.id),
        cancionesTexto: refs,
        notas: String(e.notas || '').trim(),
        minutos: parseInt(e.minutos || e.tiempo || e.minutos_set, 10) || 0,
        tareas: String(e.tareas || '').split(/[;\n]/).map(x => x.trim()).filter(Boolean)
      };
    }).filter(Boolean).sort((a, b) => (a.fecha + a.inicio).localeCompare(b.fecha + b.inicio));

    return { canciones, recursos, eventos, ignorados };
  }

  const listaHojas = () => (CFG.hojas || []).filter(Boolean);
  const urlsOK = () => listaHojas().length > 0 || !!(CFG.urls && CFG.urls.canciones && CFG.urls.eventos);

  async function bajarCSV(url) {
    if (!url) return [];
    const sep = url.includes('?') ? '&' : '?';
    const res = await fetch(url + sep + '_t=' + Date.now(), { cache: 'no-store' });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const txt = await res.text();
    if (/^\s*<!doctype|<html/i.test(txt)) throw new Error('La hoja no está publicada como CSV');
    return parseCSV(txt);
  }

  const espera = (ms) => new Promise(r => setTimeout(r, ms));
  async function bajarConReintento(url, nombre, intentos = 3) {
    let ultimo;
    for (let i = 0; i < intentos; i++) {
      try { return await bajarCSV(url); }
      catch (e) { ultimo = e; if (i < intentos - 1) await espera(700 * (i + 1)); }
    }
    throw new Error(`${nombre}: ${ultimo && ultimo.message ? ultimo.message : 'sin respuesta'}`);
  }

  // Qué pestaña es según sus columnas
  function tipoHoja(k) {
    const t = (...c) => c.every(x => k.includes(x));
    if (t('marca_temporal') || t('nombre', 'tipo', 'respuesta')) return 'respuestas';
    if (t('orden', 'titulo')) return 'canciones';
    if (t('cancion', 'instrumento')) return 'recursos';
    if (t('fecha', 'inicio') && (k.includes('lugar') || k.includes('fin'))) return 'eventos';
    if (t('canal', 'fuente')) return 'rider';
    if (t('sala') && (k.includes('estado') || k.includes('contacto'))) return 'salas';
    if (t('importe')) return 'caja';
    if (t('campo', 'valor')) return 'ficha';
    if (t('propuesto_por') || t('artista', 'estado')) return 'propuestas';
    if (t('texto')) return 'avisos';
    if (t('enlace', 'tipo')) return 'galeria';
    return null;
  }

  async function cargar(manual) {
    if (S.cargando) return;
    if (!urlsOK()) {
      S.raw = DEF; S.data = normalizar(DEF);
      S.origen = 'ejemplo';
      if (manual) toast('Usando datos de ejemplo (falta configurar Google Sheets)');
      render(); programarAvisos();
      return;
    }
    S.cargando = true; render();
    try {
      const previaExtra = store.get('cache', null)?.raw || {};
      const fallos = [];
      // Todas las pestañas: se reconoce cada una por sus columnas, así da igual el orden de los enlaces
      const enlaces = listaHojas().length ? listaHojas()
        : ['canciones', 'eventos', 'recursos', 'respuestas', 'avisos', 'caja', 'galeria', 'ficha', 'propuestas'].map(k => CFG.urls[k]).filter(Boolean);
      const raw = {};
      const encontradas = new Set();
      for (let i = 0; i < enlaces.length; i += 3) {          // de 3 en 3 para no saturar a Google
        const lote = enlaces.slice(i, i + 3);
        const res = await Promise.all(lote.map((u, n) => bajarConReintento(u, 'Enlace ' + (i + n + 1)).catch(e => { fallos.push(e.message); return null; })));
        res.forEach((f, n) => { if (!f) return; const t = tipoHoja(f.cols || []); if (t) { raw[t] = f; encontradas.add(t); if (t === 'respuestas') S.urlResp = lote[n]; } });
      }
      if (!encontradas.has('canciones') || !encontradas.has('eventos')) {
        throw new Error(`no encuentro la pestaña ${!encontradas.has('canciones') ? 'Canciones' : 'Ensayos'}${fallos.length ? ' (' + fallos[0] + ')' : ' entre los enlaces'}`);
      }
      for (const k of ['recursos', 'respuestas', 'avisos', 'caja', 'galeria', 'ficha', 'propuestas', 'rider', 'salas']) {
        if (!encontradas.has(k)) raw[k] = previaExtra[k] || [];
      }
      // Google tarda unos minutos en publicar los cambios: justo después de editar
      // desde la app se mantiene la copia local del calendario.
      const previa = store.get('cache', null);
      if (previa && Date.now() < store.get('bloqueoEventos', 0)) raw.eventos = previa.raw.eventos;
      S.raw = raw;
      S.pestanas = [...encontradas]; S.fallosCarga = fallos.slice();
      S.data = normalizar(raw);
      S.origen = 'sheets';
      procesarRespuestas();
      S.actualizado = Date.now();
      store.set('cache', { raw, t: S.actualizado });
      S.ultimoError = fallos.length ? fallos.join(' · ') : '';
      try { comprobarNovedades(); } catch (e) { console.warn(e); }
      try { avisarNuevosChat(); } catch (e) { console.warn(e); }
      try { apuntarRetoAuto(); } catch (e) { console.warn(e); }
      setTimeout(() => vaciarCola().catch(() => {}).then(() => reenviarPendientes(false)).catch(() => {}), 800);
      if (manual) toast(fallos.length ? 'Actualizado (alguna pestaña no cargó)' : 'Actualizado');
    } catch (err) {
      S.ultimoError = err.message;
      const c = store.get('cache', null);
      if (c) { S.raw = c.raw; S.data = normalizar(c.raw); S.actualizado = c.t; S.origen = 'cache'; }
      else { S.raw = DEF; S.data = normalizar(DEF); S.origen = 'ejemplo'; }
      procesarRespuestas();
      toast(!navigator.onLine ? '📴 Sin conexión: te enseño lo último que se guardó' : 'No se pudo actualizar: ' + err.message);
      console.warn('Error cargando datos', err);
    } finally {
      S.cargando = false;
      render(); programarAvisos();
    }
  }

  /* ---------------- Asistencia y equipo (formulario de Google) ---------------- */
  // CFG.formulario = enlace "prerrellenado" del formulario, con cada campo relleno con su propio nombre
  function formCfg() {
    if (!CFG.formulario) return null;
    try {
      const url = new URL(CFG.formulario);
      const m = url.pathname.match(/\/forms\/d\/e\/([^/]+)\//);
      if (!m) return null;
      const campos = {};
      url.searchParams.forEach((v, k) => { if (k.startsWith('entry.')) campos[norm(v)] = k; });
      if (!campos.nombre || !campos.tipo) return null;
      return { accion: `https://docs.google.com/forms/d/e/${m[1]}/formResponse`, campos };
    } catch { return null; }
  }
  const respuestasOK = () => !!formCfg();
  const limpiaIG = (v) => { const h = String(v || '').trim().replace(/^https?:\/\/(www\.)?instagram\.com\//i, '').replace(/^@/, '').replace(/[/?#].*$/, '').toLowerCase(); return /^[a-z0-9._]{1,30}$/.test(h) ? h : ''; };
  const urlIG = (h) => 'https://www.instagram.com/' + encodeURIComponent(h) + '/';
  const claveEv = (e) => `${e.fecha} ${e.inicio || ''}`.trim();

  function parseMarca(s) {
    const m = String(s || '').match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})[ ,]+(\d{1,2}):(\d{2})(?::(\d{2}))?/);
    if (m) return new Date(+m[3], +m[2] - 1, +m[1], +m[4], +m[5], +(m[6] || 0)).getTime();
    const t = Date.parse(s); return isNaN(t) ? 0 : t;
  }

  function procesarRespuestas() {
    const filas = ((S.raw && S.raw.respuestas) || []).map(r => ({
      t: parseMarca(r.marca_temporal || r.timestamp || r.marca_de_tiempo),
      nombre: String(r.nombre || '').trim(), tipo: norm(r.tipo), ensayo: String(r.ensayo || '').trim(),
      respuesta: norm(r.respuesta), detalle: String(r.detalle || '')
    }));
    const locales0 = store.get('misRespuestas', []).map(r => ({ ...r, tipo: norm(r.tipo), respuesta: norm(r.respuesta) }));
    // Contraseñas y anulaciones del control maestro (se procesan antes que lo demás)
    const firmasHoja = new Set(filas.map(firmaResp));
    const seg = procesarSeguridad([...filas, ...locales0.filter(l => !firmasHoja.has(firmaResp(l)))].sort((a, b) => a.t - b.t));
    aplicarEventosApp(seg.evOps, seg.cancionOps);
    S.carpetas = construirCarpetas(seg.cancionOps);
    CFG.miembros = aplicarMiembros(MIEMBROS_BASE, seg.miembrosOps);
    // Si Samuel ha quitado a quien usa este móvil, vuelve a la pantalla de elegir nombre
    if (S.origen === 'sheets' && S.perfil.nombre && !CFG.miembros.some(m => m.nombre === S.perfil.nombre)) {
      const n = S.perfil.nombre; S.perfil.nombre = ''; guardarPerfil(); store.set('sesion', {});
      setTimeout(() => toast(`${n} ya no está en la lista de la banda`), 500);
    }
    // Firmas de Samuel que no se pueden comprobar (sin contar las que ya se repararon)
    const reparadas = new Set([...filas, ...locales0].filter(r => seg.validas.has(claveFila(r))).map(r => (leerJSON(r.detalle) || {}).rep).filter(Boolean));
    const todasF = [...filas, ...locales0];
    S.firmasRotas = sinRepetidas(seg.aparcadas, todasF, seg.validas).filter(r => !reparadas.has(claveFila(r)));
    S.firmasRotasG = sinRepetidas(seg.aparcadasG, todasF, seg.validas);
    S.reparadas = reparadas;
    S.claves = seg.claves; S.roles = seg.roles || {}; S.anulados = seg.anulados; S.anuladoPor = seg.anuladoPor; S.cajaOps = seg.cajaOps; S.tablonOps = seg.tablonOps; S.validas = seg.validas; S.cuotaCfg = seg.cuotaCfg; S.cierreGlobal = seg.cierreGlobal;
    const firmasAnuladas = new Set(filas.filter(r => seg.anulados.has(claveFila(r))).map(firmaResp));
    S.filasHist = filas; S.localesHist = locales0;
    const locales = locales0.filter(r => !firmasAnuladas.has(firmaResp(r)));
    const filasVivas = filas.filter(r => !seg.anulados.has(claveFila(r)));
    const asis = {}, equipo = {}, progreso = {}, votos = {}, fotos = {}, setlists = {}, tareas = {}, encuestas = {}, disp = {}, cumples = {}, igs = {}, planes = {}, actas = {}, entradas = {}, objetivos = {}, prep = {}, viaje = {}, valora = {}, voz = {}, profe = {}, semdisp = {}, aparR = {}, fondoR = {}, chatLeidoR = {}, vistoR = {};
    procesarColecciones([...filasVivas, ...locales].sort((a, b) => a.t - b.t));
    const vivas = new Set((S.data.eventos || []).map(claveEv));
    for (const r0 of [...filasVivas, ...locales].sort((a, b) => a.t - b.t)) {
      if (!r0.nombre) continue;
      let r = r0;
      if (S.mudanzas && S.mudanzas.length && r0.ensayo && TIPOS_DE_ENSAYO.has(r0.tipo)) { const k = mudarClave(r0.ensayo, r0.t, r0.tipo, vivas); if (k !== r0.ensayo) r = { ...r0, ensayo: k }; }
      if (r.tipo === 'asistencia' && r.ensayo) (asis[r.ensayo] = asis[r.ensayo] || {})[r.nombre] = r;
      if (r.tipo === 'progreso' && r.ensayo) (progreso[r.ensayo] = progreso[r.ensayo] || {})[r.nombre] = r;
      if (r.tipo === 'voto' && r.ensayo) (votos[r.ensayo] = votos[r.ensayo] || {})[r.nombre] = r;
      if (r.tipo === 'foto') fotos[r.nombre] = r.detalle;
      if (r.tipo === 'setlist' && r.ensayo && r.nombre === (CFG.admin || 'Samuel')) setlists[r.ensayo] = r;
      if (r.tipo === 'encuesta' && r.ensayo && r.nombre === (CFG.admin || 'Samuel')) encuestas[r.ensayo] = r;
      if (r.tipo === 'disp' && r.ensayo) (disp[r.ensayo] = disp[r.ensayo] || {})[r.nombre] = r;
      if (r.tipo === 'ig') { const h = limpiaIG(r.respuesta || r.detalle); igs[r.nombre] = h || '-'; }
      if (r.tipo === 'cumple') { if (/^\d{1,2}\/\d{1,2}$/.test(r.detalle)) cumples[r.nombre] = r.detalle; else delete cumples[r.nombre]; }
      if (r.tipo === 'plan' && r.ensayo && r.nombre === (CFG.admin || 'Samuel')) planes[r.ensayo] = r;
      if (r.tipo === 'objetivo' && r.ensayo && r.nombre === (CFG.admin || 'Samuel')) objetivos[r.ensayo] = r;
      if (r.tipo === 'acta' && r.ensayo) actas[r.ensayo] = r;
      if (r.tipo === 'entradas' && r.ensayo) (entradas[r.ensayo] = entradas[r.ensayo] || {})[r.nombre] = r;
      if (r.tipo === 'tarea' && r.ensayo) ((tareas[r.ensayo] = tareas[r.ensayo] || {})[r.respuesta] = r);
      if (r.tipo === 'prep' && r.ensayo) (prep[r.ensayo] = prep[r.ensayo] || []).push(r);
      if (r.tipo === 'viaje' && r.ensayo) (viaje[r.ensayo] = viaje[r.ensayo] || {})[r.nombre] = r;
      if (r.tipo === 'valora' && r.ensayo) (valora[r.ensayo] = valora[r.ensayo] || {})[r.nombre] = r;
      if (r.tipo === 'semdisp' && r.ensayo) (semdisp[r.ensayo] = semdisp[r.ensayo] || {})[r.nombre] = r;
      if (r.tipo === 'apariencia' && r.nombre) aparR[r.nombre] = r.detalle;
      if (r.tipo === 'fondo' && r.nombre) fondoR[r.nombre] = r.detalle;
      if (r.tipo === 'visto' && r.nombre) { const d = leerJSON(r.detalle) || {}; const v = (vistoR[r.nombre] = vistoR[r.nombre] || { nov: 0, sd: '' }); v.nov = Math.max(v.nov, +d.nov || 0); if (d.sd && d.sd > v.sd) v.sd = d.sd; }
      if (r.tipo === 'chatleido' && r.nombre) chatLeidoR[r.nombre] = Math.max(chatLeidoR[r.nombre] || 0, +r.respuesta || 0);
      if (r.tipo === 'voz' && r.ensayo) { const d = leerJSON(r.detalle) || {}; const l = (voz[r.ensayo] = voz[r.ensayo] || []);
        if (r.respuesta === 'del') { const x = l.find(y => y.k === d.k); if (x && (x.nombre === r.nombre || r.nombre === ADMIN())) x.borrado = true; }
        else if (d.k && /^https?:\/\//i.test(d.url || '')) l.push({ k: d.k, url: d.url, t: String(d.t || '').slice(0, 60), nombre: r.nombre, ts: r.t }); }
      if (r.tipo === 'profe' && r.ensayo && r.detalle) (profe[r.ensayo] = profe[r.ensayo] || {})[r.nombre + '|' + r.detalle] = { nombre: r.nombre, alumno: r.detalle, respuesta: r.respuesta };
      if (r.tipo === 'equipo') { try { equipo[r.nombre] = { ...JSON.parse(r.detalle), t: r.t }; } catch { /* fila rara */ } }
    }
    S.asis = asis; S.progreso = progreso; S.votos = votos; S.fotos = fotos; S.setlists = setlists; S.tareas = tareas; S.encuestas = encuestas; S.disp = disp; S.cumples = cumples; S.igs = Object.fromEntries((CFG.miembros || []).map(m => [m.nombre, igs[m.nombre] !== undefined ? igs[m.nombre] : limpiaIG(m.ig)]).filter(([, h]) => h && h !== '-')); S.planes = planes; S.actas = actas; S.entradas = entradas; S.objetivos = objetivos; S.prepFilas = prep; S.viaje = viaje; S.valora = valora; S.voz = voz; S.profe = profe; S.semdisp = semdisp; S.aparRemota = aparR; S.fondoRemoto = fondoR; S.chatLeido = chatLeidoR; S.vistoR = vistoR;
    // Práctica: se suman todas las entradas (las locales solo si aún no han llegado de la hoja)
    const pracHoja = filasVivas.filter(r => r.tipo === 'practica').map(r => ({ nombre: r.nombre, cancion: r.ensayo, min: parseInt(r.respuesta, 10) || 0, t: r.t }));
    const pracLocal = locales.filter(r => r.tipo === 'practica').map(r => ({ nombre: r.nombre, cancion: r.ensayo, min: parseInt(r.respuesta, 10) || 0, t: r.t }))
      .filter(l => !pracHoja.some(h => h.nombre === l.nombre && h.cancion === l.cancion && h.min === l.min && Math.abs(h.t - l.t) < 10 * 60000));
    S.practica = [...pracHoja, ...pracLocal].filter(p => p.nombre && p.min > 0);
    aplicarSetlists();
    try { comprobarLogrosNuevos(); } catch { /* nada */ }
    procesarExtras();
    S.equipo = { ...(DEF.equipo || {}), ...equipo };
  }

  async function enviarRespuesta(datos) {
    const f = formCfg();
    if (!f) throw new Error('Falta configurar el formulario');
    const todo = { nombre: S.perfil.nombre, ensayo: '', respuesta: '', detalle: '', ...datos };
    if (!todo.nombre) throw new Error('Elige quién eres en la pestaña Yo');
    const body = new URLSearchParams();
    for (const [k, v] of Object.entries(todo)) if (f.campos[k]) body.append(f.campos[k], v);
    let cola = false, errCola = '';
    try { await postFormulario(f, body); } catch (err) { if (esFalloRed(err)) { cola = true; errCola = String(err && err.message || err); } else throw err; }
    const loc = store.get('misRespuestas', []);
    loc.push({ ...todo, t: Date.now(), ult: Date.now(), env: cola ? 0 : 1, ...(cola ? { cola: 1, intentos: 1, err: errCola.slice(0, 120) } : {}) });
    store.set('misRespuestas', loc.filter((l, i) => l.cola || i >= loc.length - 150));
    if (cola) { colaAviso = Date.now(); setTimeout(() => { if (colaAviso) toast('📴 Sin red: guardado en el móvil, se enviará al volver la conexión'); colaAviso = 0; }, 700); }
    procesarRespuestas();
    return { cola };
  }

  async function postFormulario(f, body) {
    const opts = { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: body.toString() };
    if (!isNative) opts.mode = 'no-cors';
    const res = await fetch(f.accion, opts);
    if (isNative && res.status >= 400) throw new Error('Google respondió ' + res.status);
    if (isNative && res.url && /accounts\.google\.com|ServiceLogin/.test(res.url)) throw new Error('El formulario pide iniciar sesión');
  }
  /* Respuestas mías que todavía no aparecen en la hoja (se reenvían solas) */
  const firmaResp = (r) => [String(r.nombre || '').trim(), norm(r.tipo), String(r.ensayo || '').trim(), norm(r.respuesta), String(r.detalle || '').trim()].join('|');
  function pendientes() {
    if (S.origen !== 'sheets') return [];
    const enHoja = {};
    ((S.raw && S.raw.respuestas) || []).forEach(r => { const k = firmaResp({ nombre: r.nombre, tipo: r.tipo, ensayo: r.ensayo, respuesta: r.respuesta, detalle: r.detalle }); enHoja[k] = (enHoja[k] || 0) + 1; });
    const ahora = Date.now();
    return store.get('misRespuestas', []).filter(l => {
      if (l.cola) return false;                    // lo apuntado sin red lo envía vaciarCola()
      const k = firmaResp(l);
      if (enHoja[k]) { enHoja[k]--; return false; }
      return ahora - (l.t || 0) > 6 * 60000;      // Google tarda unos minutos en publicar
    });
  }
  let reenviando = false;
  async function reenviarPendientes(manual) {
    const f = formCfg(); if (!f || reenviando) return 0;
    const pend = pendientes();
    const loc = store.get('misRespuestas', []);
    const toca = pend.filter(l => manual || ((l.env || 1) < 4 && Date.now() - (l.ult || l.t) > 15 * 60000));
    if (!toca.length) { if (manual) toast(pend.length ? 'Ya se han reenviado hace poco' : 'Todo ha llegado a la hoja ✓'); return 0; }
    reenviando = true; let ok = 0, fallo = '';
    for (const l of toca) {
      const body = new URLSearchParams();
      for (const k of ['nombre', 'tipo', 'ensayo', 'respuesta', 'detalle']) if (f.campos[k]) body.append(f.campos[k], l[k] ?? '');
      try { await postFormulario(f, body); ok++; } catch (e) { fallo = e.message; }
      const i = loc.findIndex(x => x.t === l.t && firmaResp(x) === firmaResp(l));
      if (i >= 0) { loc[i].env = (loc[i].env || 1) + 1; loc[i].ult = Date.now(); }
    }
    store.set('misRespuestas', loc); reenviando = false;
    if (manual) toast(fallo ? 'No se pudo reenviar: ' + fallo : `Reenviado${ok > 1 ? 's' : ''} ${ok}. Tardará unos minutos en verse.`);
    return ok;
  }


  /* ---------- Contraseñas, control maestro e historial ----------
     Cada miembro guarda en la hoja un "verificador" de su contraseña, nunca la contraseña.
     Para cambiarla hay que demostrar la anterior: se publica una prueba de un solo uso
     (prueba_n), cuyo resumen es el verificador actual (v_n = sha256(prueba_n)).
     Samuel (admin) usa la suya como contraseña maestra para quitar contraseñas y anular cambios. */
  const sha256 = (() => {
    const K = new Uint32Array([0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2]);
    return (str) => {
      const m = new TextEncoder().encode(String(str));
      const l = m.length, nb = ((l + 9 + 63) >> 6) << 6, b = new Uint8Array(nb);
      b.set(m); b[l] = 0x80; const dv = new DataView(b.buffer);
      dv.setUint32(nb - 4, (l * 8) >>> 0); dv.setUint32(nb - 8, Math.floor(l / 0x20000000));
      const H = new Uint32Array([0x6a09e667,0xbb67ae85,0x3c6ef372,0xa54ff53a,0x510e527f,0x9b05688c,0x1f83d9ab,0x5be0cd19]);
      const W = new Uint32Array(64);
      for (let o = 0; o < nb; o += 64) {
        for (let i = 0; i < 16; i++) W[i] = dv.getUint32(o + i * 4);
        for (let i = 16; i < 64; i++) {
          const a = W[i - 15], c = W[i - 2];
          const s0 = ((a >>> 7) | (a << 25)) ^ ((a >>> 18) | (a << 14)) ^ (a >>> 3);
          const s1 = ((c >>> 17) | (c << 15)) ^ ((c >>> 19) | (c << 13)) ^ (c >>> 10);
          W[i] = (W[i - 16] + s0 + W[i - 7] + s1) | 0;
        }
        let [A, B, C, D, E, F, G, Hh] = H;
        for (let i = 0; i < 64; i++) {
          const S1 = ((E >>> 6) | (E << 26)) ^ ((E >>> 11) | (E << 21)) ^ ((E >>> 25) | (E << 7));
          const t1 = (Hh + S1 + ((E & F) ^ (~E & G)) + K[i] + W[i]) | 0;
          const S0 = ((A >>> 2) | (A << 30)) ^ ((A >>> 13) | (A << 19)) ^ ((A >>> 22) | (A << 10));
          const t2 = (S0 + ((A & B) ^ (A & C) ^ (B & C))) | 0;
          Hh = G; G = F; F = E; E = (D + t1) | 0; D = C; C = B; B = A; A = (t1 + t2) | 0;
        }
        H[0] += A; H[1] += B; H[2] += C; H[3] += D; H[4] += E; H[5] += F; H[6] += G; H[7] += Hh;
      }
      return [...H].map(x => (x >>> 0).toString(16).padStart(8, '0')).join('');
    };
  })();
  async function pruebaClave(pw, nombre, n) {
    const enc = new TextEncoder();
    const salt = 'resakon|' + nombre + '|' + n;
    if (window.crypto && crypto.subtle) {
      const k = await crypto.subtle.importKey('raw', enc.encode(pw), 'PBKDF2', false, ['deriveBits']);
      const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: enc.encode(salt), iterations: 60000 }, k, 256);
      return [...new Uint8Array(bits)].map(x => x.toString(16).padStart(2, '0')).join('');
    }
    let h = pw + '|' + salt; for (let i = 0; i < 3000; i++) h = sha256(h + salt);   // por si el navegador es muy viejo
    return h;
  }
  const ADMIN = () => CFG.admin || 'Samuel';
  const claveFila = (r) => `${r.t}|${r.nombre}|${r.tipo}`;
  const leerJSON = (s) => { try { return JSON.parse(s); } catch { return null; } };

  function procesarSeguridad(todas) {
    const claves = {}, anulados = new Set(), anuladoPor = {}, cajaOps = [], tablonOps = [], evOps = [], miembrosOps = [], cancionOps = [], validas = new Set();
    const ok = (r) => validas.add(claveFila(r));
    let cuotaCfg = null, cierreGlobal = 0;
    const admin = ADMIN(), roles = {};
    let falloFirma = false;
    const firmaAdmin = (d) => {   // comprueba la prueba maestra y avanza la cadena de Samuel
      const adm = claves[admin];
      if (!d || !adm || !adm.v || !d.a || !d.av) return false;
      if (sha256(d.a) !== adm.v) { falloFirma = true; return false; }
      claves[admin] = { n: adm.n + 1, v: d.av, t: adm.t }; return true;
    };
    // Coordinadores: Samuel les da el rango (firmado) y ellos firman con SU contraseña, en su propia cadena
    // Permisos: cal = calendario, can = canciones y carpetas, caja = caja y cuotas, tab = tablón
    const esGestor = (n, perm) => n === admin || (!!roles[n] && roles[n].includes(perm));
    const firmaDe = (n, d) => {
      if (n === admin) return firmaAdmin(d);
      if (!roles[n] || !roles[n].length) return false;
      const c = claves[n];
      if (!d || !c || !c.v || !d.a || !d.av) return false;
      if (sha256(d.a) !== c.v) { falloFirma = true; return false; }
      claves[n] = { n: c.n + 1, v: d.av, t: c.t }; return true;
    };
    const cuerpo = (r) => {
      if (!r.nombre) return;
      if (r.tipo === 'clave') {
        const d = leerJSON(r.detalle); if (!d) return;
        const obj = r.ensayo || r.nombre, cur = claves[obj];
        if (obj === r.nombre) {
          if (!cur || !cur.v) { if (d.v && Number.isInteger(d.n) && (!cur || d.n === cur.n + 1)) { claves[obj] = { n: d.n, v: d.v, t: r.t }; ok(r); } }
          else if (d.p && sha256(d.p) === cur.v && d.v && d.n === cur.n + 1) { claves[obj] = { n: d.n, v: d.v, t: r.t }; ok(r); }
        } else if (r.nombre === admin && firmaAdmin(d)) {
          ok(r); claves[obj] = { n: (cur ? cur.n : -1) + 1, v: '', t: r.t };      // contraseña quitada
        }
      } else if (r.tipo === 'cuotacfg' && r.nombre === admin) {
        const d = leerJSON(r.detalle);
        if (d && firmaAdmin(d)) { ok(r); cuotaCfg = d.c || null; }
      } else if (r.tipo === 'sesiones' && r.nombre === admin) {
        const d = leerJSON(r.detalle);
        if (d && firmaAdmin(d)) { ok(r); cierreGlobal = Math.max(cierreGlobal, Number(d.desde) || r.t); }
      } else if (r.tipo === 'rol' && r.nombre === admin) {
        const d = leerJSON(r.detalle);
        if (r.ensayo && r.ensayo !== admin && firmaAdmin(d)) {
          ok(r);
          const p = r.respuesta === 'coord' ? ['cal', 'can'] : r.respuesta === 'perm' && Array.isArray(d.p) ? d.p.filter(x => ['cal', 'can', 'caja', 'tab'].includes(x)) : [];
          if (p.length) roles[r.ensayo] = [...new Set(p)]; else delete roles[r.ensayo];
        }
      } else if (r.tipo === 'evento' && esGestor(r.nombre, 'cal')) {
        const d = leerJSON(r.detalle);
        if (r.ensayo && firmaDe(r.nombre, d) && ok(r)) evOps.push({ id: r.ensayo, op: r.respuesta || 'add', ev: d.ev || {}, t: r.t, k: claveFila(r) });
      } else if (r.tipo === 'cancionapp' && esGestor(r.nombre, 'can')) {
        const d = leerJSON(r.detalle);
        if (r.ensayo && firmaDe(r.nombre, d) && ok(r)) cancionOps.push({ id: r.ensayo, op: r.respuesta || 'add', c: d.c || {}, ids: d.ids, carpeta: d.carpeta, t: r.t, k: claveFila(r) });
      } else if (r.tipo === 'miembro' && r.nombre === admin) {
        const d = leerJSON(r.detalle);
        if (r.ensayo && firmaAdmin(d) && ok(r)) miembrosOps.push({ id: r.ensayo, op: r.respuesta || 'add', m: d.m || {}, k: claveFila(r) });
      } else if (r.tipo === 'caja' && esGestor(r.nombre, 'caja')) {
        const d = leerJSON(r.detalle);
        if (r.ensayo && firmaDe(r.nombre, d) && ok(r)) cajaOps.push({ id: r.ensayo, op: r.respuesta || 'add', m: d.m || {}, t: r.t, k: claveFila(r) });
      } else if (r.tipo === 'tablon' && esGestor(r.nombre, 'tab')) {
        const d = leerJSON(r.detalle);
        if (r.ensayo && firmaDe(r.nombre, d) && ok(r)) tablonOps.push({ id: r.ensayo, op: r.respuesta || 'add', av: d.aviso || {}, quien: r.nombre, t: r.t, k: claveFila(r) });
      } else if (r.tipo === 'anular' && r.nombre === admin) {
        const d = leerJSON(r.detalle);
        if (r.ensayo && firmaAdmin(d)) {
          ok(r);
          if (r.respuesta === 'restaurar') { anulados.delete(r.ensayo); delete anuladoPor[r.ensayo]; }
          else { anulados.add(r.ensayo); anuladoPor[r.ensayo] = r.t; }
        }
      }
        };
    // Las firmas de Samuel forman una cadena. Si alguna fila llegó a la hoja más tarde que la siguiente
    // (por ejemplo, se reenvió al recuperar la conexión), se aparca y se vuelve a probar en cuanto la
    // cadena avanza: así el orden de llegada no rompe todo lo que viene después.
    const aparcadas = [];
    const probar = (r) => { falloFirma = false; cuerpo(r); return !falloFirma; };
    const desaparcar = () => {
      let avanza = true;
      while (avanza && aparcadas.length) { avanza = false; for (let i = 0; i < aparcadas.length; i++) if (probar(aparcadas[i])) { aparcadas.splice(i, 1); avanza = true; break; } }
    };
    for (const r of todas) {
      if (!probar(r)) { aparcadas.push(r); continue; }
      if (aparcadas.length && (r.nombre === admin || roles[r.nombre])) desaparcar();
    }
    return { roles, aparcadas: aparcadas.filter(r => r.nombre === admin), aparcadasG: aparcadas.filter(r => r.nombre !== admin && roles[r.nombre]), claves, anulados, anuladoPor, validas, cuotaCfg, cierreGlobal, evOps: evOps.filter(o => !anulados.has(o.k)), cajaOps: cajaOps.filter(o => !anulados.has(o.k)), tablonOps: tablonOps.filter(o => !anulados.has(o.k)), miembrosOps: miembrosOps.filter(o => !anulados.has(o.k)), cancionOps: cancionOps.filter(o => !anulados.has(o.k)) };
  }
  // Un toque doble deja dos filas con el mismo eslabón: la primera vale y la segunda sobra (no es un fallo que haya que reparar)
  function sinRepetidas(rotas, filas, validas) {
    if (!rotas.length) return rotas;
    const a = (r) => (leerJSON(r.detalle) || {}).a;
    return rotas.filter(r => { const x = a(r); return !x || !filas.some(q => q.nombre === r.nombre && q.tipo === r.tipo && Math.abs(q.t - r.t) <= 5000 && validas.has(claveFila(q)) && a(q) === x); });
  }
  // Lista de miembros = los de config.js + lo que Samuel ha añadido, cambiado o quitado
  function aplicarMiembros(base, ops) {
    const lista = base.map(m => ({ ...m }));
    const limpio = (m) => ({ nombre: String(m.nombre || '').trim().slice(0, 30), apodo: String(m.apodo || '').trim().slice(0, 30) || undefined, inst: String(m.inst || '').trim().slice(0, 20), rol: String(m.rol || '').trim().slice(0, 40) });
    (ops || []).forEach(o => {
      const i = lista.findIndex(m => m.nombre === o.id);
      if (o.op === 'del') { if (i >= 0 && o.id !== ADMIN()) lista.splice(i, 1); return; }
      const m = limpio({ ...(i >= 0 ? lista[i] : {}), ...o.m, nombre: o.id });
      if (!m.nombre) return;
      if (i >= 0) lista[i] = m; else lista.push(m);
    });
    return lista;
  }

  const sesion = () => store.get('sesion', {});
  // mantener: conserva la hora de entrada (para la caducidad de 30 días)
  function setSesion(nombre, v, mantener) {
    const prev = sesion();
    store.set('sesion', { nombre, v, t: mantener && prev.nombre === nombre && prev.t ? prev.t : Date.now() });
  }
  const DIAS_SESION = 30;
  const CLAVES_TIPICAS = ['123456', '1234567', '12345678', '123456789', '111111', '000000', 'qwerty', 'password', 'contraseña', 'contrasena', 'abcdef', 'abc123', 'resakon', 'resakon1', 'banda', 'musica', 'guitarra', 'bajo', 'bateria', 'piano', 'rock', '654321', '121212', 'iloveyou', 'aaaaaa'];
  function fuerzaClave(pw, nombre) {
    const p = String(pw || ''), n = norm(p);
    if (p.length < 6) return { ok: false, nivel: 0, msg: 'Mínimo 6 caracteres' };
    const m = (CFG.miembros || []).find(x => x.nombre === nombre) || {};
    if (CLAVES_TIPICAS.includes(n) || [norm(nombre), norm(m.apodo)].filter(Boolean).some(x => n.includes(x)) || n.includes('resakon')) return { ok: false, nivel: 0, msg: 'Demasiado fácil de adivinar' };
    if (/^(.)\1+$/.test(p) || '0123456789abcdefghijklmnopqrstuvwxyz'.includes(n) || '9876543210'.includes(n)) return { ok: false, nivel: 0, msg: 'No vale una serie seguida' };
    let pts = 0;
    if (p.length >= 8) pts++; if (p.length >= 12) pts++;
    if (/[a-zñ]/.test(p) && /[A-ZÑ]/.test(p)) pts++; if (/\d/.test(p)) pts++; if (/[^A-Za-z0-9ñÑ]/.test(p)) pts++;
    const nivel = pts <= 1 ? 1 : pts <= 3 ? 2 : 3;
    return { ok: true, nivel, msg: ['', 'Floja, pero vale', 'Buena', 'Muy fuerte'][nivel] };
  }
  /* Bloqueo tras 5 intentos fallidos (en este móvil) */
  function esperaIntentos(nombre) {
    const it = (store.get('intentos', {}) || {})[nombre];
    return it && it.hasta > Date.now() ? Math.ceil((it.hasta - Date.now()) / 1000) : 0;
  }
  function apuntarFallo(nombre) {
    const todos = store.get('intentos', {}) || {};
    const it = todos[nombre] || { n: 0, hasta: 0 };
    it.n++;
    if (it.n >= 5) {
      it.hasta = Date.now() + Math.min(30 * 60, 60 * Math.pow(2, it.n - 5)) * 1000;
      if (it.n === 5 || it.n % 5 === 0) enviarRespuesta({ nombre: S.perfil.nombre || '(sin perfil)', tipo: 'alerta', ensayo: nombre, respuesta: 'fallos', detalle: String(it.n) }).catch(() => {});
    }
    todos[nombre] = it; store.set('intentos', todos);
    return it;
  }
  function limpiarFallos(nombre) { const t = store.get('intentos', {}) || {}; delete t[nombre]; store.set('intentos', t); }
  const textoEspera = (sg) => sg >= 60 ? `${Math.ceil(sg / 60)} min` : `${sg} s`;
  function quienBloqueado() {   // devuelve el nombre si hay que pedir contraseña
    if (S.candado) return S.candado;
    const n = S.perfil.nombre;
    if (!n || S.origen === 'ejemplo' || !S.claves || !respuestasOK()) return null;
    const c = S.claves[n];
    if (!c || !c.v) return S.origen === 'sheets' ? n : null;          // aún no tiene contraseña: la crea
    const ss = sesion();
    if (ss.nombre !== n || ss.v !== c.v) return n;
    if (!ss.t) { store.set('sesion', { ...ss, t: Date.now() }); return null; }      // sesiones de antes de esta versión
    if (Date.now() - ss.t > DIAS_SESION * 86400000) return n;
    if (S.cierreGlobal && ss.t < S.cierreGlobal && n !== ADMIN()) return n;
    return null;
  }

  function vistaCandado(nombre) {
    const mb = (CFG.miembros || []).find(x => x.nombre === nombre) || { nombre };
    const c = (S.claves || {})[nombre];
    const crear = !c || !c.v;
    const puedeVolver = S.candado && S.candado !== S.perfil.nombre && S.perfil.nombre;
    return `<div class="welcome candado">
      <div style="display:flex;justify-content:center;margin-bottom:10px">${avatar(nombre, 76)}</div>
      <h1 class="h-title" style="text-align:center">${esc(mb.apodo || mb.nombre)}</h1>
      <p>${crear ? 'Crea tu contraseña. Te la pediremos al entrar en tu perfil desde otro móvil, y así nadie más puede tocar tus cosas.' : 'Escribe tu contraseña para entrar.'}</p>
      <form class="cand-form" data-cand="${esc(nombre)}" data-modo="${crear ? 'crear' : 'entrar'}" autocomplete="off">
        <input id="cand-pw" class="inp" type="password" placeholder="${crear ? 'Contraseña nueva (mínimo 6)' : 'Contraseña'}" autocomplete="${crear ? 'new-password' : 'current-password'}" ${crear ? 'data-fuerza="cand-f"' : ''}>
        ${crear ? '<div class="fuerza" id="cand-f"><i></i><span>Usa al menos 6 caracteres. Mejor con números y alguna mayúscula.</span></div><input id="cand-pw2" class="inp" type="password" placeholder="Repítela" autocomplete="new-password">' : ''}
        ${!crear && esperaIntentos(nombre) ? `<p class="hint" style="color:#d93025;text-align:center">Demasiados intentos. Espera ${textoEspera(esperaIntentos(nombre))}.</p>` : ''}
        <button class="btn" type="submit">${S.guardando ? 'Comprobando…' : crear ? 'Crear contraseña y entrar' : 'Entrar'}</button>
      </form>
      ${crear ? '' : `<p class="hint">¿No te acuerdas? Pídele a ${esc(ADMIN())} que te la quite desde el control maestro y crearás una nueva.</p>`}
      <button class="btn sec" data-act="${puedeVolver ? 'cand-volver' : 'cand-otro'}" style="margin-top:8px">${puedeVolver ? 'Volver' : 'No soy yo, elegir otra persona'}</button>
    </div>`;
  }

  async function enviarCandado(form) {
    const nombre = form.dataset.cand, crear = form.dataset.modo === 'crear';
    const pw = form.querySelector('#cand-pw').value;
    if (crear) {
      const pw2 = form.querySelector('#cand-pw2').value;
      const fz = fuerzaClave(pw, nombre);
      if (!fz.ok) return toast(fz.msg);
      if (pw !== pw2) return toast('Las dos contraseñas no coinciden');
    } else if (!pw) return toast('Escribe tu contraseña');
    else if (esperaIntentos(nombre)) return toast(`Demasiados intentos. Espera ${textoEspera(esperaIntentos(nombre))}`);
    S.guardando = true; render();
    try {
      const c = (S.claves || {})[nombre];
      let v;
      if (crear) {
        const n = c ? c.n + 1 : 0;
        v = sha256(await pruebaClave(pw, nombre, n));
        await enviarRespuesta({ nombre, tipo: 'clave', ensayo: nombre, detalle: JSON.stringify({ n, v }) });
        toast('Contraseña creada 🔒');
      } else {
        v = sha256(await pruebaClave(pw, nombre, c.n));
        if (v !== c.v) {
          const it = apuntarFallo(nombre);
          toast(it.n >= 5 ? `Contraseña incorrecta. Espera ${textoEspera(esperaIntentos(nombre))} para volver a probar` : `Contraseña incorrecta (${5 - it.n} intento${5 - it.n === 1 ? '' : 's'} más)`);
          return;
        }
        limpiarFallos(nombre);
      }
      const mb = (CFG.miembros || []).find(x => x.nombre === nombre);
      if (S.perfil.nombre !== nombre) { S.perfil.nombre = nombre; if (mb) S.perfil.inst = mb.inst; guardarPerfil(); }
      setSesion(nombre, v);
      if (nombre === ADMIN() || esCoord(nombre)) { if (nombre === ADMIN()) S.adminPw = pw; recordarPw(nombre, pw); }   // se recuerda 15 min para firmar
      const primera = S.candado && !S.yaEntro; S.candado = null; S.yaEntro = true;
      if (primera) programarAvisos(true);
      toast(`Hola, ${mb ? (mb.apodo || mb.nombre) : nombre}`);
    } catch (e) { toast('No se pudo: ' + e.message); }
    finally { S.guardando = false; render(); }
  }

  /* La contraseña para firmar se recuerda 15 minutos en este móvil (aunque cierres la app) */
  const MIN_FIRMA = 15;
  const pwGuardada = (quien) => {
    if ((S.pwFirma || {})[quien] && S.pwFirma[quien].hasta > Date.now()) return S.pwFirma[quien].pw;
    const g = store.get('firmaTmp', null);
    if (g && g.q === quien && g.hasta > Date.now() && g.k) { try { const pw = decodeURIComponent(escape(atob(g.k))).split('').map((ch, i) => String.fromCharCode(ch.charCodeAt(0) ^ (g.s.charCodeAt(i % g.s.length)))).join(''); return pw; } catch { return null; } }
    return null;
  };
  function recordarPw(quien, pw) {
    const hasta = (S.pwFirma && S.pwFirma[quien] && S.pwFirma[quien].hasta > Date.now()) ? S.pwFirma[quien].hasta : Date.now() + MIN_FIRMA * 60000;
    (S.pwFirma = S.pwFirma || {})[quien] = { pw, hasta };
    const sal = Math.random().toString(36).slice(2, 12);
    const x = pw.split('').map((ch, i) => String.fromCharCode(ch.charCodeAt(0) ^ sal.charCodeAt(i % sal.length))).join('');
    store.set('firmaTmp', { q: quien, k: btoa(unescape(encodeURIComponent(x))), s: sal, hasta });
  }
  function olvidarPw() { S.pwFirma = {}; S.adminPw = null; store.set('firmaTmp', null); }
  /* Pide la contraseña (como mucho una vez cada 15 min) y prepara la firma de una acción */
  function pedirMaestra(quien) {
    quien = quien || ADMIN();
    return new Promise((res, rej) => {
      const g = pwGuardada(quien); if (g) return res(g);
      const m = document.getElementById('modal');
      m.innerHTML = `<div class="modal-in">
        <div class="eq-head"><b style="text-transform:none;font-size:22px">${quien === ADMIN() ? 'Contraseña maestra' : 'Tu contraseña'}</b><button class="mini" data-act="cerrar-modal">✕</button></div>
        <p class="hint" style="margin:0 0 10px">${quien === ADMIN() ? 'Es la contraseña de ' + esc(ADMIN()) + '.' : 'Como coordinador, tus cambios se firman con tu contraseña.'} No te la vuelvo a pedir en ${MIN_FIRMA} minutos en este móvil.</p>
        <form id="maestra-form"><input id="maestra-pw" class="inp" type="password" autocomplete="current-password" placeholder="Contraseña">
        <button class="btn" type="submit" style="margin-top:10px">Confirmar</button></form></div>`;
      m.classList.add('open');
      const f = m.querySelector('#maestra-form'), inp = m.querySelector('#maestra-pw');
      setTimeout(() => inp.focus(), 50);
      const cerrar = () => { m.classList.remove('open'); obs.disconnect(); };
      const obs = new MutationObserver(() => { if (!m.classList.contains('open')) { obs.disconnect(); rej(new Error('cancelado')); } });
      obs.observe(m, { attributes: true, attributeFilter: ['class'] });
      f.addEventListener('submit', (e) => { e.preventDefault(); obs.disconnect(); cerrar(); res(inp.value); });
    });
  }
  // Firma de quien gestiona: Samuel con la maestra, o un coordinador con la suya
  const PERMISOS = [['cal', '📅', 'Calendario', 'Crear, cambiar y borrar ensayos y conciertos'], ['can', '🎵', 'Canciones y carpetas', 'Setlist, orden, letras y repertorio'], ['caja', '💶', 'Caja y cuotas', 'Apuntar dinero, compras y cuotas pagadas'], ['tab', '📌', 'Tablón', 'Poner, cambiar, fijar y borrar avisos']];
  const permisosDe = (n) => n === ADMIN() ? PERMISOS.map(p => p[0]) : ((S.roles || {})[n] || []);
  const tienePerm = (n, p) => !!n && permisosDe(n).includes(p);
  const esCoord = (n) => !!n && n !== ADMIN() && permisosDe(n).length > 0;
  const firmaGestor = () => firmaMaestra(null, esAdmin() ? ADMIN() : S.perfil.nombre);
  const puedeCal = () => tienePerm(S.perfil.nombre, 'cal') && respuestasOK();
  const puedeCan = () => tienePerm(S.perfil.nombre, 'can') && respuestasOK();
  const puedeCaja = () => tienePerm(S.perfil.nombre, 'caja') && respuestasOK();
  const puedeTab = () => tienePerm(S.perfil.nombre, 'tab') && respuestasOK();
  // Una firma cada vez: un toque doble en «Guardar» mandaba dos cambios con el mismo eslabón (y el segundo salía roto)
  let firmando = false;
  async function firmaMaestra(estado, quien) {
    if (firmando) throw new Error('cancelado');
    firmando = true;
    try { return await firmaMaestra0(estado, quien); } finally { firmando = false; }
  }
  async function firmaMaestra0(estado, quien) {
    const admin = quien || ADMIN();
    if (!estado) {
      // Cada firma es un eslabón de una cadena: si este móvil no ha visto la última firma (hecha en otro
      // móvil u ordenador), firmaría con un eslabón viejo y los demás la rechazarían. Por eso se actualiza antes.
      if (urlsOK() && !(S.origen === 'sheets' && S.actualizado && Date.now() - S.actualizado < 15000)) {
        toast('🔐 Comprobando la última firma…');
        const t0 = Date.now();
        while (S.cargando && Date.now() - t0 < 10000) await new Promise(r => setTimeout(r, 150));
        try { await cargar(false); } catch { /* se mira justo debajo */ }
        // Se comprueba de verdad (navigator.onLine a veces dice que no hay red cuando sí la hay)
        if (S.origen !== 'sheets' || !(S.pestanas || []).includes('respuestas')) throw new Error('Sin conexión con la hoja: los cambios firmados necesitan internet para no cruzarse con otro móvil');
      }
    }
    if (admin !== ADMIN() && !esCoord(admin)) throw new Error('No tienes permiso para este cambio');
    // Si acabas de firmar algo, se espera a que ese eslabón esté apuntado: dos firmas a la vez se romperían
    if (!estado && S.firmaPend && S.firmaPend.q === admin) {
      const t0 = Date.now();
      while (((S.claves || {})[admin] || {}).n < S.firmaPend.n && Date.now() - t0 < 10000) await new Promise(r => setTimeout(r, 150));
      S.firmaPend = null;
    }
    const adm = estado || (S.claves || {})[admin];
    if (!adm || !adm.v) throw new Error(`${admin} todavía no ha creado su contraseña`);
    if (esperaIntentos(admin)) throw new Error(`Demasiados intentos. Espera ${textoEspera(esperaIntentos(admin))}`);
    const pw = await pedirMaestra(admin);
    const a = await pruebaClave(pw, admin, adm.n);
    if (sha256(a) !== adm.v) { olvidarPw(); apuntarFallo(admin); throw new Error(admin === ADMIN() ? 'Contraseña maestra incorrecta' : 'Contraseña incorrecta'); }
    limpiarFallos(admin);
    if (admin === ADMIN()) S.adminPw = pw;
    recordarPw(admin, pw);
    if (!estado) S.firmaPend = { q: admin, n: adm.n + 1, t: Date.now() };
    return { a, av: sha256(await pruebaClave(pw, admin, adm.n + 1)) };
  }
  /* ---------- 🔑 Permisos: Samuel elige qué puede gestionar cada miembro ---------- */
  function seccionPermisos() {
    if (!esAdmin()) return '<p class="empty-state">Solo ' + esc(ADMIN()) + ' puede dar permisos.</p>';
    const ms = (CFG.miembros || []).filter(m => m.nombre !== ADMIN()), cl = S.claves || {};
    const B = S.permBorr = S.permBorr || {};
    return `<h1 class="h-title" style="margin:6px 0 4px">Permisos</h1>
      <p class="hint" style="margin-top:0">Da a cada miembro el poder que quieras. Quien tenga un permiso firma esos cambios con <b>su</b> contraseña; todo sale en el Historial y lo puedes anular. Lo que nunca se puede delegar: miembros, contraseñas, dar permisos y anular cambios.</p>
      <div class="perm-ley">${PERMISOS.map(([k, e, t, d]) => `<div><b>${e} ${esc(t)}</b><small>${esc(d)}</small></div>`).join('')}</div>
      ${ms.map(m => {
        const n = m.nombre, act = permisosDe(n), sel = B[n] || act, cambia = B[n] && B[n].slice().sort().join() !== act.slice().sort().join(), cv = (cl[n] || {}).v;
        return `<div class="perm-it ${cambia ? 'cambia' : ''}"><div class="perm-h">${avatar(n, 34)}<div class="rt"><b>${esc(apodoDe(n))}</b><small>${act.length ? act.map(p => (PERMISOS.find(x => x[0] === p) || [])[2]).join(' · ') : 'Sin permisos'}${cv ? '' : ' · aún no tiene contraseña'}</small></div></div>
          <div class="perm-ch">${PERMISOS.map(([k, e, t]) => `<button class="chip-f ${sel.includes(k) ? 'on' : ''}" data-permt="${esc(n)}|${k}" ${cv ? '' : 'disabled'}>${e} ${esc(t)}</button>`).join('')}</div>
          ${cambia ? `<div class="btns2" style="margin-top:8px"><button class="btn sec" data-permx="${esc(n)}">Deshacer</button><button class="btn" data-permg="${esc(n)}">Guardar</button></div>` : ''}</div>`;
      }).join('')}
      <p class="hint">Para dar permisos, la persona tiene que haber creado antes su contraseña (al entrar en la app). Los demás miembros tienen que tener la app actualizada para ver lo que haga.</p>`;
  }
  async function guardarPermisos(nombre) {
    if (!esAdmin() || S.guardando) return;
    const p = (S.permBorr || {})[nombre]; if (!p) return;
    try {
      const f = await firmaMaestra(); S.guardando = true;
      setSesion(ADMIN(), f.av, true);
      await enviarRespuesta({ tipo: 'rol', ensayo: nombre, respuesta: p.length ? 'perm' : 'quitar', detalle: JSON.stringify({ p, ...f }) });
      procesarRespuestas(); delete S.permBorr[nombre];
      toast(p.length ? `🔑 Permisos de ${apodoDe(nombre)} guardados` : `${apodoDe(nombre)} ya no tiene permisos`);
    } catch (e) { if (e.message !== 'cancelado') toast(e.message); }
    S.guardando = false; renderPanel(); render();
  }
  async function quitarClave(nombre) {
    if (!confirm(`¿Quitar la contraseña de ${nombre}? La próxima vez que abra la app tendrá que crear una nueva.`)) return;
    try {
      const f = await firmaMaestra();
      setSesion(ADMIN(), f.av, true);
      await enviarRespuesta({ tipo: 'clave', ensayo: nombre, detalle: JSON.stringify(f) });
      toast(`Contraseña de ${nombre} quitada`);
    } catch (e) { if (e.message !== 'cancelado') toast(e.message); }
    renderPanel(); render();
  }
  async function anularFila(clave, restaurar) {
    try {
      const f = await firmaMaestra();
      setSesion(ADMIN(), f.av, true);
      await enviarRespuesta({ tipo: 'anular', ensayo: clave, respuesta: restaurar ? 'restaurar' : 'anular', detalle: JSON.stringify(f) });
      toast(restaurar ? 'Cambio restaurado' : 'Cambio anulado');
    } catch (e) { if (e.message !== 'cancelado') toast(e.message); }
    renderPanel(); render();
  }
  async function cambiarMiClave() {
    const yo = S.perfil.nombre, c = (S.claves || {})[yo];
    if (!c || !c.v) return;
    const m = document.getElementById('modal');
    m.innerHTML = `<div class="modal-in">
      <div class="eq-head"><b style="text-transform:none;font-size:22px">Cambiar contraseña</b><button class="mini" data-act="cerrar-modal">✕</button></div>
      <form id="cambio-form" style="display:grid;gap:8px">
        <input id="cc-old" class="inp" type="password" autocomplete="current-password" placeholder="Contraseña actual">
        <input id="cc-new" class="inp" type="password" autocomplete="new-password" placeholder="Nueva (mínimo 6)" data-fuerza="cc-f">
        <div class="fuerza" id="cc-f"><i></i><span>Usa al menos 6 caracteres.</span></div>
        <input id="cc-new2" class="inp" type="password" autocomplete="new-password" placeholder="Repite la nueva">
        <button class="btn" type="submit">Guardar</button></form></div>`;
    m.classList.add('open');
    m.querySelector('#cambio-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const o = m.querySelector('#cc-old').value, n1 = m.querySelector('#cc-new').value, n2 = m.querySelector('#cc-new2').value;
      const fz = fuerzaClave(n1, yo); if (!fz.ok) return toast(fz.msg);
      if (n1 !== n2) return toast('Las dos nuevas no coinciden');
      if (esperaIntentos(yo)) return toast(`Demasiados intentos. Espera ${textoEspera(esperaIntentos(yo))}`);
      try {
        const p = await pruebaClave(o, yo, c.n);
        if (sha256(p) !== c.v) { apuntarFallo(yo); return toast('La contraseña actual no es correcta'); }
        limpiarFallos(yo);
        const v = sha256(await pruebaClave(n1, yo, c.n + 1));
        await enviarRespuesta({ tipo: 'clave', ensayo: yo, detalle: JSON.stringify({ n: c.n + 1, v, p }) });
        setSesion(yo, v, true);
        if (yo === ADMIN()) S.adminPw = n1;
        m.classList.remove('open'); toast('Contraseña cambiada 🔒'); render();
      } catch (err) { toast('No se pudo: ' + err.message); }
    });
  }

  /* Historial legible */
  function nombreEvento(k) {
    const m = String(k || '').match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (!m) return k;
    const e = (S.data.eventos || []).find(x => claveEv(x) === k);
    const d = new Date(+m[1], +m[2] - 1, +m[3]);
    return `${e && e.tipo === 'concierto' ? 'el concierto' : 'el ensayo'} del ${d.toLocaleDateString('es-ES', { day: 'numeric', month: 'short' })}`;
  }
  const tituloCancion = (id) => ((S.data.canciones || []).find(c => c.id === id) || {}).titulo || id;
  const CAMPOS_EQ = { instrumento: 'instrumento', ampli: 'ampli', efectos: 'efectos', otros: 'otros', falta: 'le falta' };
  function describir(r, previo) {
    const t = r.tipo, R = r.respuesta;
    switch (t) {
      case 'asistencia': return `marcó «${(ESTADOS[R] || {}).label || R}» para ${nombreEvento(r.ensayo)}${r.detalle ? ` · «${r.detalle}»` : ''}`;
      case 'progreso': return `puso «${(PROG[R] || {}).label || R}» en ${tituloCancion(r.ensayo)}`;
      case 'practica': return `apuntó ${parseInt(R, 10) || 0} min de práctica de ${tituloCancion(r.ensayo)}`;
      case 'voto': return `votó ${R === 'si' || R === 'up' || R === '1' ? 'a favor' : R === 'no' || R === 'down' ? 'en contra' : '«' + R + '»'} de una propuesta`;
      case 'foto': return 'cambió su foto de perfil';
      case 'ig': return r.respuesta ? `puso su Instagram (@${limpiaIG(r.respuesta)})` : 'quitó su Instagram';
      case 'cumple': return r.detalle ? `puso su cumpleaños (${r.detalle})` : 'quitó su cumpleaños';
      case 'setlist': return `cambió el setlist de ${nombreEvento(r.ensayo)}`;
      case 'tarea': return `${r.detalle === 'quitar' ? 'se quitó de' : 'se apuntó a'} «${R}» en ${nombreEvento(r.ensayo)}`;
      case 'encuesta': { const d = leerJSON(r.detalle) || {}; return d.cerrada ? `cerró la votación «${d.titulo || ''}»` : `abrió la votación de fechas «${d.titulo || ''}»`; }
      case 'disp': return 'dijo qué días puede';
      case 'plan': return `preparó el plan de ${nombreEvento(r.ensayo)}`;
      case 'acta': return `escribió el acta de ${nombreEvento(r.ensayo)}`;
      case 'caja': {
        const m = (leerJSON(r.detalle) || {}).m || {};
        const imp = Number(m.importe) || 0, txt = `«${m.concepto || '—'}» (${imp > 0 ? '+' : ''}${euros(imp)})`;
        return R === 'del' ? `borró de la caja ${txt}` : R === 'edit' ? `cambió en la caja ${txt}` : `apuntó en la caja ${txt}`;
      }
      case 'tablon': { const a = (leerJSON(r.detalle) || {}).aviso || {}, t = `«${String(a.texto || '').replace(/\s+/g, ' ').slice(0, 80)}»`; return R === 'del' ? `borró del tablón ${t}` : R === 'edit' ? `cambió en el tablón ${t}` : `puso en el tablón ${t}`; }
      case 'post': { const d = leerJSON(r.detalle) || {}; return R === 'hecho' ? 'marcó como publicada una publicación' : R === 'pendiente' ? 'volvió a dejar pendiente una publicación' : R === 'del' ? 'borró una publicación' : R === 'edit' ? `cambió la publicación «${d.texto || ''}»` : `añadió a redes «${d.texto || ''}»`; }
      case 'cancionapp': { const d = leerJSON(r.detalle) || {};
        if (String(r.ensayo).startsWith('carpeta:')) { const cp = d.carpeta || {}, f = cp.f || {}, nom = f.nombre || (S.carpetas || []).find(x => 'carpeta:' + x.id === r.ensayo)?.nombre || 'una carpeta'; return cp.op === 'del' ? `borró la carpeta «${nom}»` : cp.op === 'add' ? `creó la carpeta «${nom}» (${(f.canciones || []).length} canciones)` : `cambió la carpeta «${nom}» (${(f.canciones || []).length} canciones)`; }
        return R === 'del' ? `quitó «${tituloCancion(r.ensayo)}» del setlist` : R === 'orden' ? 'cambió el orden del setlist' : R === 'edit' ? `cambió la canción «${(d.c || {}).titulo || tituloCancion(r.ensayo)}»` : `añadió «${(d.c || {}).titulo || r.ensayo}» al setlist`; }
      case 'miembro': { const d = (leerJSON(r.detalle) || {}).m || {}; return R === 'del' ? `quitó a ${r.ensayo} de la banda` : R === 'edit' ? `cambió los datos de ${r.ensayo}${d.rol ? ' (' + d.rol + ')' : ''}` : `añadió a ${r.ensayo} a la banda${d.rol ? ' como ' + d.rol : ''}`; }
      case 'chat': { const d = leerJSON(r.detalle) || {}; return R === 'del' ? 'borró un mensaje del chat' : `escribió en el chat: «${String(d.texto || '').slice(0, 80)}»`; }
      case 'reac': { const d = leerJSON(r.detalle) || {}; return R === 'del' ? 'quitó una reacción en el chat' : `reaccionó con ${d.e || ''} en el chat`; }
      case 'idea': { const d = leerJSON(r.detalle) || {}; return R === 'del' ? 'borró una idea' : R === 'edit' ? `cambió la idea «${d.titulo || ''}»${d.estado ? ' (' + ((ESTADOS_IDEA.find(e => e[0] === d.estado) || [])[1] || '') + ')' : ''}` : `apuntó una idea de ${tipoIdea(d.tipo)[2].toLowerCase()}: «${d.titulo || ''}»`; }
      case 'rec': { const d = leerJSON(r.detalle) || {}; return R === 'del' ? 'borró una recomendación' : R === 'edit' ? `cambió su recomendación «${d.titulo || ''}»` : `recomendó ${d.clase === 'escuchar' ? 'para escuchar' : 'para tocar'}: «${d.titulo || ''}» (${(d.canciones || []).length === 1 ? '1 canción' : (d.canciones || []).length + ' canciones'})`; }
      case 'recvoto': { const x = (S.recs || []).find(y => y.id === r.ensayo); return `${R === 'del' ? 'quitó su ❤️ de' : 'le dio ❤️ a'} «${x ? x.titulo : 'una recomendación'}»`; }
      case 'ideavoto': { const i = (S.ideas || []).find(x => x.id === r.ensayo); return `${R === 'del' ? 'quitó su apoyo a' : 'apoyó'} la idea «${i ? i.titulo : '…'}»`; }
      case 'coment': { const d = leerJSON(r.detalle) || {}; if (R === 'del') return 'borró un comentario'; const [t, ...k] = String(d.sobre || '').split(':'); if (t === 'rec') { const x = (S.recs || []).find(y => y.id === k.join(':')); return `respondió a «${x ? x.titulo : 'una recomendación'}»: «${String(d.texto || '').slice(0, 80)}»`; } const sob = t === 'c' ? tituloCancion(k.join(':')) : t === 'idea' ? 'una idea' : nombreEvento(k.join(':')); return `comentó en ${sob}: «${String(d.texto || '').slice(0, 80)}»`; }
      case 'pistas': { const d = leerJSON(r.detalle) || {}; return R === 'del' ? 'quitó unas pistas separadas' : `${R === 'edit' ? 'cambió' : 'añadió'} las pistas separadas de ${tituloCancion(d.cancion)}`; }
      case 'mapa': { const d = leerJSON(r.detalle) || {}; return R === 'edit' ? 'cambió el mapa de una canción' : `creó el mapa de ${tituloCancion(d.cancion)}`; }
      case 'compra': { const d = leerJSON(r.detalle) || {}; return R === 'del' ? 'quitó algo de la lista de la compra' : R === 'edit' ? `cambió «${d.que || ''}» en la lista de la compra` : `pidió comprar «${d.que || ''}»${d.urgente ? ' (urgente)' : ''}`; }
      case 'propuesta': { const d = leerJSON(r.detalle) || {}; return R === 'cerrar' ? 'cerró una votación de canción' : R === 'abrir' ? 'reabrió una votación de canción' : R === 'del' ? 'borró una propuesta' : `propuso «${d.titulo || ''}» de ${d.artista || ''}`; }
      case 'contacto': { const d = leerJSON(r.detalle) || {}; return R === 'del' ? 'borró un contacto' : R === 'edit' ? `cambió el contacto ${d.nombre || ''}` : `añadió el contacto ${d.nombre || ''} (${d.rol || ''})`; }
      case 'prestamo': { const d = leerJSON(r.detalle) || {}; return R === 'devuelto' ? 'marcó un préstamo como devuelto' : R === 'activo' ? 'volvió a marcar un préstamo como prestado' : R === 'del' ? 'borró un préstamo' : `apuntó: ${d.de || '?'} le deja «${d.que || ''}» a ${d.a || '?'}`; }
      case 'cuota': return R === 'no' ? `quitó su aviso de pago de ${nombreMes(r.ensayo)}` : `avisó de que ha pagado la cuota de ${nombreMes(r.ensayo)}`;
      case 'cuotacfg': { const c = (leerJSON(r.detalle) || {}).c || {}; return `configuró las cuotas: ${euros(Number(c.importe) || 0)} al mes desde ${c.desde ? nombreMes(c.desde) : '?'}`; }
      case 'color': return 'cambió su color';
      case 'juego': { const j = ((window.JUEGOS && JUEGOS.lista) || []).find(x => x.id === r.ensayo); return `hizo un récord de ${R} puntos en ${j ? j.n : 'un juego'} 🎮`; }
      case 'sesiones': return 'cerró la sesión de todos';
      case 'alerta': return `falló ${r.detalle} veces la contraseña de ${r.ensayo}`;
      case 'evento': { const d = (leerJSON(r.detalle) || {}).ev || {}; const que = `${d.tipo || 'ensayo'} del ${d.fecha || '?'}${d.inicio ? ' a las ' + d.inicio : ''}`.toLowerCase(); return R === 'del' ? 'borró un ensayo del calendario' : R === 'edit' ? `cambió el ${que}` : `añadió al calendario: ${que}`; }
      case 'entradas': return `apuntó ${R} entradas vendidas para ${nombreEvento(r.ensayo)}`;
      case 'prep': { const d = leerJSON(r.detalle) || {}; const q = d.t || String(d.k || '').replace(/-/g, ' '); return ({ add: `añadió «${q}» al material de`, del: `quitó «${q}» del material de`, listo: `marcó como listo «${q}» para`, pendiente: `desmarcó «${q}» para`, llevo: `se apuntó a llevar «${q}» a`, suelto: `dejó de llevar «${q}» a` }[R] || 'cambió el material de') + ' ' + nombreEvento(r.ensayo); }
      case 'voz': { const d = leerJSON(r.detalle) || {}; return R === 'del' ? 'quitó una nota de voz' : `dejó una nota de voz${d.t ? ' («' + d.t + '»)' : ''} en ${r.ensayo.startsWith('c:') ? ((cancion(r.ensayo.slice(2)) || {}).titulo || 'una canción') : nombreEvento(r.ensayo)}`; }
      case 'profe': return R === 'si' ? `se ofreció a enseñarle «${(cancion(r.ensayo) || {}).titulo || 'una canción'}» a ${r.detalle}` : `ya no le enseña «${(cancion(r.ensayo) || {}).titulo || 'una canción'}» a ${r.detalle}`;
      case 'rol': { const d = leerJSON(r.detalle) || {}; const p = R === 'coord' ? ['cal', 'can'] : R === 'perm' && Array.isArray(d.p) ? d.p : []; return p.length ? `dio permisos a ${r.ensayo}: ${p.map(x => (PERMISOS.find(y => y[0] === x) || [])[2] || x).join(', ')}` : `quitó los permisos a ${r.ensayo}`; }
      case 'semdisp': return R === 'no' ? 'dijo que esta semana no puede ensayar' : `dijo qué días le viene bien ensayar (${String(r.detalle || '').split(',').filter(Boolean).length} franjas)`;
      case 'valora': return `contó qué tal fue ${nombreEvento(r.ensayo)} (${(CARAS[(parseInt(R, 10) || 3) - 1] || [])[1] || ''})`;
      case 'viaje': { const d = leerJSON(r.detalle) || {}; return (R === 'coche' ? `lleva coche (${d.plazas || '?'} plazas) a` : R === 'con' ? `va con ${d.con || '?'} a` : R === 'necesito' ? 'necesita que le lleven a' : 'va por su cuenta a') + ' ' + nombreEvento(r.ensayo); }
      case 'objetivo': return `puso el objetivo de ${R} entradas para ${nombreEvento(r.ensayo)}`;
      case 'clave': {
        const d = leerJSON(r.detalle) || {};
        if (r.ensayo && r.ensayo !== r.nombre) return `quitó la contraseña de ${r.ensayo}`;
        return d.p ? 'cambió su contraseña' : 'creó su contraseña';
      }
      case 'anular': { const [, quien, tipo] = String(r.ensayo).split('|'); return `${R === 'restaurar' ? 'restauró' : 'anuló'} un cambio de ${quien || '?'}${tipo ? ' (' + tipo + ')' : ''}`; }
      case 'equipo': {
        const a = leerJSON(r.detalle) || {}, b = previo ? (leerJSON(previo.detalle) || {}) : null;
        if (!b) return 'puso su equipo';
        const cambios = Object.keys(CAMPOS_EQ).filter(k => (a[k] || '') !== (b[k] || ''))
          .map(k => `${CAMPOS_EQ[k]}: ${b[k] ? '«' + b[k] + '»' : 'nada'} → ${a[k] ? '«' + a[k] + '»' : 'nada'}`);
        return cambios.length ? 'cambió su equipo · ' + cambios.join(' · ') : 'guardó su equipo sin cambios';
      }
      default: return `hizo «${t}»`;
    }
  }
  function seccionHistorial() {
    const filas = (S.filasHist || []).slice().sort((a, b) => a.t - b.t);
    const enHoja = new Set(filas.map(firmaResp));
    const locales = (S.localesHist || []).filter(l => !enHoja.has(firmaResp(l))).map(l => ({ ...l, local: true }));
    // Los mensajes y reacciones del chat no se apuntan aquí (solo los borrados, por si hay que deshacerlos)
    const todas = [...filas, ...locales].filter(r => !(r.tipo === 'reac' || r.tipo === 'visto' || r.tipo === 'apariencia' || r.tipo === 'fondo' || r.tipo === 'chatleido' || (r.tipo === 'chat' && r.respuesta !== 'del'))).sort((a, b) => a.t - b.t);
    const ultimoEq = {};
    const items = todas.map(r => {
      let previo = null;
      if (r.tipo === 'equipo') { previo = ultimoEq[r.nombre] || null; if (!S.anulados.has(claveFila(r))) ultimoEq[r.nombre] = r; }
      return { r, txt: describir(r, previo) };
    }).reverse();
    const filtro = S.histFiltro || '';
    const vis = items.filter(x => !filtro || x.r.nombre === filtro || (x.r.tipo === 'clave' && x.r.ensayo === filtro)).slice(0, S.histMax || 80);
    const admin = esAdmin();
    const fecha = (t) => t ? new Date(t).toLocaleString('es-ES', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '';
    const nombres = [...new Set((CFG.miembros || []).map(m => m.nombre))];
    return `<h1 class="h-title" style="margin:6px 0 4px">Historial</h1>
      <p class="hint" style="margin:0 0 12px">Todo lo que se cambia desde la app, con quién y cuándo. ${admin ? 'Como control maestro puedes anular cualquier cambio: deja de contar para todos.' : `Solo ${esc(ADMIN())} puede anular cambios.`}</p>
      <div class="chips-f">${['', ...nombres].map(n => `<button class="chip-f ${filtro === n ? 'on' : ''}" data-hfil="${esc(n)}">${n ? esc(n) : 'Todos'}</button>`).join('')}</div>
      ${vis.length ? `<div class="hist">${vis.map(({ r, txt }) => {
        const k = claveFila(r), anul = !r.local && S.anulados.has(k);
        const falsa = !r.local && ['clave', 'caja', 'anular', 'cuotacfg', 'evento', 'sesiones', 'miembro', 'cancionapp', 'rol', 'tablon'].includes(r.tipo) && !(S.validas || new Set()).has(k);
        const puede = admin && !r.local && !['clave', 'anular'].includes(r.tipo);
        return `<div class="hrow ${anul || falsa ? 'anul' : ''}" style="--mc:${colorMiembro(r.nombre)}">
          ${avatar(r.nombre, 34)}
          <div class="ht"><div><b>${esc(r.nombre)}</b> ${esc(txt)}</div>
            <small>${esc(fecha(r.t))}${r.local ? ' · ⏳ enviando a la hoja' : ''}${anul ? ' · anulado por ' + esc(ADMIN()) : ''}${falsa ? ' · ⚠️ no válido: sin permiso o contraseña incorrecta, no cuenta' : ''}</small></div>
          ${puede ? `<button class="mini" data-anular="${esc(k)}" data-rest="${anul ? '1' : ''}" title="${anul ? 'Restaurar' : 'Anular'}">${anul ? '↺' : '✕'}</button>` : ''}
        </div>`; }).join('')}</div>
        ${items.length > vis.length && !filtro ? `<button class="btn sec" data-act="hist-mas" style="margin-top:10px">Ver más</button>` : ''}`
      : '<p class="empty-state">Todavía no hay cambios.</p>'}`;
  }
  function alertasSeguridad() {
    const out = [];
    const val = S.validas || new Set();
    (S.filasHist || []).forEach(r => {
      if (['clave', 'caja', 'anular', 'cuotacfg', 'evento', 'sesiones', 'miembro', 'cancionapp', 'rol', 'tablon'].includes(r.tipo) && !val.has(claveFila(r)))
        out.push({ t: r.t, k: claveFila(r), txt: `⚠️ Cambio rechazado: «${r.nombre}» intentó ${r.tipo === 'clave' ? 'tocar una contraseña' : r.tipo === 'caja' ? 'tocar la caja' : r.tipo === 'tablon' ? 'tocar el tablón' : r.tipo === 'rol' ? 'dar permisos' : r.tipo === 'evento' ? 'tocar el calendario' : r.tipo === 'miembro' ? 'cambiar los miembros de la banda' : r.tipo === 'cancionapp' ? 'cambiar las canciones' : r.tipo === 'anular' ? 'anular un cambio' : 'usar el control maestro'} sin permiso` });
      if (r.tipo === 'alerta' && r.respuesta === 'fallos')
        out.push({ t: r.t, k: claveFila(r), txt: `🔐 ${r.detalle} contraseñas mal seguidas para entrar como ${r.ensayo}${r.nombre && r.nombre !== '(sin perfil)' && r.nombre !== r.ensayo ? ' (desde el móvil de ' + r.nombre + ')' : ''}` });
    });
    return out.sort((a, b) => b.t - a.t);
  }
  async function cerrarSesionTodos() {
    if (!confirm('¿Cerrar la sesión de todos? Tendrán que volver a poner su contraseña al abrir la app.')) return;
    try {
      const f = await firmaMaestra();
      const desde = Date.now();
      setSesion(ADMIN(), f.av, true);
      await enviarRespuesta({ tipo: 'sesiones', ensayo: 'todos', respuesta: 'cerrar', detalle: JSON.stringify({ desde, ...f }) });
      toast('Sesiones cerradas. Al abrir la app les pedirá la contraseña');
    } catch (e) { if (e.message !== 'cancelado') toast(e.message); }
    renderPanel(); render();
  }
  async function descargarCopia(tipo) {
    const fecha = isoDay(new Date());
    try {
      if (tipo === 'caja') {
        const filas = [['Fecha', 'Concepto', 'Quién', 'Importe (€)']].concat((S.caja || []).map(c => [c.fecha, c.concepto, c.quien, String(c.importe).replace('.', ',')]));
        const csv = '\ufeff' + filas.map(f => f.map(x => `"${String(x ?? '').replace(/"/g, '""')}"`).join(';')).join('\r\n');
        await compartirArchivo(new Blob([csv], { type: 'text/csv' }), `Resakon-caja-${fecha}.csv`, 'Caja de Resakon');
      } else {
        const raw = { ...(S.raw || {}) };
        raw.respuestas = (raw.respuestas || []).filter(r => norm(r.tipo) !== 'clave');      // sin contraseñas
        const copia = { app: 'Resakon', fecha: new Date().toISOString(), version: S.miBuild || null, hojas: raw,
          calculado: { caja: S.caja, compras: S.compras, cuotas: S.cuotaCfg, prestamos: S.prestamos, contactos: S.contactos, redes: S.posts, propuestas: S.propuestas, eventos: S.data.eventos } };
        await compartirArchivo(new Blob([JSON.stringify(copia, null, 1)], { type: 'application/json' }), `Resakon-copia-${fecha}.json`, 'Copia de seguridad de Resakon');
      }
      toast('Copia lista');
    } catch (e) { if (!/abort|cancel/i.test(e.message)) toast('No se pudo: ' + e.message); }
  }
  function seccionMaestro() {
    if (!esAdmin()) return '<p class="empty-state">Solo para ' + esc(ADMIN()) + '.</p>';
    const ms = CFG.miembros || [];
    const cl = S.claves || {};
    const ult = {};
    (S.filasHist || []).forEach(r => { if (!ult[r.nombre] || r.t > ult[r.nombre]) ult[r.nombre] = r.t; });
    const anul = (S.anulados || new Set()).size;
    const ed = S.mbEdit && ms.find(m => m.nombre === S.mbEdit);
    const form = S.mbEdit !== undefined && S.mbEdit !== null;
    return `<h1 class="h-title" style="margin:6px 0 4px">Control maestro</h1>
      <button class="row prep-link" data-sec="permisos"><div class="rt">🔑 Permisos de los miembros<small>${Object.keys(S.roles || {}).length ? Object.keys(S.roles).map(n => esc(apodoDe(n))).join(', ') + ' con permisos' : 'Elige quién puede gestionar el calendario, las canciones, la caja o el tablón'}</small></div><span>›</span></button>
      <div class="section-label"><span>Miembros de la banda</span><small>${ms.length}</small></div>
      ${ms.map(m => `<div class="row">${avatar(m.nombre, 36)}
        <div class="rt">${esc(m.nombre)}${m.apodo ? ` <small style="display:inline">(${esc(m.apodo)})</small>` : ''}<small>${esc(m.rol || '')}${m.inst ? ' · ' + esc((INSTR.find(i => i.id === m.inst) || {}).label || m.inst) : ''}</small></div>
        <button class="btn sec mb-b" data-mbedit="${esc(m.nombre)}" aria-label="Editar ${esc(m.nombre)}">✏️</button>
        ${m.nombre !== ADMIN() ? `<button class="btn sec mb-b" data-mbdel="${esc(m.nombre)}" aria-label="Quitar ${esc(m.nombre)}">🗑</button>` : ''}
      </div>`).join('')}
      ${form ? `<div class="card mb-form">
        <b>${ed ? 'Editar a ' + esc(ed.nombre) : 'Nuevo miembro'}</b>
        <label>Nombre${ed ? ' (no se puede cambiar)' : ''}<input class="inp" id="mb-nombre" maxlength="30" value="${esc(ed ? ed.nombre : '')}" ${ed ? 'disabled' : ''} placeholder="Como aparecerá en la app"></label>
        <label>Apodo (opcional)<input class="inp" id="mb-apodo" maxlength="30" value="${esc(ed && ed.apodo || '')}"></label>
        <label>Instrumento<select class="inp" id="mb-inst">${INSTR.map(i => `<option value="${i.id}" ${ed && ed.inst === i.id ? 'selected' : ''}>${esc(i.label)}</option>`).join('')}</select></label>
        <label>Papel en la banda<input class="inp" id="mb-rol" maxlength="40" value="${esc(ed && ed.rol || '')}" placeholder="Ej.: Guitarra rítmica, Coros…"></label>
        <div class="btns2"><button class="btn sec" data-act="mb-cancelar">Cancelar</button><button class="btn" data-act="mb-guardar">${ed ? 'Guardar cambios' : 'Añadir a la banda'}</button></div>
      </div>` : '<button class="btn" data-act="mb-nuevo" style="margin-top:6px">➕ Añadir miembro</button>'}
      <p class="hint">Al añadir a alguien, la primera vez que entre en la app elegirá su nombre y creará su contraseña. Si quitas a alguien, deja de salir en la app, pero lo que hizo (asistencias, votos, caja…) se queda guardado. Se pide tu contraseña maestra.</p>
      <div class="section-label"><span>Contraseñas</span></div>
      ${ms.map(m => { const c = cl[m.nombre]; const tiene = c && c.v; return `<div class="row">
        ${avatar(m.nombre, 36)}
        <div class="rt">${esc(m.apodo || m.nombre)}<small>${tiene ? '🔒 Tiene contraseña' : '⚠️ Aún sin contraseña'}${ult[m.nombre] ? ' · último cambio ' + esc(new Date(ult[m.nombre]).toLocaleDateString('es-ES', { day: 'numeric', month: 'short' })) : ''}</small></div>
        ${tiene && m.nombre !== ADMIN() ? `<button class="btn sec" style="width:auto;padding:8px 12px" data-quitarclave="${esc(m.nombre)}">Quitar</button>` : ''}
      </div>`; }).join('')}
      <p class="hint">«Quitar» sirve cuando alguien olvida la suya: al abrir la app tendrá que crear una nueva. Para hacerlo se pide tu contraseña, que es la maestra.</p>
      <div class="section-label"><span>Historial</span></div>
      <button class="row" data-sec="historial" style="width:100%;text-align:left"><div class="rt">Ver todo lo que ha hecho cada uno<small>${(S.filasHist || []).length} cambios guardados${anul ? ' · ' + anul + ' anulados' : ''}</small></div><span>›</span></button>
      <div class="section-label"><span>Avisos de seguridad</span></div>
      ${(() => { const al = alertasSeguridad(); return al.length ? `<div class="hist">${al.slice(0, 15).map(a => `<div class="hrow" style="--mc:#d93025"><div class="ht"><div>${esc(a.txt)}</div><small>${esc(new Date(a.t).toLocaleString('es-ES', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }))}</small></div></div>`).join('')}</div>` : '<div class="aviso ok">✓ Todo tranquilo: ningún intento raro.</div>'; })()}
      <p class="hint">Aquí salen los intentos de cambiar cosas sin permiso y las contraseñas mal puestas 5 veces o más. También te llega una notificación al móvil.</p>
      <div class="section-label"><span>Sesiones</span></div>
      <div class="row" style="display:block"><div class="rt">Cerrar sesión de todos<small>Todos (menos tú) tendrán que volver a poner su contraseña. Úsalo si alguien ha perdido el móvil o crees que alguien ha entrado en un perfil que no es el suyo. Además, cada 30 días la app pide la contraseña otra vez.</small></div>
        <button class="btn sec" style="margin-top:10px" data-act="cerrar-todos">Cerrar sesión de todos</button></div>
      <div class="section-label"><span>Copia de seguridad</span></div>
      <div class="btns2"><button class="btn sec" data-act="copia-json">Todo (archivo)</button><button class="btn sec" data-act="copia-caja">Caja (Excel)</button></div>
      <p class="hint">Guarda una copia de vez en cuando (por ejemplo, una vez al mes) en tu ordenador. No incluye contraseñas.</p>
      <div class="section-label"><span>Tu contraseña</span></div>
      <button class="btn sec" data-act="cambiar-clave">Cambiar mi contraseña maestra</button>
      <p class="hint">Todo lo que hace la banda queda en la hoja de Google, así que desde la hoja también puedes revisarlo. No edites a mano la pestaña de respuestas.</p>`;
  }

  const ESTADOS = {
    si:    { label: 'Voy',        chip: 'ok',   icon: '✓' },
    tarde: { label: 'Llego tarde', chip: 'warn', icon: '⏱' },
    nose:  { label: 'No lo sé',   chip: 'nose', icon: '🤔' },
    no:    { label: 'No puedo',   chip: 'bad',  icon: '✕' }
  };
  const resumenAsis = (e) => {
    const r = (S.asis || {})[claveEv(e)] || {};
    const total = (CFG.miembros || []).length;
    const van = (CFG.miembros || []).filter(m => r[m.nombre] && r[m.nombre].respuesta !== 'no').length;
    return { van, total, respondido: Object.keys(r).length };
  };

  /* ---------- Fotos de perfil ---------- */
  const COLORES_AV = ['#1f4fff', '#0f9d58', '#f29900', '#d93025', '#8e24aa', '#00897b', '#5d4037'];
  const ICONOS_AV = ['🎸', '🎤', '🥁', '🎹', '🎵', '🤘', '🔥', '⚡', '🦝', '🎧', '🐺', '🦊', '💀', '🌙', '⭐', '🍺',
    '🎷', '🎺', '🎻', '🪕', '🪘', '🎼', '🎶', '📻', '🦅', '🐉', '🦁', '🐯', '🐸', '🐙', '🦄', '🐼',
    '👽', '🤖', '👻', '🎃', '😎', '🥷', '🧛', '🧙', '🌵', '🌊', '🌈', '☄️', '🌋', '❄️', '🌹', '🍄',
    '🍕', '🍩', '🌮', '☕', '🕶️', '👑', '💎', '🧨', '🎲', '🛹', '🏍️', '🚀', '🎯', '🏆', '🖤', '💙',
    '🪗', '🎙️', '💿', '📀', '🔊', '🎚️', '🎛️', '🪩', '🦇', '🦈', '🐝', '🦉', '🐧', '🦖', '🐢', '🐲',
    '🦋', '🐞', '🌻', '🌴', '🍀', '🌙', '🌞', '⚡', '🍔', '🍟', '🍉', '🍓', '🧃', '🧉', '🎮', '🕹️',
    '👾', '🛸', '🧠', '👀', '🤠', '🥸', '🤡', '😈', '🫠', '🧸', '🎨', '📸', '⚽', '🏀', '🛼', '❤️‍🔥'].filter((x, i, a) => a.indexOf(x) === i);
  const COLORES_MIEMBRO = ['#1f4fff', '#00a8ff', '#0f9d58', '#7cb342', '#f29900', '#ff6a3d', '#d93025', '#e91e8c', '#8e24aa', '#5e35b1', '#00897b', '#5d4037'];
  function colorMiembro(nombre) {
    const c = (S.coloresMiembro || {})[nombre];
    if (c) return c;
    const ms = CFG.miembros || [], i = Math.max(0, ms.findIndex(m => m.nombre === nombre));
    return COLORES_AV[i % COLORES_AV.length];
  }
  function avatar(nombre, tam = 36) {
    const ms = CFG.miembros || [];
    const i = Math.max(0, ms.findIndex(m => m.nombre === nombre));
    const m = ms[i] || { nombre };
    const f = String((S.fotos || {})[nombre] || '');
    const st = `width:${tam}px;height:${tam}px;font-size:${Math.round(tam * 0.42)}px`;
    if (/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(f)) return `<img class="av" style="${st}" src="${f}" alt="" decoding="async">`;
    if (f.startsWith('icono:')) {
      const [, ico, col] = f.split(':');
      const color = (S.coloresMiembro || {})[nombre] || (COLORES_AV.includes(col) ? col : COLORES_AV[i % COLORES_AV.length]);
      return `<span class="av" style="${st};background:${color};font-size:${Math.round(tam * 0.55)}px">${esc(ICONOS_AV.includes(ico) ? ico : '🎵')}</span>`;
    }
    const ini = (m.apodo || m.nombre || '?').slice(0, 1).toUpperCase();
    return `<span class="av" style="${st};background:${colorMiembro(nombre)}">${esc(ini)}</span>`;
  }

  // Recorta al centro, reduce a 128 px y comprime (para que quepa en una celda de la hoja)
  function hacerAvatar(file) {
    return new Promise((ok, ko) => {
      const fr = new FileReader(); fr.onerror = ko;
      fr.onload = () => {
        const img = new Image(); img.onerror = ko;
        img.onload = () => {
          const lado = Math.min(img.width, img.height), T = 128;
          const c = document.createElement('canvas'); c.width = c.height = T;
          c.getContext('2d').drawImage(img, (img.width - lado) / 2, (img.height - lado) / 2, lado, lado, 0, 0, T, T);
          let q = 0.8, url = c.toDataURL('image/jpeg', q);
          while (url.length > 14000 && q > 0.3) { q -= 0.1; url = c.toDataURL('image/jpeg', q); }
          ok(url);
        };
        img.src = fr.result;
      };
      fr.readAsDataURL(file);
    });
  }

  function bloqueFotoPerfil() {
    if (!respuestasOK() || !S.perfil.nombre) return '';
    return `<div class="section-label"><span>Tu foto de perfil</span></div>
      <div class="row"><div style="display:flex;align-items:center;gap:14px">${avatar(S.perfil.nombre, 64)}
        <div class="rt">La verá el resto de la banda<small>Una foto de la galería o un icono</small></div></div></div>
      <div class="btns2"><button class="btn sec" data-act="av-foto">Elegir foto</button><button class="btn sec" data-act="av-iconos">${S.verIconos ? 'Ocultar iconos' : 'Elegir icono'}</button></div>
      ${S.verIconos ? `<div class="av-grid">${ICONOS_AV.map(ic => `<button data-avico="${ic}">${ic}</button>`).join('')}</div>
        <div class="av-colores">${COLORES_AV.map(c => `<button data-avcol="${c}" style="background:${c}" class="${S.colorIcono === c ? 'on' : ''}" aria-label="Color"></button>`).join('')}</div>` : ''}
      ${(S.fotos || {})[S.perfil.nombre] ? '<button class="lnk" data-act="av-quitar" style="margin-top:8px">Quitar mi foto</button>' : ''}
      <p class="hint">Ojo: la foto se guarda en la hoja de la banda, que es pública para quien tenga el enlace. Si prefieres no poner tu cara, usa un icono.</p>`;
  }

  async function guardarFoto(valor, msg) {
    if (S.guardando) return;
    S.guardando = true; toast('Guardando…');
    try { await enviarRespuesta({ tipo: 'foto', detalle: valor }); toast(msg); }
    catch (err) { toast('No se pudo guardar: ' + err.message); }
    finally { S.guardando = false; render(); }
  }

  // Guardar (o cambiar) solo el comentario, manteniendo la respuesta que ya tenías
  function guardarNotaAsis() {
    const e = S.detalle && evento(S.detalle.id); if (!e || S.guardando) return;
    const mia = ((S.asis || {})[claveEv(e)] || {})[S.perfil.nombre];
    const nota = (document.getElementById('rsvp-nota')?.value || '').trim();
    if (!mia) { toast('Primero elige Voy, Llego tarde o No puedo'); document.querySelector('.rsvp')?.classList.add('avisa'); setTimeout(() => document.querySelector('.rsvp')?.classList.remove('avisa'), 900); return; }
    S.guardando = true; toast('Guardando comentario…');
    enviarRespuesta({ tipo: 'asistencia', ensayo: claveEv(e), respuesta: mia.respuesta, detalle: nota })
      .then(() => { S.rsvpBorrador = null; toast(nota ? '💬 Comentario guardado' : 'Comentario quitado'); })
      .catch(err => toast('No se pudo enviar: ' + err.message))
      .finally(() => { S.guardando = false; render(); });
  }
  document.addEventListener('input', (e) => {
    if (e.target.id !== 'rsvp-nota') return;
    const ev = S.detalle && evento(S.detalle.id); if (!ev) return;
    S.rsvpBorrador = { ev: claveEv(ev), txt: e.target.value };       // que no se borre si la pantalla se actualiza
    const b = document.getElementById('rsvp-nota-b'); if (b) b.hidden = e.target.value.trim() === (e.target.dataset.guardado || '').trim();
  });
  document.addEventListener('keydown', (e) => { if (e.target.id === 'rsvp-nota' && e.key === 'Enter') { e.preventDefault(); guardarNotaAsis(); } });

  function bloqueAsistencia(e) {
    if (!respuestasOK()) return '';
    const r = (S.asis || {})[claveEv(e)] || {};
    const mia = r[S.perfil.nombre];
    const pasado = e.fecha < isoDay(new Date());
    const { van, total } = resumenAsis(e);
    const filas = (CFG.miembros || []).map(m => {
      const x = r[m.nombre]; const st = x && ESTADOS[x.respuesta];
      return `<div class="att"><span class="att-p">${avatar(m.nombre)}<span><b>${esc(m.apodo || m.nombre)}</b><small>${esc(m.rol || '')}</small></span></span>
        <span class="att-r">${st ? `<span class="chip ${st.chip}">${st.icon} ${st.label}</span>` : '<span class="chip">Sin responder</span>'}
        ${x && x.detalle ? `<small>${esc(x.detalle)}</small>` : ''}</span></div>`;
    }).join('');
    return `
      ${!pasado && S.perfil.nombre ? `<div class="section-label"><span>¿Vienes, ${esc(apodoDe(S.perfil.nombre))}?</span></div>
      <div class="rsvp">${Object.entries(ESTADOS).map(([k, v]) => `<button class="${mia && mia.respuesta === k ? 'on ' + v.chip : ''}" data-rsvp="${k}">${v.icon} ${v.label}</button>`).join('')}</div>
      <div class="rsvp-nota">
        <input id="rsvp-nota" class="inp" maxlength="200" enterkeyhint="send" placeholder="Comentario opcional (p. ej. llego a las 19:00)" value="${esc(S.rsvpBorrador && S.rsvpBorrador.ev === claveEv(e) ? S.rsvpBorrador.txt : (mia ? mia.detalle : ''))}" data-guardado="${esc(mia ? mia.detalle : '')}">
        <button class="btn" data-act="rsvp-nota" id="rsvp-nota-b" ${S.rsvpBorrador && S.rsvpBorrador.ev === claveEv(e) && S.rsvpBorrador.txt !== (mia ? mia.detalle : '') ? '' : 'hidden'}>Guardar</button>
      </div>
      <small class="hint" id="rsvp-nota-h">${mia ? (mia.detalle ? '💬 Tu comentario está guardado. Cámbialo y pulsa «Guardar».' : 'Escribe y pulsa «Guardar» (o Intro).') : 'Primero elige Voy, Llego tarde o No puedo; el comentario se guarda con tu respuesta.'}</small>` : ''}
      <div class="section-label"><span>Asistencia</span><small>${van} de ${total} confirmados</small></div>
      <div class="att-list">${filas}</div>`;
  }

  const CAMPOS_EQUIPO = [
    ['instrumento', 'Instrumento', 'Ej.: Fender Precision, 4 cuerdas'],
    ['ampli', 'Amplificador', 'Ej.: Ampeg BA-115'],
    ['efectos', 'Pedales y efectos', 'Ej.: compresor → EQ'],
    ['otros', 'Otros (cables, afinador, baquetas, micro…)', ''],
    ['falta', 'Me falta o necesito', 'Ej.: un cable jack largo']
  ];

  function vistaEquipo() {
    const yo = S.perfil.nombre;
    const tarjetas = (CFG.miembros || []).map(m => {
      const eq = (S.equipo || {})[m.nombre];
      const filas = eq ? CAMPOS_EQUIPO.filter(([k]) => eq[k]).map(([k, l]) => `<div class="eq-row ${k === 'falta' ? 'falta' : ''}"><small>${esc(l.split(' (')[0])}</small><span>${esc(eq[k])}</span></div>`).join('') : '';
      return `<div class="eq-card ${m.nombre === yo ? 'mine' : ''}">
        <div class="eq-head"><span class="att-p">${avatar(m.nombre, 40)}<b>${esc(m.apodo || m.nombre)}</b></span><small>${esc(m.rol || '')}</small></div>
        ${filas || '<p class="hint" style="margin:6px 0 0">Todavía no ha puesto su equipo.</p>'}
      </div>`;
    }).join('');
    const faltan = (CFG.miembros || []).map(m => (S.equipo || {})[m.nombre]).filter(eq => eq && eq.falta);
    return `
      <header class="top"><h1 class="h-title">Equipo</h1>${respuestasOK() && yo ? '<button class="btn add" data-act="editar-equipo">Editar el mío</button>' : ''}</header>
      ${faltan.length ? `<div class="notes" style="margin-bottom:14px"><b>Falta o se necesita:</b>\n${(CFG.miembros || []).filter(m => (S.equipo || {})[m.nombre]?.falta).map(m => `· ${esc(m.apodo || m.nombre)}: ${esc(S.equipo[m.nombre].falta)}`).join('\n')}</div>` : ''}
      ${!respuestasOK() ? '<p class="hint" style="margin-top:0">Para que cada uno pueda poner su equipo falta conectar el formulario de la banda (ver LEEME).</p>' : ''}
      <div class="eq-list">${tarjetas}</div>`;
  }

  function formularioEquipo() {
    const eq = (S.equipo || {})[S.perfil.nombre] || {};
    return `<div class="panel-inner">
      <button class="back" data-act="close">${svg('back')} Cancelar</button>
      <div class="detail-head"><div class="num">${esc(apodoDe(S.perfil.nombre))}</div><h1>Mi equipo</h1></div>
      <form class="form" onsubmit="return false">
        ${CAMPOS_EQUIPO.map(([k, l, ph]) => `<label>${esc(l)}<textarea id="eq-${k}" rows="2" placeholder="${esc(ph)}">${esc(eq[k] || '')}</textarea></label>`).join('')}
        <button class="btn" data-act="guardar-equipo">${S.guardando ? 'Guardando…' : 'Guardar'}</button>
      </form>
      <p class="hint">Lo verá toda la banda en la pestaña Equipo (a los demás les llega en unos minutos).</p>
    </div>`;
  }

  /* ================= EXTRAS: avisos, caja, galería, ficha, votaciones, progreso ================= */
  function parseImporte(v) {
    let s = String(v ?? '').replace(/[€\s ]/g, '');
    if (!s) return 0;
    if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');
    const n = parseFloat(s);
    return isNaN(n) ? 0 : n;
  }
  const euros = (n) => n.toLocaleString('es-ES', { style: 'currency', currency: 'EUR' });

  function procesarExtras() {
    const raw = S.raw || {};
    const hoy = isoDay(new Date());
    {
      // Avisos de la hoja + los que se ponen, cambian o borran desde la app (firmados)
      const mapa = new Map(), vistos = {};
      (raw.avisos || []).map(a => ({
        fecha: parseFecha(a.fecha), texto: String(a.texto || a.aviso || '').trim(),
        fijado: /^(s|x|1|true)/.test(norm(a.fijado)), hasta: parseFecha(a.hasta)
      })).filter(a => a.texto).forEach(a => {
        const base = 'h:' + sha256([a.fecha, a.texto].join('|')).slice(0, 10);
        vistos[base] = (vistos[base] || 0) + 1;
        const id = vistos[base] > 1 ? base + '-' + vistos[base] : base;
        mapa.set(id, { ...a, id });
      });
      (S.tablonOps || []).forEach(o => {
        if (o.op === 'del') { mapa.delete(o.id); return; }
        if (o.op === 'edit' && !mapa.has(o.id)) return;      // ya no existe (borrado aquí o en la hoja)
        const a = o.av, texto = String(a.texto || '').trim().slice(0, 500);
        if (texto) mapa.set(o.id, { id: o.id, texto, fijado: !!a.fijado, fecha: parseFecha(a.fecha) || isoDay(new Date(o.t)), hasta: parseFecha(a.hasta) || '', quien: o.op === 'edit' && mapa.has(o.id) ? mapa.get(o.id).quien : o.quien, por: o.quien, t: o.t });
      });
      const orden = (a, b) => (b.fijado - a.fijado) || (b.fecha || '').localeCompare(a.fecha || '') || (b.t || 0) - (a.t || 0);
      const todos = [...mapa.values()].sort(orden);
      S.avisos = todos.filter(a => !a.hasta || a.hasta >= hoy);
      S.avisosCad = todos.filter(a => a.hasta && a.hasta < hoy);
    }
    {
      // Movimientos de la hoja + los que Samuel apunta, cambia o borra desde la app (firmados con su contraseña maestra)
      const mapa = new Map(), vistos = {};
      (raw.caja || []).map(c => ({
        fecha: parseFecha(c.fecha), concepto: String(c.concepto || '').trim(),
        quien: String(c.quien || c.persona || '').trim(), importe: parseImporte(c.importe)
      })).filter(c => c.concepto || c.importe).forEach(c => {
        const base = 'h:' + sha256([c.fecha, c.concepto, c.quien, c.importe].join('|')).slice(0, 10);
        vistos[base] = (vistos[base] || 0) + 1;
        const id = vistos[base] > 1 ? base + '-' + vistos[base] : base;
        mapa.set(id, { ...c, id, origen: 'hoja' });
      });
      (S.cajaOps || []).forEach(o => {
        if (o.op === 'del') { mapa.delete(o.id); return; }
        const m = o.m;
        mapa.set(o.id, { id: o.id, origen: 'app', fecha: parseFecha(m.fecha) || m.fecha || '', concepto: String(m.concepto || '').trim(), quien: String(m.quien || '').trim(), importe: Number(m.importe) || 0 });
      });
      S.caja = [...mapa.values()].sort((a, b) => (b.fecha || '').localeCompare(a.fecha || ''));
    }
    S.galeria = (raw.galeria || []).map(g => ({
      fecha: parseFecha(g.fecha), titulo: String(g.titulo || '').trim(), tipo: norm(g.tipo) || 'foto', url: safeUrl(g.enlace || g.url)
    })).filter(g => g.url).sort((a, b) => (b.fecha || '').localeCompare(a.fecha || ''));
    S.ficha = {};
    (raw.ficha || []).forEach(f => { const k = norm(f.campo).replace(/\s+/g, '_'); const v = String(f.valor || '').trim(); if (k && v) S.ficha[k] = v; });
    S.propuestas = (raw.propuestas || []).map(p => ({
      id: slug(p.titulo), titulo: String(p.titulo || '').trim(), artista: String(p.artista || '').trim(),
      url: safeUrl(p.enlace), por: String(p.propuesto_por || p.propuesta_por || p.quien || '').trim(),
      cerrada: /^(c|n)/.test(norm(p.estado))
    })).filter(p => p.titulo).concat(S.propuestasApp || []);
  }

  /* ---------- Duración del set ---------- */
  function durSeg(s) {
    const m = String(s || '').trim().match(/^(\d+)(?::(\d{1,2}))?(?::(\d{2}))?$/);
    if (!m) return 0;
    if (m[3] != null) return (+m[1]) * 3600 + (+m[2]) * 60 + (+m[3]);   // h:mm:ss (Sheets a veces lo pone así)
    return m[2] != null ? (+m[1]) * 60 + (+m[2]) : (+m[1]) * 60;
  }
  const fmtDur = (seg) => { seg = Math.round(seg); const h = Math.floor(seg / 3600), mi = Math.floor((seg % 3600) / 60), s = seg % 60; return h ? `${h} h ${pad(mi)} min` : `${mi}:${pad(s)}`; };
  function duracionSet(ids) {
    const canc = ids.map(cancion).filter(Boolean);
    const sinDur = canc.filter(c => !durSeg(c.duracion));
    const musica = canc.reduce((t, c) => t + durSeg(c.duracion), 0);
    const pausa = (CFG.pausaEntreCanciones ?? 30) * Math.max(0, canc.length - 1);
    return { n: canc.length, musica, pausa, total: musica + pausa, sinDur };
  }
  function bloqueDuracion(e) {
    const ids = e.canciones.length ? e.canciones : S.data.canciones.map(c => c.id);
    const d = duracionSet(ids);
    let disp = e.minutos ? e.minutos * 60 : 0;
    if (!disp && e.inicio && e.fin) disp = (toDate(e.fecha, e.fin) - toDate(e.fecha, e.inicio)) / 1000;
    const pct = disp ? Math.min(100, d.total / disp * 100) : 0;
    const sobra = disp - d.total;
    return `<div class="section-label"><span>Duración del set</span><small>${d.n} canciones</small></div>
      <div class="dur">
        <div class="dur-top"><b>${d.musica ? fmtDur(d.total) : '—'}</b><span>${disp ? 'de ' + fmtDur(disp) + ' disponibles' : 'pon «minutos» en la hoja para comparar'}</span></div>
        ${disp && d.musica ? `<div class="bar"><i class="${sobra < 0 ? 'over' : ''}" style="width:${pct}%"></i></div>
          <div class="dur-msg ${sobra < 0 ? 'over' : ''}">${sobra < 0 ? `Os pasáis ${fmtDur(-sobra)}: quitad alguna canción` : `Os sobran ${fmtDur(sobra)}`}</div>` : ''}
        <small>Música ${fmtDur(d.musica)} + ${fmtDur(d.pausa)} entre canciones (${CFG.pausaEntreCanciones ?? 30} s cada cambio)</small>
        ${d.sinDur.length ? `<small class="warn-t">Falta la duración de: ${d.sinDur.map(c => esc(c.titulo)).join(', ')}</small>` : ''}
      </div>`;
  }

  /* ---------- Checklist del bolo (personal, se guarda en el móvil) ---------- */
  const BASE_CHECK = {
    voz: ['Micro propio (si llevas)', 'Agua', 'Letras / chuleta'],
    guitarra: ['Cable jack (y uno de repuesto)', 'Afinador', 'Púas', 'Pilas 9V / alimentador de pedales', 'Cuerdas de repuesto', 'Correa'],
    bajo: ['Cable jack (y uno de repuesto)', 'Afinador', 'Púas', 'Pilas 9V / alimentador de pedales', 'Correa'],
    bateria: ['Baquetas (y de repuesto)', 'Llave de afinar', 'Pedal de bombo'],
    teclado: ['Alimentador', 'Cable jack o DI', 'Pedal de sustain', 'Soporte']
  };
  function itemsChecklist() {
    const eq = (S.equipo || {})[S.perfil.nombre] || {};
    const trozos = (s) => String(s || '').replace(/\([^)]*\)/g, '').split(/[,\n;→+]+/).map(x => x.trim()).filter(x => x.length > 1);
    const lista = [...trozos(eq.instrumento), ...trozos(eq.efectos), ...trozos(eq.otros), ...(BASE_CHECK[S.perfil.inst] || []),
      ...store.get('checkExtra', [])];
    const vistos = new Set();
    return lista.filter(x => { const k = norm(x); if (vistos.has(k)) return false; vistos.add(k); return true; });
  }
  function bloqueChecklist(e) {
    if (!S.perfil.nombre || e.fecha < isoDay(new Date())) return '';
    const marcados = store.get('check:' + claveEv(e), []);
    const items = itemsChecklist();
    const hechos = items.filter(i => marcados.includes(i)).length;
    return `<div class="section-label"><span>Mi checklist</span><small>${hechos}/${items.length}</small></div>
      <div class="checks">${items.map(i => `<label class="chk"><input type="checkbox" data-check="${esc(i)}" ${marcados.includes(i) ? 'checked' : ''}><span>${esc(i)}</span></label>`).join('')}</div>
      <div class="two" style="margin-top:8px"><input id="check-nuevo" class="inp" placeholder="Añadir algo a mi lista"><button class="btn sec" data-act="check-add">Añadir</button></div>`;
  }

  /* ---------- «Me la sé» ---------- */
  const PROG = {
    sabe:    { label: 'Me la sé',   chip: 'ok',   icon: '●' },
    proceso: { label: 'En proceso', chip: 'warn', icon: '◐' },
    cuesta:  { label: 'Me cuesta',  chip: 'bad',  icon: '○' }
  };
  function bloqueProgreso(c) {
    if (!respuestasOK() || !S.perfil.nombre) return '';
    const r = (S.progreso || {})[c.id] || {};
    const mio = r[S.perfil.nombre];
    return `<div class="section-label"><span>¿Cómo la llevas?</span></div>
      <div class="rsvp">${Object.entries(PROG).map(([k, v]) => `<button class="${mio && mio.respuesta === k ? 'on ' + v.chip : ''}" data-prog="${k}">${v.label}</button>`).join('')}</div>
      <div class="mini-team">${(CFG.miembros || []).map(m => { const x = r[m.nombre]; const st = x && PROG[x.respuesta];
        return `<span class="chip ${st ? st.chip : ''}">${esc(m.apodo || m.nombre)}${st ? ' · ' + st.label : ''}</span>`; }).join('')}</div>`;
  }
  function seccionProgreso() {
    const ms = CFG.miembros || [];
    const filas = S.data.canciones.map(c => {
      const r = (S.progreso || {})[c.id] || {};
      const saben = ms.filter(m => r[m.nombre] && r[m.nombre].respuesta === 'sabe').length;
      return `<tr><th><button class="lnk" data-song="${esc(c.id)}">${c.pos}. ${esc(c.titulo)}</button><small>${saben}/${ms.length} se la saben</small></th>
        ${ms.map(m => { const x = r[m.nombre]; const st = x && PROG[x.respuesta]; return `<td><span class="dot ${st ? st.chip : ''}" title="${esc(st ? st.label : 'Sin responder')}"></span></td>`; }).join('')}</tr>`;
    }).join('');
    const cuestan = S.data.canciones.map(c => ({ c, n: ms.filter(m => ((S.progreso || {})[c.id] || {})[m.nombre]?.respuesta === 'cuesta').length }))
      .filter(x => x.n).sort((a, b) => b.n - a.n).slice(0, 5);
    return `<h1 class="h-title" style="margin:6px 0 4px">Me la sé</h1>
      <p class="hint" style="margin-top:0">Cada uno lo marca dentro de cada canción. Toca una canción para abrirla.</p>
      ${cuestan.length ? `<div class="notes" style="margin:12px 0"><b>Lo que más cuesta:</b>\n${cuestan.map(x => `· ${esc(x.c.titulo)} (${x.n})`).join('\n')}</div>` : ''}
      <div class="legend" style="margin:10px 0"><span class="l ok">Me la sé</span><span class="l warn">En proceso</span><span class="l bad">Me cuesta</span></div>
      <div class="tabla-wrap"><table class="tabla"><thead><tr><th></th>${ms.map(m => `<td>${avatar(m.nombre, 26)}<br>${esc((m.apodo || m.nombre).slice(0, 3))}</td>`).join('')}</tr></thead><tbody>${filas}</tbody></table></div>`;
  }

  /* ---------- Votaciones ---------- */
  function seccionVotos() {
    const ms = CFG.miembros || [];
    const tarjeta = (p) => {
      const v = (S.votos || {})[p.id] || {};
      const si = ms.filter(m => v[m.nombre]?.respuesta === 'si'), no = ms.filter(m => v[m.nombre]?.respuesta === 'no');
      const mio = v[S.perfil.nombre];
      return `<div class="eq-card">
        <div class="eq-head"><b>${esc(p.titulo)}</b><small>${esc(p.artista)}</small></div>
        ${p.por ? `<p class="hint" style="margin:0 0 8px">Propuesta de ${esc(p.por)}</p>` : ''}
        ${p.url ? linkBtn(p.url, 'Escucharla', dominio(p.url), 'play') : linkBtn(yt(p.titulo + ' ' + p.artista), 'Escucharla', 'YouTube', 'play', true)}
        ${!p.cerrada && respuestasOK() && S.perfil.nombre ? `<div class="rsvp two-b"><button class="${mio?.respuesta === 'si' ? 'on ok' : ''}" data-voto="${esc(p.id)}" data-v="si">👍 Sí</button><button class="${mio?.respuesta === 'no' ? 'on bad' : ''}" data-voto="${esc(p.id)}" data-v="no">👎 No</button></div>` : ''}
        <div class="votos"><span class="chip ok">Sí ${si.length}</span><span class="chip bad">No ${no.length}</span><span class="votantes">${si.map(m => `<span title="${esc(m.apodo || m.nombre)}: sí" class="vt ok">${avatar(m.nombre, 24)}</span>`).join('')}${no.map(m => `<span title="${esc(m.apodo || m.nombre)}: no" class="vt bad">${avatar(m.nombre, 24)}</span>`).join('')}</span></div>
        ${p.cerrada ? `<p class="hint">Votación cerrada: ${si.length > no.length ? 'entra en el repertorio' : 'no entra'}</p>` : ''}
        ${p.app && (p.autor === S.perfil.nombre || esAdmin()) ? `<div class="btns2" style="margin-top:8px"><button class="btn sec" data-prop-cerrar="${esc(p.id)}">${p.cerrada ? 'Reabrir votación' : 'Cerrar votación'}</button><button class="btn sec" data-prop-borrar="${esc(p.id)}" style="color:#d93025">Borrar</button></div>` : ''}
      </div>`;
    };
    const abiertas = S.propuestas.filter(p => !p.cerrada), cerradas = S.propuestas.filter(p => p.cerrada);
    return `<h1 class="h-title" style="margin:6px 0 4px">Votaciones</h1>
      <p class="hint" style="margin-top:0">¿Quieres meter una canción nueva en el repertorio? Propónla y votad entre todos.</p>
      ${S.perfil.nombre && respuestasOK() ? '<button class="btn" data-act="proponer" style="margin:10px 0 4px">+ Proponer canción</button>' : ''}
      <div class="eq-list" style="margin-top:12px">${abiertas.length ? abiertas.map(tarjeta).join('') : '<p class="empty-state">No hay votaciones abiertas. Propón la primera canción con el botón de arriba.</p>'}</div>
      ${cerradas.length ? `<div class="section-label"><span>Cerradas</span></div><div class="eq-list">${cerradas.map(tarjeta).join('')}</div>` : ''}`;
  }

  /* ---------- Caja ---------- */


  /* ================= Mezclador de pistas separadas (tipo Moises) ================= */
  const STEMS = [['voz', 'Voz', '🎤'], ['guitarra', 'Guitarra', '🎸'], ['bajo', 'Bajo', '🎸'], ['bateria', 'Batería', '🥁'], ['piano', 'Piano', '🎹'], ['resto', 'Resto', '🎶']];
  const STEM_DE_INST = { voz: 'voz', guitarra: 'guitarra', bajo: 'bajo', bateria: 'bateria', teclado: 'piano' };
  const idDriveDe = (x) => { const t = String(x || '').trim(); const m = t.match(/\/d\/([\w-]{20,})/) || t.match(/[?&]id=([\w-]{20,})/); return m ? m[1] : (/^[\w-]{20,}$/.test(t) ? t : ''); };
  const urlStem = (x) => /^https?:/.test(x) && !/drive\.google\.com/.test(x) ? x : `https://drive.google.com/uc?export=download&id=${idDriveDe(x)}`;
  function pistasDe(id) {
    const m = (S.pistas || {})[id]; if (!m || !m.ids) return null;
    const out = STEMS.filter(([k]) => m.ids[k]).map(([k, n, e]) => ({ k, n, e, url: urlStem(m.ids[k]) }));
    return out.length ? out : null;
  }
  function bloquePistas(c) {
    const p = pistasDe(c.id), puede = respuestasOK() && S.perfil.nombre;
    if (!p) return puede ? `<div class="pistas-cta"><div><b>🎚️ Pistas separadas</b><small>Separa la canción en voz, guitarra, bajo, batería, piano y resto, y practica quitando tu instrumento.</small></div><button class="btn sec" data-pistas-ed="${esc(c.id)}">Añadir</button></div>` : '';
    return `<div class="pistas-cta on"><div><b>🎚️ Pistas separadas</b><small>${p.map(x => x.e + ' ' + x.n).join(' · ')}</small></div><button class="btn" data-mezcla="${esc(c.id)}">Abrir mezclador</button></div>
      ${puede ? `<p class="hint" style="margin:-4px 0 10px;text-align:right"><button class="lnk" data-pistas-ed="${esc(c.id)}">Cambiar pistas</button></p>` : ''}`;
  }
  function editorPistas(id) {
    const c = cancion(id); if (!c) return;
    const m = (S.pistas || {})[id], ids = (m && m.ids) || {};
    formModal('Pistas: ' + c.titulo, [
      { k: 'codigo', label: 'Código del cuaderno de Colab (lo más fácil)', type: 'textarea', ph: 'Pega aquí el código que empieza por RESAKON-PISTAS…' },
      ...STEMS.map(([k, n, e]) => ({ k, label: `${e} ${n}: enlace de Drive (opcional)`, ph: 'https://drive.google.com/file/d/…' }))
    ], ids, (v) => {
      let nuevos = {};
      const cod = String(v.codigo || '').trim();
      if (cod) {
        try { const j = JSON.parse(cod.replace(/^RESAKON-PISTAS\s*/i, '')); STEMS.forEach(([k]) => { if (j[k]) nuevos[k] = idDriveDe(j[k]) || j[k]; }); }
        catch { return toast('Ese código no es válido: cópialo entero desde Colab'); }
      }
      STEMS.forEach(([k]) => { if (!nuevos[k] && v[k]) nuevos[k] = idDriveDe(v[k]) || v[k]; });
      if (!Object.keys(nuevos).length) return toast('Pega el código o al menos un enlace');
      m ? enviarCol('pistas', m.id, 'edit', { cancion: id, ids: nuevos }, 'Pistas guardadas 🎚️') : enviarCol('pistas', 'pis:' + id, 'add', { cancion: id, ids: nuevos }, 'Pistas guardadas 🎚️');
    }, m && (m.autor === S.perfil.nombre || esAdmin()) ? () => enviarCol('pistas', m.id, 'del', null, 'Pistas quitadas') : null);
    const ta = document.querySelector('#gen-form textarea'); if (ta) ta.rows = 3;
  }

  const Mez = { id: null, els: [], st: {}, vel: 1, a: null, b: null, loop: false, timer: null, listos: 0 };
  function mezclaHTML(id) {
    const c = cancion(id), p = pistasDe(id) || [];
    const mio = STEM_DE_INST[S.perfil.inst];
    return `<div class="panel-inner mezcla">
      <button class="back" data-act="close">‹ Volver</button>
      <h1 class="h-title" style="margin:4px 0 2px">${esc(c ? c.titulo : '')}</h1>
      <p class="hint" style="margin:0 0 12px">${esc(c ? c.artista : '')} · Mezclador de pistas</p>
      <div class="mz-estado" id="mz-estado">Cargando pistas…</div>
      <div class="mz-transporte">
        <button class="mz-b" data-mz="atras" aria-label="Atrás 5 segundos">⟲ 5</button>
        <button class="mz-play" data-mz="play" id="mz-play" aria-label="Reproducir">▶</button>
        <button class="mz-b" data-mz="adelante" aria-label="Adelante 5 segundos">5 ⟳</button>
      </div>
      <input type="range" class="mz-pos" id="mz-pos" min="0" max="1000" value="0" aria-label="Posición">
      <div class="mz-tiempos"><span id="mz-t">0:00</span><span id="mz-d">0:00</span></div>
      <div class="mz-rapidos">
        ${mio ? `<button class="chip-f" data-mz="sin-mio">🙅 Quitar mi ${esc((STEMS.find(x => x[0] === mio) || [])[1] || '').toLowerCase()}</button><button class="chip-f" data-mz="solo-mio">🎧 Solo mi ${esc((STEMS.find(x => x[0] === mio) || [])[1] || '').toLowerCase()}</button>` : ''}
        <button class="chip-f" data-mz="todo">🔊 Todo</button>
      </div>
      <div class="mz-pistas">${p.map(x => `<div class="mz-pista ${x.k === mio ? 'mia' : ''}" data-stem="${x.k}">
          <span class="mz-n">${x.e} ${esc(x.n)}</span>
          <button class="mz-m" data-mz-m="${x.k}" aria-label="Silenciar ${esc(x.n)}">M</button>
          <button class="mz-s" data-mz-s="${x.k}" aria-label="Solo ${esc(x.n)}">S</button>
          <input type="range" min="0" max="100" value="100" data-mz-vol="${x.k}" aria-label="Volumen ${esc(x.n)}">
        </div>`).join('')}</div>
      <div class="section-label"><span>Velocidad</span><span id="mz-vel">100%</span></div>
      <div class="seg">${[0.5, 0.75, 0.85, 1, 1.1].map(v => `<button class="${v === 1 ? 'on' : ''}" data-mz-v="${v}">${Math.round(v * 100)}%</button>`).join('')}</div>
      <div class="section-label"><span>Repetir un trozo</span></div>
      <div class="btns2"><button class="btn sec" data-mz="a" id="mz-a">Marcar A</button><button class="btn sec" data-mz="b" id="mz-b">Marcar B</button></div>
      <p class="hint" id="mz-ab">Marca el inicio (A) y el final (B) del trozo que quieras repetir en bucle.</p>
      <p class="hint">Las pistas se escuchan desde vuestro Drive. Si alguna no carga, revisa que la carpeta de pistas se pueda ver con el enlace.</p>
    </div>`;
  }
  const fmtT = (x) => { x = Math.max(0, x || 0); return `${Math.floor(x / 60)}:${String(Math.floor(x % 60)).padStart(2, '0')}`; };
  function iniciarMezcla(id) {
    cerrarMezcla();
    const p = pistasDe(id) || [];
    Mez.id = id; Mez.st = {}; Mez.vel = 1; Mez.a = Mez.b = null; Mez.loop = false; Mez.listos = 0; Mez.fallos = 0;
    Mez.els = p.map(x => {
      const el = new Audio(); el.preload = 'auto'; el.src = x.url; el.dataset.k = x.k;
      try { el.preservesPitch = true; el.mozPreservesPitch = true; el.webkitPreservesPitch = true; } catch { /* nada */ }
      Mez.st[x.k] = { m: false, s: false, v: 1 };
      el.addEventListener('canplay', () => { if (!el._ok) { el._ok = true; Mez.listos++; estadoMezcla(); } }, { once: false });
      el.addEventListener('error', () => { Mez.fallos++; estadoMezcla(); const row = document.querySelector(`.mz-pista[data-stem="${x.k}"]`); if (row) row.classList.add('error'); });
      el.addEventListener('ended', () => { if (el === maestro()) pausarMezcla(); });
      return el;
    });
    Mez.timer = setInterval(tickMezcla, 250);
  }
  const maestro = () => Mez.els.find(e => e._ok && !e.error) || Mez.els[0];
  function estadoMezcla() {
    const el = document.getElementById('mz-estado'); if (!el) return;
    const n = Mez.els.length;
    el.textContent = Mez.fallos && Mez.listos + Mez.fallos >= n ? `${Mez.listos} de ${n} pistas listas · ${Mez.fallos} no se pudo${Mez.fallos > 1 ? 'ieron' : ''} cargar` : Mez.listos >= n ? '✓ Todas las pistas listas' : `Cargando pistas… ${Mez.listos}/${n}`;
    el.classList.toggle('ok', Mez.listos >= n);
    const m = maestro(); const d = document.getElementById('mz-d'); if (d && m && isFinite(m.duration)) d.textContent = fmtT(m.duration);
  }
  function aplicarVolumenes() {
    const hayS = Object.values(Mez.st).some(x => x.s);
    Mez.els.forEach(el => { const st = Mez.st[el.dataset.k]; el.volume = (st.m || (hayS && !st.s)) ? 0 : st.v; });
    document.querySelectorAll('[data-mz-m]').forEach(b => b.classList.toggle('on', Mez.st[b.dataset.mzM].m));
    document.querySelectorAll('[data-mz-s]').forEach(b => b.classList.toggle('on', Mez.st[b.dataset.mzS].s));
    document.querySelectorAll('.mz-pista').forEach(r => { const st = Mez.st[r.dataset.stem]; r.classList.toggle('callada', !!st && (st.m || (hayS && !st.s))); });
  }
  function playMezcla() {
    const m = maestro(); if (!m) return;
    const t = m.currentTime;
    Mez.els.forEach(el => { if (el.error) return; try { el.currentTime = t; } catch { /* nada */ } el.playbackRate = Mez.vel; el.play().catch(() => {}); });
    Mez.tocando = true; const b = document.getElementById('mz-play'); if (b) b.textContent = '⏸';
  }
  function pausarMezcla() { Mez.els.forEach(el => el.pause()); Mez.tocando = false; const b = document.getElementById('mz-play'); if (b) b.textContent = '▶'; }
  function irA(t) { Mez.els.forEach(el => { try { el.currentTime = Math.max(0, t); } catch { /* nada */ } }); }
  function tickMezcla() {
    const m = maestro(); if (!m || !document.getElementById('mz-pos')) return;
    const t = m.currentTime, d = m.duration;
    if (Mez.tocando) {
      Mez.els.forEach(el => { if (el !== m && !el.error && el.readyState >= 2 && Math.abs(el.currentTime - t) > 0.12) { try { el.currentTime = t; } catch { /* nada */ } } });
      if (Mez.loop && Mez.b != null && t >= Mez.b) irA(Mez.a || 0);
    }
    if (!Mez.arrastrando && isFinite(d) && d > 0) document.getElementById('mz-pos').value = Math.round(t / d * 1000);
    document.getElementById('mz-t').textContent = fmtT(t);
  }
  function cerrarMezcla() { clearInterval(Mez.timer); Mez.els.forEach(el => { el.pause(); el.removeAttribute('src'); try { el.load(); } catch { /* nada */ } }); Mez.els = []; Mez.tocando = false; }
  function accionMezcla(a) {
    const mio = STEM_DE_INST[S.perfil.inst], m = maestro();
    if (a === 'play') return Mez.tocando ? pausarMezcla() : playMezcla();
    if (a === 'atras' && m) return irA(m.currentTime - 5);
    if (a === 'adelante' && m) return irA(m.currentTime + 5);
    if (a === 'sin-mio') { Object.keys(Mez.st).forEach(k => { Mez.st[k].s = false; Mez.st[k].m = k === mio; }); }
    if (a === 'solo-mio') { Object.keys(Mez.st).forEach(k => { Mez.st[k].m = false; Mez.st[k].s = k === mio; }); }
    if (a === 'todo') { Object.keys(Mez.st).forEach(k => { Mez.st[k].m = false; Mez.st[k].s = false; }); }
    if (a === 'a' && m) { Mez.a = m.currentTime; Mez.loop = Mez.b != null && Mez.b > Mez.a; }
    if (a === 'b' && m) { Mez.b = m.currentTime; if (Mez.a == null || Mez.b <= Mez.a) { Mez.a = Math.max(0, Mez.b - 8); } Mez.loop = true; irA(Mez.a); }
    if (a === 'a' || a === 'b') {
      const h = document.getElementById('mz-ab');
      if (h) h.innerHTML = Mez.loop ? `🔁 Repitiendo de <b>${fmtT(Mez.a)}</b> a <b>${fmtT(Mez.b)}</b> · <button class="lnk" data-mz="quitar-ab">Quitar</button>` : `A en ${fmtT(Mez.a)}. Ahora marca B.`;
    }
    if (a === 'quitar-ab') { Mez.a = Mez.b = null; Mez.loop = false; const h = document.getElementById('mz-ab'); if (h) h.textContent = 'Marca el inicio (A) y el final (B) del trozo que quieras repetir en bucle.'; }
    aplicarVolumenes();
  }



  /* ---------- Juegos para practicar ---------- */
  function filasJuego(id) {
    const anul = S.anulados || new Set();
    return [...(S.filasHist || []), ...(S.localesHist || [])].filter(r => r.tipo === 'juego' && (!id || r.ensayo === id) && !anul.has(claveFila(r)));
  }
  function recordsJuego(id) {
    const mejor = {};
    filasJuego(id).forEach(r => {
      const p = parseInt(r.respuesta, 10) || 0, d = leerJSON(r.detalle) || {};
      const m = mejor[r.nombre] = mejor[r.nombre] || { nombre: r.nombre, pts: 0, nivel: 1, t: 0 };
      if (p > m.pts) { m.pts = p; m.t = r.t; }
      m.nivel = Math.max(m.nivel, Math.min(10, parseInt(d.nivel, 10) || 1));
    });
    return Object.values(mejor).filter(m => m.pts > 0).sort((a, b) => b.pts - a.pts);
  }
  // Campeón de juegos: 3 puntos por cada 1º puesto, 2 por cada 2º y 1 por cada 3º
  function campeonesJuegos() {
    const tot = {};
    ((window.JUEGOS && JUEGOS.lista) || []).forEach(j => recordsJuego(j.id).slice(0, 3).forEach((r, i) => {
      const t = tot[r.nombre] = tot[r.nombre] || { nombre: r.nombre, pts: 0, oros: 0, juegos: 0 };
      t.pts += 3 - i; if (i === 0) t.oros++;
    }));
    ((window.JUEGOS && JUEGOS.lista) || []).forEach(j => recordsJuego(j.id).forEach(r => { if (tot[r.nombre]) tot[r.nombre].juegos++; }));
    return Object.values(tot).sort((a, b) => b.pts - a.pts || b.oros - a.oros);
  }
  function tablaPuntuaciones() {
    const lista = (window.JUEGOS && JUEGOS.lista) || [];
    const tab = S.jgTab || 'total', yo = S.perfil.nombre;
    const fila = (pos, nombre, valor, extra) => `<div class="pt-fila ${nombre === yo ? 'yo' : ''}"><span class="pt-pos">${pos <= 3 ? ['🥇', '🥈', '🥉'][pos - 1] : pos}</span>
      <span class="att-p">${avatar(nombre, 28)}<span><b>${esc(apodoDe(nombre))}</b>${extra ? `<small>${extra}</small>` : ''}</span></span><b class="pt-val">${valor}</b></div>`;
    let cuerpo;
    if (tab === 'total') {
      const c = campeonesJuegos();
      cuerpo = c.length ? c.map((r, i) => fila(i + 1, r.nombre, r.pts + ' pts', `${r.oros} récord${r.oros === 1 ? '' : 's'} · juega a ${r.juegos} de ${lista.length}`)).join('')
        + '<p class="hint" style="margin:8px 2px 0">1º puesto en un juego = 3 pts · 2º = 2 · 3º = 1.</p>' : '<p class="hint">Aún no hay récords.</p>';
    } else {
      const rs = recordsJuego(tab), mx = (rs[0] || {}).pts || 1;
      cuerpo = rs.length ? rs.map((r, i) => fila(i + 1, r.nombre, r.pts, `nivel máximo ${r.nivel}${r.t ? ' · ' + esc(fmt(new Date(r.t), { day: 'numeric', month: 'short' })) : ''}<span class="bar" style="display:block;margin-top:4px"><i style="width:${r.pts / mx * 100}%"></i></span>`)).join('') : '<p class="hint">Nadie ha jugado aún a este. ¡Estrena el récord!</p>';
    }
    return `<div class="section-label"><span>🏆 Tabla de puntuaciones</span></div>
      <div class="seg pt-tabs"><button data-jgtab="total" class="${tab === 'total' ? 'on' : ''}">General</button>${lista.map(j => `<button data-jgtab="${j.id}" class="${tab === j.id ? 'on' : ''}" title="${esc(j.n)}">${j.e}</button>`).join('')}</div>
      <div class="pt-lista">${cuerpo}</div>`;
  }
  function seccionJuegos() {
    const lista = (window.JUEGOS && JUEGOS.lista) || [];
    return `<h1 class="h-title" style="margin:6px 0 4px">Juegos</h1>
      <p class="hint" style="margin-top:0">Arcades clásicos, pero para practicar: leer notas, tocar a tiempo y entender las figuras.</p>
      ${lista.map(j => { const rs = recordsJuego(j.id); const nv = Math.max(JUEGOS.nivelMax ? JUEGOS.nivelMax(j.id) : 1, (rs.find(r => r.nombre === S.perfil.nombre) || {}).nivel || 1); return `<button class="jg-card" data-juego="${j.id}">
        <span class="jg-e">${j.e}</span><span class="jg-t"><b>${esc(j.n)}</b><small>${esc(j.desc)} · tu nivel ${nv}/10</small>
        ${rs.length ? `<span class="jg-top">${rs.slice(0, 3).map((r, i) => `${['🥇', '🥈', '🥉'][i]} ${esc(apodoDe(r.nombre))} ${r.pts}`).join(' · ')}</span>` : '<span class="jg-top">Nadie ha jugado aún. ¡Estrena el récord!</span>'}</span><span class="g-chev2">›</span></button>`; }).join('')}
      ${tablaPuntuaciones()}
      <p class="hint">Los récords se comparten con la banda. Funcionan mejor con el sonido activado.</p>`;
  }

  /* ---------- Resakon Wrapped: vuestro año en números ---------- */
  function datosWrapped() {
    const hoy = new Date(), año = hoy.getMonth() === 0 ? hoy.getFullYear() - 1 : hoy.getFullYear();
    const ini = new Date(año, 0, 1).getTime(), fin = new Date(año + 1, 0, 1).getTime(), hoyIso = isoDay(hoy);
    const delAño = (e) => e.fecha.startsWith(String(año)) && e.fecha <= hoyIso;
    const evs = S.data.eventos.filter(delAño);
    const ensayos = evs.filter(e => e.tipo !== 'concierto').length, conciertos = evs.filter(e => e.tipo === 'concierto');
    const prac = {}; (S.practica || []).filter(p => p.t >= ini && p.t < fin).forEach(p => { prac[p.nombre] = (prac[p.nombre] || 0) + p.min; });
    const minTot = Object.values(prac).reduce((a, b) => a + b, 0);
    const topPrac = Object.entries(prac).sort((a, b) => b[1] - a[1])[0];
    const sabe = {}; let sabeTot = 0;
    Object.entries(S.progreso || {}).forEach(([cid, por]) => Object.values(por).forEach(r => { if (r.respuesta === 'sabe' && r.t >= ini && r.t < fin) { sabe[cid] = (sabe[cid] || 0) + 1; sabeTot++; } }));
    const cancionesOrden = S.data.canciones.map(c => [c, sabe[c.id] || 0]).sort((a, b) => b[1] - a[1]);
    const asis = {}; evs.forEach(e => Object.entries((S.asis || {})[claveEv(e)] || {}).forEach(([n, r]) => { if (r.respuesta === 'si' || r.respuesta === 'tarde') asis[n] = (asis[n] || 0) + 1; }));
    const topAsis = Object.entries(asis).sort((a, b) => b[1] - a[1])[0];
    const caja = (S.caja || []).filter(c => (c.fecha || '').startsWith(String(año)));
    const entra = caja.filter(c => c.importe > 0).reduce((t, c) => t + c.importe, 0), sale = -caja.filter(c => c.importe < 0).reduce((t, c) => t + c.importe, 0);
    const ms = (CFG.miembros || []).map(m => m.nombre);
    const logros = {}; ms.forEach(n => logrosDe(n).filter(l => l.ok).forEach(l => { (logros[l.t] = logros[l.t] || { l, n: 0 }).n++; }));
    const medallas = Object.values(logros).reduce((t, x) => t + x.n, 0);
    const raro = Object.values(logros).sort((a, b) => a.n - b.n)[0];
    const yo = S.perfil.nombre;
    const mio = { min: prac[yo] || 0, sabe: Object.entries(S.progreso || {}).filter(([, por]) => por[yo] && por[yo].respuesta === 'sabe').length, ensayos: asis[yo] || 0 };
    return { año, ensayos, conciertos, minTot, topPrac, sabeTot, top: cancionesOrden[0], dificil: cancionesOrden[cancionesOrden.length - 1], topAsis, entra, sale, medallas, raro, mio, yo, comentarios: (S.comentarios || []).filter(c => c.t >= ini).length };
  }
  function seccionWrapped() {
    store.set('wrappedVisto', new Date().getFullYear());
    const d = datosWrapped();
    const h = (m) => m >= 60 ? `${Math.floor(m / 60)} h ${m % 60 ? (m % 60) + ' min' : ''}` : `${m} min`;
    const slide = (cls, ico, grande, txt, extra = '') => `<section class="wr ${cls}"><span class="wr-ico">${ico}</span><b>${grande}</b><p>${txt}</p>${extra}</section>`;
    const slides = [
      `<section class="wr wr0"><img src="img/logo.png" alt=""><b>Resakon<br>Wrapped ${d.año}</b><p>Vuestro año en números. Desliza →</p></section>`,
      slide('wr1', '🎸', `${d.ensayos}`, `ensayo${d.ensayos === 1 ? '' : 's'} este año${d.conciertos.length ? ` y <b>${d.conciertos.length}</b> concierto${d.conciertos.length > 1 ? 's' : ''}` : ''}`, d.conciertos.length ? `<small>${d.conciertos.map(e => esc(e.lugar || '')).join(' · ')}</small>` : ''),
      slide('wr2', '🔥', h(d.minTot), 'practicando en casa entre todos', d.topPrac ? `<small>La persona que más: <b>${esc(apodoDe(d.topPrac[0]))}</b> con ${h(d.topPrac[1])}</small>` : ''),
      slide('wr3', '✅', `${d.sabeTot}`, `veces «Me la sé»`, d.top && d.top[1] ? `<small>La que más os sabéis: <b>${esc(d.top[0].titulo)}</b><br>La que más se resiste: <b>${esc(d.dificil[0].titulo)}</b></small>` : ''),
      d.topAsis ? slide('wr4', '🏆', esc(apodoDe(d.topAsis[0])), `no ha faltado a nada: ${d.topAsis[1]} ensayo${d.topAsis[1] > 1 ? 's' : ''}`, `<div class="wr-av">${avatar(d.topAsis[0], 90)}</div>`) : '',
      (d.entra || d.sale) ? slide('wr5', '💶', euros(d.entra), 'han entrado en la caja', `<small>y se han gastado <b>${euros(d.sale)}</b> en lo que la banda necesitaba</small>`) : '',
      slide('wr6', '🏅', `${d.medallas}`, 'medallas conseguidas entre todos', d.raro ? `<small>La más difícil: <b>${esc(d.raro.l.t)}</b> (solo ${d.raro.n})</small>` : ''),
      d.yo ? slide('wr7', '⭐', 'Tu año', `<b>${h(d.mio.min)}</b> de práctica · <b>${d.mio.sabe}</b> canciones que te sabes · <b>${d.mio.ensayos}</b> ensayos`, `<div class="wr-av">${avatar(d.yo, 90)}</div>`) : '',
      `<section class="wr wr8"><span class="wr-ico">🤘</span><b>Nos vemos en ${d.año + 1}</b><p>Gracias por cada ensayo. Lo mejor está por llegar.</p></section>`
    ].filter(Boolean);
    return `<h1 class="h-title" style="margin:6px 0 4px">Wrapped ${d.año}</h1>
      <div class="wr-carrusel">${slides.join('')}</div>
      <div class="wr-puntos">${slides.map(() => '<i></i>').join('')}</div>
      <button class="btn" data-act="wr-img" style="margin-top:12px">📸 Imagen para Instagram</button>
      <p class="hint">Se calcula con lo que habéis apuntado en la app. Cuanto más la uséis, mejor sale. 😉</p>`;
  }

  /* ---------- Preparar el móvil para tocar sin cobertura ---------- */
  async function prepararSinConexion() {
    toast('Preparando… no cierres la app');
    try { await cargar(true); } catch { /* seguimos con lo que haya */ }
    try { await cargarPortadas(); } catch { /* nada */ }
    const urls = Object.values(store.get('portadas', {}) || {}).filter(Boolean);
    await Promise.all(urls.map(u => fetch(u, { mode: 'no-cors' }).catch(() => null)));
    store.set('preparadoOffline', Date.now());
    toast(navigator.onLine ? '📴 Listo: setlist, letras y acordes guardados en el móvil' : 'Sin conexión ahora: se usará la última copia guardada');
    renderPanel(); render();
  }
  function bloqueSinConexion(e) {
    const t = store.get('preparadoOffline', 0);
    return `<div class="offline-cta"><div><b>📴 Modo sin conexión</b><small>${t ? 'Preparado el ' + esc(new Date(t).toLocaleString('es-ES', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })) + '. ' : ''}Guarda el setlist, letras, acordes, mapas y portadas para que funcionen aunque la sala no tenga cobertura. Hazlo el día antes.</small></div><button class="btn sec" data-act="preparar-offline">${t ? 'Actualizar' : 'Preparar'}</button></div>`;
  }

  /* ---------- Comentarios en canciones y ensayos ---------- */
  function bloqueComentarios(sobre) {
    const vivas = new Set((S.data.eventos || []).map(claveEv));
    const lista = (S.comentarios || []).filter(x => x.sobre === sobre || ((S.mudanzas || []).length && sobre.startsWith('e:') && String(x.sobre).startsWith('e:') && 'e:' + mudarClave(x.sobre.slice(2), x.t || 0, 'coment', vivas) === sobre));
    const yo = S.perfil.nombre;
    const hace = (t) => { const m = Math.round((Date.now() - t) / 60000); return m < 1 ? 'ahora' : m < 60 ? `hace ${m} min` : m < 1440 ? `hace ${Math.round(m / 60)} h` : new Date(t).toLocaleDateString('es-ES', { day: 'numeric', month: 'short' }); };
    return `<div class="section-label"><span>Comentarios</span><span>${lista.length || ''}</span></div>
      <div class="coments">${lista.length ? lista.map(x => `<div class="coment ${x.autor === yo ? 'mio' : ''}">${avatar(x.autor, 30)}
          <div class="cm-b"><div class="cm-h"><b>${esc(apodoDe(x.autor))}</b><small>${esc(hace(x.t))}</small>${x.autor === yo || esAdmin() ? `<button class="cm-x" data-coment-del="${esc(x.id)}" aria-label="Borrar">✕</button>` : ''}</div><p>${esc(x.texto)}</p></div></div>`).join('')
        : '<p class="hint" style="margin:0">Nadie ha comentado todavía.</p>'}</div>
      ${yo && respuestasOK() ? `<div class="cm-form"><textarea class="inp" rows="2" maxlength="500" data-coment-txt="${esc(sobre)}" placeholder="Escribe un comentario para la banda…"></textarea><button class="btn" data-coment="${esc(sobre)}" aria-label="Enviar">➤</button></div>` : ''}`;
  }
  function enviarComentario(sobre) {
    const ta = document.querySelector(`[data-coment-txt="${CSS.escape(sobre)}"]`);
    const texto = ta ? ta.value.trim() : '';
    if (!texto) return toast('Escribe algo');
    enviarCol('coment', 'm:' + nuevoId(), 'add', { sobre, texto }, 'Comentario enviado 💬');
  }

  /* ================= Chat de la banda ================= */
  const REACC = ['👍', '❤️', '😂', '🔥', '🎸', '😮'];
  // Leído = lo último que viste aquí, lo que marcaste como leído en otro móvil (hoja) o lo último que escribiste tú
  const chatVisto = () => Math.max(store.get('chatVisto:' + (S.perfil.nombre || ''), 0), (S.chatLeido || {})[S.perfil.nombre] || 0, ultimoMioChat());
  function chatNoLeidos() {
    const yo = S.perfil.nombre; if (!yo) return 0;
    const v = chatVisto();
    return (S.chat || []).filter(m => m.autor !== yo && m.t > v).length;
  }
  function meMencionan(m) {
    const yo = S.perfil.nombre; if (!yo || m.autor === yo) return false;
    const mb = (CFG.miembros || []).find(x => x.nombre === yo) || {};
    const t = norm(m.texto);
    return [yo, mb.apodo].filter(Boolean).some(n => t.includes('@' + norm(n))) || /@todos|@banda/.test(t);
  }
  function textoChat(txt) {
    const ms = (CFG.miembros || []).flatMap(m => [m.nombre, m.apodo]).filter(Boolean);
    return esc(txt)
      .replace(/https?:\/\/[^\s<]+/g, (u) => { const ok = safeUrl(u.replace(/&amp;/g, '&')); return ok ? `<span class="cm-link" data-url="${esc(ok)}">${u.length > 40 ? u.slice(0, 38) + '…' : u}</span>` : u; })
      .replace(/@([\wÀ-ÿ]+)/g, (t, n) => ms.some(x => norm(x) === norm(n)) || /^(todos|banda)$/i.test(n) ? `<b class="cm-menc">${t}</b>` : t)
      .replace(/\n/g, '<br>');
  }
  function listaChatHTML() {
    const yo = S.perfil.nombre, lista = S.chat || [];
    if (!lista.length) return `<div class="vacio chat-vacio">${window.ARTE ? ARTE.escena('avisos') || '' : ''}<p>Todavía no hay mensajes.<br>¡Escribe el primero! 🎸</p></div>`;
    const enHoja = new Set((S.filasHist || []).filter(r => r.tipo === 'chat').map(r => r.ensayo));
    const porId = Object.fromEntries(lista.map(m => [m.id, m]));
    const dia = (t) => { const d = isoDay(new Date(t)), h = isoDay(new Date()), a = isoDay(new Date(Date.now() - DIA)); return d === h ? 'Hoy' : d === a ? 'Ayer' : cap1(fmt(new Date(t), { weekday: 'long', day: 'numeric', month: 'long' })); };
    let out = '', ultDia = '', prev = null;
    const visto = S.chatVistoAntes || 0;
    let marcaNuevos = false;
    lista.forEach(m => {
      const d = dia(m.t);
      if (d !== ultDia) { out += `<div class="chat-dia"><span>${esc(d)}</span></div>`; ultDia = d; prev = null; }
      if (!marcaNuevos && visto && m.t > visto && m.autor !== yo) { out += '<div class="chat-nuevos"><span>Mensajes nuevos</span></div>'; marcaNuevos = true; prev = null; }
      const mio = m.autor === yo, seguido = prev && prev.autor === m.autor && m.t - prev.t < 5 * 60000;
      const r = (S.reacciones || {})[m.id] || {};
      const cuenta = {}; Object.entries(r).forEach(([n, e]) => { (cuenta[e] = cuenta[e] || []).push(n); });
      const q = m.resp && porId[m.resp];
      const col = colorMiembro(m.autor);
      out += `<div style="--mc:${col};--mt:${textoSobre(col)}" class="cmsg ${mio ? 'mio' : ''} ${seguido ? 'seg' : ''} ${meMencionan(m) ? 'menc' : ''} ${S.chatSel === m.id ? 'sel' : ''}" data-cmsg="${esc(m.id)}">
        ${mio ? '' : seguido ? '<span class="cmsg-av"></span>' : `<span class="cmsg-av">${avatar(m.autor, 30)}</span>`}
        <div class="cmsg-b">
          ${!mio && !seguido ? `<b class="cmsg-n" style="color:${col}">${esc(apodoDe(m.autor))}</b>` : ''}
          ${m.resp ? `<div class="cmsg-q" style="--c:${q ? colorMiembro(q.autor) : 'var(--muted)'}"><b>${q ? esc(apodoDe(q.autor)) : 'Mensaje'}</b>${q ? esc(String(q.texto).slice(0, 90)) : 'borrado'}</div>` : ''}
          <p>${textoChat(m.texto)}</p>
          <small class="cmsg-h">${m.tEd ? 'editado · ' : ''}${new Date(m.t).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })}${mio ? (enHoja.has(m.id) ? ' ✓' : ' 🕓') : ''}</small>
        </div>
      </div>
      ${Object.keys(cuenta).length ? `<div class="cmsg-r ${mio ? 'mio' : ''}">${Object.entries(cuenta).map(([e, ns]) => `<button data-creac="${esc(m.id)}|${esc(e)}" class="${ns.includes(yo) ? 'yo' : ''}" title="${esc(ns.map(apodoDe).join(', '))}">${esc(e)}${ns.length > 1 ? ' ' + ns.length : ''}</button>`).join('')}</div>` : ''}
      ${S.chatSel === m.id ? `<div class="cmsg-acc ${mio ? 'mio' : ''}">${REACC.map(e => `<button data-creac="${esc(m.id)}|${e}" class="${r[yo] === e ? 'yo' : ''}">${e}</button>`).join('')}
        <button data-cresp="${esc(m.id)}">↩ Responder</button><button data-ccopiar="${esc(m.id)}">⧉ Copiar</button>${mio || esAdmin() ? `<button data-cdel="${esc(m.id)}">🗑 Borrar</button>` : ''}</div>` : ''}`;
      prev = m;
    });
    return out;
  }
  // Blanco o negro según lo claro que sea el color de fondo
  function textoSobre(hex) {
    const n = parseInt(String(hex).slice(1), 16), r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
    return (0.299 * r + 0.587 * g + 0.114 * b) / 255 > 0.62 ? '#0b1030' : '#ffffff';
  }
  function respChatHTML() {
    const m = S.chatResp && (S.chat || []).find(x => x.id === S.chatResp);
    return m ? `<div class="chat-resp"><span><b>↩ ${esc(apodoDe(m.autor))}</b>${esc(String(m.texto).slice(0, 80))}</span><button data-act="chat-resp-x" aria-label="Quitar respuesta">✕</button></div>` : '';
  }
  function seccionChat() {
    const yo = S.perfil.nombre, puede = yo && respuestasOK();
    S.chatVistoAntes = chatVisto();
    marcarChatLeido();
    const ms = CFG.miembros || [];
    return `<div class="chat">
      <div class="chat-cab"><h1 class="h-title" style="margin:0">Chat</h1><span class="chat-av">${ms.slice(0, 6).map(m => avatar(m.nombre, 24)).join('')}</span></div>
      <p class="hint" style="margin:2px 0 8px">Para toda la banda. Escribe <b>@nombre</b> para avisar a alguien o <b>@todos</b>. Toca un mensaje para reaccionar o responder.</p>
      <div id="chat-lista" class="chat-lista">${listaChatHTML()}</div>
      ${puede ? `<div class="chat-form"><div id="chat-resp">${respChatHTML()}</div>
        <div class="chat-fila"><textarea id="chat-txt" class="inp" rows="1" maxlength="1000" placeholder="Mensaje para la banda…">${esc(S.chatBorrador || '')}</textarea><button class="chat-env" data-act="chat-enviar" aria-label="Enviar">➤</button></div>
        <small class="chat-nota">Los mensajes tardan hasta unos minutos en llegar a los demás (Google los publica cada poco).</small></div>`
        : '<p class="hint">Elige tu nombre en «Yo» para escribir.</p>'}
    </div>`;
  }
  function marcarChatLeido() {
    const yo = S.perfil.nombre; if (!yo) return;
    const ult = Math.max(0, ...(S.chat || []).map(m => m.t));
    if (ult > store.get('chatVisto:' + yo, 0)) store.set('chatVisto:' + yo, ult);
    // Se apunta en la hoja (como mucho cada 15 min) para que el contador no vuelva al entrar desde otro sitio
    if (ult > ((S.chatLeido || {})[yo] || 0) && respuestasOK() && Date.now() - store.get('chatLeidoEnv', 0) > 15 * 60000) {
      store.set('chatLeidoEnv', Date.now()); (S.chatLeido = S.chatLeido || {})[yo] = ult;
      enviarRespuesta({ tipo: 'chatleido', ensayo: '', respuesta: String(ult), detalle: '' }).catch(() => {});
    }
    badgeChat();
  }
  function enChat() { return !!(S.detalle && S.detalle.tipo === 'seccion' && S.detalle.id === 'chat' && $('#panel').classList.contains('open')); }
  function bajarChat(forzar) {
    const p = $('#panel'), l = document.getElementById('chat-lista');
    if (!l) return;
    const abajo = forzar || p.scrollHeight - p.scrollTop - p.clientHeight < 140;
    l.innerHTML = listaChatHTML();
    const r = document.getElementById('chat-resp'); if (r) r.innerHTML = respChatHTML();
    marcarChatLeido();
    if (abajo) requestAnimationFrame(() => { p.scrollTop = p.scrollHeight; });
  }
  function badgeChat() {
    const b = document.getElementById('chat-badge'); if (!b) return;
    const fab = document.getElementById('chat-fab'), tabs = document.querySelector('.tabs');
    if (fab) fab.hidden = !CHAT_ON || !tabs || tabs.style.display === 'none';
    document.body.classList.add('sin-chat');           // el chat ya no va en la barra de abajo
    document.body.classList.toggle('con-chat-fab', CHAT_ON);
    if (!CHAT_ON) { b.hidden = true; return; }
    const n = chatNoLeidos();
    b.textContent = n > 99 ? '99+' : n; b.hidden = !n;
  }
  async function enviarChat() {
    const ta = document.getElementById('chat-txt');
    const texto = ta ? ta.value.trim() : '';
    if (!texto) return toast('Escribe algo');
    const datos = { texto: texto.slice(0, 1000) };
    if (S.chatResp) datos.resp = S.chatResp;
    ta.value = ''; S.chatBorrador = ''; S.chatResp = null; S.chatSel = null; ta.style.height = '';
    S.chatVistoAntes = Date.now();
    await enviarCol('chat', 'c:' + nuevoId(), 'add', datos);
    bajarChat(true);
    vibrar(10);
  }
  // Busca mensajes nuevos: cada 15 s con el chat abierto y cada 90 s con la app abierta
  async function actualizarChat() {
    if (!CHAT_ON || !S.urlResp || S.cargando || S.chatBajando || S.origen !== 'sheets') return;
    S.chatBajando = true;
    try {
      const f = await bajarCSV(S.urlResp);
      if (f && (f.cols || []).length) { S.raw.respuestas = f; procesarRespuestas(); avisarNuevosChat(); badgeChat(); if (enChat()) bajarChat(); }
    } catch (e) { /* sin conexión: ya lo intentará luego */ }
    S.chatBajando = false; S.ultChat = Date.now();
  }
  setInterval(() => {
    if (document.hidden) return;
    if (enChat() || Date.now() - (S.ultChat || 0) > 90000) actualizarChat();
  }, 15000);
  function avisarNuevosChat() {
    const yo = S.perfil.nombre; if (!CHAT_ON || !yo || S.origen !== 'sheets') return;
    const k = 'chatAvisado:' + yo, ant = store.get(k, null);
    const ult = Math.max(0, ...(S.chat || []).map(m => m.t));
    store.set(k, Math.max(ult, ant || 0));
    if (ant == null || enChat()) return;
    const nuevos = (S.chat || []).filter(m => m.t > ant && m.autor !== yo);
    if (!nuevos.length) return;
    const menc = nuevos.find(meMencionan), m = menc || nuevos[nuevos.length - 1];
    toast(menc ? `📣 ${apodoDe(m.autor)} te ha mencionado: ${String(m.texto).slice(0, 60)}` : nuevos.length > 1 ? `💬 ${nuevos.length} mensajes nuevos en el chat` : `💬 ${apodoDe(m.autor)}: ${String(m.texto).slice(0, 70)}`);
    if (window.ARTE && S.perfil.sonidos !== false) try { ARTE.sonido && ARTE.sonido('nota'); } catch { /* nada */ }
    vibrar(menc ? [40, 60, 40] : 30);
  }

  // Escribir en el chat: guardar el borrador, crecer al escribir y Intro para enviar (en ordenador)
  document.addEventListener('input', (e) => {
    if (e.target.id !== 'chat-txt') return;
    S.chatBorrador = e.target.value;
    e.target.style.height = 'auto'; e.target.style.height = Math.min(140, e.target.scrollHeight) + 'px';
  });
  document.addEventListener('keydown', (e) => {
    if (e.target.id === 'chat-txt' && e.key === 'Enter' && !e.shiftKey && !(window.matchMedia && matchMedia('(pointer: coarse)').matches)) { e.preventDefault(); enviarChat(); }
  });

  /* ---------- Mapa de la canción ---------- */
  const COL_PARTE = (n) => { const t = norm(n); return /intro/.test(t) ? '#7f9bff' : /estrib|coro|chorus/.test(t) ? '#ff6a3d' : /estrof|verso|verse/.test(t) ? '#1f4fff' : /puente|bridge|pre/.test(t) ? '#8e44ff' : /solo/.test(t) ? '#f2a900' : /final|outro|fin/.test(t) ? '#0f9d58' : '#00a8ff'; };
  const leerMapa = (txt) => String(txt || '').split('\n').map(l => l.split('|').map(x => x.trim())).filter(p => p[0]).map(([n, c, nota]) => ({ n, c: parseInt(c, 10) || 0, nota: nota || '' }));
  function mapaHTML(partes, mini) {
    return `<div class="mapa ${mini ? 'mini' : ''}"><div class="mapa-barra">${partes.map(p => `<span style="flex:${p.c || 4};background:${COL_PARTE(p.n)}" title="${esc(p.n)}"></span>`).join('')}</div>
      ${mini ? `<div class="mapa-mini">${partes.map(p => `<span style="--c:${COL_PARTE(p.n)}">${esc(p.n)}${p.c ? ' ' + p.c : ''}</span>`).join('')}</div>`
        : `<ol class="mapa-lista">${partes.map(p => `<li style="--c:${COL_PARTE(p.n)}"><b>${esc(p.n)}</b><span>${p.c ? p.c + ' compases' : ''}</span>${p.nota ? `<small>${esc(p.nota)}</small>` : ''}</li>`).join('')}</ol>`}</div>`;
  }
  function bloqueMapa(c) {
    const m = (S.mapas || {})[c.id];
    const partes = m ? leerMapa(m.texto) : [];
    return `<div class="section-label"><span>Mapa de la canción</span>${respuestasOK() && S.perfil.nombre ? `<small><button class="lnk" data-mapa="${esc(c.id)}">${partes.length ? 'Editar' : 'Crear'}</button></small>` : ''}</div>
      ${partes.length ? mapaHTML(partes) + `<p class="hint">Lo ${m.porQuien && m.porQuien !== m.autor ? 'cambió por última vez ' + esc(apodoDe(m.porQuien)) : 'hizo ' + esc(apodoDe(m.autor))}. También sale en el modo escenario.</p>`
        : '<p class="hint" style="margin-top:0">Aún no hay mapa: las partes de la canción (intro, estrofa, estribillo…) con sus compases.</p>'}`;
  }
  function editorMapa(id) {
    const c = cancion(id); if (!c) return;
    const m = (S.mapas || {})[id];
    formModal('Mapa: ' + c.titulo, [
      { k: 'texto', label: 'Una parte por línea: nombre | compases | nota', type: 'textarea', ph: 'Intro | 4 | solo guitarra\nEstrofa 1 | 16\nEstribillo | 8 | todos fuerte\nSolo | 16 | Álvaro\nFinal | 4 | corte seco' }
    ], { texto: m ? m.texto : '' }, (v) => {
      if (!leerMapa(v.texto).length) return toast('Escribe al menos una parte');
      m ? enviarCol('mapa', m.id, 'edit', { texto: v.texto }, 'Mapa guardado 🗺️') : enviarCol('mapa', 'map:' + id, 'add', { cancion: id, texto: v.texto }, 'Mapa creado 🗺️');
    });
    const ta = document.querySelector('#gen-form textarea'); if (ta) ta.rows = 8;
  }

  /* ---------- Resumen semanal ---------- */
  function datosSemana() {
    const yo = S.perfil.nombre, hoy = new Date(), en7 = isoDay(new Date(Date.now() + 7 * 86400000)), h = isoDay(hoy);
    const prox = S.data.eventos.filter(e => e.fecha >= h && e.fecha <= en7);
    const ini = inicioSemana() - 7 * 86400000, fin = inicioSemana();
    const prac = {}; (S.practica || []).filter(p => p.t >= ini && p.t < fin).forEach(p => { prac[p.nombre] = (prac[p.nombre] || 0) + p.min; });
    const top = Object.entries(prac).sort((a, b) => b[1] - a[1]).slice(0, 3);
    const sinResp = yo ? prox.filter(e => !((S.asis || {})[claveEv(e)] || {})[yo]) : [];
    const compras = (S.compras || []).filter(it => !compraHecha(it));
    return { prox, top, sinResp, compras, cuotas: yo ? cuotasPendientes(yo) : [], posts: S.posts.filter(p => p.estado !== 'hecho' && p.quien === yo), prest: S.prestamos.filter(p => p.estado !== 'devuelto' && p.a === yo) };
  }
  function tarjetaSemana() {
    const dia = new Date().getDay();
    if (![1, 2].includes(dia) || !S.perfil.nombre) return '';
    const semana = isoDay(new Date(inicioSemana()));
    if (store.get('semanaVista', '') === semana) return '';
    const d = datosSemana();
    return `<div class="semana"><div class="sm-h"><b>📋 Tu semana en Resakon</b><button class="mini" data-act="semana-ok" aria-label="Cerrar">✕</button></div>
      <ul>${d.prox.length ? `<li>🎸 ${d.prox.length} ensayo${d.prox.length > 1 ? 's' : ''}/concierto${d.prox.length > 1 ? 's' : ''} esta semana${d.sinResp.length ? ` · <b>te falta responder ${d.sinResp.length}</b>` : ''}</li>` : '<li>😴 Esta semana no hay ensayos</li>'}
        ${d.top.length ? `<li>🔥 Quien más practicó la semana pasada: ${d.top.map(([n, m]) => `${esc(apodoDe(n))} (${m} min)`).join(', ')}</li>` : ''}
        ${d.compras.length ? `<li>🛒 ${d.compras.length} cosa${d.compras.length > 1 ? 's' : ''} por comprar</li>` : ''}
        ${d.cuotas.length ? `<li>💶 Te falta pagar ${d.cuotas.length} cuota${d.cuotas.length > 1 ? 's' : ''}</li>` : ''}
        ${d.posts.length ? `<li>📣 Te toca publicar ${d.posts.length} cosa${d.posts.length > 1 ? 's' : ''}</li>` : ''}
        ${d.prest.length ? `<li>🔁 Tienes ${d.prest.length} cosa${d.prest.length > 1 ? 's' : ''} de otros</li>` : ''}</ul>
      <button class="lnk" data-sec="semana">Ver el resumen completo ›</button></div>`;
  }
  function seccionSemana() {
    const d = datosSemana();
    const fila = (e) => { const r = ((S.asis || {})[claveEv(e)] || {})[S.perfil.nombre]; return `<button class="row" data-ev="${esc(e.id)}" style="width:100%;text-align:left"><div class="rt">${esc(cap1(fmt(toDate(e.fecha), { weekday: 'long', day: 'numeric', month: 'short' })))}${e.inicio ? ' · ' + esc(e.inicio) : ''}<small>${esc(e.tipo === 'concierto' ? 'Concierto' : 'Ensayo')}${e.lugar ? ' · ' + esc(e.lugar) : ''} · ${r ? 'Has respondido: ' + esc((ESTADOS[r.respuesta] || {}).label || r.respuesta) : '<b>sin responder</b>'}</small></div><span>›</span></button>`; };
    return `<h1 class="h-title" style="margin:6px 0 4px">Tu semana</h1>
      <div class="section-label"><span>Próximos 7 días</span></div>${d.prox.length ? d.prox.map(fila).join('') : '<p class="empty-state">Esta semana no hay ensayos ni conciertos.</p>'}
      <div class="section-label"><span>Práctica de la semana pasada</span></div>${d.top.length ? d.top.map(([n, m], i) => `<div class="att"><span class="att-p">${['🥇', '🥈', '🥉'][i]} ${avatar(n, 28)}<b>${esc(apodoDe(n))}</b></span><span class="chip ok">${m} min</span></div>`).join('') : '<p class="hint">Nadie apuntó práctica la semana pasada.</p>'}
      <div class="section-label"><span>Pendiente</span></div>
      ${[d.compras.length ? `<button class="row" data-sec="caja" style="width:100%;text-align:left"><div class="rt">🛒 Por comprar<small>${d.compras.map(it => esc(it.que)).join(', ')}</small></div><span>›</span></button>` : '',
        d.cuotas.length ? `<button class="row" data-sec="cuotas" style="width:100%;text-align:left"><div class="rt">💶 Cuotas<small>Te falta ${d.cuotas.map(nombreMes).join(', ')}</small></div><span>›</span></button>` : '',
        d.posts.length ? `<button class="row" data-sec="redes" style="width:100%;text-align:left"><div class="rt">📣 Redes<small>${d.posts.map(p => esc(p.texto)).join(', ')}</small></div><span>›</span></button>` : '',
        d.prest.length ? `<button class="row" data-sec="prestamos" style="width:100%;text-align:left"><div class="rt">🔁 Devolver<small>${d.prest.map(p => esc(p.que)).join(', ')}</small></div><span>›</span></button>` : ''].join('') || '<div class="aviso ok">✓ No tienes nada pendiente.</div>'}`;
  }

  /* ---------- Lista de la compra de la banda ---------- */
  const compraHecha = (it) => (S.caja || []).find(c => c.id === 'k:' + it.id);
  function bloqueCompras(saldo) {
    const lista = S.compras || [];
    const pend = lista.filter(it => !compraHecha(it));
    const hechas = lista.filter(it => compraHecha(it)).sort((a, b) => (compraHecha(b).fecha || '').localeCompare(compraHecha(a).fecha || '')).slice(0, 5);
    const total = pend.reduce((t, it) => t + (Number(it.precio) || 0), 0);
    const admin = puedeCaja(), yo = S.perfil.nombre;
    return `<div class="section-label"><span>Cosas por comprar</span><span>${pend.length}</span></div>
      ${pend.length ? `<div class="compras">${pend.map(it => `<div class="compra ${it.urgente ? 'urgente' : ''}">
          <div class="post-t"><b>${it.urgente ? '🔥 ' : ''}${esc(it.que)}</b><small>${it.precio ? 'Aprox. ' + euros(Number(it.precio)) + ' · ' : ''}lo pide ${esc(apodoDe(it.autor))}${it.nota ? ' · ' + esc(it.nota) : ''}</small></div>
          ${it.autor === yo || admin ? `<button class="mini" data-compra-ed="${esc(it.id)}">✎</button>` : ''}
          ${admin ? `<button class="btn" style="width:auto;padding:8px 12px;font-size:13px" data-comprar="${esc(it.id)}">Comprado</button>` : ''}
        </div>`).join('')}</div>
        <p class="hint">${total ? `Total aproximado: <b>${euros(total)}</b>${saldo < total ? ` · ⚠️ en la caja hay ${euros(saldo)}` : ' · hay dinero suficiente en la caja'}. ` : ''}${admin ? 'Al pulsar «Comprado» pones lo que costó de verdad y pasa solo a gastos.' : `Cuando ${esc(ADMIN())} lo compre, pasará solo a gastos.`}</p>`
      : '<p class="empty-state">No hay nada pendiente de comprar.</p>'}
      ${yo && respuestasOK() ? '<button class="btn sec" data-act="compra-nueva" style="margin-bottom:6px">+ Añadir algo que haga falta</button>' : ''}
      ${hechas.length ? `<details class="compras-hechas"><summary>Comprado hace poco (${hechas.length})</summary>${hechas.map(it => { const c = compraHecha(it); return `<div class="compra hecha"><div class="post-t"><b>✓ ${esc(it.que)}</b><small>${euros(Math.abs(c.importe))} · ${c.fecha ? esc(fmt(toDate(c.fecha), { day: 'numeric', month: 'short' })) : ''}${c.quien ? ' · pagó ' + esc(apodoDe(c.quien)) : ''}</small></div>${admin ? `<button class="mini" data-descomprar="${esc(it.id)}" title="Deshacer">↺</button>` : ''}</div>`; }).join('')}</details>` : ''}`;
  }
  function editorCompra(id) {
    const it = id ? (S.compras || []).find(x => x.id === id) : null;
    formModal(it ? 'Cambiar' : 'Algo que haga falta comprar', [
      { k: 'que', label: 'Qué', req: true, ph: 'Ej.: cuerdas de bajo, baquetas, cable XLR' },
      { k: 'precio', label: 'Precio aproximado (€, opcional)', ph: '0' },
      { k: 'urgente', label: '¿Es urgente?', type: 'select', opts: [['', 'No'], ['1', 'Sí, para el próximo ensayo']] },
      { k: 'nota', label: 'Nota (opcional)', ph: 'Ej.: calibre 45-105, tienda X' }
    ], it ? { ...it, precio: it.precio ? String(it.precio) : '', urgente: it.urgente ? '1' : '' } : {}, (v) => {
      const precio = parseFloat(String(v.precio || '').replace(',', '.'));
      const datos = { que: v.que, precio: precio > 0 ? Math.round(precio * 100) / 100 : '', urgente: v.urgente === '1', nota: v.nota };
      it ? enviarCol('compra', it.id, 'edit', datos, 'Guardado') : enviarCol('compra', 'b:' + nuevoId(), 'add', datos, 'Añadido a la lista de la compra 🛒');
    }, it ? () => enviarCol('compra', it.id, 'del', null, 'Quitado de la lista') : null);
  }
  function marcarComprado(id) {
    const it = (S.compras || []).find(x => x.id === id); if (!it) return;
    formModal('Comprado: ' + it.que, [
      { k: 'precio', label: 'Lo que costó de verdad (€)', req: true, ph: '0,00' },
      { k: 'quien', label: 'Quién lo pagó', type: 'select', opts: [['', 'La banda (de la caja)'], ...nombresBanda()] },
      { k: 'fecha', label: 'Fecha', type: 'date', def: isoDay(new Date()) }
    ], { precio: it.precio ? String(it.precio) : '' }, async (v) => {
      const imp = parseFloat(String(v.precio).replace(',', '.'));
      if (!(imp > 0)) return toast('Pon lo que costó');
      try {
        const f = await firmaGestor(); setSesion(S.perfil.nombre, f.av, true);
        const m = { fecha: v.fecha, concepto: 'Compra: ' + it.que, quien: v.quien, importe: -Math.round(imp * 100) / 100, compra: it.id };
        await enviarRespuesta({ tipo: 'caja', ensayo: 'k:' + it.id, respuesta: 'add', detalle: JSON.stringify({ m, ...f }) });
        toast('Comprado ✓ · apuntado en gastos'); if (window.ARTE) ARTE.sonido('nota');
      } catch (e) { if (e.message !== 'cancelado') toast(e.message); }
      renderPanel(); render();
    });
  }
  async function deshacerCompra(id) {
    const it = (S.compras || []).find(x => x.id === id); if (!it) return;
    if (!confirm(`¿Deshacer la compra de «${it.que}»? Se quita el gasto de la caja y vuelve a la lista.`)) return;
    try {
      const f = await firmaGestor(); setSesion(S.perfil.nombre, f.av, true);
      await enviarRespuesta({ tipo: 'caja', ensayo: 'k:' + it.id, respuesta: 'del', detalle: JSON.stringify({ m: { concepto: 'Compra: ' + it.que }, ...f }) });
      toast('Vuelve a la lista de la compra');
    } catch (e) { if (e.message !== 'cancelado') toast(e.message); }
    renderPanel(); render();
  }
  function seccionCaja() {
    const saldo = S.caja.reduce((t, c) => t + c.importe, 0);
    const porPersona = {};
    S.caja.filter(c => c.quien && c.importe > 0).forEach(c => { porPersona[c.quien] = (porPersona[c.quien] || 0) + c.importe; });
    return `<h1 class="h-title" style="margin:6px 0 4px">Caja</h1>
      <div class="next" style="margin-top:12px"><div class="kicker">Saldo de la banda</div><div class="when ${saldo < 0 ? 'neg' : ''}">${euros(saldo)}</div>
        <div class="meta">${S.caja.length} movimiento${S.caja.length === 1 ? "" : "s"}</div></div>
      ${Object.keys(porPersona).length ? `<div class="section-label"><span>Lo que ha puesto cada uno</span></div>
        <div class="att-list">${Object.entries(porPersona).sort((a, b) => b[1] - a[1]).map(([q, n]) => `<div class="att"><span class="att-p">${avatar(q)}<b>${esc(apodoDe(q))}</b></span><span class="chip ok">${euros(n)}</span></div>`).join('')}</div>` : ''}
      ${bloqueCompras(saldo)}
      <div class="section-label"><span>Movimientos</span></div>
      ${puedeCaja() ? `<div class="btns2" style="margin:0 0 12px"><button class="btn" data-caja="nuevo-in">+ Entra dinero</button><button class="btn sec" data-caja="nuevo-out">− Gasto</button></div>` : ''}
      ${S.caja.length ? `<div class="att-list">${S.caja.map(c => `<div class="att${puedeCaja() ? ' caja-ed' : ''}" ${puedeCaja() ? `data-caja="${esc(c.id)}" role="button"` : ''}><span><b>${esc(c.concepto || '—')}</b><small>${c.fecha ? esc(fmt(toDate(c.fecha), { day: 'numeric', month: 'short', year: 'numeric' })) : ''}${c.quien ? ' · ' + esc(apodoDe(c.quien)) : ''}</small></span>
        <span class="importe ${c.importe < 0 ? 'neg' : 'pos'}">${c.importe > 0 ? '+' : ''}${euros(c.importe)}${puedeCaja() ? ' <span class="caja-lapiz">✎</span>' : ''}</span></div>`).join('')}</div>
        ${puedeCaja() ? '<p class="hint">Toca un movimiento para cambiarlo o borrarlo. Se firma con tu contraseña y queda en el Historial.</p>' : ''}`
      : `<p class="empty-state">Aún no hay movimientos.${puedeCaja() ? ' Apunta el primero con los botones de arriba.' : ` ${esc(ADMIN())} los apunta desde la app.`}</p>`}`;
  }

  function editorCaja(id) {
    const nuevo = id.startsWith('nuevo');
    const c = nuevo ? { fecha: isoDay(new Date()), concepto: '', quien: '', importe: 0 } : (S.caja.find(x => x.id === id) || null);
    if (!c) return;
    const sale = nuevo ? id === 'nuevo-out' : c.importe < 0;
    const m = document.getElementById('modal');
    const ms = (CFG.miembros || []).map(x => x.nombre);
    m.innerHTML = `<div class="modal-in">
      <div class="eq-head"><b style="text-transform:none;font-size:22px">${nuevo ? 'Nuevo movimiento' : 'Cambiar movimiento'}</b><button class="mini" data-act="cerrar-modal">✕</button></div>
      <form id="caja-form" style="display:grid;gap:10px">
        <div class="seg" id="caja-tipo"><button type="button" data-v="in" class="${sale ? '' : 'on'}">Entra dinero</button><button type="button" data-v="out" class="${sale ? 'on' : ''}">Gasto</button></div>
        <label class="lab">Importe (€)<input id="caja-imp" class="inp" type="text" inputmode="decimal" value="${c.importe ? Math.abs(c.importe) : ''}" placeholder="0,00"></label>
        <label class="lab">Concepto<input id="caja-con" class="inp" maxlength="80" value="${esc(c.concepto)}" placeholder="Ej.: cuota de diciembre, cuerdas, alquiler local"></label>
        <label class="lab">Quién<select id="caja-quien" class="inp"><option value="">La banda</option>${ms.map(n => `<option ${c.quien === n ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select></label>
        <label class="lab">Fecha<input id="caja-fecha" class="inp" type="date" value="${esc(c.fecha || isoDay(new Date()))}"></label>
        <button class="btn" type="submit">Guardar</button>
        ${nuevo ? '' : '<button class="btn sec" type="button" id="caja-borrar" style="color:#d93025">Borrar movimiento</button>'}
      </form></div>`;
    m.classList.add('open');
    const tipo = m.querySelector('#caja-tipo');
    tipo.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; tipo.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); });
    const enviar = async (op, mov) => {
      try {
        const f = await firmaGestor();
        setSesion(S.perfil.nombre, f.av, true);
        const idMov = nuevo ? 'a:' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6) : id;
        await enviarRespuesta({ tipo: 'caja', ensayo: idMov, respuesta: op, detalle: JSON.stringify({ m: mov, ...f }) });
        m.classList.remove('open');
        toast(op === 'del' ? 'Movimiento borrado' : 'Caja actualizada 💶');
      } catch (e) { if (e.message !== 'cancelado') toast(e.message); else m.classList.add('open'); }
      renderPanel(); render();
    };
    m.querySelector('#caja-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const imp = parseFloat(String(m.querySelector('#caja-imp').value).replace(',', '.'));
      const con = m.querySelector('#caja-con').value.trim();
      if (!(imp > 0)) return toast('Pon un importe mayor que 0');
      if (!con) return toast('Pon un concepto');
      const out = tipo.querySelector('.on').dataset.v === 'out';
      enviar(nuevo ? 'add' : 'edit', { fecha: m.querySelector('#caja-fecha').value, concepto: con, quien: m.querySelector('#caja-quien').value, importe: Math.round((out ? -imp : imp) * 100) / 100 });
    });
    const borrar = m.querySelector('#caja-borrar');
    if (borrar) borrar.addEventListener('click', () => { if (confirm('¿Borrar este movimiento de la caja?')) enviar('del', { concepto: c.concepto, importe: c.importe }); });
  }


  /* ================= Redes, contactos, préstamos y cuotas ================= */
  const nuevoId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const nombresBanda = () => (CFG.miembros || []).map(m => m.nombre);
  function procesarColecciones(rows) {
    const col = { post: new Map(), contacto: new Map(), prestamo: new Map(), propuesta: new Map(), compra: new Map(), coment: new Map(), mapa: new Map(), pistas: new Map(), chat: new Map(), idea: new Map(), rec: new Map() };
    const recVotos = {};
    const ideaVotos = {};
    const reac = {}, retos = {}, lecciones = {};
    const cuotaAviso = {};
    const admin = ADMIN();
    for (const r of rows) {
      if (!r.nombre) continue;
      if (r.tipo === 'cuota' && r.ensayo) { (cuotaAviso[r.ensayo] = cuotaAviso[r.ensayo] || {})[r.nombre] = r.respuesta !== 'no'; continue; }
      if (r.tipo === 'reto' && r.ensayo) { const w = retos[r.ensayo] = retos[r.ensayo] || {}; if (r.respuesta === 'no') delete w[r.nombre]; else w[r.nombre] = r.t; continue; }
      if (r.tipo === 'leccion' && r.ensayo) { (lecciones[r.nombre] = lecciones[r.nombre] || {})[r.ensayo] = r.t; continue; }
      if (r.tipo === 'recvoto' && r.ensayo) { const v = new Set(recVotos[r.ensayo] || []); if (r.respuesta === 'del') v.delete(r.nombre); else v.add(r.nombre); recVotos[r.ensayo] = [...v]; continue; }
      if (r.tipo === 'ideavoto' && r.ensayo) { const v = new Set(ideaVotos[r.ensayo] || []); if (r.respuesta === 'del') v.delete(r.nombre); else v.add(r.nombre); ideaVotos[r.ensayo] = [...v]; continue; }
      if (r.tipo === 'reac' && r.ensayo) { const e = (leerJSON(r.detalle) || {}).e; const m = reac[r.ensayo] = reac[r.ensayo] || {}; if (r.respuesta === 'del' || !e) delete m[r.nombre]; else m[r.nombre] = String(e).slice(0, 8); continue; }
      const m = col[r.tipo]; if (!m || !r.ensayo) continue;
      const op = r.respuesta || 'add', cur = m.get(r.ensayo);
      const d = leerJSON(r.detalle) || {};
      const dueño = cur ? cur.autor : r.nombre;
      const implicado = cur && r.tipo === 'prestamo' && (cur.de === r.nombre || cur.a === r.nombre);
      if (op === 'add') { if (!cur) m.set(r.ensayo, { ...d, id: r.ensayo, autor: r.nombre, t: r.t, estado: r.tipo === 'idea' ? (d.estado || 'nueva') : r.tipo === 'post' ? 'pendiente' : 'activo' }); }
      else if (!cur) continue;
      else if (op === 'edit') { if (r.nombre === dueño || r.nombre === admin || implicado || r.tipo === 'mapa') m.set(r.ensayo, { ...cur, ...d, id: cur.id, autor: cur.autor, porQuien: r.nombre, tEd: r.t }); }
      else if (op === 'del') { if (r.nombre === dueño || r.nombre === admin) m.delete(r.ensayo); }
      else if (op === 'hecho' || op === 'pendiente') m.set(r.ensayo, { ...cur, estado: op, porQuien: r.nombre });
      else if (op === 'cerrar' || op === 'abrir') { if (r.nombre === dueño || r.nombre === admin) m.set(r.ensayo, { ...cur, cerrada: op === 'cerrar' }); }
      else if (op === 'devuelto' || op === 'activo') { if (r.nombre === dueño || r.nombre === admin || implicado) m.set(r.ensayo, { ...cur, estado: op, cuando: r.t, porQuien: r.nombre }); }
    }
    S.posts = [...col.post.values()].sort((a, b) => (a.fecha || '').localeCompare(b.fecha || ''));
    S.contactos = [...col.contacto.values()].sort((a, b) => (a.rol || '').localeCompare(b.rol || '') || (a.nombre || '').localeCompare(b.nombre || ''));
    S.prestamos = [...col.prestamo.values()].sort((a, b) => b.t - a.t);
    S.comentarios = [...col.coment.values()].sort((a, b) => a.t - b.t);
    S.retos = retos; S.lecciones = lecciones;
    S.ideas = [...col.idea.values()].filter(i => i.titulo).map(i => ({ ...i, titulo: String(i.titulo).slice(0, 80), texto: String(i.texto || '').slice(0, 3000), enlace: safeUrl(i.enlace) || '' })).sort((a, b) => b.t - a.t);
    S.ideaVotos = ideaVotos;
    S.recs = [...col.rec.values()].filter(x => x.titulo).map(x => ({ ...x, clase: x.clase === 'escuchar' ? 'escuchar' : 'tocar', titulo: String(x.titulo).slice(0, 80), texto: String(x.texto || '').slice(0, 2000),
      canciones: (Array.isArray(x.canciones) ? x.canciones : []).slice(0, 60).map(c => ({ t: String((c && c.t) || '').slice(0, 80), a: String((c && c.a) || '').slice(0, 80), link: safeUrl(c && c.link) })).filter(c => c.t) })).sort((a, b) => b.t - a.t);
    S.recVotos = recVotos;
    S.chat = [...col.chat.values()].filter(m => m.texto).sort((a, b) => a.t - b.t);
    S.reacciones = reac;
    S.pistas = Object.fromEntries([...col.pistas.values()].map(m => [m.cancion, m]));
    S.mapas = Object.fromEntries([...col.mapa.values()].map(m => [m.cancion, m]));
    S.compras = [...col.compra.values()].sort((a, b) => (b.urgente ? 1 : 0) - (a.urgente ? 1 : 0) || a.t - b.t);
    S.propuestasApp = [...col.propuesta.values()].map(p => ({ id: p.id, titulo: String(p.titulo || '').trim(), artista: String(p.artista || '').trim(), url: safeUrl(p.enlace), por: p.autor, cerrada: !!p.cerrada, app: true, autor: p.autor })).filter(p => p.titulo);
    S.cuotaAviso = cuotaAviso;
    // Colores únicos: el primero que elige un color se lo queda; si otro lo pide después, no se le da
    const colores = {}, dueñoColor = {};
    rows.filter(r => r.tipo === 'color' && r.nombre && /^#[0-9a-f]{6}$/i.test(r.respuesta)).sort((a, b) => a.t - b.t).forEach(r => {
      const c = r.respuesta.toLowerCase();
      if (dueñoColor[c] && dueñoColor[c] !== r.nombre) return;
      if (colores[r.nombre]) delete dueñoColor[colores[r.nombre]];
      colores[r.nombre] = c; dueñoColor[c] = r.nombre;
    });
    // Los que no han elegido reciben uno libre, distinto del de los demás
    (CFG.miembros || []).forEach((m, i) => {
      if (colores[m.nombre]) return;
      const bi = MIEMBROS_BASE.findIndex(x => x.nombre === m.nombre), pi = (bi >= 0 ? bi : i) % COLORES_AV.length;   // mismo color aunque se quite a alguien
      const c = [COLORES_AV[pi], ...COLORES_MIEMBRO].find(x => !dueñoColor[x.toLowerCase()]) || COLORES_AV[pi];
      colores[m.nombre] = c.toLowerCase(); dueñoColor[c.toLowerCase()] = m.nombre;
    });
    S.coloresMiembro = colores; S.dueñoColor = dueñoColor;
  }
  async function enviarCol(tipo, id, op, datos, msg) {
    try { await enviarRespuesta({ tipo, ensayo: id, respuesta: op, detalle: datos ? JSON.stringify(datos) : '' }); if (msg) toast(msg); }
    catch (e) { toast('No se pudo: ' + e.message); }
    renderPanel(); render();
  }
  /* Formulario genérico en ventana */
  function formModal(titulo, campos, val, onOk, onBorrar) {
    const m = document.getElementById('modal');
    const campo = (c) => {
      const v = val[c.k] ?? c.def ?? '';
      if (c.type === 'select') return `<label class="lab">${c.label}<select class="inp" data-k="${c.k}">${c.opts.map(o => { const [ov, ot] = Array.isArray(o) ? o : [o, o]; return `<option value="${esc(ov)}" ${String(v) === String(ov) ? 'selected' : ''}>${esc(ot)}</option>`; }).join('')}</select></label>`;
      if (c.type === 'textarea') return `<label class="lab">${c.label}<textarea class="inp" rows="3" data-k="${c.k}" placeholder="${esc(c.ph || '')}">${esc(v)}</textarea></label>`;
      return `<label class="lab">${c.label}<input class="inp" data-k="${c.k}" type="${c.type || 'text'}" ${c.type === 'tel' ? 'inputmode="tel"' : ''} value="${esc(v)}" placeholder="${esc(c.ph || '')}" maxlength="${c.max || 120}"></label>`;
    };
    m.innerHTML = `<div class="modal-in">
      <div class="eq-head"><b style="text-transform:none;font-size:22px">${esc(titulo)}</b><button class="mini" data-act="cerrar-modal">✕</button></div>
      <form id="gen-form" style="display:grid;gap:10px">${campos.map(campo).join('')}
        <button class="btn" type="submit">Guardar</button>
        ${onBorrar ? '<button class="btn sec" type="button" id="gen-borrar" style="color:#d93025">Borrar</button>' : ''}</form></div>`;
    m.classList.add('open');
    m.querySelector('#gen-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const out = {}; m.querySelectorAll('[data-k]').forEach(i => { out[i.dataset.k] = i.value.trim(); });
      const falta = campos.find(c => c.req && !out[c.k]);
      if (falta) return toast('Falta: ' + falta.label);
      m.classList.remove('open'); onOk(out);
    });
    const b = m.querySelector('#gen-borrar');
    if (b) b.addEventListener('click', () => { if (confirm('¿Seguro que quieres borrarlo?')) { m.classList.remove('open'); onBorrar(); } });
  }
  const puedeTocar = (x) => x && (x.autor === S.perfil.nombre || esAdmin());
  const copiar = (txt) => (navigator.clipboard ? navigator.clipboard.writeText(txt) : Promise.reject()).then(() => toast('Texto copiado')).catch(() => prompt('Copia esto:', txt));

  /* ---------- Redes sociales ---------- */
  const REDES = { instagram: '📸 Instagram', tiktok: '🎵 TikTok', youtube: '▶️ YouTube', facebook: '👍 Facebook', x: '✖️ X', otra: '🌐 Otra' };
  const fechaCorta = (f) => f ? fmt(toDate(f), { weekday: 'short', day: 'numeric', month: 'short' }) : 'sin fecha';
  function planAnuncio(e) {
    const f = toDate(e.fecha), dia = (n) => { const d = new Date(f); d.setDate(d.getDate() + n); return isoDay(d); };
    const fechaTxt = fmt(f, { weekday: 'long', day: 'numeric', month: 'long' });
    const lugar = e.lugar || 'la sala', hora = e.inicio ? ' a las ' + e.inicio : '';
    return [
      { n: -14, red: 'instagram', texto: `Cartel del concierto en ${lugar}`, copy: `🔥 ¡Concierto! Resakon en ${lugar} el ${fechaTxt}${hora}. Apuntadlo y traed a vuestra gente 🤘 #Resakon #rock #directo` },
      { n: -10, red: 'tiktok', texto: 'Vídeo corto de un ensayo (15-30 s del mejor tema)', copy: `Así suena lo que vamos a tocar en ${lugar} 👀 ${fechaTxt} 🔊 #Resakon #ensayo #banda` },
      { n: -7, red: 'instagram', texto: 'Presentar a un miembro de la banda (foto + instrumento)', copy: `Os presentamos a quien estará dándolo todo en ${lugar} el ${fechaTxt} 🎸🥁🎹 #Resakon` },
      { n: -3, red: 'instagram', texto: 'Story con cuenta atrás y el setlist en secreto', copy: `¡3 días! ⏳ ${lugar}, ${fechaTxt}${hora}. ¿Qué canción queréis que toquemos? 👇` },
      { n: -1, red: 'instagram', texto: 'Recordatorio: mañana tocamos (hora y dirección)', copy: `MAÑANA 🔥 Resakon en ${lugar}${hora}. ¡Os esperamos! 🤘` },
      { n: 0, red: 'instagram', texto: 'Stories en directo: prueba de sonido y concierto', copy: `Ya estamos en ${lugar} 🎶 ¡Hoy se lía! #Resakon` },
      { n: 1, red: 'instagram', texto: 'Fotos y vídeo del concierto + dar las gracias a la sala', copy: `GRACIAS ${lugar} ❤️ Qué noche. Gracias a todos los que vinisteis 🙌 #Resakon` }
    ].map(x => ({ ...x, fecha: dia(x.n) }));
  }
  function seccionRedes() {
    const hoy = isoDay(new Date());
    const pend = S.posts.filter(p => p.estado !== 'hecho');
    const hechos = S.posts.filter(p => p.estado === 'hecho').slice(-10).reverse();
    const conc = futuros().filter(e => e.tipo === 'concierto').slice(0, 2);
    const fila = (p) => `<div class="post ${p.estado === 'hecho' ? 'hecho' : ''} ${p.estado !== 'hecho' && p.fecha && p.fecha < hoy ? 'tarde' : ''}">
        <button class="post-ok" data-post-estado="${esc(p.id)}" title="Marcar como hecho">${p.estado === 'hecho' ? '✓' : ''}</button>
        <div class="post-t"><b>${esc(p.texto || '—')}</b>
          <small>${esc(REDES[p.red] || p.red || '')} · ${esc(fechaCorta(p.fecha))}${p.quien ? ' · ' + esc(apodoDe(p.quien)) : ' · <i>sin asignar</i>'}${p.estado !== 'hecho' && p.fecha && p.fecha < hoy ? ' · ⚠️ con retraso' : ''}</small>
          ${p.copy ? `<button class="mini-link" data-copiar="${esc(p.copy)}">Copiar texto sugerido</button>` : ''}</div>
        <button class="mini" data-post="${esc(p.id)}">✎</button></div>`;
    return `<h1 class="h-title" style="margin:6px 0 4px">Redes sociales</h1>
      ${bloqueIGBanda()}
      <div class="section-label"><span>Publicaciones</span></div>
      <button class="btn" data-post="nuevo" style="margin:0 0 4px">+ Publicación</button>
      <div class="section-label"><span>Por publicar</span><span>${pend.length}</span></div>
      ${pend.length ? pend.map(fila).join('') : '<p class="empty-state">No hay publicaciones pendientes.</p>'}
      ${conc.map(e => { const k = claveEv(e); const ya = S.posts.some(p => p.ev === k);
        return `<div class="section-label"><span>Anunciar ${esc(e.lugar || 'el concierto')} · ${esc(fechaCorta(e.fecha))}</span></div>
        <div class="plan-anuncio">${planAnuncio(e).map(x => `<div class="pa"><span class="pa-d">${x.n === 0 ? 'Día D' : (x.n > 0 ? '+' : '') + x.n + ' d'}</span><div><b>${esc(x.texto)}</b><small>${esc(REDES[x.red])} · ${esc(fechaCorta(x.fecha))}</small><button class="mini-link" data-copiar="${esc(x.copy)}">Copiar texto</button></div></div>`).join('')}
        ${ya ? '<p class="hint">✓ Este plan ya está en el calendario de publicaciones.</p>' : `<button class="btn sec" data-plan-redes="${esc(k)}">Añadir este plan al calendario</button>`}</div>`; }).join('')}
      ${hechos.length ? `<div class="section-label"><span>Ya publicado</span></div>${hechos.map(fila).join('')}` : ''}`;
  }
  function editorPost(id) {
    const p = id === 'nuevo' ? null : S.posts.find(x => x.id === id);
    if (p && !puedeTocar(p) && p.quien !== S.perfil.nombre) return toast('Solo puede cambiarla quien la creó o ' + ADMIN());
    formModal(p ? 'Cambiar publicación' : 'Nueva publicación', [
      { k: 'texto', label: 'Qué se publica', req: true, ph: 'Ej.: cartel del concierto' },
      { k: 'red', label: 'Red', type: 'select', opts: Object.entries(REDES) },
      { k: 'fecha', label: 'Cuándo', type: 'date', def: isoDay(new Date()) },
      { k: 'quien', label: 'Quién lo sube', type: 'select', opts: [['', 'Sin asignar'], ...nombresBanda()] },
      { k: 'copy', label: 'Texto para la publicación (opcional)', type: 'textarea' }
    ], p || { quien: S.perfil.nombre }, (v) => p ? enviarCol('post', p.id, 'edit', v, 'Publicación guardada') : enviarCol('post', 'p:' + nuevoId(), 'add', v, 'Publicación añadida 📸'),
    p && puedeTocar(p) ? () => enviarCol('post', p.id, 'del', null, 'Publicación borrada') : null);
  }
  async function añadirPlanRedes(k) {
    const e = S.data.eventos.find(x => claveEv(x) === k); if (!e) return;
    for (const x of planAnuncio(e)) {
      try { await enviarRespuesta({ tipo: 'post', ensayo: 'p:' + nuevoId(), respuesta: 'add', detalle: JSON.stringify({ texto: x.texto, red: x.red, fecha: x.fecha, quien: '', copy: x.copy, ev: k }) }); }
      catch (err) { toast('No se pudo: ' + err.message); break; }
    }
    toast('Plan añadido: repartíos quién sube cada cosa'); renderPanel(); render();
  }

  /* ---------- Contactos ---------- */
  const ROLES = ['Técnico de sonido', 'Fotógrafo/a', 'Vídeo', 'Tienda de música', 'Alquiler de equipo', 'Local de ensayo', 'Sala / programador', 'Diseño / cartelería', 'Prensa / radio', 'Otro'];
  function seccionContactos() {
    const grupos = {};
    S.contactos.forEach(c => { (grupos[c.rol || 'Otro'] = grupos[c.rol || 'Otro'] || []).push(c); });
    const tel = (t) => String(t || '').replace(/[^\d+]/g, '');
    const wa = (t) => { let n = tel(t).replace(/^\+/, ''); if (/^[6789]\d{8}$/.test(n)) n = '34' + n; return n; };
    return `<h1 class="h-title" style="margin:6px 0 4px">Contactos</h1>
      <button class="btn" data-contacto="nuevo" style="margin:10px 0 4px">+ Contacto</button>
      ${S.contactos.length ? Object.entries(grupos).map(([rol, cs]) => `<div class="section-label"><span>${esc(rol)}</span></div>
        ${cs.map(c => `<div class="contacto"><div class="ct-h"><div><b>${esc(c.nombre)}</b>${c.notas ? `<small>${esc(c.notas)}</small>` : ''}</div><button class="mini" data-contacto="${esc(c.id)}">✎</button></div>
          <div class="ct-b">${c.tel ? `<button class="chip-f" data-url="tel:${esc(tel(c.tel))}">📞 Llamar</button><button class="chip-f" data-url="https://wa.me/${esc(wa(c.tel))}">💬 WhatsApp</button>` : ''}
          ${c.email ? `<button class="chip-f" data-url="mailto:${esc(c.email)}">✉️ Email</button>` : ''}${c.web ? `<button class="chip-f" data-url="${esc(safeUrl(c.web))}">🌐 Web</button>` : ''}</div></div>`).join('')}`).join('')
      : '<p class="empty-state">Aún no hay contactos. Añadid el técnico de sonido, la tienda de música…</p>'}
      <p class="hint">Solo contactos de trabajo (tiendas, técnicos, salas). Como la hoja de Google es accesible con el enlace, no pongáis números personales de nadie que no esté de acuerdo.</p>`;
  }
  function editorContacto(id) {
    const c = id === 'nuevo' ? null : S.contactos.find(x => x.id === id);
    if (c && !puedeTocar(c)) return toast('Solo puede cambiarlo quien lo añadió o ' + ADMIN());
    formModal(c ? 'Cambiar contacto' : 'Nuevo contacto', [
      { k: 'nombre', label: 'Nombre', req: true, ph: 'Ej.: Pablo (sonido L\'ampli)' },
      { k: 'rol', label: 'Qué hace', type: 'select', opts: ROLES },
      { k: 'tel', label: 'Teléfono', type: 'tel', ph: '600 000 000' },
      { k: 'email', label: 'Email', type: 'email' },
      { k: 'web', label: 'Web o Instagram', ph: 'https://…' },
      { k: 'notas', label: 'Notas', ph: 'Ej.: cobra 50 € por bolo, avisar con 2 semanas' }
    ], c || {}, (v) => c ? enviarCol('contacto', c.id, 'edit', v, 'Contacto guardado') : enviarCol('contacto', 'c:' + nuevoId(), 'add', v, 'Contacto añadido'),
    c ? () => enviarCol('contacto', c.id, 'del', null, 'Contacto borrado') : null);
  }

  /* ================= Ideas de la banda (canciones, álbumes, letras, riffs…) ================= */
  const TIPOS_IDEA = [['cancion', '🎵', 'Canción'], ['album', '💿', 'Álbum'], ['letra', '✍️', 'Letra'], ['riff', '🎸', 'Riff o melodía'], ['nombre', '🏷️', 'Nombre o título'], ['concepto', '🎨', 'Portada o concepto'], ['otro', '💡', 'Otra cosa']];
  const ESTADOS_IDEA = [['nueva', 'Nueva'], ['marcha', 'En marcha'], ['hecha', 'Hecha'], ['aparcada', 'Aparcada']];
  const tipoIdea = (k) => TIPOS_IDEA.find(t => t[0] === k) || TIPOS_IDEA[6];
  function seccionIdeas() {
    const yo = S.perfil.nombre, todas = S.ideas || [], ap = S.ideaApartado;
    const puede = yo && respuestasOK();
    const deTipo = (k) => todas.filter(i => i.tipo === k);
    if (!ap) {
      // Portada: un apartado por cada tipo de idea
      const recientes = todas.slice(0, 3);
      return `<h1 class="h-title" style="margin:6px 0 4px">Ideas</h1>
        <p class="hint" style="margin-top:0">El cuaderno de la banda, por apartados. Cada idea sale con el color y el nombre de quien la tuvo.</p>
        <div class="idea-aps">${TIPOS_IDEA.map(([k, e, n]) => { const l = deTipo(k), autores = [...new Set(l.map(i => i.autor))];
          return `<button class="idea-ap" data-ideaap="${k}"><span class="idea-ap-e">${e}</span><b>${esc(PLURAL_IDEA[k])}</b>
            <small>${l.length ? `${l.length} idea${l.length > 1 ? 's' : ''}` : 'Vacío'}</small>
            <span class="idea-ap-gente">${autores.slice(0, 5).map(a => `<i style="background:${colorMiembro(a)}" title="${esc(apodoDe(a))}"></i>`).join('')}</span></button>`; }).join('')}</div>
        ${recientes.length ? `<div class="section-label"><span>Lo último</span></div><div class="ideas">${recientes.map(tarjetaIdea).join('')}</div>` : ''}`;
    }
    const t = tipoIdea(ap);
    const orden = S.ideaOrden || 'nuevas', soloMias = !!S.ideaMias;
    let lista = deTipo(ap).filter(i => !soloMias || i.autor === yo);
    const aparcadas = lista.filter(i => i.estado === 'aparcada').length;
    if (!S.ideaVerAparcadas) lista = lista.filter(i => i.estado !== 'aparcada');
    const apoyos = (i) => ((S.ideaVotos || {})[i.id] || []).length;
    lista.sort(orden === 'apoyos' ? (a, b) => apoyos(b) - apoyos(a) || b.t - a.t : (a, b) => b.t - a.t);
    return `<button class="lnk idea-volver" data-ideaap="">‹ Todas las ideas</button>
      <div class="idea-ap-cab"><span>${t[1]}</span><h1 class="h-title" style="margin:0">${esc(PLURAL_IDEA[ap])}</h1></div>
      ${puede ? `<button class="btn" data-idea="nueva" style="margin:8px 0 10px">${t[1]} Apuntar ${esc(UNA_IDEA[ap])}</button>` : ''}
      <div class="idea-orden"><div class="seg">${[['nuevas', 'Más nuevas'], ['apoyos', 'Más apoyadas']].map(([k, l]) => `<button class="${orden === k ? 'on' : ''}" data-ideaord="${k}">${l}</button>`).join('')}<button class="${soloMias ? 'on' : ''}" data-act="idea-mias">Mías</button></div>
        ${aparcadas ? `<button class="lnk" data-act="idea-aparcadas">${S.ideaVerAparcadas ? 'Ocultar' : 'Ver'} aparcadas (${aparcadas})</button>` : ''}</div>
      ${lista.length ? `<div class="ideas">${lista.map(tarjetaIdea).join('')}</div>`
        : `<div class="vacio"><p>${soloMias ? 'No has apuntado nada aquí todavía.' : `Todavía no hay ${esc(PLURAL_IDEA[ap].toLowerCase())}. ¡Apunta la primera!`}</p></div>`}`;
  }
  const PLURAL_IDEA = { cancion: 'Canciones', album: 'Álbumes', letra: 'Letras', riff: 'Riffs y melodías', nombre: 'Nombres y títulos', concepto: 'Portadas y conceptos', otro: 'Otras ideas' };
  const UNA_IDEA = { cancion: 'una canción', album: 'un álbum', letra: 'una letra', riff: 'un riff o melodía', nombre: 'un nombre o título', concepto: 'una portada o concepto', otro: 'otra idea' };
  function tarjetaIdea(i) {
    const yo = S.perfil.nombre, col = colorMiembro(i.autor), t = tipoIdea(i.tipo);
    const votos = (S.ideaVotos || {})[i.id] || [], mio = votos.includes(yo);
    const abierta = S.ideaAbierta === i.id;
    const ncom = (S.comentarios || []).filter(x => x.sobre === 'idea:' + i.id).length;
    const album = i.album && (S.ideas || []).find(x => x.id === i.album);
    const deAlbum = i.tipo === 'album' ? (S.ideas || []).filter(x => x.album === i.id) : [];
    const est = ESTADOS_IDEA.find(e => e[0] === (i.estado || 'nueva')) || ESTADOS_IDEA[0];
    const hace = new Date(i.t).toLocaleDateString('es-ES', { day: 'numeric', month: 'short' });
    const texto = String(i.texto || '');
    return `<article class="idea ${abierta ? 'abierta' : ''} est-${est[0]}" style="--ic:${col}">
      <button class="idea-cab" data-ideaver="${esc(i.id)}" aria-expanded="${abierta}">
        <span class="idea-autor">${avatar(i.autor, 30)}<span><b>${esc(apodoDe(i.autor))}</b><small>${esc(hace)}${i.tEd ? ' · editada' : ''}</small></span></span>
        <span class="idea-tipo">${t[1]} ${esc(t[2])}</span>
      </button>
      <h3>${esc(i.titulo || 'Sin título')}</h3>
      ${album ? `<p class="idea-alb">💿 Para el álbum <b>${esc(album.titulo)}</b></p>` : ''}
      ${texto ? `<p class="idea-txt">${abierta || texto.length < 160 ? esc(texto).replace(/\n/g, '<br>') : esc(texto.slice(0, 150)) + '… <button class="lnk" data-ideaver="' + esc(i.id) + '">leer más</button>'}</p>` : ''}
      ${deAlbum.length ? `<div class="idea-alb-lista"><small>Canciones de este álbum</small>${deAlbum.map((x, k) => `<span style="--ic:${colorMiembro(x.autor)}">${k + 1}. ${esc(x.titulo)}</span>`).join('')}</div>` : ''}
      ${i.enlace && abierta ? `<p><span class="cm-link" data-url="${esc(i.enlace)}">🔗 Abrir el enlace (maqueta, audio, foto…)</span></p>` : ''}
      <div class="idea-pie">
        <button class="idea-apoyo ${mio ? 'on' : ''}" data-ideavoto="${esc(i.id)}" ${!yo || !respuestasOK() ? 'disabled' : ''} title="${esc(votos.map(apodoDe).join(', ') || 'Nadie todavía')}">💡 ${mio ? 'Te gusta' : 'Apoyar'}${votos.length ? ' · ' + votos.length : ''}</button>
        <span class="idea-est">${esc(est[1])}</span>
        <button class="lnk" data-ideaver="${esc(i.id)}">💬 ${ncom || ''} ${abierta ? 'Cerrar' : 'Comentar'}</button>
        ${i.autor === yo || esAdmin() ? `<button class="mini" data-idea="${esc(i.id)}" aria-label="Cambiar la idea">✎</button>` : ''}
      </div>
      ${abierta ? `${votos.length ? `<p class="idea-apoyan">Apoyan: ${votos.map(v => `<b style="color:${colorMiembro(v)}">${esc(apodoDe(v))}</b>`).join(', ')}</p>` : ''}${bloqueComentarios('idea:' + i.id)}` : ''}
    </article>`;
  }
  function editorIdea(id) {
    const i = id === 'nueva' ? null : (S.ideas || []).find(x => x.id === id);
    if (i && !puedeTocar(i)) return toast('Solo puede cambiarla quien la apuntó o ' + ADMIN());
    const albumes = (S.ideas || []).filter(x => x.tipo === 'album');
    formModal(i ? 'Cambiar idea' : 'Nueva idea', [
      { k: 'tipo', label: 'Qué es', type: 'select', opts: TIPOS_IDEA.map(t => [t[0], t[1] + ' ' + t[2]]), def: S.ideaApartado || 'cancion' },
      { k: 'titulo', label: 'Título', req: true, ph: 'Ej.: «Luces de Puçol» o «Disco de verano»', max: 80 },
      { k: 'texto', label: 'Cuéntala', type: 'textarea', ph: 'De qué va, cómo suena, la letra, los acordes, la idea de portada…' },
      ...(albumes.length ? [{ k: 'album', label: 'Para el álbum (si es una canción)', type: 'select', opts: [['', '— Ninguno —'], ...albumes.filter(a => !i || a.id !== i.id).map(a => [a.id, a.titulo])] }] : []),
      { k: 'enlace', label: 'Enlace (opcional)', ph: 'Maqueta en Drive, nota de voz, Pinterest…', max: 300 },
      ...(i ? [{ k: 'estado', label: 'Cómo va', type: 'select', opts: ESTADOS_IDEA }] : [])
    ], i || {}, (v) => {
      v.enlace = v.enlace ? safeUrl(v.enlace) || '' : '';
      if (v.tipo === 'album') v.album = '';
      return i ? enviarCol('idea', i.id, 'edit', v, 'Idea guardada') : enviarCol('idea', 'i:' + nuevoId(), 'add', { ...v, estado: 'nueva' }, '💡 Idea apuntada');
    }, i ? () => enviarCol('idea', i.id, 'del', null, 'Idea borrada') : null);
  }

  /* ---------- Préstamos ---------- */
  function seccionPrestamos() {
    const act = S.prestamos.filter(p => p.estado !== 'devuelto');
    const dev = S.prestamos.filter(p => p.estado === 'devuelto').slice(0, 15);
    const yo = S.perfil.nombre;
    const fila = (p) => { const puede = p.de === yo || p.a === yo || puedeTocar(p);
      return `<div class="prest ${p.estado === 'devuelto' ? 'hecho' : ''}">
        <div class="pr-av">${avatar(p.de, 30)}<span>→</span>${avatar(p.a, 30)}</div>
        <div class="post-t"><b>${esc(p.que)}</b><small>${esc(apodoDe(p.de))} se lo ha dejado a ${esc(apodoDe(p.a))} · ${esc(fechaCorta(p.fecha))}${p.nota ? ' · ' + esc(p.nota) : ''}${p.estado === 'devuelto' ? ' · devuelto' : ''}</small></div>
        ${puede ? (p.estado === 'devuelto' ? `<button class="mini" data-prest-dev="${esc(p.id)}" title="Volver a marcar como prestado">↺</button>` : `<button class="btn sec" style="width:auto;padding:7px 10px;font-size:13px" data-prest-dev="${esc(p.id)}">Devuelto</button>`) : ''}
      </div>`; };
    const mio = act.filter(p => p.a === yo), dejado = act.filter(p => p.de === yo);
    return `<h1 class="h-title" style="margin:6px 0 4px">Préstamos</h1>
      <button class="btn" data-prestamo="nuevo" style="margin:10px 0 4px">+ Préstamo</button>
      ${yo && (mio.length || dejado.length) ? `<div class="aviso">${mio.length ? `Tienes ${mio.length} cosa${mio.length > 1 ? 's' : ''} de otros: ${mio.map(p => esc(p.que) + ' (' + esc(apodoDe(p.de)) + ')').join(', ')}. ` : ''}${dejado.length ? `Has dejado ${dejado.length}: ${dejado.map(p => esc(p.que) + ' (a ' + esc(apodoDe(p.a)) + ')').join(', ')}.` : ''}</div>` : ''}
      <div class="section-label"><span>Ahora mismo prestado</span><span>${act.length}</span></div>
      ${act.length ? act.map(fila).join('') : '<p class="empty-state">Nadie tiene nada de nadie. ¡Todo en su sitio!</p>'}
      ${dev.length ? `<div class="section-label"><span>Ya devuelto</span></div>${dev.map(fila).join('')}` : ''}`;
  }
  function editorPrestamo() {
    const yo = S.perfil.nombre, ms = nombresBanda();
    formModal('Nuevo préstamo', [
      { k: 'que', label: 'Qué', req: true, ph: 'Ej.: jack de 3 m, pedal de distorsión' },
      { k: 'de', label: 'De quién es', type: 'select', opts: ms, def: yo },
      { k: 'a', label: 'Quién lo tiene', type: 'select', opts: ms, def: ms.find(n => n !== yo) },
      { k: 'fecha', label: 'Desde', type: 'date', def: isoDay(new Date()) },
      { k: 'nota', label: 'Nota (opcional)', ph: 'Ej.: devolver en el próximo ensayo' }
    ], {}, (v) => { if (v.de === v.a) return toast('El dueño y quien lo tiene no pueden ser la misma persona'); enviarCol('prestamo', 'l:' + nuevoId(), 'add', v, 'Préstamo apuntado'); });
  }

  /* ---------- Cuotas mensuales ---------- */
  const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  const nombreMes = (ym) => { const [y, m] = ym.split('-').map(Number); return MESES[m - 1] + (y !== new Date().getFullYear() ? ' ' + y : ''); };
  const mesActual = () => isoDay(new Date()).slice(0, 7);
  function mesesCuota() {
    const c = S.cuotaCfg; if (!c || !c.desde) return [];
    const out = []; let [y, m] = c.desde.split('-').map(Number); const fin = mesActual();
    for (let i = 0; i < 60; i++) { const ym = `${y}-${pad(m)}`; if (ym > fin) break; out.push(ym); m++; if (m > 12) { m = 1; y++; } }
    return out;
  }
  const cuotaPagada = (mes, nombre) => (S.caja || []).some(c => c.id === `q:${mes}:${nombre}`);
  const cuotaDice = (mes, nombre) => !!((S.cuotaAviso || {})[mes] || {})[nombre];
  const miembrosCuota = () => { const c = S.cuotaCfg || {}; return nombresBanda().filter(n => !(c.exentos || []).includes(n)); };
  function cuotasPendientes(nombre) {
    if (!S.cuotaCfg || !miembrosCuota().includes(nombre)) return [];
    return mesesCuota().filter(m => !cuotaPagada(m, nombre));
  }
  function avisoCuota() {
    const yo = S.perfil.nombre; const p = yo ? cuotasPendientes(yo) : [];
    if (!p.length) return '';
    const imp = (S.cuotaCfg.importe || 0) * p.length;
    return `<button class="aviso aviso-cuota" data-sec="cuotas">💶 Te falta pagar la cuota de ${p.map(nombreMes).join(', ')} (${euros(imp)}). Toca para avisar a ${esc(ADMIN())} cuando la pagues.</button>`;
  }
  function seccionCuotas() {
    const c = S.cuotaCfg, admin = esAdmin(), caja = puedeCaja(), yo = S.perfil.nombre;
    if (!c) return `<h1 class="h-title" style="margin:6px 0 4px">Cuotas</h1>
      ${admin ? `<p class="hint">Pon cuánto paga cada uno al mes y desde cuándo. Cuando confirmes un pago, se apunta solo en la caja.</p><button class="btn" data-act="cuota-cfg">Configurar cuotas</button>`
        : `<p class="empty-state">${esc(ADMIN())} todavía no ha configurado las cuotas.</p>`}`;
    const meses = mesesCuota().slice(-6), ms = miembrosCuota();
    const celda = (m, n) => {
      const pag = cuotaPagada(m, n), dice = cuotaDice(m, n);
      const cls = pag ? 'ok' : dice ? 'dice' : 'no';
      const sim = pag ? '✓' : dice ? '⏳' : '✗';
      const clic = caja ? `data-cuota="${m}|${esc(n)}"` : (n === yo && !pag ? `data-cuota-yo="${m}"` : '');
      return `<td><button class="cq ${cls}" ${clic} ${clic ? '' : 'disabled'}>${sim}</button></td>`;
    };
    const mias = yo ? cuotasPendientes(yo) : [];
    const totalMes = (m) => ms.filter(n => cuotaPagada(m, n)).length;
    return `<h1 class="h-title" style="margin:6px 0 4px">Cuotas</h1>
      <p class="hint" style="margin-top:0">${euros(c.importe)} al mes por persona desde ${esc(nombreMes(c.desde))}. ✓ pagado · ⏳ dice que ha pagado (falta que ${esc(ADMIN())} lo confirme) · ✗ pendiente.</p>
      ${ms.includes(yo) ? (mias.length ? `<div class="aviso">Te falta: ${mias.map(m => `<b>${esc(nombreMes(m))}</b>${cuotaDice(m, yo) ? ' (avisado ⏳)' : ''}`).join(', ')}. Toca tu casilla cuando pagues para avisar a ${esc(ADMIN())}.</div>` : '<div class="aviso ok">✓ Estás al día con las cuotas.</div>') : ''}
      <div class="cuota-tabla"><table><thead><tr><th></th>${meses.map(m => `<th>${esc(nombreMes(m).slice(0, 3))}<small>${totalMes(m)}/${ms.length}</small></th>`).join('')}</tr></thead>
        <tbody>${ms.map(n => `<tr><th>${avatar(n, 26)}<span>${esc(apodoDe(n))}</span></th>${meses.map(m => celda(m, n)).join('')}</tr>`).join('')}</tbody></table></div>
      ${caja ? `<p class="hint">Toca una casilla para confirmar el pago (se suma a la caja) o quitarlo. Se firma con tu contraseña${admin ? ' maestra' : ''}.</p>` : ''}${admin ? `<button class="btn sec" data-act="cuota-cfg">Cambiar importe o meses</button>` : ''}`;
  }
  function configCuotas() {
    const c = S.cuotaCfg || { importe: 5, desde: mesActual(), exentos: [] };
    formModal('Configurar cuotas', [
      { k: 'importe', label: 'Cuota al mes (€)', ph: '5', req: true },
      { k: 'desde', label: 'Desde qué mes', type: 'month', req: true },
      { k: 'exentos', label: 'Quién NO paga (nombres separados por comas, opcional)', ph: 'Ej.: Artau' }
    ], { importe: String(c.importe), desde: c.desde, exentos: (c.exentos || []).join(', ') }, async (v) => {
      const imp = parseFloat(String(v.importe).replace(',', '.'));
      if (!(imp > 0)) return toast('Pon un importe válido');
      const exentos = v.exentos.split(',').map(x => x.trim()).filter(x => nombresBanda().includes(x));
      try {
        const f = await firmaMaestra(); setSesion(ADMIN(), f.av, true);
        await enviarRespuesta({ tipo: 'cuotacfg', ensayo: 'cuotas', respuesta: 'cfg', detalle: JSON.stringify({ c: { importe: Math.round(imp * 100) / 100, desde: v.desde, exentos }, ...f }) });
        toast('Cuotas configuradas');
      } catch (e) { if (e.message !== 'cancelado') toast(e.message); }
      renderPanel(); render();
    });
  }
  async function marcarCuota(mes, nombre) {
    const pag = cuotaPagada(mes, nombre);
    if (!confirm(pag ? `¿Quitar el pago de ${nombre} de ${nombreMes(mes)}? Se borrará también de la caja.` : `¿Confirmar que ${nombre} ha pagado ${nombreMes(mes)} (${euros(S.cuotaCfg.importe)})? Se sumará a la caja.`)) return;
    try {
      const f = await firmaGestor(); setSesion(S.perfil.nombre, f.av, true);
      const m = { fecha: isoDay(new Date()), concepto: `Cuota de ${nombreMes(mes)} · ${apodoDe(nombre)}`, quien: nombre, importe: S.cuotaCfg.importe, cuota: { mes, quien: nombre } };
      await enviarRespuesta({ tipo: 'caja', ensayo: `q:${mes}:${nombre}`, respuesta: pag ? 'del' : 'add', detalle: JSON.stringify({ m, ...f }) });
      toast(pag ? 'Pago quitado' : 'Pago confirmado 💶');
    } catch (e) { if (e.message !== 'cancelado') toast(e.message); }
    renderPanel(); render();
  }

  /* ---------- Galería ---------- */
  function seccionGaleria() {
    const ico = (t) => t.startsWith('vid') ? 'play' : t.startsWith('alb') ? 'doc' : 'music';
    return `<h1 class="h-title" style="margin:6px 0 4px">Galería</h1>
      <p class="hint" style="margin-top:0">Fotos y vídeos de ensayos y conciertos (enlaces a Drive, Instagram, YouTube…).</p>
      ${bloqueMediosDrive()}
      <div style="margin-top:12px">${S.galeria.length ? S.galeria.map(g => linkBtn(g.url, g.titulo || cap1(g.tipo), [g.fecha ? fmt(toDate(g.fecha), { day: 'numeric', month: 'short', year: 'numeric' }) : '', dominio(g.url)].filter(Boolean).join(' · '), ico(g.tipo))).join('')
        : (S.medios && S.medios.length ? '' : '<p class="empty-state">Todavía no hay nada. Se añade en la hoja, pestaña Galería.</p>')}</div>`;
  }

  /* ---------- Avisos ---------- */
  const enlazar = (t) => esc(t).replace(/https?:\/\/[^\s<]+[^\s<.,;:!?)]/g, u => `<a href="${u}" target="_blank" rel="noopener">${u}</a>`);
  const tarjetaAviso = (a, editar) => { const dia = (f) => esc(fmt(toDate(f), { day: 'numeric', month: 'short' }));
    const pie = [a.quien && a.quien !== ADMIN() ? esc(apodoDe(a.quien)) : '', a.fecha ? dia(a.fecha) : '', editar === true && a.hasta ? 'hasta el ' + dia(a.hasta) : ''].filter(Boolean).join(' · ');
    return `<div class="aviso tab-av ${a.fijado ? 'fijado' : ''}">${a.fijado ? '<b>📌 </b>' : ''}${enlazar(a.texto)}${pie ? `<small>${pie}</small>` : ''}${editar === true ? `<div class="tab-bot"><button class="mini" data-tabfij="${esc(a.id)}">${a.fijado ? 'Quitar de arriba' : '📌 Fijar'}</button><button class="mini" data-tabed="${esc(a.id)}">✏️ Cambiar</button></div>` : ''}</div>`; };
  function seccionAvisos() {
    const g = puedeTab(), cad = g ? (S.avisosCad || []) : [];
    return `<h1 class="h-title" style="margin:6px 0 12px">Tablón</h1>
      ${g ? '<button class="btn" data-tabed="nuevo" style="margin-bottom:14px">📌 Poner un aviso</button>' : ''}
      ${S.avisos.length ? S.avisos.map(a => tarjetaAviso(a, g)).join('') : `<p class="empty-state">No hay avisos.${g ? ' Pon el primero.' : ''}</p>`}
      ${cad.length ? `<div class="section-label" style="margin-top:18px"><span>Caducados</span><small>solo los ves tú y quien gestiona el tablón</small></div><div class="tab-cad">${cad.slice(0, 10).map(a => tarjetaAviso({ ...a, fijado: false }, g)).join('')}</div>` : ''}`;
  }
  const buscaAviso = (id) => [...(S.avisos || []), ...(S.avisosCad || [])].find(a => a.id === id);
  async function enviarAviso(op, id, aviso) {
    if (!puedeTab() || S.guardando) return false;
    let bien = false;
    try {
      const f = await firmaGestor(); S.guardando = true;
      setSesion(S.perfil.nombre, f.av, true);
      await enviarRespuesta({ tipo: 'tablon', ensayo: id, respuesta: op, detalle: JSON.stringify({ aviso, ...f }) });
      procesarRespuestas(); bien = true;
      toast(op === 'del' ? 'Aviso borrado' : op === 'edit' ? '📌 Aviso cambiado' : '📌 Aviso puesto en el tablón');
    } catch (e) { if (e.message !== 'cancelado') toast(e.message); }
    S.guardando = false; renderPanel(); render();
    return bien;
  }
  function fijarAviso(id) {
    const a = buscaAviso(id);
    if (a) enviarAviso('edit', id, { texto: a.texto, fijado: !a.fijado, fecha: a.fecha, hasta: a.hasta });
  }
  function editorAviso(id, borr) {
    const nuevo = id === 'nuevo', a = nuevo ? { texto: '', fijado: false, fecha: isoDay(new Date()), hasta: '' } : buscaAviso(id);
    if (!a || !puedeTab()) return;
    const v = borr || a, m = document.getElementById('modal');
    m.innerHTML = `<div class="modal-in">
      <div class="eq-head"><b style="text-transform:none;font-size:22px">${nuevo ? 'Nuevo aviso' : 'Cambiar aviso'}</b><button class="mini" data-act="cerrar-modal">✕</button></div>
      <form id="tab-form" style="display:grid;gap:12px">
        <label class="lab">Aviso<textarea id="tab-txt" class="inp" rows="4" maxlength="500" placeholder="Ej.: el viernes ensayamos en el otro local">${esc(v.texto)}</textarea></label>
        <label class="tab-chk"><input id="tab-fij" type="checkbox" ${v.fijado ? 'checked' : ''}><span>📌 Fijarlo arriba<small>Sale destacado en la pantalla de Canciones de todos</small></span></label>
        <label class="lab">Se quita solo después del (opcional)<input id="tab-hasta" class="inp" type="date" value="${esc(v.hasta || '')}"></label>
        <button class="btn" type="submit">${nuevo ? 'Poner aviso' : 'Guardar'}</button>
        ${nuevo ? '' : '<button class="btn sec" type="button" id="tab-borrar" style="color:#d93025">Borrar aviso</button>'}
      </form></div>`;
    m.classList.add('open');
    const leer = () => ({ texto: m.querySelector('#tab-txt').value.trim(), fijado: m.querySelector('#tab-fij').checked, fecha: a.fecha || isoDay(new Date()), hasta: m.querySelector('#tab-hasta').value });
    const enviar = async (op, av) => {
      const idA = nuevo ? 'a:' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6) : id;
      if (await enviarAviso(op, idA, av)) m.classList.remove('open');
      else if (!document.getElementById('tab-form')) editorAviso(id, av);   // canceló la contraseña o falló: no se pierde lo escrito
    };
    m.querySelector('#tab-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const av = leer();
      if (!av.texto) return toast('Escribe el aviso');
      if (av.hasta && av.hasta < isoDay(new Date())) return toast('Esa fecha ya ha pasado');
      enviar(nuevo ? 'add' : 'edit', av);
    });
    const b = m.querySelector('#tab-borrar');
    if (b) b.addEventListener('click', () => { if (confirm('¿Borrar este aviso del tablón?')) enviar('del', { texto: a.texto }); });
    if (nuevo && !borr) m.querySelector('#tab-txt').focus();
  }

  /* ---------- Ficha pública ---------- */
  const urlFicha = () => (CFG.webPublica || '').replace(/\/?$/, '/') + 'ficha.html';
  function seccionFicha() {
    const f = S.ficha;
    return `<h1 class="h-title" style="margin:6px 0 4px">Ficha pública</h1>
      <p class="hint" style="margin-top:0">Página para pasar a salas, festivales u otros grupos: bio, miembros, redes y próximos conciertos (sin ensayos).</p>
      ${CFG.webPublica ? `<div class="btns2" style="margin:12px 0"><button class="btn" data-act="compartir-ficha">Compartir enlace</button><button class="btn sec" data-url="${esc(urlFicha())}">Abrir</button></div>
        <p class="hint">${esc(urlFicha())}</p>` : '<p class="hint">Falta poner la dirección de GitHub Pages en config.js (webPublica).</p>'}
      ${bloqueQR()}
      ${bloqueRider()}
      <div class="section-label"><span>Lo que se ve</span></div>
      <div class="notes ${f.bio ? '' : 'empty'}">${esc(f.bio || 'Sin bio: escríbela en la hoja, pestaña Ficha.')}</div>
      <div class="att-list" style="margin-top:10px">${Object.entries(f).filter(([k]) => k !== 'bio' && !k.startsWith('rider')).map(([k, v]) => `<div class="att"><span><small>${esc(cap1(k.replace(/_/g, ' ')))}</small></span><span class="att-r">${esc(v)}</span></div>`).join('')}</div>`;
  }

  /* ---------- Metrónomo ---------- */
  const Metro = {
    ctx: null, timer: null, next: 0, beat: 0, bpm: 100, beats: 4, on: false, cancion: null, taps: [], compases: 0,
    // Subida progresiva: empieza en «desde» y sube «paso» bpm cada «cada» compases hasta «hasta»
    prog: Object.assign({ on: false, desde: 60, hasta: 100, paso: 4, cada: 4 }, (() => { try { return JSON.parse(localStorage.getItem('resakon:metroProg')) || {}; } catch { return {}; } })()),
    ensure() { this.ctx = this.ctx || new (window.AudioContext || window.webkitAudioContext)(); if (this.ctx.state === 'suspended') this.ctx.resume(); },
    start() { this.ensure(); this.on = true; this.beat = 0; this.compases = 0; if (this.prog.on) this.bpm = this.prog.desde; this.next = this.ctx.currentTime + 0.08; clearInterval(this.timer); this.timer = setInterval(() => this.tick(), 25); },
    stop() { this.on = false; clearInterval(this.timer); this.timer = null; this.pintar(-1); },
    tick() {
      while (this.next < this.ctx.currentTime + 0.12) {
        const b = this.beat, t = this.next;
        const o = this.ctx.createOscillator(), g = this.ctx.createGain();
        o.frequency.value = b === 0 ? 1600 : 1000;
        g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(b === 0 ? 0.9 : 0.55, t + 0.002); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.05);
        o.connect(g).connect(this.ctx.destination); o.start(t); o.stop(t + 0.06);
        setTimeout(() => this.pintar(b), Math.max(0, (t - this.ctx.currentTime) * 1000));
        this.next += 60 / this.bpm; this.beat = (this.beat + 1) % this.beats;
        if (this.beat === 0) {
          this.compases++;
          const P = this.prog;
          if (P.on && this.compases % Math.max(1, P.cada) === 0 && this.bpm < P.hasta) {
            this.bpm = Math.min(P.hasta, this.bpm + Math.max(1, P.paso));
            const llega = this.bpm >= P.hasta, cuando = Math.max(0, (this.next - this.ctx.currentTime) * 1000);
            setTimeout(() => { refrescarMetro(); if (llega) { toast(`🎯 ¡Tempo objetivo: ${P.hasta} bpm!`); vibrar([30, 50, 30]); } }, cuando);
          }
        }
      }
    },
    pintar(b) { document.querySelectorAll('.metro-dots i').forEach((el, i) => el.classList.toggle('on', i === b)); },
    tap() {
      const now = performance.now(); this.taps = this.taps.filter(t => now - t < 2500); this.taps.push(now);
      if (this.taps.length >= 3) { const d = (this.taps[this.taps.length - 1] - this.taps[0]) / (this.taps.length - 1); this.bpm = Math.max(30, Math.min(260, Math.round(60000 / d))); }
    }
  };
  function bloqueMetronomo(id, bpmBase) {
    if (Metro.cancion !== id) { if (Metro.on) Metro.stop(); Metro.cancion = id; Metro.bpm = parseInt(bpmBase, 10) || 100; }
    return `<div class="section-label"><span>Metrónomo</span>${bpmBase ? `<small>Tempo de la canción: ${esc(bpmBase)} bpm</small>` : '<small>Sin BPM en la hoja</small>'}</div>
      <div class="metro">
        <div class="metro-bpm"><button class="icon-btn" data-metro="-5">−5</button><button class="icon-btn" data-metro="-1">−1</button>
          <b id="metro-val">${Metro.bpm}</b><button class="icon-btn" data-metro="+1">+1</button><button class="icon-btn" data-metro="+5">+5</button></div>
        <div class="metro-dots">${Array.from({ length: Metro.beats }, (_, i) => `<i class="${i === 0 ? 'acc' : ''}"></i>`).join('')}</div>
        <div class="seg" style="justify-content:center">${[2, 3, 4, 6].map(n => `<button class="${Metro.beats === n ? 'on' : ''}" data-compas="${n}">${n}/${n === 6 ? 8 : 4}</button>`).join('')}</div>
        <div class="btns2" style="margin-top:10px"><button class="btn" data-act="metro-play">${Metro.on ? '■ Parar' : '▶ Empezar'}</button><button class="btn sec" data-act="metro-tap">Marcar tempo (tap)</button></div>
        <div id="metro-prog" data-base="${esc(bpmBase || '')}">${progHTML(bpmBase)}</div>
      </div>`;
  }
  function progHTML(bpmBase) {
    const P = Metro.prog;
    const num = (k, min, max, txt) => `<label class="mp-n"><small>${txt}</small><span><button class="icon-btn" data-mprog="${k}|-1" aria-label="Menos">−</button><b id="mp-${k}">${P[k]}</b><button class="icon-btn" data-mprog="${k}|1" aria-label="Más">+</button></span></label>`;
    const pasos = Math.ceil(Math.max(0, P.hasta - P.desde) / Math.max(1, P.paso));
    const seg = Math.round(pasos * P.cada * Metro.beats * 60 / ((P.desde + P.hasta) / 2));
    return `<div class="mp-cab"><div class="rt">Subida progresiva<small>Empieza lento y sube solo cada pocos compases</small></div><button class="switch ${P.on ? 'on' : ''}" data-act="metro-prog" aria-label="Subida progresiva"></button></div>
      ${P.on ? `<div class="mp-grid">${num('desde', 30, 250, 'Empieza en')}${num('hasta', 31, 260, 'Hasta')}${num('paso', 1, 20, 'Sube (bpm)')}${num('cada', 1, 16, 'Cada (compases)')}</div>
        <small class="mp-info">${P.desde} → ${P.hasta} bpm en unos ${seg >= 60 ? Math.round(seg / 60) + ' min' : seg + ' s'}${bpmBase && P.hasta !== +bpmBase ? ` · <button class="lnk" data-act="mp-cancion">Poner el tempo de la canción (${esc(bpmBase)}) como objetivo</button>` : ''}</small>` : ''}`;
  }
  function guardarProg() { try { localStorage.setItem('resakon:metroProg', JSON.stringify(Metro.prog)); } catch { /* nada */ } const c = document.getElementById('metro-prog'); if (c) c.innerHTML = progHTML(c.dataset.base || ''); }
  function refrescarMetro() {
    const v = document.getElementById('metro-val'); if (v) v.textContent = Metro.bpm;
    const b = document.querySelector('[data-act="metro-play"]'); if (b) b.textContent = Metro.on ? '■ Parar' : '▶ Empezar';
  }

  /* ---------- Afinador ---------- */
  const NOTAS = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
  const NOTAS_ES = { C: 'Do', 'C#': 'Do#', D: 'Re', 'D#': 'Re#', E: 'Mi', F: 'Fa', 'F#': 'Fa#', G: 'Sol', 'G#': 'Sol#', A: 'La', 'A#': 'La#', B: 'Si' };
  const Tuner = {
    on: false, modo: 'guitarra', stream: null, ctx: null, an: null, buf: null, raf: 0, ultimo: 0, hist: [],
    async start() {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) throw new Error('Este móvil no deja usar el micro aquí');
      this.stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
      this.ctx = new (window.AudioContext || window.webkitAudioContext)();
      const src = this.ctx.createMediaStreamSource(this.stream);
      this.an = this.ctx.createAnalyser(); this.an.fftSize = 4096; src.connect(this.an);
      this.buf = new Float32Array(this.an.fftSize); this.on = true; this.hist = [];
      const loop = (t) => { if (!this.on) return; if (t - this.ultimo > 90) { this.ultimo = t; this.medir(); } this.raf = requestAnimationFrame(loop); };
      this.raf = requestAnimationFrame(loop);
    },
    stop() {
      this.on = false; cancelAnimationFrame(this.raf);
      if (this.stream) this.stream.getTracks().forEach(t => t.stop());
      if (this.ctx) this.ctx.close().catch(() => {});
      this.stream = this.ctx = this.an = null;
    },
    // Detección de tono tipo YIN (aguanta bien las notas graves del bajo)
    pitch(buf, sr) {
      let rms = 0; for (let i = 0; i < buf.length; i++) rms += buf[i] * buf[i];
      if (Math.sqrt(rms / buf.length) < 0.008) return -1;
      const minLag = Math.floor(sr / 1000), maxLag = Math.min(Math.floor(sr / 35), buf.length >> 1), W = buf.length - maxLag;
      const d = new Float32Array(maxLag + 1);
      for (let tau = 1; tau <= maxLag; tau++) { let s = 0; for (let j = 0; j < W; j++) { const x = buf[j] - buf[j + tau]; s += x * x; } d[tau] = s; }
      const c = new Float32Array(maxLag + 1); c[0] = 1; let run = 0;
      for (let tau = 1; tau <= maxLag; tau++) { run += d[tau]; c[tau] = run ? d[tau] * tau / run : 1; }
      let tau = -1;
      for (let t = minLag; t < maxLag; t++) { if (c[t] < 0.15) { while (t + 1 < maxLag && c[t + 1] < c[t]) t++; tau = t; break; } }
      if (tau < 0) { let best = 1, bt = -1; for (let t = minLag; t < maxLag; t++) if (c[t] < best) { best = c[t]; bt = t; } if (best > 0.35) return -1; tau = bt; }
      const a = c[tau - 1], b = c[tau], cc = c[tau + 1] ?? b, den = a + cc - 2 * b;
      const shift = den ? (a - cc) / (2 * den) : 0;
      return sr / (tau + shift);
    },
    medir() {
      this.an.getFloatTimeDomainData(this.buf);
      const f = this.pitch(this.buf, this.ctx.sampleRate);
      if (f > 0) { this.hist.push(f); if (this.hist.length > 5) this.hist.shift(); }
      else if (this.hist.length) this.hist.shift();
      const ord = [...this.hist].sort((x, y) => x - y);
      this.pintar(ord.length >= 3 ? ord[ord.length >> 1] : -1);
    },
    pintar(f) {
      const nota = document.getElementById('tu-nota'), hz = document.getElementById('tu-hz'), ag = document.getElementById('tu-aguja'), est = document.getElementById('tu-est');
      if (!nota) return;
      if (f <= 0) { hz.textContent = 'Toca una cuerda…'; ag.style.transform = 'rotate(0deg)'; ag.className = ''; est.textContent = ''; return; }
      const n = 12 * Math.log2(f / 440) + 69, r = Math.round(n), cents = Math.round((n - r) * 100);
      const nom = NOTAS[((r % 12) + 12) % 12], oct = Math.floor(r / 12) - 1;
      nota.innerHTML = `${nom}<small>${oct}</small><em>${NOTAS_ES[nom]}</em>`;
      hz.textContent = f.toFixed(1) + ' Hz';
      const cerca = cuerdasActuales().reduce((m, x) => Math.abs(Math.log2(f / x[1])) < Math.abs(Math.log2(f / m[1])) ? x : m);
      const cObj = Math.round(1200 * Math.log2(f / cerca[1]));
      const usa = Math.abs(cObj) <= 100 ? cObj : cents;      // cerca de una cuerda: mide contra esa cuerda
      ag.style.transform = `rotate(${Math.max(-50, Math.min(50, usa)) * 0.9}deg)`;
      const ok = Math.abs(usa) <= 5; ag.className = ok ? 'ok' : Math.abs(usa) <= 15 ? 'casi' : 'mal';
      est.textContent = (ok ? '¡Afinada!' : usa < 0 ? `Baja ${-usa} cents · aprieta` : `Alta ${usa} cents · afloja`) + (Math.abs(cObj) <= 100 ? ` (cuerda ${cerca[0].replace(/\d/, '')})` : '');
      document.querySelectorAll('.cuerdas span').forEach(s => s.classList.toggle('on', s.dataset.c === cerca[0]));
    }
  };
  function seccionAfinador() {
    if (!Tuner.on && !Tuner.modoElegido) Tuner.modo = S.perfil.inst === 'bajo' ? 'bajo' : 'guitarra';
    return `<h1 class="h-title" style="margin:6px 0 12px">Afinador</h1>
      <div class="seg">${[['guitarra', 'Guitarra'], ['bajo', 'Bajo']].map(([k, l]) => `<button class="${Tuner.modo === k ? 'on' : ''}" data-tmodo="${k}">${l}</button>`).join('')}</div>
      <div class="seg" style="margin-top:8px">${Object.keys(AFINACIONES[Tuner.modo]).map(a => `<button class="${(Tuner.afinacion || 'Estándar') === a ? 'on' : ''}" data-taf="${esc(a)}">${esc(a)}</button>`).join('')}</div>
      <div class="tuner">
        <div class="dial"><div id="tu-aguja"></div><span class="m0"></span></div>
        <div id="tu-nota" class="tu-nota">—</div>
        <div id="tu-est" class="tu-est"></div>
        <div id="tu-hz" class="hint" style="text-align:center">${Tuner.on ? 'Toca una cuerda…' : 'Pulsa empezar y deja que la app use el micro'}</div>
        <div class="cuerdas">${cuerdasActuales().map(([n]) => `<span data-c="${n}">${n.replace(/\d/, '')}<small>${n.match(/\d/)[0]}</small></span>`).join('')}</div>
        <button class="btn" data-act="tuner" style="margin-top:14px">${Tuner.on ? '■ Parar' : '🎤 Empezar a afinar'}</button>
      </div>
      <p class="hint">Afinación: ${esc(Tuner.afinacion || 'Estándar')} (La = 440 Hz). Funciona mejor cerca del ampli o de la guitarra acústica, sin ruido alrededor.</p>`;
  }

  /* ---------- Drive de la banda ---------- */
  const idDrive = () => { const m = String(CFG.drive || '').match(/folders\/([A-Za-z0-9_-]+)/) || String(CFG.drive || '').match(/[?&]id=([A-Za-z0-9_-]+)/); return m ? m[1] : ''; };
  /* ---- Drive directo desde la app (con el script «puente» de Google) ---- */
  const driveDirecto = () => !!CFG.driveScript;
  async function driveGet(carpeta) {
    const u = `${CFG.driveScript}?clave=${encodeURIComponent(CFG.driveClave || '')}&carpeta=${encodeURIComponent(carpeta || '')}&_t=${Date.now()}`;
    const r = await fetch(u); const t = await r.text();
    let j; try { j = JSON.parse(t); } catch { throw new Error('el script no responde (¿implementado para «Cualquier usuario»?)'); }
    if (!j.ok) throw new Error(j.error || 'error'); return j;
  }
  async function drivePost(datos) {
    const r = await fetch(CFG.driveScript, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ ...datos, clave: CFG.driveClave || '', nombre: S.perfil.nombre || 'Alguien' }) });
    const t = await r.text(); let j; try { j = JSON.parse(t); } catch { throw new Error('el script no responde'); }
    if (!j.ok) throw new Error(j.error || 'error'); return j;
  }
  async function driveAbrir(carpeta) {
    S.drive = { ...(S.drive || {}), cargando: true, error: '' }; renderPanel();
    try { S.drive.datos = await driveGet(carpeta); S.drive.actual = S.drive.datos.carpeta.id; }
    catch (e) { S.drive.error = e.message; }
    S.drive.cargando = false; renderPanel();
  }
  const aBase64 = (blob) => new Promise((ok, ko) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(',')[1]); r.onerror = ko; r.readAsDataURL(blob); });
  async function driveSubir(archivos, subcarpeta) {
    const lista = [...archivos]; let ultimo = null;
    for (let i = 0; i < lista.length; i++) {
      const f = lista[i];
      if (f.size > 30 * 1048576) { toast(`${f.name}: es demasiado grande (máx. 30 MB)`); continue; }
      toast(`Subiendo ${lista.length > 1 ? `${i + 1}/${lista.length} · ` : ''}${f.name}…`);
      ultimo = await drivePost({ accion: 'subir', carpeta: subcarpeta ? '' : (S.drive?.actual || ''), subcarpeta: subcarpeta || '', archivo: f.name, tipo: f.type || 'application/octet-stream', datos: await aBase64(f) });
    }
    toast(lista.length > 1 ? 'Archivos subidos al Drive' : 'Subido al Drive');
    return ultimo;
  }
  function iconoArchivo(t) { return t.startsWith('image/') ? '🖼️' : t.startsWith('video/') ? '🎬' : t.startsWith('audio/') ? '🎵' : t.includes('pdf') ? '📕' : t.includes('spreadsheet') ? '📊' : t.includes('document') ? '📄' : '📎'; }
  function seccionDrive() {
    const id = idDrive();
    if (!driveDirecto()) {
      if (!id) return '<h1 class="h-title">Drive</h1><p class="hint">Falta poner el enlace de la carpeta en config.js (drive).</p>';
      const vista = S.vistaDrive || 'list';
      return `<h1 class="h-title" style="margin:6px 0 4px">Drive</h1>
        <p class="hint" style="margin-top:0">La carpeta compartida de la banda. Para subir cosas, ábrela en la app de Drive.</p>
        <div class="btns2" style="margin:12px 0"><button class="btn" data-url="${esc('https://drive.google.com/drive/folders/' + id)}">Abrir en Drive</button>
          <button class="btn sec" data-act="drive-vista">${vista === 'list' ? 'Ver en cuadrícula' : 'Ver en lista'}</button></div>
        <div class="drive-frame"><iframe src="https://drive.google.com/embeddedfolderview?id=${esc(id)}#${vista}" title="Drive de Resakon" loading="lazy"></iframe></div>`;
    }
    const D = S.drive || {};
    if (!D.datos && !D.cargando && !D.error) { setTimeout(() => driveAbrir(''), 0); }
    const d = D.datos;
    const yo = S.perfil.nombre, admin = esAdmin();
    return `<h1 class="h-title" style="margin:6px 0 4px">Drive</h1>
      ${d ? `<div class="miga">${d.ruta.map((r, i) => i < d.ruta.length - 1 ? `<button class="lnk" data-dcarp="${esc(r.id)}">${esc(r.nombre)}</button> › ` : `<b>${esc(r.nombre)}</b>`).join('')}</div>` : ''}
      <div class="btns2" style="margin:12px 0"><button class="btn" data-act="drive-subir">⬆ Subir archivos</button><button class="btn sec" data-act="drive-nueva">+ Carpeta</button></div>
      ${D.nueva ? `<div class="two" style="margin-bottom:10px"><input id="drive-nombre" class="inp" placeholder="Nombre de la carpeta"><button class="btn" data-act="drive-crear">Crear</button></div>` : ''}
      ${D.cargando ? '<p class="empty-state">Cargando…</p>' : ''}
      ${D.error ? `<p class="empty-state" style="color:#d93025">No se pudo abrir el Drive: ${esc(D.error)}</p><button class="btn sec" data-act="drive-recargar">Reintentar</button>` : ''}
      ${d && !D.cargando ? `
        ${d.carpetas.length ? `<div class="dgrid">${d.carpetas.map(c => `<button class="dcar" data-dcarp="${esc(c.id)}"><span>📁</span><b>${esc(c.nombre)}</b></button>`).join('')}</div>` : ''}
        ${d.archivos.length ? `<div class="dgrid">${d.archivos.map(f => {
          const img = /^(image|video)\//.test(f.tipo);
          const puede = admin || (f.autor && f.autor === yo);
          return `<div class="darch"><button class="dprev" data-url="${esc(f.ver)}">${img ? `<img loading="lazy" src="https://drive.google.com/thumbnail?id=${esc(f.id)}&sz=w300" alt="">${f.tipo.startsWith('video/') ? '<i>▶</i>' : ''}` : `<span>${iconoArchivo(f.tipo)}</span>`}</button>
            <div class="dinfo"><b>${esc(f.nombre)}</b><small>${f.autor ? esc(apodoDe(f.autor)) + ' · ' : ''}${esc(fmt(new Date(f.fecha), { day: 'numeric', month: 'short' }))} · ${(f.tam / 1048576).toFixed(1)} MB</small></div>
            ${puede ? `<button class="dborrar" data-dborrar="${esc(f.id)}">${D.confirmar === f.id ? '¿Seguro?' : '🗑'}</button>` : ''}</div>`; }).join('')}</div>` : ''}
        ${!d.carpetas.length && !d.archivos.length ? '<p class="empty-state">Carpeta vacía.</p>' : ''}
        <div class="btns2" style="margin-top:14px"><button class="btn sec" data-act="drive-recargar">↻ Actualizar</button><button class="btn sec" data-url="${esc('https://drive.google.com/drive/folders/' + (D.actual || id))}">Abrir en Drive</button></div>` : ''}
      <p class="hint">Lo que borras va a la papelera del Drive (se puede recuperar 30 días). Cada uno puede borrar lo suyo; Samuel, todo.</p>`;
  }

  /* ---------- Pestaña Banda ---------- */
  function vistaBanda() {
    const ms = CFG.miembros || [];
    const prog = S.data.canciones.length ? Math.round(S.data.canciones.reduce((t, c) => t + ms.filter(m => ((S.progreso || {})[c.id] || {})[m.nombre]?.respuesta === 'sabe').length, 0) / (S.data.canciones.length * ms.length || 1) * 100) : 0;
    const saldo = S.caja.reduce((t, c) => t + c.importe, 0);
    const abiertas = S.propuestas.filter(p => !p.cerrada).length;
    const conEquipo = ms.filter(m => (S.equipo || {})[m.nombre]).length;
    const yo = S.perfil.nombre;
    const nAbiertasFechas = encuestas().filter(e => !e.cerrada).length;
    const minSemana = (S.practica || []).filter(p => p.t >= inicioSemana()).reduce((t, p) => t + p.min, 0);
    const prestados = S.prestamos.filter(p => p.estado !== 'devuelto').length;
    const porPublicar = S.posts.filter(p => p.estado !== 'hecho').length;
    // Todos los apartados: id → [título, subtítulo]
    const A = {
      hoy: ['¿Qué ensayamos hoy?', 'Plan automático según «Me la sé»'],
      semana: ['Tu semana', 'Resumen de los próximos 7 días'],
      reto: ['Reto de la semana', (() => { try { const r = retoDe(semanaISO()); return (S.perfil.nombre && retoCumplido(S.perfil.nombre, semanaISO()) ? '✓ ' : '') + r.t; } catch { return 'Uno nuevo cada lunes'; } })()],
      escuela: ['Escuela', (() => { const yo = S.perfil.nombre, k = Object.keys(((S.lecciones || {})[yo]) || {}).length; return `${k} de ${LECCIONES.length} lecciones de teoría`; })()],
      transporte: ['Transportador', 'Sube o baja acordes de tono'],
      acordes: ['Acordes', 'Diccionario, tonalidades, progresiones y oído'],
      progreso: ['Me la sé', `${prog}% del setlist dominado`],
      practica: ['Práctica', minSemana ? `${minSemana} min esta semana` : 'Nadie esta semana'],
      ensayadas: ['Ensayadas', 'Qué canciones se olvidan'],
      estadisticas: ['Asistencia', 'Quién viene más'],
      fechas: ['Fechas', nAbiertasFechas ? `${nAbiertasFechas} votación${nAbiertasFechas > 1 ? 'es' : ''} abierta${nAbiertasFechas > 1 ? 's' : ''}` : 'Votar días de ensayo'],
      juegos: ['Juegos', (() => { const n = ((window.JUEGOS && JUEGOS.lista) || []).length; return `${n} juegos para practicar`; })()],
      afinador: ['Afinador', 'Guitarra y bajo'],
      metronomo: ['Metrónomo', 'Con tap tempo'],
      grabadora: ['Grabadora', grabando() ? 'Grabando…' : 'Graba el ensayo'],
      caja: ['Caja', euros(saldo)],
      cuotas: ['Cuotas', S.cuotaCfg ? (yo && cuotasPendientes(yo).length ? '⚠️ Te falta pagar' : 'Al día') : 'Sin configurar'],
      equipo: ['Equipo', `${conEquipo}/${ms.length} lo han puesto`],
      prestamos: ['Préstamos', prestados ? `${prestados} cosa${prestados > 1 ? 's' : ''} prestada${prestados > 1 ? 's' : ''}` : 'Todo en su sitio'],
      pegatinas: ['Pegatinas de Cerati Jr.', 'Para mandar al grupo'],
      permisos: ['Permisos', 'Quién puede gestionar qué'],
      semdisp: ['¿Cuándo ensayamos?', (() => { const v = semDispDe(claveSemana()); const n = Object.keys(v).length; const t = rankingSemana(claveSemana())[0]; return n ? `${n} han respondido${t ? ' · mejor: ' + fmt(t.d.d, { weekday: 'short' }) + ' ' + t.f[1].toLowerCase() : ''}` : 'Di qué días te viene bien'; })()],
      conc: ['Próximo concierto', (() => { const e = proximoConcierto(); if (!e) return 'Ninguno a la vista'; const p = prepConcierto(e); return `${p.dias === 0 ? '¡Hoy!' : p.dias === 1 ? 'Mañana' : 'En ' + p.dias + ' días'} · ${p.pct}% preparado`; })()],
      salas: ['Salas', `${((S.raw && S.raw.salas) || []).length} en la agenda`],
      redes: ['Redes', (porPublicar ? `${porPublicar} por publicar` : 'Nada pendiente') + ' · @' + IG_BANDA()],
      ficha: ['Ficha pública', 'Para salas y redes'],
      contactos: ['Contactos', `${S.contactos.length} contacto${S.contactos.length === 1 ? '' : 's'}`],
      chat: ['Chat', (() => { const n = chatNoLeidos(), u = (S.chat || [])[(S.chat || []).length - 1]; return n ? `${n} sin leer` : u ? `${apodoDe(u.autor)}: ${String(u.texto).slice(0, 28)}` : 'Escribe a la banda'; })()],
      recs: ['Recomendaciones', (() => { const n = (S.recs || []).length, u = (S.recs || [])[0]; return n ? `${n} lista${n > 1 ? 's' : ''} · la última de ${apodoDe(u.autor)}` : 'Canciones para tocar o escuchar'; })()],
      ideas: ['Ideas', (() => { const n = (S.ideas || []).length, u = (S.ideas || [])[0]; return n ? `${n} idea${n > 1 ? 's' : ''} · la última de ${apodoDe(u.autor)}` : 'Canciones, álbumes, letras…'; })()],
      avisos: ['Tablón', `${S.avisos.length} aviso${S.avisos.length === 1 ? '' : 's'}`],
      votos: ['Votaciones', abiertas ? `${abiertas} abierta${abiertas > 1 ? 's' : ''}` : 'Ninguna abierta'],
      galeria: ['Galería', `${S.galeria.length} enlaces`],
      drive: ['Drive', 'Carpeta de la banda'],
      logros: ['Logros', yo ? `${logrosDe(yo).filter(l => l.ok).length} conseguidos` : 'Medallas'],
      wrapped: ['Wrapped ' + (new Date().getMonth() === 0 ? new Date().getFullYear() - 1 : new Date().getFullYear()), 'Vuestro año en números'],
      historial: ['Historial', 'Quién ha cambiado qué'],
      maestro: ['Control maestro', 'Contraseñas y anular cambios']
    };
    if (!idDrive()) delete A.drive;
    if (!esAdmin()) { delete A.maestro; delete A.permisos; }
    // Ordenado de lo más diario a lo menos: ensayar → aprender → herramientas → hablar → bolos → dinero → control
    const GRUPOS = [
      ['musica', 'Ensayar', 'Plan del ensayo, tu semana, fechas, reto y asistencia', ['hoy', 'semdisp', 'semana', 'fechas', 'reto', 'progreso', 'practica', 'ensayadas', 'estadisticas']],
      ['aprender', 'Aprender', 'Escuela, acordes y juegos', ['escuela', 'acordes', 'juegos']],
      ['herr', 'Herramientas', 'Metrónomo, afinador, transportador y grabadora', ['metronomo', 'afinador', 'transporte', 'grabadora']],
      ['comun', 'Comunicación', CHAT_ON ? 'Chat, ideas, recomendaciones, tablón, votaciones, fotos y Drive' : 'Ideas, recomendaciones, tablón, votaciones, fotos y Drive', [...(CHAT_ON ? ['chat'] : []), 'ideas', 'recs', 'avisos', 'votos', 'galeria', 'drive']],
      ['bolos', 'Conciertos', 'Cuenta atrás, salas, ficha pública, redes y contactos', ['conc', 'salas', 'ficha', 'redes', 'contactos']],
      ['dinero', 'Dinero y material', 'Caja, cuotas, equipo y préstamos', ['caja', 'cuotas', 'equipo', 'prestamos']],
      ['tu', 'Logros y control', 'Medallas, tu año, pegatinas e historial', ['logros', 'wrapped', 'pegatinas', 'historial', 'maestro', 'permisos']]
    ];
    const ico = (id) => `<span class="ico">${window.ARTE ? ARTE.ico(id) : ''}</span>`;
    // Lo que necesita tu atención ahora
    // [apartado, emoji, qué hay que hacer, detalle, urgente]
    const ahora = [];
    const nChat = CHAT_ON ? chatNoLeidos() : 0;
    if (nChat) ahora.push(['chat', '💬', (S.chat || []).some(m => m.t > chatVisto() && meMencionan(m)) ? 'Te han mencionado en el chat' : `${nChat} mensaje${nChat > 1 ? 's' : ''} nuevo${nChat > 1 ? 's' : ''}`, 'Chat de la banda', true]);
    if (yo && S.cuotaCfg && cuotasPendientes(yo).length) { const p = cuotasPendientes(yo); ahora.push(['cuotas', '💶', `Pagar la cuota de ${p.map(nombreMes).join(', ')}`, `${euros((S.cuotaCfg.importe || 0) * p.length)} · toca para avisar a ${ADMIN()} cuando la pagues`, true]); }
    { const hoyIso = isoDay(new Date()); const eh = (S.data.eventos || []).find(x => x.fecha === hoyIso && x.tipo !== 'concierto'); if (eh) ahora.push(['hoy', '📋', 'Hoy hay ensayo: mira qué toca', (eh.inicio ? 'A las ' + eh.inicio + ' · ' : '') + 'plan automático', true]); }
    if (nAbiertasFechas) ahora.push(['fechas', '🗓️', `Votar fechas de ensayo`, `${nAbiertasFechas} votación${nAbiertasFechas > 1 ? 'es' : ''} abierta${nAbiertasFechas > 1 ? 's' : ''}`, true]);
    if (abiertas) ahora.push(['votos', '🗳️', `Votar canciones`, `${abiertas} votación${abiertas > 1 ? 'es' : ''} abierta${abiertas > 1 ? 's' : ''}`, true]);
    const misPosts = S.posts.filter(p => p.estado !== 'hecho' && p.quien === yo).length;
    if (misPosts) ahora.push(['redes', '📣', 'Te toca publicar en redes', `${misPosts} publicación${misPosts > 1 ? 'es' : ''}`, true]);
    const tengo = S.prestamos.filter(p => p.estado !== 'devuelto' && p.a === yo).length;
    if (tengo) ahora.push(['prestamos', '🔁', `Devolver lo que te han prestado`, `${tengo} cosa${tengo > 1 ? 's' : ''} de otros`, false]);
    try { if (yo && !retoCumplido(yo, semanaISO())) ahora.push(['reto', '🏁', 'Reto de la semana', retoDe(semanaISO()).t, false]); } catch { /* sin datos */ }
    if (yo && !(S.equipo || {})[yo]) ahora.push(['equipo', '🎛️', 'Pon tu equipo', 'Para saber qué lleva cada uno', false]);
    if ([11, 0].includes(new Date().getMonth()) && store.get('wrappedVisto', 0) !== new Date().getFullYear()) ahora.push(['wrapped', '🎁', 'Resakon Wrapped', 'Vuestro año en números', false]);
    const pendDe = (ids) => ahora.filter(x => ids.includes(x[0])).length;
    // Accesos rápidos: los 4 que más usas
    const uso = store.get('usoSec', {});
    const rapidos = Object.keys(A).sort((a, b) => (uso[b] || 0) - (uso[a] || 0) || ['progreso', 'afinador', 'caja', 'equipo'].indexOf(b) - ['progreso', 'afinador', 'caja', 'equipo'].indexOf(a)).slice(0, 4);
    S._banda = { A, GRUPOS, ahora };
    const verTodo = S.pendTodo || ahora.length <= 2;
    const EMO = { musica: '🎸', aprender: '🎓', herr: '🛠️', comun: '💬', bolos: '🎤', dinero: '💰', tu: '🏅' };
    const todos = GRUPOS.flatMap(([g, , , ids]) => ids.filter(id => A[id]).map(id => [id, g]));
    return `<header class="top"><h1 class="h-title">Banda</h1></header>
      <div class="bus-sec"><input class="inp" id="buscar-sec" type="search" inputmode="search" autocomplete="off" placeholder="🔎 Buscar: afinador, caja, ideas…" aria-label="Buscar un apartado"></div>
      <div id="bus-res" class="bus-res" hidden>${todos.map(([id, g]) => `<button class="g-item" data-sec="${id}" data-busca="${esc(norm(A[id][0] + ' ' + A[id][1] + ' ' + GRUPOS.find(x => x[0] === g)[1] + ' ' + (BUSCA_EXTRA[id] || '')))}">${ico(id)}<span class="g-it"><b>${esc(A[id][0])}</b><small>${esc(A[id][1])}</small></span><span class="g-chev2">›</span></button>`).join('')}<p class="empty-state" id="bus-vacio" hidden>Nada con ese nombre.</p></div>
      <div id="banda-normal">
      ${ahora.length ? `<div class="section-label"><span>Pendiente para ti</span><small>${ahora.length}</small></div>
        <div class="pend">${(verTodo ? ahora : ahora.slice(0, 2)).map(([id, e, t, sub, urg]) => `<button class="pend-it ${urg ? 'urg' : ''}" data-sec="${id}"><span class="pend-e">${e}</span><span class="pend-t"><b>${esc(t)}</b><small>${esc(sub)}</small></span><span class="g-chev2">›</span></button>`).join('')}
        ${verTodo ? '' : `<button class="lnk pend-mas" data-act="pend-todo">Ver ${ahora.length - 2} más</button>`}</div>`
        : `<div class="pend-ok">✅ Nada pendiente. ¡A tocar!</div>`}
      ${tarjetaSemana()}
      ${!S.avisos.length && puedeTab() ? '<button class="tablon-mini" data-sec="avisos"><span>📌</span><span class="tm-t">Poner un aviso en el tablón</span></button>' : ''}${S.avisos.length ? `<button class="tablon-mini" data-sec="avisos"><span>📌</span><span class="tm-t">${esc(S.avisos[0].texto)}</span>${S.avisos.length > 1 ? `<small>+${S.avisos.length - 1}</small>` : ''}</button>` : ''}
      <div class="section-label"><span>Lo que más usas</span></div>
      <div class="rapidos">${rapidos.map(id => `<button class="rapido" data-sec="${id}" aria-label="${esc(A[id][0])}">${ico(id)}<b>${esc(A[id][0])}</b></button>`).join('')}</div>
      <div class="section-label"><span>Apartados</span></div>
      <div class="gtiles">${GRUPOS.map(([g, titulo, , ids]) => { const vis = ids.filter(id => A[id]); if (!vis.length) return ''; const n = pendDe(vis);
        return `<button class="gtile g-${g}" data-sec="grupo:${g}"><span class="gt-e">${EMO[g] || '📁'}</span><b>${esc(titulo)}</b><small>${esc(vis.slice(0, 3).map(id => A[id][0]).join(' · '))}${vis.length > 3 ? '…' : ''}</small>${n ? `<i class="g-n pend-n">${n}</i>` : ''}</button>`; }).join('')}</div>
      </div>`;
  }
  // Palabras extra para encontrar cada apartado con el buscador
  const BUSCA_EXTRA = { permisos: 'permisos poder coordinador rango privilegios', semdisp: 'dias disponibilidad semana cuando ensayamos huecos lunes', pegatinas: 'stickers pegatinas cerati mapache whatsapp', conc: 'concierto bolo cuenta atras preparar material transporte coche flojas', hoy: 'plan ensayo hoy que ensayamos repasar', afinador: 'tuner afinar cuerdas', metronomo: 'tempo bpm click ritmo', caja: 'dinero cuentas gastos', cuotas: 'pagar mensualidad', equipo: 'ampli pedales material', grabadora: 'grabar audio', transporte: 'tono transportar capo cejilla', acordes: 'chords posturas', escuela: 'teoria lecciones', progreso: 'me la se dominar', fechas: 'votar dias encuesta', votos: 'votar canciones propuestas', galeria: 'fotos videos', drive: 'archivos carpeta', ficha: 'presskit epk', redes: 'instagram tiktok publicar', recs: 'recomendar escuchar foro', ideas: 'letras album riff', avisos: 'tablon anuncios', historial: 'cambios', maestro: 'admin contraseñas', chat: 'mensajes hablar', salas: 'locales bolos conciertos', practica: 'practicar estudiar', estadisticas: 'asistencia faltas', semana: 'resumen', wrapped: 'año resumen' };
  function seccionGrupo(g) {
    if (!S._banda) vistaBanda();
    const { A, GRUPOS, ahora } = S._banda;
    const gr = GRUPOS.find(x => x[0] === g); if (!gr) return '<p class="empty-state">Este apartado ya no existe.</p>';
    const [, titulo, sub, ids] = gr;
    const ico = (id) => `<span class="ico">${window.ARTE ? ARTE.ico(id) : ''}</span>`;
    const pend = new Set(ahora.map(x => x[0]));
    return `<h1 class="h-title" style="margin:6px 0 2px">${esc(titulo)}</h1><p class="hint" style="margin:0 0 12px">${esc(sub)}</p>
      <div class="grupo grupo-solo" data-grupo="${g}"><div class="g-lista">${ids.filter(id => A[id]).map(id => `<button class="g-item" data-sec="${id}" aria-label="${esc(A[id][0] + ': ' + A[id][1])}">${ico(id)}<span class="g-it"><b>${esc(A[id][0])}</b><small>${esc(A[id][1])}</small></span>${pend.has(id) ? '<i class="g-n pend-n">!</i>' : ''}<span class="g-chev2">›</span></button>`).join('')}</div></div>`;
  }
  document.addEventListener('input', (e) => {
    if (e.target.id !== 'buscar-sec') return;
    const q = norm(e.target.value).trim(), res = document.getElementById('bus-res'), nor = document.getElementById('banda-normal');
    if (!res || !nor) return;
    res.hidden = !q; nor.hidden = !!q;
    let n = 0; res.querySelectorAll('.g-item').forEach(b => { const ok = q && b.dataset.busca.split(' ').some(w => w.startsWith(q)) || (q.length > 2 && b.dataset.busca.includes(q)); b.hidden = !ok; if (ok) n++; });
    const v = document.getElementById('bus-vacio'); if (v) v.hidden = n > 0;
  });
  function seccionHTML(id) {
    const cuerpo = id === 'equipo' ? vistaEquipo() : id === 'progreso' ? seccionProgreso() : id === 'votos' ? seccionVotos()
      : id === 'caja' ? seccionCaja() : id === 'galeria' ? seccionGaleria() : id === 'ficha' ? seccionFicha()
      : id === 'avisos' ? seccionAvisos() : id === 'drive' ? seccionDrive() : id === 'ensayadas' ? seccionEnsayadas() : id === 'logros' ? seccionLogros() : id === 'fechas' ? seccionFechas() : id === 'salas' ? seccionSalas() : id === 'practica' ? seccionPractica() : id === 'estadisticas' ? seccionEstadisticas() : id === 'grabadora' ? seccionGrabadora() : id === 'afinador' ? seccionAfinador() : id === 'juegos' ? seccionJuegos() : id === 'reto' ? seccionReto() : id === 'escuela' ? seccionEscuela() : id === 'transporte' ? seccionTransporte() : id === 'acordes' ? seccionAcordes() : id === 'ideas' ? seccionIdeas() : id === 'gcanciones' ? seccionGestionCanciones() : id === 'recs' ? seccionRecs() : id === 'hoy' ? seccionHoy() : id === 'conc' ? seccionConcierto() : id === 'novedades' ? seccionNovedades() : id === 'pegatinas' ? seccionPegatinas() : id === 'semdisp' ? seccionSemDisp() : id === 'permisos' ? seccionPermisos() : id.startsWith('valorar:') ? seccionValorar(id.slice(8)) : id.startsWith('resumen:') ? seccionResumen(id.slice(8)) : id === 'suscribir' ? seccionSuscribir() : id.startsWith('yo:') ? seccionYo(id.slice(3)) : id.startsWith('grupo:') ? seccionGrupo(id.slice(6)) : id.startsWith('rec:') ? seccionRec(id.slice(4)) : id.startsWith('carpeta:') ? seccionCarpeta(id.slice(8)) : id === 'gcarpetas' ? seccionRepertorio(true) : id === 'diagnostico' ? seccionDiagnostico() : id === 'chat' ? (CHAT_ON ? seccionChat() : '<p class="empty-state">El chat está desactivado por ahora.</p>') : id === 'wrapped' ? seccionWrapped() : id === 'semana' ? seccionSemana() : id === 'cuotas' ? seccionCuotas() : id === 'prestamos' ? seccionPrestamos() : id === 'redes' ? seccionRedes() : id === 'contactos' ? seccionContactos() : id === 'historial' ? seccionHistorial() : id === 'maestro' ? seccionMaestro()
      : id === 'metronomo' ? `<h1 class="h-title" style="margin:6px 0 4px">Metrónomo</h1>${bloqueMetronomo('__libre', 100)}` : '';
    return `<div class="panel-inner"><button class="back" data-act="close">${svg('back')} Volver</button>${cuerpo}</div>`;
  }
  function pararHerramientas() {
    try { batParar(); } catch { /* nada */ } if (Metro.on) Metro.stop(); if (Tuner.on) Tuner.stop(); if (typeof pararLetra === 'function') pararLetra(); if (typeof cerrarEscenario === 'function') cerrarEscenario(); if (typeof cerrarPractica === 'function') cerrarPractica(); if (typeof cerrarPlan === 'function') cerrarPlan(); if (typeof cerrarMezcla === 'function') cerrarMezcla(); if (window.JUEGOS) JUEGOS.parar(); }

  /* ================= TANDA 3: setlist, letras, práctica, grabadora, estadísticas, tareas, rider, novedades ================= */
  const esAdmin = () => !!S.perfil.nombre && S.perfil.nombre === (CFG.admin || 'Samuel');
  const DIA = 86400000;

  /* ---------- Setlist guardado desde la app (formulario) ---------- */
  function aplicarSetlists() {
    const sl = S.setlists || {};
    (S.data.eventos || []).forEach(e => {
      const x = sl[claveEv(e)];
      if (!x) return;
      const titulos = String(x.detalle || '').split(';').map(t => t.trim()).filter(Boolean);
      e.cancionesTexto = titulos;
      e.canciones = titulos.map(t => (S.data.canciones.find(c => c.id === slug(t)) || {}).id).filter(Boolean);
      e.setlistApp = true;
    });
  }

  function abrirEditorSetlist(e) {
    S.editSet = { ev: e.id, ids: (e.canciones.length ? e.canciones : S.data.canciones.map(c => c.id)).slice() };
    abrirDetalle('setlist', e.id);
  }
  function listaEditorHTML() {
    const ids = S.editSet.ids;
    return ids.map((id, i) => { const c = cancion(id); if (!c) return '';
      return `<li class="set-row" data-i="${i}"><span class="handle" data-handle="${i}">☰</span>
        <span class="set-t"><b>${i + 1}. ${esc(c.titulo)}</b><small>${esc(c.artista)}${c.duracion ? ' · ' + esc(c.duracion) : ''}</small></span>
        <button class="mini" data-mv="${i}" data-d="-1" aria-label="Subir">▲</button><button class="mini" data-mv="${i}" data-d="1" aria-label="Bajar">▼</button><button class="mini" data-quitar="${i}" aria-label="Quitar">✕</button></li>`; }).join('');
  }
  function resumenEditor() {
    const e = evento(S.editSet.ev); if (!e) return '';
    const min = S.editSet.min || store.get('setMin:' + S.editSet.ev, 0);
    return bloqueDuracion({ ...e, minutos: min || e.minutos, canciones: S.editSet.ids.length ? S.editSet.ids : ['__nada'] });
  }
  function editorSetlist() {
    const e = evento(S.editSet.ev); if (!e) return '';
    const fuera = S.data.canciones.filter(c => !S.editSet.ids.includes(c.id));
    return `<div class="panel-inner">
      <button class="back" data-act="close">${svg('back')} Volver</button>
      <h1 class="h-title" style="margin:6px 0 4px">Armar setlist</h1>
      <p class="hint" style="margin-top:0">${esc(e.tipoLabel)} · ${esc(cap1(fmt(toDate(e.fecha), { weekday: 'long', day: 'numeric', month: 'long' })))}. Arrastra con ☰ o usa las flechas.</p>
      <label class="set-min"><span>Minutos que os dan para tocar</span><input id="set-min" class="inp" type="number" inputmode="numeric" min="0" max="300" placeholder="${esc(String(e.minutos || ''))}" value="${S.editSet.min || store.get('setMin:' + S.editSet.ev, '') || ''}"></label>
      <div id="set-resumen">${resumenEditor()}</div>
      <div class="section-label"><span>Orden</span><small>${S.editSet.ids.length} canciones</small></div>
      <ul class="set-list" id="set-lista">${listaEditorHTML()}</ul>
      ${fuera.length ? `<div class="section-label"><span>Añadir</span></div><div class="chips">${fuera.map(c => `<button class="chip" data-anadir="${esc(c.id)}">+ ${esc(c.titulo)}</button>`).join('')}</div>` : ''}
      <div class="btns2" style="margin-top:16px"><button class="btn" data-act="guardar-setlist">${S.guardando ? 'Guardando…' : 'Guardar setlist'}</button><button class="btn sec" data-act="copiar-setlist">Copiar para la hoja</button></div>
      <div class="btns2" style="margin-top:8px"><button class="btn sec" data-act="compartir-setlist">📤 Compartir</button><button class="btn sec" data-act="imprimir-setlist">🖨️ Imprimir</button></div>
      <p class="hint">«Guardar» lo cambia en la app para toda la banda. «Copiar» te lo deja listo para pegar en la columna canciones de la hoja. «Imprimir» saca una hoja con letra grande para pegar en el suelo del escenario.</p>
    </div>`;
  }
  function refrescarEditor() {
    const l = document.getElementById('set-lista'); if (l) l.innerHTML = listaEditorHTML();
    const r = document.getElementById('set-resumen'); if (r) r.innerHTML = resumenEditor();
  }
  // Arrastrar con el dedo (o el ratón) desde el ☰
  let arrastre = null;
  document.addEventListener('pointerdown', (ev) => {
    const h = ev.target.closest('[data-handle]'); if (!h || !S.editSet) return;
    ev.preventDefault();
    arrastre = { desde: +h.dataset.handle };
    h.closest('.set-row').classList.add('drag');
  });
  document.addEventListener('pointermove', (ev) => {
    if (!arrastre) return;
    const filas = [...document.querySelectorAll('#set-lista .set-row')];
    const sobre = filas.findIndex(f => { const r = f.getBoundingClientRect(); return ev.clientY >= r.top && ev.clientY <= r.bottom; });
    if (sobre >= 0 && sobre !== arrastre.desde) {
      const ids = S.editSet.ids; const [x] = ids.splice(arrastre.desde, 1); ids.splice(sobre, 0, x);
      arrastre.desde = sobre; refrescarEditor();
      const f = document.querySelectorAll('#set-lista .set-row')[sobre]; if (f) f.classList.add('drag');
    }
  });
  document.addEventListener('pointerup', () => { if (!arrastre) return; arrastre = null; refrescarEditor(); });

  /* ---------- Letras y acordes ---------- */
  const NOTAS_S = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
  const BEMOL = { Db: 'C#', Eb: 'D#', Gb: 'F#', Ab: 'G#', Bb: 'A#', Cb: 'B', Fb: 'E' };
  const RE_ACORDE = /^([A-G](?:#|b)?)((?:maj|min|m|dim|aug|sus|add|M)?\d*(?:sus\d|add\d|maj\d|b5|#5|b9|#9|#11|b13)*)(?:\/([A-G](?:#|b)?))?$/;
  function transponer(ac, n) {
    if (!n) return ac;
    const m = ac.match(RE_ACORDE); if (!m) return ac;
    const sube = (r) => { const b = BEMOL[r] || r; const i = NOTAS_S.indexOf(b); return i < 0 ? r : NOTAS_S[(i + n + 120) % 12]; };
    return sube(m[1]) + m[2] + (m[3] ? '/' + sube(m[3]) : '');
  }
  function letraHTML(txt, semis) {
    return String(txt || '').split(/\r?\n/).map(linea => {
      const toks = linea.trim().split(/\s+/).filter(Boolean);
      if (toks.length && toks.every(t => RE_ACORDE.test(t))) {
        return `<div class="l-acordes">${esc(linea).replace(/\S+/g, t => { const x = transponer(t, semis); return `<span class="acb" data-acorde="${esc(x)}">${esc(x)}</span>`; })}</div>`;
      }
      const conInline = esc(linea).replace(/\[([^\]]+)\]/g, (_, a) => `<b class="ac acb" data-acorde="${esc(transponer(a, semis))}">${esc(transponer(a, semis))}</b>`);
      return `<div class="l-texto">${conInline || '&nbsp;'}</div>`;
    }).join('');
  }
  const Letra = { on: false, raf: 0, vel: 0, ult: 0, acum: 0 };
  function letraPanel(c) {
    const semis = S.semis || 0, tam = S.tamLetra || 18;
    return `<div class="panel-inner letra-wrap">
      <button class="back" data-act="close">${svg('back')} Volver</button>
      <h1 class="h-title" style="margin:6px 0 2px">${esc(c.titulo)}</h1>
      <div class="hint" style="margin:0 0 12px">${esc(c.artista)}${c.tono ? ' · Tono ' + esc(c.tono) : ''}${semis ? ` · transportada ${semis > 0 ? '+' : ''}${semis}` : ''}</div>
      <div class="letra" style="font-size:${tam}px">${letraHTML(c.letra, semis)}</div>
      <div style="height:60vh"></div>
      <div class="letra-bar">
        <button data-act="letra-play">${Letra.on ? '⏸' : '▶'}</button>
        <button data-act="letra-lento">🐢</button><button data-act="letra-rapido">🐇</button>
        <button data-act="letra-menos">A−</button><button data-act="letra-mas">A+</button>
        <button data-act="semi-menos">♭</button><button data-act="semi-mas">♯</button>
      </div>
    </div>`;
  }
  function letraVelBase(c) {
    const p = document.getElementById('panel');
    const recorrido = Math.max(200, p.scrollHeight - p.clientHeight * 1.6);
    return recorrido / (durSeg(c.duracion) || 210);
  }
  function letraPlay(c) {
    const p = document.getElementById('panel');
    if (Letra.on) { Letra.on = false; cancelAnimationFrame(Letra.raf); return; }
    Letra.on = true; if (!Letra.vel) Letra.vel = letraVelBase(c); Letra.ult = 0; Letra.acum = 0;
    const paso = (t) => {
      if (!Letra.on) return;
      if (Letra.ult) { Letra.acum += (t - Letra.ult) / 1000 * Letra.vel; const px = Math.floor(Letra.acum); if (px) { p.scrollTop += px; Letra.acum -= px; } }
      Letra.ult = t;
      if (p.scrollTop + p.clientHeight >= p.scrollHeight - 2) { Letra.on = false; const b = document.querySelector('[data-act="letra-play"]'); if (b) b.textContent = '▶'; return; }
      Letra.raf = requestAnimationFrame(paso);
    };
    Letra.raf = requestAnimationFrame(paso);
  }
  function pararLetra() { Letra.on = false; Letra.vel = 0; cancelAnimationFrame(Letra.raf); }
  function bloqueLetra(c) {
    const q = encodeURIComponent(`${c.titulo} ${c.artista}`);
    return `<div class="section-label"><span>Letra y acordes</span></div>
      ${c.letra ? `<button class="btn" data-act="ver-letra">📜 Abrir letra y acordes</button>`
        : `<p class="hint" style="margin-top:0">Aún no está en la hoja (columna «letra» de Canciones). Mientras tanto:</p>
          ${linkBtn('https://www.ultimate-guitar.com/search.php?search_type=title&value=' + q, 'Buscar en Ultimate Guitar', 'Acordes y tablaturas', 'search', true)}
          ${linkBtn('https://www.cifraclub.com/?q=' + q, 'Buscar en Cifra Club', 'Acordes con letra', 'search', true)}`}`;
  }

  /* ---------- Registro de práctica ---------- */
  function bloquePractica(c) {
    if (!respuestasOK() || !S.perfil.nombre) return '';
    const mias = (S.practica || []).filter(p => p.nombre === S.perfil.nombre && p.cancion === c.id);
    const total = mias.reduce((t, p) => t + p.min, 0);
    return `<div class="section-label"><span>Apuntar práctica</span><small>${total ? `Llevas ${total} min con esta` : ''}</small></div>
      <div class="rsvp cuatro">${[15, 30, 45, 60].map(m => `<button data-prac="${m}">${m} min</button>`).join('')}</div>`;
  }
  const inicioSemana = (d = new Date()) => { const x = new Date(d); x.setHours(0, 0, 0, 0); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return x.getTime(); };
  function racha(nombre) {
    const dias = new Set((S.practica || []).filter(p => p.nombre === nombre).map(p => isoDay(new Date(p.t))));
    let n = 0; const d = new Date();
    if (!dias.has(isoDay(d))) d.setDate(d.getDate() - 1);           // si hoy aún no, cuenta desde ayer
    while (dias.has(isoDay(d))) { n++; d.setDate(d.getDate() - 1); }
    return n;
  }
  function seccionPractica() {
    const ms = CFG.miembros || [];
    const desde = inicioSemana();
    const semana = ms.map(m => ({ m, min: (S.practica || []).filter(p => p.nombre === m.nombre && p.t >= desde).reduce((t, p) => t + p.min, 0), racha: racha(m.nombre) }))
      .sort((a, b) => b.min - a.min);
    const max = Math.max(60, ...semana.map(x => x.min));
    const ultimas = (S.practica || []).slice().sort((a, b) => b.t - a.t).slice(0, 12);
    return `<h1 class="h-title" style="margin:6px 0 4px">Práctica</h1>
      <p class="hint" style="margin-top:0">Se apunta desde cada canción («Apuntar práctica»). Semana desde el lunes.</p>
      ${bloqueLiga()}
      <div class="section-label"><span>Esta semana</span></div>
      <div class="att-list">${semana.map(x => `<div class="att"><span class="att-p">${avatar(x.m.nombre)}<span><b>${esc(x.m.apodo || x.m.nombre)}</b><small>${x.racha ? `🔥 ${x.racha === 1 ? '1 día' : x.racha + ' días seguidos'}` : 'Sin racha'}</small></span></span>
        <span class="att-r" style="min-width:42%"><b>${x.min} min</b><span class="bar" style="width:100%"><i style="width:${x.min / max * 100}%"></i></span></span></div>`).join('')}</div>
      <div class="section-label"><span>Últimas prácticas</span></div>
      ${ultimas.length ? `<div class="att-list">${ultimas.map(p => { const c = cancion(p.cancion);
        return `<div class="att"><span class="att-p">${avatar(p.nombre, 28)}<span><b>${esc(apodoDe(p.nombre))}</b><small>${esc(c ? c.titulo : 'General')}</small></span></span><span class="att-r"><b>${p.min} min</b><small>${esc(fmt(new Date(p.t), { day: 'numeric', month: 'short' }))}</small></span></div>`; }).join('')}</div>`
        : '<p class="empty-state">Nadie ha apuntado práctica todavía.</p>'}`;
  }

  /* ---------- Grabadora ---------- */
  const Rec = { mr: null, stream: null, partes: [], t0: 0, timer: 0, blob: null, url: '', tipo: '' };
  async function grabarEmpezar() {
    if (!window.MediaRecorder) throw new Error('Este móvil no permite grabar desde aquí');
    Rec.stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
    const tipos = ['audio/mp4', 'audio/webm;codecs=opus', 'audio/webm', 'audio/ogg'];
    Rec.tipo = tipos.find(t => MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(t)) || '';
    Rec.mr = new MediaRecorder(Rec.stream, Rec.tipo ? { mimeType: Rec.tipo, audioBitsPerSecond: 96000 } : undefined);
    Rec.partes = [];
    Rec.mr.ondataavailable = (e) => { if (e.data && e.data.size) Rec.partes.push(e.data); };
    Rec.mr.onstop = () => {
      Rec.blob = new Blob(Rec.partes, { type: Rec.mr.mimeType || Rec.tipo || 'audio/webm' });
      if (Rec.url) URL.revokeObjectURL(Rec.url);
      Rec.url = URL.createObjectURL(Rec.blob);
      Rec.stream.getTracks().forEach(t => t.stop());
      const pn = document.getElementById('panel'); pn.dataset.key = ''; renderPanel();
    };
    Rec.mr.start(1000); Rec.t0 = Date.now();
    clearInterval(Rec.timer);
    Rec.timer = setInterval(() => { const el = document.getElementById('rec-t'); if (el) el.textContent = fmtDur((Date.now() - Rec.t0) / 1000); }, 500);
  }
  function grabarParar() { clearInterval(Rec.timer); if (Rec.mr && Rec.mr.state !== 'inactive') Rec.mr.stop(); }
  const grabando = () => !!(Rec.mr && Rec.mr.state === 'recording');
  function nombreGrabacion() {
    const ext = (Rec.blob && Rec.blob.type.includes('mp4')) ? 'm4a' : (Rec.blob && Rec.blob.type.includes('ogg')) ? 'ogg' : 'webm';
    const d = new Date(); return `Resakon-ensayo-${isoDay(d)}-${pad(d.getHours())}${pad(d.getMinutes())}.${ext}`;
  }
  async function compartirGrabacion() {
    if (!Rec.blob) return;
    const nombre = nombreGrabacion();
    const FS = plugin('Filesystem'), SH = plugin('Share');
    if (FS && SH) {                                               // APK: guardar y abrir el menú de compartir
      const b64 = await new Promise((ok, ko) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(',')[1]); r.onerror = ko; r.readAsDataURL(Rec.blob); });
      const w = await FS.writeFile({ path: nombre, data: b64, directory: 'CACHE' });
      await SH.share({ title: 'Grabación de ensayo', text: 'Grabación del ensayo de Resakon', files: [w.uri], dialogTitle: 'Compartir grabación' });
      return;
    }
    const file = new File([Rec.blob], nombre, { type: Rec.blob.type });
    if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], title: 'Grabación de ensayo' }); return; }
    const a = document.createElement('a'); a.href = Rec.url; a.download = nombre; document.body.appendChild(a); a.click(); a.remove();
  }
  function seccionGrabadora() {
    const g = grabando();
    return `<h1 class="h-title" style="margin:6px 0 4px">Grabadora</h1>
      <p class="hint" style="margin-top:0">Graba el ensayo o una canción con el micro del móvil y compártelo al grupo o súbelo al Drive.</p>
      <div class="rec ${g ? 'on' : ''}"><div class="rec-dot"></div><div id="rec-t" class="rec-t">${g ? fmtDur((Date.now() - Rec.t0) / 1000) : '0:00'}</div>
        <button class="btn ${g ? 'rojo' : ''}" data-act="rec">${g ? '■ Parar' : '● Grabar'}</button></div>
      ${Rec.url && !g ? `<div class="section-label"><span>Última grabación</span><small>${(Rec.blob.size / 1048576).toFixed(1)} MB</small></div>
        <audio controls src="${Rec.url}" style="width:100%"></audio>
        <div class="btns2" style="margin-top:10px"><button class="btn" data-act="rec-compartir">Compartir</button>${driveDirecto() ? '<button class="btn sec" data-act="rec-drive">⬆ Subir al Drive</button>' : idDrive() ? `<button class="btn sec" data-url="${esc('https://drive.google.com/drive/folders/' + idDrive())}">Abrir el Drive</button>` : ''}</div>
        <p class="hint">${driveDirecto() ? '«Subir al Drive» la guarda en la carpeta Grabaciones del Drive de la banda.' : 'Para el Drive: pulsa Compartir y elige «Drive».'} La grabación se pierde si cierras la app sin guardarla.</p>` : ''}
      <p class="hint">Deja el móvil a unos metros de la banda. Mejor grabaciones de canciones sueltas que el ensayo entero de golpe: ocupan menos y se comparten mejor.</p>`;
  }

  /* ---------- Estadísticas de asistencia ---------- */
  function seccionEstadisticas() {
    const ms = CFG.miembros || [];
    const hoy = isoDay(new Date());
    const pasados = S.data.eventos.filter(e => e.fecha < hoy && Object.keys((S.asis || {})[claveEv(e)] || {}).length);
    if (!pasados.length) return `<h1 class="h-title" style="margin:6px 0 4px">Asistencia</h1><p class="empty-state">Todavía no hay ensayos pasados con respuestas. Las estadísticas salen a partir de los ensayos en los que la gente ha dicho si iba.</p>`;
    const cuenta = (nombre, evs) => { let si = 0, tarde = 0, no = 0, nada = 0;
      evs.forEach(e => { const r = ((S.asis || {})[claveEv(e)] || {})[nombre]; if (!r || r.respuesta === 'nose') nada++; else if (r.respuesta === 'si') si++; else if (r.respuesta === 'tarde') tarde++; else no++; });
      return { si, tarde, no, nada, pct: evs.length ? Math.round((si + tarde) / evs.length * 100) : 0 }; };
    const filas = ms.map(m => ({ m, ...cuenta(m.nombre, pasados) })).sort((a, b) => b.pct - a.pct);
    const meses = [...new Set(pasados.map(e => e.fecha.slice(0, 7)))].sort().reverse();
    return `<h1 class="h-title" style="margin:6px 0 4px">Asistencia</h1>
      <p class="hint" style="margin-top:0">${pasados.length} ensayos y conciertos pasados con respuestas. «Llego tarde» cuenta como que fue.</p>
      ${bloqueRachas()}
      <div class="section-label"><span>Porcentaje total</span></div>
      <div class="att-list" style="margin-top:12px">${filas.map(x => `<div class="att"><span class="att-p">${avatar(x.m.nombre)}<span><b>${esc(x.m.apodo || x.m.nombre)}</b>
        <small>✓ ${x.si} · ⏱ ${x.tarde} · ✕ ${x.no}${x.nada ? ` · sin responder ${x.nada}` : ''}</small></span></span>
        <span class="att-r" style="min-width:34%"><b class="${x.pct >= 75 ? 'pct-ok' : x.pct >= 50 ? 'pct-mid' : 'pct-bad'}">${x.pct}%</b><span class="bar" style="width:100%"><i style="width:${x.pct}%"></i></span></span></div>`).join('')}</div>
      <div class="section-label"><span>Mes a mes</span></div>
      <div class="tabla-wrap"><table class="tabla"><thead><tr><th></th>${ms.map(m => `<td>${avatar(m.nombre, 24)}</td>`).join('')}</tr></thead><tbody>
        ${meses.map(mes => { const evs = pasados.filter(e => e.fecha.startsWith(mes));
          return `<tr><th>${esc(cap1(fmt(toDate(mes + '-01'), { month: 'long', year: 'numeric' })))}<small>${evs.length} fechas</small></th>${ms.map(m => { const c = cuenta(m.nombre, evs); return `<td><span class="${c.pct >= 75 ? 'pct-ok' : c.pct >= 50 ? 'pct-mid' : 'pct-bad'}">${c.pct}%</span></td>`; }).join('')}</tr>`; }).join('')}
      </tbody></table></div>`;
  }

  /* ================= Reto de la semana ================= */
  function semanaISO(d = new Date()) {
    const x = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
    const dia = x.getUTCDay() || 7; x.setUTCDate(x.getUTCDate() + 4 - dia);
    const y0 = new Date(Date.UTC(x.getUTCFullYear(), 0, 1));
    return `${x.getUTCFullYear()}-S${String(Math.ceil(((x - y0) / 86400000 + 1) / 7)).padStart(2, '0')}`;
  }
  function limitesSemana(d = new Date()) {
    const l = new Date(d.getFullYear(), d.getMonth(), d.getDate()); l.setDate(l.getDate() - ((l.getDay() + 6) % 7));
    const f = new Date(l); f.setDate(f.getDate() + 7);
    return [l.getTime(), f.getTime()];
  }
  const hashStr = (t) => { let h = 2166136261; for (const c of String(t)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
  const minutosEntre = (n, a, b) => (S.practica || []).filter(p => p.nombre === n && p.t >= a && p.t < b).reduce((t, p) => t + p.min, 0);
  const nivelJuego = (n, j) => (recordsJuego(j).find(r => r.nombre === n) || {}).nivel || 0;
  const leccionHecha = (n, id) => !!((S.lecciones || {})[n] || {})[id];
  function retoDe(sem, ref = new Date()) {
    const h = hashStr('resakon' + sem), cs = S.data.canciones || [];
    const [a, b] = limitesSemana(ref);
    const juegos = (window.JUEGOS && JUEGOS.lista) || [];
    const tipos = [
      () => { const c = cs[h % Math.max(1, cs.length)]; return c && { e: '🎸', t: `Toca «${c.titulo}» entera sin pararte`, d: `Con el metrónomo${c.bpm ? ' a ' + c.bpm + ' bpm' : ''}. Si te trabas en una parte, ponle la subida progresiva y repítela.`, cancion: c.id }; },
      () => { const m = [60, 90, 120][h % 3]; return { e: '⏱️', t: `Practica ${m} minutos esta semana`, d: 'Apúntalo en «Práctica». Se marca solo en cuanto llegas.', auto: (n) => minutosEntre(n, a, b) >= m, prog: (n) => [Math.min(m, minutosEntre(n, a, b)), m], sec: 'practica' }; },
      () => { const j = juegos[h % Math.max(1, juegos.length)]; if (!j) return null; const nv = 3 + (h >> 4) % 3; return { e: j.e, t: `Llega al nivel ${nv} en ${j.n}`, d: 'Se marca solo cuando lo consigues (cuenta tu mejor nivel).', auto: (n) => nivelJuego(n, j.id) >= nv, juego: j.id }; },
      () => { const L = LECCIONES[(h >> 2) % LECCIONES.length]; return { e: '📚', t: `Haz la lección «${L.t}»`, d: 'En «Escuela». Se marca sola al acertar sus 3 preguntas.', auto: (n) => leccionHecha(n, L.id), leccion: L.id }; },
      () => { const c = cs[(h >> 3) % Math.max(1, cs.length)]; return c && { e: '🧠', t: `Toca «${c.titulo}» sin mirar nada`, d: 'De memoria: sin letra, sin acordes y sin tutorial. Mira antes su mapa de la canción si tiene.', cancion: c.id }; },
      () => ({ e: '🥁', t: 'Cinco minutos a contratiempo', d: 'Metrónomo a 80 bpm y toca solo en las «y» (1 y 2 y…). Luego súbelo a 100.', sec: 'metronomo' }),
      () => { const c = cs[(h >> 5) % Math.max(1, cs.length)]; return c && c.bpm && { e: '🐢', t: `«${c.titulo}» al 70 % y luego a tope`, d: `Empieza a ${Math.round(c.bpm * 0.7)} bpm con la subida progresiva hasta ${c.bpm}.`, sec: 'metronomo' }; }
    ];
    for (let k = 0; k < tipos.length; k++) { const r = tipos[(h + k) % tipos.length](); if (r) return r; }
    return tipos[5]();
  }
  function retoCumplido(n, sem) {
    const ref = sem === semanaISO() ? new Date() : null;
    if (((S.retos || {})[sem] || {})[n]) return true;
    const r = ref ? retoDe(sem, ref) : null;
    return !!(r && r.auto && r.auto(n));
  }
  function rachaRetos(n) {
    let k = 0; const d = new Date();
    if (!retoCumplido(n, semanaISO(d))) d.setDate(d.getDate() - 7);    // la semana actual aún está en juego
    while (k < 60 && ((S.retos || {})[semanaISO(d)] || {})[n] || (k === 0 && retoCumplido(n, semanaISO(d)))) { k++; d.setDate(d.getDate() - 7); }
    return k;
  }
  function seccionReto() {
    const sem = semanaISO(), r = retoDe(sem), yo = S.perfil.nombre, ms = CFG.miembros || [];
    const hecho = yo && retoCumplido(yo, sem);
    const [, fin] = limitesSemana();
    const dias = Math.max(0, Math.ceil((fin - Date.now()) / 86400000));
    const pr = yo && r.prog ? r.prog(yo) : null;
    const semanas = Array.from({ length: 6 }, (_, i) => { const d = new Date(); d.setDate(d.getDate() - 7 * (i + 1)); return semanaISO(d); }).reverse();
    const ir = r.cancion ? `<button class="btn sec" data-song="${esc(r.cancion)}">Abrir la canción</button>` : r.juego ? `<button class="btn sec" data-juego="${esc(r.juego)}">Ir al juego</button>` : r.leccion ? `<button class="btn sec" data-leccion="${esc(r.leccion)}">Ir a la lección</button>` : r.sec ? `<button class="btn sec" data-sec="${esc(r.sec)}">Ir a ${esc(r.sec === 'practica' ? 'Práctica' : 'Metrónomo')}</button>` : '';
    return `<h1 class="h-title" style="margin:6px 0 4px">Reto de la semana</h1>
      <div class="cer-mini">${ceratiImg('cer-mini-av')}<p>${hecho ? '¡Reto cumplido! Te has ganado una galleta imaginaria 🍪' : `Este es mi reto de la semana. ${dias ? `Tienes ${dias} día${dias > 1 ? 's' : ''}.` : '¡Hoy es el último día!'} A ver quién lo saca primero 😏`}</p></div>
      <div class="reto ${hecho ? 'ok' : ''}"><span class="reto-e">${r.e}</span><b>${esc(r.t)}</b><p>${esc(r.d)}</p>
        ${pr ? `<div class="bar"><i style="width:${pr[0] / pr[1] * 100}%"></i></div><small>${pr[0]} de ${pr[1]} min</small>` : ''}
        <div class="btns2">${hecho ? '<span class="reto-ok">✓ ¡Cumplido!</span>' : r.auto ? '<span class="reto-auto">Se marca solo</span>' : yo && respuestasOK() ? '<button class="btn" data-act="reto-hecho">¡Hecho!</button>' : ''}${ir}</div></div>
      <div class="section-label"><span>Esta semana</span><small>${ms.filter(m => retoCumplido(m.nombre, sem)).length}/${ms.length}</small></div>
      <div class="reto-gente">${ms.map(m => { const ok = retoCumplido(m.nombre, sem); return `<span class="${ok ? 'ok' : ''}" title="${esc(apodoDe(m.nombre))}">${avatar(m.nombre, 40)}<small>${esc(apodoDe(m.nombre))}</small>${ok ? '<i>✓</i>' : ''}</span>`; }).join('')}</div>
      <div class="section-label"><span>Últimas semanas</span></div>
      <div class="tabla-wrap"><table class="tabla"><thead><tr><th></th>${semanas.map(s => `<td><small>${esc(s.split('-S')[1])}</small></td>`).join('')}<td><small>Racha</small></td></tr></thead><tbody>
        ${ms.map(m => `<tr><th>${esc(apodoDe(m.nombre))}</th>${semanas.map(s => `<td>${((S.retos || {})[s] || {})[m.nombre] ? '✅' : '·'}</td>`).join('')}<td><b>${rachaRetos(m.nombre) ? '🔥' + rachaRetos(m.nombre) : '–'}</b></td></tr>`).join('')}
      </tbody></table></div>
      <p class="hint">Los retos que se marcan solos (práctica, juegos, escuela) se guardan cuando entras aquí después de cumplirlos.</p>`;
  }
  // Los retos automáticos cumplidos se apuntan en la hoja para que cuenten en la racha
  function apuntarRetoAuto() {
    const yo = S.perfil.nombre, sem = semanaISO();
    if (!yo || !respuestasOK() || S.origen !== 'sheets' || ((S.retos || {})[sem] || {})[yo] || store.get('retoApuntado', '') === sem + yo) return;
    const r = retoDe(sem);
    if (r.auto && r.auto(yo)) { store.set('retoApuntado', sem + yo); enviarRespuesta({ tipo: 'reto', ensayo: sem, respuesta: 'hecho', detalle: r.t }).then(() => toast('🏁 ¡Reto de la semana cumplido!')).catch(() => {}); }
  }

  /* ================= Escuela de teoría ================= */
  const LECCIONES = [
    { id: 'notas', e: '🎼', t: 'Las notas y el pentagrama', juego: ['invasores', { clave: 'sol', nivel: 1, ayuda: true }],
      txt: ['Hay 7 notas: <b>Do Re Mi Fa Sol La Si</b>. En inglés (y en los acordes) se escriben <b>C D E F G A B</b>.', 'El pentagrama tiene <b>5 líneas y 4 espacios</b>. Cuanto más arriba está la nota, más aguda suena.', 'En <b>clave de sol</b>, la 2ª línea (contando desde abajo) es Sol. Líneas: Mi Sol Si Re Fa. Espacios: Fa La Do Mi.'],
      q: [['¿Cuántas líneas tiene el pentagrama?', ['4', '5', '6'], 1], ['¿Cómo se llama «A» en español?', ['Si', 'Re', 'La'], 2], ['En clave de sol, ¿qué nota va en la 2ª línea?', ['Sol', 'Mi', 'Si'], 0]] },
    { id: 'fa', e: '𝄢', t: 'La clave de fa', juego: ['invasores', { clave: 'fa', nivel: 1, ayuda: true }],
      txt: ['La usan el <b>bajo</b> y la mano izquierda del piano: sirve para notas graves.', 'Sus dos puntitos rodean la <b>4ª línea</b>, que es Fa.', 'Líneas de abajo arriba: <b>Sol Si Re Fa La</b>. Espacios: <b>La Do Mi Sol</b>.'],
      q: [['¿Qué línea marca la clave de fa?', ['La 2ª (Sol)', 'La 4ª (Fa)', 'La 3ª (Do)'], 1], ['¿Qué instrumento de la banda lee en clave de fa?', ['El bajo', 'La voz', 'Ninguno'], 0], ['Primera línea (la de abajo) en clave de fa:', ['Mi', 'Fa', 'Sol'], 2]] },
    { id: 'figuras', e: '🎵', t: 'Figuras y silencios', juego: ['compases', { nivel: 1 }],
      txt: ['Cada figura dura un tiempo: <b>redonda 4 · blanca 2 · negra 1 · corchea ½ · semicorchea ¼</b>.', 'Cada figura tiene su <b>silencio</b>, que dura lo mismo pero no suena.', 'El <b>puntillo</b> suma la mitad: blanca con puntillo = 2 + 1 = 3 tiempos.'],
      q: [['¿Cuánto dura una blanca con puntillo?', ['2 tiempos', '3 tiempos', '1 y ½'], 1], ['¿Cuántas corcheas caben en una negra?', ['2', '4', '1'], 0], ['Un silencio de negra dura…', ['Nada', '½ tiempo', '1 tiempo'], 2]] },
    { id: 'compas', e: '📏', t: 'El compás y cómo contar', juego: ['comeritmos', { nivel: 1 }],
      txt: ['En <b>4/4</b> caben 4 negras por compás. El número de arriba dice cuántos tiempos hay; el de abajo, qué figura es un tiempo (4 = negra).', '<b>3/4</b> es de vals (1-2-3). <b>6/8</b> se siente en 2 grandes golpes.', 'Cuenta en voz baja <b>«1 y 2 y 3 y 4 y»</b>. El 1 es el más fuerte: ahí suele entrar el bombo.'],
      q: [['En 3/4, ¿cuántas negras caben en un compás?', ['3', '4', '6'], 0], ['¿Qué tiempo suele ser el más fuerte?', ['El 4', 'El 1', 'Todos igual'], 1], ['Contando «1 y 2 y», las corcheas caen…', ['Solo en los números', 'Solo en las «y»', 'En los números y en las «y»'], 2]] },
    { id: 'contra', e: '🥁', t: 'Contratiempo y síncopa', juego: ['comeritmos', { nivel: 6 }],
      txt: ['<b>Contratiempo</b>: tocar en las «y», entre golpe y golpe del metrónomo.', '<b>Síncopa</b>: una nota que empieza en parte débil y se alarga por encima de la fuerte. Desplaza el acento y da «groove».', 'Es la base del reggae, el ska, el funk y de muchos riffs de rock.'],
      q: [['Tocar solo en las «y» es…', ['Rubato', 'Contratiempo', 'A tempo'], 1], ['La síncopa lleva el acento a…', ['Una parte débil', 'Siempre al 1', 'El final de la canción'], 0], ['¿En qué estilo es típica la guitarra a contratiempo?', ['Marcha militar', 'Canto gregoriano', 'Reggae y ska'], 2]] },
    { id: 'escala', e: '🎹', t: 'La escala mayor', juego: ['eco', { pads: 6, nivel: 1 }],
      txt: ['Un <b>semitono</b> es el paso más pequeño: una tecla al lado o un traste. Un <b>tono</b> son dos.', 'La escala mayor sigue la fórmula <b>T T S T T T S</b> (tono, tono, semitono…).', 'Do mayor son las teclas blancas: Do Re Mi Fa Sol La Si Do. Entre <b>Mi-Fa</b> y <b>Si-Do</b> no hay tecla negra: es semitono.'],
      q: [['Fórmula de la escala mayor:', ['T S T T S T T', 'T T S T T T S', 'S S T T T T S'], 1], ['¿Cuántos trastes es un tono en la guitarra o el bajo?', ['2', '1', '3'], 0], ['¿Entre qué notas hay semitono sin tecla negra?', ['Do-Re y Fa-Sol', 'La-Si', 'Mi-Fa y Si-Do'], 2]] },
    { id: 'acordes', e: '🎸', t: 'Acordes mayores y menores', juego: ['eco', { pads: 4, nivel: 2 }],
      txt: ['Un acorde básico (triada) son 3 notas: la 1ª, la 3ª y la 5ª de su escala. <b>Do mayor = Do Mi Sol</b> (C).', 'En el <b>menor</b> la 3ª baja un semitono: <b>Do menor = Do Mib Sol</b> (Cm). Suena más triste.', 'En cifrado: <b>m</b> = menor (Am), <b>7</b> = séptima (G7), <b>/</b> = nota del bajo (C/E).'],
      q: [['Notas de Do mayor:', ['Do Mi Sol', 'Do Re Mi', 'Do Fa La'], 0], ['¿Qué significa Am?', ['La mayor', 'La menor', 'La séptima'], 1], ['¿Qué nota cambia entre C y Cm?', ['La fundamental', 'La quinta', 'La tercera (Mi → Mib)'], 2]] },
    { id: 'tonos', e: '🔁', t: 'Tonalidad y transportar', herramienta: 'transporte',
      txt: ['La <b>tonalidad</b> es la nota «casa» de la canción: donde todo descansa al final.', '<b>Transportar</b> es subir o bajar todos los acordes la misma distancia. Si a quien canta le queda alto, se baja.', 'En guitarra, la <b>cejilla</b> en el traste N sube todo N semitonos sin cambiar las posturas.'],
      q: [['Si subes una canción 2 semitonos, C pasa a…', ['C#', 'D', 'E'], 1], ['Si a la voz le queda alto…', ['Se baja el tono', 'Se sube el tono', 'Se toca más rápido'], 0], ['Cejilla en el traste 2 y postura de C suena como…', ['B', 'C', 'D'], 2]] }
  ];
  function seccionEscuela() {
    const yo = S.perfil.nombre, mias = (S.lecciones || {})[yo] || {}, loc = store.get('leccionesOk', {});
    const hecha = (id) => !!(mias[id] || loc[id]);
    const n = LECCIONES.filter(L => hecha(L.id)).length;
    const abierta = S.leccion && LECCIONES.find(L => L.id === S.leccion);
    if (abierta) {
      const L = abierta, resp = (S.respLeccion || {})[L.id] || {};
      const todas = L.q.every((x, i) => resp[i] === x[2]);
      const jg = L.juego && ((window.JUEGOS && JUEGOS.lista) || []).find(j => j.id === L.juego[0]);
      const idx = LECCIONES.indexOf(L), sig = LECCIONES[idx + 1];
      return `<button class="lnk" data-act="leccion-lista" style="margin-top:4px">‹ Todas las lecciones</button>
        <div class="lec-cab"><span>${L.e}</span><div><small>Lección ${idx + 1} de ${LECCIONES.length}</small><h1 class="h-title" style="margin:0">${esc(L.t)}</h1></div></div>
        <div class="lec-txt">${L.txt.map(p => `<p>${p}</p>`).join('')}</div>
        <div class="section-label"><span>Comprueba</span><small>${Object.keys(resp).filter(i => resp[i] === L.q[i][2]).length}/${L.q.length}</small></div>
        ${L.q.map(([preg, ops, ok], i) => `<div class="lec-q"><b>${i + 1}. ${esc(preg)}</b><div class="lec-ops">${ops.map((o, k) => { const elegida = resp[i] === k; return `<button class="${elegida ? (k === ok ? 'bien' : 'mal') : ''}" data-lq="${L.id}|${i}|${k}" ${resp[i] === ok ? 'disabled' : ''}>${esc(o)}</button>`; }).join('')}</div>
          ${resp[i] !== undefined && resp[i] !== ok ? '<small class="lec-mal">Casi. Vuelve a leer arriba y prueba otra.</small>' : ''}</div>`).join('')}
        ${todas || hecha(L.id) ? `<div class="aviso ok">🎓 ¡Lección superada!</div>` : ''}
        <div class="btns2" style="margin-top:12px">${jg ? `<button class="btn" data-jgpreset="${esc(L.juego[0])}|${esc(JSON.stringify(L.juego[1]))}">${jg.e} Practicar en ${esc(jg.n)}</button>` : L.herramienta ? `<button class="btn" data-sec="${L.herramienta}">🔁 Abrir el transportador</button>` : ''}${sig ? `<button class="btn sec" data-leccion="${sig.id}">Siguiente ›</button>` : ''}</div>`;
    }
    return `<h1 class="h-title" style="margin:6px 0 4px">Escuela</h1>
      <p class="hint" style="margin-top:0">Lecciones cortas de teoría, cada una con 3 preguntas y un juego para practicarla.</p>
      <div class="lec-prog"><div class="bar"><i style="width:${n / LECCIONES.length * 100}%"></i></div><small>${n} de ${LECCIONES.length} superadas</small></div>
      <div class="lec-lista">${LECCIONES.map((L, i) => `<button class="lec ${hecha(L.id) ? 'ok' : ''}" data-leccion="${L.id}"><span class="lec-e">${L.e}</span><span class="rt"><b>${i + 1}. ${esc(L.t)}</b><small>${hecha(L.id) ? '✓ Superada' : L.juego ? 'Con juego: ' + esc((((window.JUEGOS && JUEGOS.lista) || []).find(j => j.id === L.juego[0]) || {}).n || '') : 'Con el transportador'}</small></span><span class="g-chev2">›</span></button>`).join('')}</div>
      <div class="section-label"><span>La banda</span></div>
      <div class="att-list">${(CFG.miembros || []).map(m => { const k = Object.keys((S.lecciones || {})[m.nombre] || {}).length; return `<div class="att"><span class="att-p">${avatar(m.nombre, 28)}<span><b>${esc(apodoDe(m.nombre))}</b></span></span><span class="att-r" style="min-width:40%"><b>${k}/${LECCIONES.length}</b><span class="bar" style="width:100%"><i style="width:${k / LECCIONES.length * 100}%"></i></span></span></div>`; }).join('')}</div>`;
  }
  function responderLeccion(id, i, k) {
    const L = LECCIONES.find(x => x.id === id); if (!L) return;
    const R = S.respLeccion = S.respLeccion || {}; const r = R[id] = R[id] || {};
    r[i] = k;
    const bien = k === L.q[i][2];
    vibrar(bien ? 10 : [20, 40, 20]);
    if (L.q.every((x, j) => r[j] === x[2])) {
      const loc = store.get('leccionesOk', {});
      if (!loc[id]) {
        loc[id] = Date.now(); store.set('leccionesOk', loc);
        if (window.ARTE) { ARTE.confeti(60); ARTE.sonido('acorde'); }
        if (S.perfil.nombre && respuestasOK()) enviarRespuesta({ tipo: 'leccion', ensayo: id, respuesta: 'hecha' }).then(() => { procesarRespuestas(); renderPanel(true); }).catch(() => {});
      }
    }
    renderPanel(true);
  }

  /* ================= Transportador ================= */
  const LATINO = { C: 'Do', 'C#': 'Do#', D: 'Re', 'D#': 'Re#', E: 'Mi', F: 'Fa', 'F#': 'Fa#', G: 'Sol', 'G#': 'Sol#', A: 'La', 'A#': 'La#', B: 'Si' };
  const DE_LATINO = { do: 'C', re: 'D', mi: 'E', fa: 'F', sol: 'G', la: 'A', si: 'B' };
  const BEMOLES = { 'C#': 'Db', 'D#': 'Eb', 'F#': 'Gb', 'G#': 'Ab', 'A#': 'Bb' };
  function aAmericano(tok) {
    const m = tok.match(/^(do|re|mi|fa|sol|la|si)([#b]?)(.*)$/i);
    if (!m) return tok;
    const resto = m[3].replace(/^(\/)(do|re|mi|fa|sol|la|si)([#b]?)/i, (_, s, n, a) => s + DE_LATINO[n.toLowerCase()] + a);
    return DE_LATINO[m[1].toLowerCase()] + m[2] + resto;
  }
  function escribirAcorde(ac, nota) {
    const m = ac.match(RE_ACORDE); if (!m) return ac;
    const nom = (r) => { const b = BEMOL[r] || r; const usaB = S.trBemoles && BEMOLES[b]; if (nota === 'latino') return usaB ? LATINO[BEMOLES[b][0]] + 'b' : (LATINO[b] || b); return usaB ? BEMOLES[b] : b; };
    return nom(m[1]) + m[2] + (m[3] ? '/' + nom(m[3]) : '');
  }
  function transportarTexto(txt, n, nota) {
    return esc(txt).replace(/[^\s|]+/g, (tok) => {
      const am = aAmericano(tok);
      if (!RE_ACORDE.test(am)) return tok;
      return `<b class="tr-ac">${esc(escribirAcorde(transponer(am, n), nota))}</b>`;
    });
  }
  function seccionTransporte() {
    const n = S.trSemis || 0, nota = S.trNota || 'americano';
    const txt = S.trTexto ?? 'C  G  Am  F\nAm  F  C  G';
    const cejilla = n > 0 ? `Guitarra: cejilla en el traste ${n} y tocad con las posturas originales: suena igual.` : n < 0 ? `Para bajar ${-n} sin aprenderos posturas nuevas: cejilla en el traste ${12 + n} con las posturas de abajo, o afinad ${-n === 1 ? 'medio tono' : -n / 2 + ' tonos'} más grave.` : '';
    return `<h1 class="h-title" style="margin:6px 0 4px">Transportador</h1>
      <p class="hint" style="margin-top:0">Escribe o pega acordes (C, Am, G7, F/A… o Do, Lam, Sol7) y súbelos o bájalos. Útil si a quien canta le queda alto o bajo.</p>
      <textarea id="tr-in" class="inp" rows="4" spellcheck="false" aria-label="Acordes">${esc(txt)}</textarea>
      <div class="tr-semis"><button class="icon-btn" data-trs="-1" aria-label="Bajar medio tono">−½</button><div><b id="tr-n">${n > 0 ? '+' : ''}${n}</b><small>semitonos</small></div><button class="icon-btn" data-trs="1" aria-label="Subir medio tono">+½</button></div>
      <div class="two tr-de"><label><small>Tono original</small><select id="tr-de" class="inp">${NOTAS_S.map(k => `<option ${S.trDe === k ? 'selected' : ''}>${k}</option>`).join('')}</select></label>
        <label><small>Tono nuevo</small><select id="tr-a" class="inp">${NOTAS_S.map(k => `<option ${(S.trA || NOTAS_S[(NOTAS_S.indexOf(S.trDe || 'C') + n + 12) % 12]) === k ? 'selected' : ''}>${k}</option>`).join('')}</select></label></div>
      <div class="seg" style="margin:10px 0">${[['americano', 'C D E'], ['latino', 'Do Re Mi']].map(([k, l]) => `<button class="${nota === k ? 'on' : ''}" data-trnota="${k}">${l}</button>`).join('')}<button class="${S.trBemoles ? 'on' : ''}" data-act="tr-bemoles">${S.trBemoles ? '♭ bemoles' : '♯ sostenidos'}</button></div>
      <div class="section-label"><span>Resultado</span><small><button class="lnk" data-act="tr-copiar">Copiar</button></small></div>
      <pre class="tr-out" id="tr-out">${transportarTexto(txt, n, nota)}</pre>
      <p class="hint" id="tr-cej">${esc(cejilla)}</p>`;
  }
  function refrescarTransporte() {
    const o = document.getElementById('tr-out'); if (!o) return;
    o.innerHTML = transportarTexto(S.trTexto ?? document.getElementById('tr-in').value, S.trSemis || 0, S.trNota || 'americano');
  }
  document.addEventListener('input', (e) => {
    if (e.target.id === 'set-min' && S.editSet) { S.editSet.min = Math.max(0, parseInt(e.target.value, 10) || 0); store.set('setMin:' + S.editSet.ev, S.editSet.min); const r = document.getElementById('set-resumen'); if (r) r.innerHTML = resumenEditor(); }
  });
  document.addEventListener('input', (e) => { if (e.target.id === 'bat-bpm') { Bat.bpm = +e.target.value; const v = document.getElementById('bat-bpm-v'); if (v) v.textContent = Bat.bpm; } });
  document.addEventListener('input', (e) => { if (e.target.id === 'tr-in') { S.trTexto = e.target.value; refrescarTransporte(); } });
  document.addEventListener('change', (e) => {
    if (e.target.id === 'tr-de' || e.target.id === 'tr-a') {
      S.trDe = document.getElementById('tr-de').value; S.trA = document.getElementById('tr-a').value;
      let d = NOTAS_S.indexOf(S.trA) - NOTAS_S.indexOf(S.trDe); if (d > 6) d -= 12; if (d < -6) d += 12;
      S.trSemis = d; renderPanel(true);
    }
  });

  /* ================= Rachas de asistencia ================= */
  function rachasAsistencia() {
    const hoy = isoDay(new Date()), mes = hoy.slice(0, 7);
    const pasados = S.data.eventos.filter(e => e.fecha < hoy && Object.keys((S.asis || {})[claveEv(e)] || {}).length).sort((a, b) => a.fecha < b.fecha ? -1 : 1);
    return (CFG.miembros || []).map(m => {
      let actual = 0, mejor = 0, run = 0, faltasMes = 0, vinoMes = 0;
      pasados.forEach(e => {
        const r = ((S.asis || {})[claveEv(e)] || {})[m.nombre];
        const fue = r && (r.respuesta === 'si' || r.respuesta === 'tarde');
        if (fue) { run++; mejor = Math.max(mejor, run); } else if (r) run = 0;
        if (e.fecha.startsWith(mes)) { if (fue) vinoMes++; else if (r && r.respuesta === 'no') faltasMes++; }
      });
      actual = run;
      return { m, actual, mejor, faltasMes, vinoMes };
    });
  }
  function bloqueRachas() {
    const rs = rachasAsistencia(); if (!rs.some(r => r.mejor)) return '';
    const fiel = [...rs].sort((a, b) => b.vinoMes - a.vinoMes || a.faltasMes - b.faltasMes)[0];
    return `<div class="section-label"><span>Rachas y faltas</span></div>
      ${fiel && fiel.vinoMes ? `<div class="aviso ok">🏅 Más fiel este mes: <b>${esc(apodoDe(fiel.m.nombre))}</b> (${fiel.vinoMes} ensayo${fiel.vinoMes > 1 ? 's' : ''})</div>` : ''}
      <div class="att-list">${rs.sort((a, b) => b.actual - a.actual || b.mejor - a.mejor).map(r => `<div class="att"><span class="att-p">${avatar(r.m.nombre, 28)}<span><b>${esc(apodoDe(r.m.nombre))}</b><small>Mejor racha: ${r.mejor}${r.vinoMes ? ` · este mes ha ido a ${r.vinoMes}` : ''}${r.faltasMes ? ` · ${r.faltasMes} falta${r.faltasMes > 1 ? 's' : ''} este mes` : ''}</small></span></span>
        <span class="racha ${r.actual >= 3 ? 'fuego' : ''}">${r.actual ? '🔥 ' + r.actual : '–'}</span></div>`).join('')}</div>
      <p class="hint">La racha cuenta ensayos y conciertos seguidos a los que has ido. «No puedo» la corta; no responder no la corta, pero tampoco suma.</p>`;
  }

  /* ================= Setlist: límite de tiempo, compartir e imprimir ================= */
  function textoSetlist(e, ids) {
    const d = duracionSet(ids);
    return `RESAKON · ${e.tipoLabel} ${cap1(fmt(toDate(e.fecha), { weekday: 'long', day: 'numeric', month: 'long' }))}${e.lugar ? ' · ' + e.lugar : ''}\n\n`
      + ids.map((id, i) => { const c = cancion(id); return c ? `${i + 1}. ${c.titulo}${c.tono ? ' (' + c.tono + ')' : ''}` : ''; }).filter(Boolean).join('\n')
      + (d.musica ? `\n\nDuración: ${fmtDur(d.total)}` : '');
  }
  function imprimirSetlist(e, ids) {
    const filas = ids.map((id, i) => { const c = cancion(id); return c ? `<li><b>${esc(c.titulo)}</b><span>${[c.tono, c.bpm ? c.bpm + ' bpm' : ''].filter(Boolean).map(esc).join(' · ')}</span></li>` : ''; }).join('');
    let hoja = document.getElementById('hoja-imprimir');
    if (!hoja) { hoja = document.createElement('div'); hoja.id = 'hoja-imprimir'; document.body.appendChild(hoja); }
    hoja.innerHTML = `<h1>RESAKON</h1><p>${esc(e.tipoLabel)} · ${esc(cap1(fmt(toDate(e.fecha), { weekday: 'long', day: 'numeric', month: 'long' })))}${e.lugar ? ' · ' + esc(e.lugar) : ''}</p><ol>${filas}</ol>`;
    document.body.classList.add('imprimiendo');
    setTimeout(() => { try { window.print(); } catch { toast('Este móvil no deja imprimir: usa «Compartir»'); } setTimeout(() => document.body.classList.remove('imprimiendo'), 500); }, 50);
  }

  /* ---------- Reparto de tareas ---------- */
  const TAREAS_CONCIERTO = ['Hablar con la sala (horarios, pruebas)', 'Fotos y vídeo del concierto', 'Montar y recoger el escenario'];
  function tareasDe(e) { return e.tareas && e.tareas.length ? e.tareas : (e.tipo === 'concierto' ? TAREAS_CONCIERTO : []); }
  function bloqueTareas(e) {
    const ts = tareasDe(e); if (!ts.length) return '';
    const r = (S.tareas || {})[claveEv(e)] || {};
    const pasado = e.fecha < isoDay(new Date());
    const libres = ts.filter(t => !(r[slug(t)] && r[slug(t)].detalle === 'coger')).length;
    return `<div class="section-label"><span>Reparto de tareas</span><small>${libres ? libres + ' sin dueño' : 'Todo repartido'}</small></div>
      <div class="att-list">${ts.map(t => { const x = r[slug(t)]; const de = x && x.detalle === 'coger' ? x.nombre : '';
        const mio = de && de === S.perfil.nombre;
        return `<div class="att"><span class="att-p">${de ? avatar(de, 28) : '<span class="av av-vacio" style="width:28px;height:28px">?</span>'}<span><b>${esc(t)}</b><small>${de ? esc(apodoDe(de)) : 'Nadie todavía'}</small></span></span>
          ${!pasado && respuestasOK() && S.perfil.nombre ? `<button class="mini ${mio ? '' : 'pri'}" data-tarea="${esc(slug(t))}" data-accion="${mio ? 'soltar' : 'coger'}">${mio ? 'Soltar' : de ? 'Quitársela' : 'Me la pido'}</button>` : ''}</div>`; }).join('')}</div>`;
  }

  /* ---------- Rider técnico ---------- */
  function riderFilas() {
    return ((S.raw && S.raw.rider) || []).map(r => ({ canal: String(r.canal || '').trim(), fuente: String(r.fuente || '').trim(), quien: String(r.quien || '').trim(), conexion: String(r.conexion || '').trim(), notas: String(r.notas || '').trim() }))
      .filter(r => r.fuente);
  }
  // Plano de escenario generado con los instrumentos de la banda
  function planoEscenario(miembros) {
    const pos = { bateria: [[50, 26]], bajo: [[18, 42]], teclado: [[82, 42]], guitarra: [[18, 68], [82, 68]], voz: [[50, 76]] };
    const usados = {};
    const cajas = (miembros || []).map(m => { const lista = pos[m.inst] || [[50, 55]]; const i = usados[m.inst] = (usados[m.inst] ?? -1) + 1; const [x, y] = lista[i % lista.length];
      return `<g><rect x="${x - 15}" y="${y - 8}" width="30" height="16" rx="3" fill="#1f4fff"/><text x="${x}" y="${y - 0.5}" text-anchor="middle" font-size="4.2" font-weight="700" fill="#fff">${esc((m.apodo || m.nombre).toUpperCase())}</text><text x="${x}" y="${y + 4.6}" text-anchor="middle" font-size="3.2" fill="#dbe4ff">${esc(m.rol || '')}</text></g>`; }).join('');
    return `<svg viewBox="0 0 100 100" class="plano" role="img" aria-label="Plano de escenario">
      <rect x="2" y="6" width="96" height="84" rx="4" fill="none" stroke="currentColor" stroke-opacity=".25" stroke-width=".6"/>
      <text x="50" y="12" text-anchor="middle" font-size="3.4" fill="currentColor" opacity=".55">FONDO DEL ESCENARIO</text>
      ${cajas}
      <text x="50" y="96" text-anchor="middle" font-size="3.6" font-weight="700" fill="currentColor" opacity=".7">PÚBLICO</text></svg>`;
  }
  function bloqueRider() {
    const filas = riderFilas(); const f = S.ficha || {};
    if (!filas.length && !f.rider_necesidades) return '<div class="section-label"><span>Rider técnico</span></div><p class="hint">Rellena la pestaña Rider de la hoja (lista de canales) y «rider_necesidades» en Ficha.</p>';
    return `<div class="section-label"><span>Rider técnico</span><small>${filas.length} canales</small></div>
      ${planoEscenario(CFG.miembros)}
      ${filas.length ? `<div class="tabla-wrap" style="margin-top:10px"><table class="tabla rider"><thead><tr><td>#</td><td>Fuente</td><td>Conexión</td></tr></thead><tbody>
        ${filas.map((r, i) => `<tr><td>${esc(r.canal || i + 1)}</td><th>${esc(r.fuente)}<small>${esc([r.quien, r.notas].filter(Boolean).join(' · '))}</small></th><td style="text-align:left;text-transform:none;font-weight:500">${esc(r.conexion)}</td></tr>`).join('')}</tbody></table></div>` : ''}
      ${f.rider_necesidades ? `<div class="section-label"><span>Necesitamos de la sala</span></div><div class="notes">${esc(f.rider_necesidades)}</div>` : ''}`;
  }

  /* ---------- Avisos de novedades ---------- */
  /* Solo para Samuel: quién vota y avisos de seguridad */
  function novedadesAdmin() {
    const yo = S.perfil.nombre, vistos = store.get('vistosAdmin', null);
    const filas = (S.filasHist || []).filter(r => r.nombre !== yo && ['voto', 'disp', 'alerta'].includes(r.tipo));
    const claves = filas.map(claveFila);
    const falsas = alertasSeguridad().filter(a => !a.txt.startsWith('🔐')).map(a => a.k);
    const todas = [...claves, ...falsas];
    if (!vistos) { store.set('vistosAdmin', todas.slice(-500)); return []; }
    const nuevos = new Set(todas.filter(k => !vistos.includes(k)));
    if (!nuevos.size) return [];
    store.set('vistosAdmin', [...vistos, ...nuevos].slice(-500));
    const msgs = [];
    filas.filter(r => nuevos.has(claveFila(r))).forEach(r => {
      if (r.tipo === 'voto') {
        const p = (S.propuestas || []).find(x => x.id === r.ensayo);
        msgs.push(`🗳️ ${apodoDe(r.nombre)} ha votado ${r.respuesta === 'si' ? 'SÍ 👍' : r.respuesta === 'no' ? 'NO 👎' : r.respuesta}${p ? ' a «' + p.titulo + '»' : ''}`);
      } else if (r.tipo === 'disp') msgs.push(`🗓️ ${apodoDe(r.nombre)} ha votado en las fechas de ensayo`);
      else if (r.tipo === 'alerta') msgs.push(`🔐 Alguien ha fallado ${r.detalle} veces la contraseña de ${r.ensayo}`);
    });
    alertasSeguridad().filter(a => nuevos.has(a.k) && !a.txt.startsWith('🔐')).forEach(a => msgs.push(a.txt));
    return msgs;
  }
  function comprobarNovedades() {
    if (S.origen !== 'sheets') return;
    const snap = {
      avisos: (S.avisos || []).map(a => a.texto),
      eventos: Object.fromEntries((S.data.eventos || []).filter(e => e.fecha >= isoDay(new Date())).map(e => [claveEv(e), [e.lugar, e.fin, e.tipoLabel].join('|')]))
    };
    const prev = store.get('snapNovedades', null);
    store.set('snapNovedades', snap);
    if (!prev) { if (esAdmin()) novedadesAdmin(); return; }
    const msgs = [];
    const mios = new Set((S.avisos || []).filter(a => a.por === S.perfil.nombre).map(a => a.texto));
    snap.avisos.filter(a => !prev.avisos.includes(a) && !mios.has(a)).forEach(a => msgs.push('📌 ' + a));
    Object.keys(snap.eventos).forEach(k => {
      const [f, h] = k.split(' '); const fecha = cap1(fmt(toDate(f), { weekday: 'long', day: 'numeric', month: 'short' }));
      if (!(k in prev.eventos)) msgs.push(`📅 Nueva fecha: ${fecha}${h ? ' a las ' + h : ''}`);
      else if (prev.eventos[k] !== snap.eventos[k]) msgs.push(`✏️ Cambios en el ${fecha}`);
    });
    Object.keys(prev.eventos).filter(k => !(k in snap.eventos) && k.split(' ')[0] >= isoDay(new Date()))
      .forEach(k => msgs.push(`❌ Se ha quitado el ${cap1(fmt(toDate(k.split(' ')[0]), { weekday: 'long', day: 'numeric', month: 'short' }))}`));
    if (esAdmin()) msgs.push(...novedadesAdmin());
    if (!msgs.length) return;
    toast(msgs[0] + (msgs.length > 1 ? ` (+${msgs.length - 1})` : ''));
    const LN = plugin('LocalNotifications');
    if (LN && S.perfil.avisos) {
      LN.checkPermissions().then(p => { if (p.display === 'granted') LN.schedule({ notifications: msgs.slice(0, 5).map((m, i) => ({ id: 900000 + Math.floor(Math.random() * 90000) + i, title: 'Resakon', body: m, largeBody: m, schedule: { at: new Date(Date.now() + 1500 + i * 400) } })) }); }).catch(() => {});
    }
  }

  /* ================= TANDA 4: actualizaciones, fechas, escenario, salas, PDF, QR, cumpleaños, fotos del Drive ================= */

  /* ---------- Aviso de versión nueva (solo en la APK) ---------- */
  const REPO = CFG.repo || 'secr-ubw/Resakon';
  const urlDescarga = () => `https://github.com/${REPO}/releases/latest/download/Resakon.apk`;
  let ultimaComprobacion = 0;
  async function comprobarVersion(forzar) {
    if (!isNative) return;
    if (!forzar && Date.now() - ultimaComprobacion < 10 * 60000) return;     // como mucho cada 10 min
    ultimaComprobacion = Date.now();
    try {
      const mia = await fetch('version.json', { cache: 'no-store' }).then(r => r.json()).catch(() => null);
      if (!mia || !mia.build) return;
      S.miBuild = mia.build;
      let n = 0;
      // 1) Archivo version.json adjunto a la última versión (no tiene límite de consultas)
      try {
        const v = await fetch(`https://github.com/${REPO}/releases/latest/download/version.json?t=${Date.now()}`, { cache: 'no-store' }).then(r => r.ok ? r.json() : null);
        n = parseInt(v && v.build, 10) || 0;
      } catch { /* sigue con la API */ }
      // 2) API de GitHub (limitada a 60 consultas por hora)
      if (!n) {
        const ult = await fetch(`https://api.github.com/repos/${REPO}/releases/latest`, { cache: 'no-store' }).then(r => r.ok ? r.json() : {}).catch(() => ({}));
        n = parseInt(String(ult.tag_name || '').replace(/\D/g, ''), 10) || 0;
      }
      if (n && n > mia.build && S.versionNueva !== n) { S.versionNueva = n; render(); }
    } catch { /* sin conexión: ya avisará otra vez */ }
  }
  const bannerVersion = () => S.versionNueva ? `<button class="aviso fijado cer-version" data-url="${esc(urlDescarga())}"><img src="img/cerati.png" alt=""><span><b>¡Versión nueva de la app! (1.${S.versionNueva})</b><small>Toca para descargarla e instálala encima. Cuando la abras te cuento qué trae 🦝</small></span></button>` : '';

  /* ---------- Votar fechas de ensayo ---------- */
  // tipo 'encuesta' (la crea Samuel): ensayo = id, detalle = {titulo, opciones:[{fecha,inicio,fin}], cerrada}
  // tipo 'disp' (cada miembro): ensayo = id de encuesta, detalle = índices que le van bien, separados por comas
  function encuestas() {
    return Object.entries(S.encuestas || {}).map(([id, r]) => { try { return { id, t: r.t, ...JSON.parse(r.detalle) }; } catch { return null; } })
      .filter(e => e && e.opciones && e.opciones.length).sort((a, b) => b.t - a.t);
  }
  function seccionFechas() {
    const ms = CFG.miembros || [];
    const lista = encuestas();
    const tarjeta = (enc) => {
      const disp = (S.disp || {})[enc.id] || {};
      const mias = new Set(String(disp[S.perfil.nombre]?.detalle || '').split(',').filter(x => x !== '').map(Number));
      const votos = enc.opciones.map((_, i) => ms.filter(m => String(disp[m.nombre]?.detalle || '').split(',').includes(String(i))));
      const max = Math.max(0, ...votos.map(v => v.length));
      const responden = ms.filter(m => disp[m.nombre]).length;
      return `<div class="eq-card">
        <div class="eq-head"><b>${esc(enc.titulo || 'Ensayo')}</b><small>${enc.cerrada ? 'Cerrada' : `${responden}/${ms.length} han respondido`}</small></div>
        ${enc.opciones.map((o, i) => { const d = toDate(o.fecha); const ok = votos[i].length; const top = ok && ok === max;
          return `<div class="opcion ${top ? 'top' : ''}">
            ${!enc.cerrada && respuestasOK() && S.perfil.nombre ? `<input type="checkbox" data-disp="${esc(enc.id)}" data-op="${i}" ${mias.has(i) ? 'checked' : ''}>` : ''}
            <span class="op-t"><b>${esc(cap1(fmt(d, { weekday: 'short', day: 'numeric', month: 'short' })))}${o.inicio ? ' · ' + esc(o.inicio) + (o.fin ? '–' + esc(o.fin) : '') : ''}</b>
              <span class="votantes">${votos[i].map(m => avatar(m.nombre, 20)).join('')}</span></span>
            <span class="op-n">${ok}/${ms.length}${top ? ' ⭐' : ''}</span></div>`; }).join('')}
        ${!enc.cerrada && respuestasOK() && S.perfil.nombre ? `<button class="btn sec" style="margin-top:10px" data-act="guardar-disp" data-enc="${esc(enc.id)}">Guardar mis días</button>` : ''}
        ${esAdmin() ? `<div class="btns2" style="margin-top:8px">${!enc.cerrada ? `<button class="btn sec" data-act="cerrar-enc" data-enc="${esc(enc.id)}">Cerrar votación</button>` : '<span></span>'}<button class="btn sec" data-act="copiar-enc" data-enc="${esc(enc.id)}">Copiar la mejor para la hoja</button></div>` : ''}
      </div>`;
    };
    const nueva = S.nuevaEnc;
    return `<h1 class="h-title" style="margin:6px 0 4px">Fechas</h1>
      <p class="hint" style="margin-top:0">Marca los días que puedes y pulsa «Guardar mis días». ⭐ = el día que le va bien a más gente.</p>
      ${esAdmin() ? (nueva ? `<div class="eq-card form" style="margin-top:12px">
          <label>Título<input id="enc-titulo" class="inp" value="${esc(nueva.titulo || '')}" placeholder="Ensayo extra antes del concierto"></label>
          ${nueva.opciones.map((o, i) => `<div class="two"><input type="date" class="inp" data-encf="${i}" value="${esc(o.fecha || '')}"><input type="time" class="inp" data-enci="${i}" value="${esc(o.inicio || '17:00')}"></div>`).join('')}
          <div class="btns2"><button class="btn sec" data-act="enc-mas">+ Otra fecha</button><button class="btn" data-act="enc-crear">Publicar votación</button></div>
        </div>` : '<button class="btn" data-act="enc-nueva" style="margin-top:12px">+ Nueva votación de fechas</button>') : ''}
      <div class="eq-list" style="margin-top:12px">${lista.length ? lista.map(tarjeta).join('') : '<p class="empty-state">No hay votaciones de fechas.</p>'}</div>`;
  }
  function leerNuevaEnc() {
    const n = S.nuevaEnc; if (!n) return;
    n.titulo = document.getElementById('enc-titulo')?.value || n.titulo;
    n.opciones.forEach((o, i) => { o.fecha = document.querySelector(`[data-encf="${i}"]`)?.value || o.fecha; o.inicio = document.querySelector(`[data-enci="${i}"]`)?.value || o.inicio; });
  }

  /* ---------- Modo escenario ---------- */
  const Esc = { i: 0, t0: 0, timer: 0, lock: null, ev: null, latido: 0 };
  function abrirEscenario(e) {
    Esc.ev = e.id; Esc.i = 0; Esc.t0 = 0;
    abrirDetalle('escenario', e.id);
    try { navigator.wakeLock && navigator.wakeLock.request('screen').then(l => { Esc.lock = l; }).catch(() => {}); } catch { /* sin bloqueo de pantalla */ }
  }
  function cerrarEscenario() { clearInterval(Esc.timer); clearInterval(Esc.latido); Esc.timer = Esc.latido = 0; Esc.t0 = 0; try { Esc.lock && Esc.lock.release(); } catch { /* nada */ } Esc.lock = null; }
  function escenarioHTML() {
    const e = evento(Esc.ev); if (!e) return '';
    const ids = e.canciones.length ? e.canciones : S.data.canciones.map(c => c.id);
    const c = cancion(ids[Esc.i]); const sig = cancion(ids[Esc.i + 1]);
    const d = duracionSet(ids);
    let disp = e.minutos ? e.minutos * 60 : 0;
    return `<div class="escena">
      <div class="esc-top"><button data-act="close">✕</button><span>${Esc.i + 1} / ${ids.length}</span>
        <span id="esc-reloj">${Esc.t0 ? fmtDur((Date.now() - Esc.t0) / 1000) : (d.musica ? 'Set: ' + fmtDur(d.total) + (disp ? ' de ' + fmtDur(disp) : '') : '')}</span>
        <button data-act="esc-reloj">${Esc.t0 ? '⏹' : '⏱'}</button></div>
      ${c ? `<div class="esc-cancion" data-act="esc-sig">
          <div class="esc-n">${Esc.i + 1}</div>
          <h1>${esc(c.titulo)}</h1>
          <div class="esc-meta">${[c.tono && c.tono !== 'Original' ? 'Tono ' + c.tono : '', c.bpm ? c.bpm + ' bpm' : '', c.duracion].filter(Boolean).map(esc).join(' · ')}
            ${c.bpm ? '<i class="esc-pulso" id="esc-pulso"></i>' : ''}</div>
          ${(S.mapas || {})[c.id] ? mapaHTML(leerMapa(S.mapas[c.id].texto), true) : ''}
          ${c.explicacion ? `<div class="esc-notas">${esc(c.explicacion)}</div>` : ''}
          ${store.get('nota:' + c.id, '') ? `<div class="esc-notas mia">✍️ ${esc(store.get('nota:' + c.id, ''))}</div>` : ''}
          ${c.letra ? `<div class="esc-letra">${letraHTML(c.letra, 0)}</div>` : ''}
        </div>` : '<div class="esc-cancion"><h1>¡Fin del set! 🤘</h1></div>'}
      <div class="esc-bottom"><button data-act="esc-ant" ${Esc.i === 0 ? 'disabled' : ''}>◀</button>
        <div class="esc-sig">${sig ? 'Siguiente: <b>' + esc(sig.titulo) + '</b>' : c ? 'Última canción' : ''}</div>
        <button data-act="esc-sig" ${!c ? 'disabled' : ''}>▶</button></div>
    </div>`;
  }
  function pintarEscenario() {
    const p = document.getElementById('panel'); p.innerHTML = escenarioHTML(); p.scrollTop = 0;
    clearInterval(Esc.latido);
    const e = evento(Esc.ev); const ids = e ? (e.canciones.length ? e.canciones : S.data.canciones.map(c => c.id)) : [];
    const c = cancion(ids[Esc.i]); const bpm = parseInt(c && c.bpm, 10);
    if (bpm) { Esc.latido = setInterval(() => { const el = document.getElementById('esc-pulso'); if (!el) return; el.classList.add('on'); setTimeout(() => el.classList.remove('on'), 90); }, 60000 / bpm); }
  }

  /* ---------- Agenda de salas ---------- */
  const ESTADOS_SALA = ['confirmado', 'hablando', 'escrito', 'pendiente', 'sin respuesta', 'descartado'];
  function seccionSalas() {
    const salas = ((S.raw && S.raw.salas) || []).map(r => ({
      sala: String(r.sala || '').trim(), ciudad: String(r.ciudad || '').trim(), contacto: String(r.contacto || '').trim(),
      telefono: String(r.telefono || '').trim(), email: String(r.email || '').trim(), web: safeUrl(r.web || r.instagram),
      aforo: String(r.aforo || '').trim(), paga: String(r.paga || r.cache || '').trim(), estado: norm(r.estado) || 'pendiente',
      ultimo: parseFecha(r.ultimo_contacto || r.ultimo || ''), notas: String(r.notas || '').trim()
    })).filter(s => s.sala);
    const orden = (s) => { const i = ESTADOS_SALA.indexOf(s.estado); return i < 0 ? 3 : i; };
    salas.sort((a, b) => orden(a) - orden(b) || a.sala.localeCompare(b.sala));
    const color = { confirmado: 'ok', hablando: 'warn', escrito: 'hot', 'sin respuesta': 'bad', descartado: '' };
    const cuenta = (e) => salas.filter(s => s.estado === e).length;
    return `<h1 class="h-title" style="margin:6px 0 4px">Salas</h1>
      <p class="hint" style="margin-top:0">Agenda para buscar bolos. Se rellena en la hoja, pestaña Salas.</p>
      ${salas.length ? `<div class="chips" style="margin:10px 0">${['confirmado', 'hablando', 'escrito', 'sin respuesta'].filter(cuenta).map(e => `<span class="chip ${color[e]}">${cap1(e)}: ${cuenta(e)}</span>`).join('')}</div>` : ''}
      <div class="eq-list">${salas.length ? salas.map(s => {
        const dias = s.ultimo ? Math.round((new Date() - toDate(s.ultimo)) / DIA) : null;
        return `<div class="eq-card">
          <div class="eq-head"><b>${esc(s.sala)}</b><span class="chip ${color[s.estado] || ''}">${esc(cap1(s.estado))}</span></div>
          <div class="hint" style="margin:0 0 8px">${[s.ciudad, s.aforo ? 'Aforo ' + s.aforo : '', s.paga ? 'Paga: ' + s.paga : ''].filter(Boolean).map(esc).join(' · ')}</div>
          ${s.contacto ? `<div class="hint" style="margin:0 0 6px">Contacto: <b>${esc(s.contacto)}</b></div>` : ''}
          ${dias != null ? `<div class="hint" style="margin:0 0 6px;${dias > 14 && ['escrito', 'sin respuesta'].includes(s.estado) ? 'color:#d93025' : ''}">Último contacto: hace ${dias} días${dias > 14 && ['escrito', 'sin respuesta'].includes(s.estado) ? ' · toca volver a escribir' : ''}</div>` : ''}
          ${s.notas ? `<div class="notes" style="font-size:14px;margin-bottom:8px">${esc(s.notas)}</div>` : ''}
          <div class="chips">${s.telefono ? `<button class="chip" data-url="tel:${esc(s.telefono.replace(/\s/g, ''))}">📞 Llamar</button><button class="chip" data-url="https://wa.me/${esc(s.telefono.replace(/\D/g, '').replace(/^(?!34)(\d{9})$/, '34$1'))}">💬 WhatsApp</button>` : ''}
            ${s.email ? `<button class="chip" data-url="mailto:${esc(s.email)}">✉️ Email</button>` : ''}${s.web ? `<button class="chip" data-url="${esc(s.web)}">🌐 Web</button>` : ''}</div>
        </div>`; }).join('') : '<p class="empty-state">Aún no hay salas. Añade la pestaña Salas a la hoja.</p>'}</div>`;
  }

  /* ---------- Setlist en PDF para el escenario ---------- */
  function pdfSetlist(e) {
    const ids = e.canciones.length ? e.canciones : S.data.canciones.map(c => c.id);
    const cs = ids.map(cancion).filter(Boolean);
    const W = 595, H = 842, M = 40;
    const tam = Math.max(18, Math.min(46, Math.floor((H - 150) / Math.max(1, cs.length) / 1.25)));
    const latin = (t) => String(t).normalize('NFC').replace(/[^\x20-\xff]/g, '?').replace(/([\\()])/g, '\\$1');
    const ancho = (t, s) => t.length * s * 0.56;
    let y = H - M - 26; const ops = [];
    const txt = (x, yy, s, t, f = 'F2') => ops.push(`BT /${f} ${s} Tf ${x.toFixed(1)} ${yy.toFixed(1)} Td (${latin(t)}) Tj ET`);
    txt(M, y, 26, 'RESAKON'); txt(M + 150, y, 14, `${cap1(fmt(toDate(e.fecha), { weekday: 'long', day: 'numeric', month: 'long' }))}${e.lugar ? ' - ' + e.lugar : ''}`, 'F1');
    y -= 18; const d = duracionSet(ids); txt(M, y, 11, `${cs.length} canciones${d.musica ? ' - ' + fmtDur(d.total) + ' con cambios' : ''}`, 'F1');
    y -= tam * 1.35;
    cs.forEach((c, i) => {
      txt(M, y, tam, `${i + 1}. ${c.titulo}`);
      const extra = [c.tono && c.tono !== 'Original' ? c.tono : '', c.duracion].filter(Boolean).join('  ');
      if (extra) { const s = Math.round(tam * 0.45); txt(W - M - ancho(extra, s), y + tam * 0.25, s, extra, 'F1'); }
      y -= tam * 1.25;
    });
    const contenido = ops.join('\n');
    const objs = ['<< /Type /Catalog /Pages 2 0 R >>', '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${W} ${H}] /Contents 4 0 R /Resources << /Font << /F1 5 0 R /F2 6 0 R >> >> >>`,
      `<< /Length ${contenido.length} >>\nstream\n${contenido}\nendstream`,
      '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>',
      '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>'];
    let pdf = '%PDF-1.4\n'; const offs = [];
    objs.forEach((o, i) => { offs.push(pdf.length); pdf += `${i + 1} 0 obj\n${o}\nendobj\n`; });
    const xref = pdf.length;
    pdf += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n${offs.map(o => String(o).padStart(10, '0') + ' 00000 n \n').join('')}trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
    const bytes = new Uint8Array(pdf.length); for (let i = 0; i < pdf.length; i++) bytes[i] = pdf.charCodeAt(i) & 0xff;
    return new Blob([bytes], { type: 'application/pdf' });
  }
  async function compartirArchivo(blob, nombre, titulo) {
    const FS = plugin('Filesystem'), SH = plugin('Share');
    if (FS && SH) {
      const w = await FS.writeFile({ path: nombre, data: await aBase64(blob), directory: 'CACHE' });
      await SH.share({ title: titulo, files: [w.uri], dialogTitle: titulo }); return;
    }
    const file = new File([blob], nombre, { type: blob.type });
    if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], title: titulo }); return; }
    const u = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = u; a.download = nombre; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 5000);
  }

  /* ---------- QR de la banda ---------- */
  const urlQR = (dato) => 'https://api.qrserver.com/v1/create-qr-code/?size=600x600&margin=16&color=0b1030&data=' + encodeURIComponent(dato);
  function bloqueQR() {
    const destinos = [['Ficha de la banda', urlFicha()]].concat(S.ficha.instagram ? [['Instagram', S.ficha.instagram]] : []);
    const sel = S.qrDestino || 0; const [nom, url] = destinos[Math.min(sel, destinos.length - 1)];
    if (!CFG.webPublica) return '';
    return `<div class="section-label"><span>Código QR</span></div>
      ${destinos.length > 1 ? `<div class="seg" style="margin-bottom:10px">${destinos.map(([n], i) => `<button class="${i === sel ? 'on' : ''}" data-qr="${i}">${esc(n)}</button>`).join('')}</div>` : ''}
      <div class="qr"><img loading="lazy" decoding="async" src="${esc(urlQR(url))}" alt="Código QR: ${esc(nom)}"><small>${esc(url)}</small></div>
      <button class="btn sec" style="margin-top:8px" data-url="${esc(urlQR(url))}">Abrir el QR para guardarlo o imprimirlo</button>`;
  }

  /* ---------- Cumpleaños ---------- */
  function cumples() {
    const hoy = new Date(); hoy.setHours(0, 0, 0, 0);
    return Object.entries(S.cumples || {}).map(([nombre, dm]) => {
      const m = String(dm).match(/^(\d{1,2})\/(\d{1,2})$/); if (!m) return null;
      let d = new Date(hoy.getFullYear(), +m[2] - 1, +m[1]); if (d < hoy) d = new Date(hoy.getFullYear() + 1, +m[2] - 1, +m[1]);
      return { nombre, fecha: d, dias: Math.round((d - hoy) / DIA) };
    }).filter(Boolean).sort((a, b) => a.dias - b.dias);
  }
  /* ---------- Instagram: el de la banda (config.js) y el de cada uno, si quiere ponerlo ---------- */
  const IG_BANDA = () => limpiaIG(CFG.instagram || 'resakon_oficial');
  function bloqueIG() {
    if (!respuestasOK() || !S.perfil.nombre) return '';
    const mio = (S.igs || {})[S.perfil.nombre] || '';
    return `<div class="section-label"><span>Tu Instagram</span><small>opcional</small></div>
      <div class="ig-form"><span class="ig-at">@</span><input class="inp" id="ig-in" maxlength="120" autocomplete="off" autocapitalize="none" spellcheck="false" placeholder="tu_usuario" value="${esc(mio)}"><button class="btn" data-act="ig-guardar">Guardar</button></div>
      ${mio ? `<button class="lnk" data-act="ig-quitar" style="margin-top:4px">Quitar mi Instagram</button>` : ''}
      <p class="hint">Sale en «Redes → La banda en Instagram», como en la bio de @${esc(IG_BANDA())}. Puedes cambiarlo o quitarlo cuando quieras.</p>`;
  }
  function bloqueIGBanda() {
    const b = IG_BANDA(), ms = (CFG.miembros || []).filter(m => (S.igs || {})[m.nombre]);
    return `<div class="section-label"><span>La banda en Instagram</span></div>
      <div class="ig-lista">
        ${b ? `<button class="ig-it ig-banda" data-url="${esc(urlIG(b))}"><span class="ig-logo">📸</span><span class="yo-t"><b>@${esc(b)}</b><small>Cuenta oficial de Resakon</small></span><span class="g-chev2">›</span></button>` : ''}
        ${ms.map(m => `<button class="ig-it" data-url="${esc(urlIG(S.igs[m.nombre]))}">${avatar(m.nombre, 36)}<span class="yo-t"><b>@${esc(S.igs[m.nombre])}</b><small>${esc(m.apodo || m.nombre)}${m.rol ? ' · ' + esc(m.rol) : ''}</small></span><span class="g-chev2">›</span></button>`).join('')}
      </div>
      ${S.perfil.nombre && !(S.igs || {})[S.perfil.nombre] ? '<p class="hint">¿Quieres que salga el tuyo? Ponlo en <button class="lnk" data-sec="yo:perfil">Yo → Mi perfil</button>.</p>' : ''}`;
  }
  function guardarIG(v) {
    const h = v ? limpiaIG(v) : '';
    if (v && !h) return toast('Ese usuario no vale: solo letras, números, puntos y guiones bajos');
    enviarRespuesta({ tipo: 'ig', respuesta: h }).then(() => { toast(h ? 'Instagram guardado 📸' : 'Instagram quitado'); render(); }).catch(err => toast('No se pudo guardar: ' + err.message));
  }
  function bloqueCumple() {
    if (!respuestasOK() || !S.perfil.nombre) return '';
    const mio = (S.cumples || {})[S.perfil.nombre] || '';
    let [d, m] = mio.split('/');
    if (S.cumTmp) { d = S.cumTmp.d ?? d; m = S.cumTmp.m ?? m; }
    return `<div class="section-label"><span>Tu cumpleaños</span></div>
      <div class="two"><select id="cum-d" class="inp"><option value="">Día</option>${Array.from({ length: 31 }, (_, i) => `<option ${+d === i + 1 ? 'selected' : ''}>${i + 1}</option>`).join('')}</select>
        <select id="cum-m" class="inp"><option value="">Mes</option>${['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'].map((n, i) => `<option value="${i + 1}" ${+m === i + 1 ? 'selected' : ''}>${n}</option>`).join('')}</select></div>
      <button class="btn sec" style="margin-top:8px" data-act="guardar-cumple">Guardar</button>
      <p class="hint">Solo día y mes (sin año). La banda verá un 🎂 en el calendario y un aviso el día antes.</p>`;
  }
  const cumpleEn = (iso) => cumples().filter(c => isoDay(c.fecha) === iso);

  /* ---------- Fotos del Drive en la Galería ---------- */
  async function cargarMedios() {
    if (!driveDirecto() || S.medios || S.cargandoMedios) return;
    S.cargandoMedios = true;
    try {
      const u = `${CFG.driveScript}?clave=${encodeURIComponent(CFG.driveClave || '')}&medios=1&_t=${Date.now()}`;
      const j = await fetch(u).then(r => r.json());
      S.medios = j.ok ? (j.medios || []) : [];
    } catch { S.medios = []; }
    S.cargandoMedios = false; renderPanel();
  }
  function bloqueMediosDrive() {
    if (!driveDirecto()) return '';
    if (!S.medios) { setTimeout(cargarMedios, 0); return '<div class="section-label"><span>Del Drive</span></div><p class="empty-state">Cargando fotos…</p>'; }
    if (!S.medios.length) return '';
    return `<div class="section-label"><span>Del Drive</span><small>${S.medios.length} fotos y vídeos</small></div>
      <div class="mgrid">${S.medios.map(f => `<button data-url="${esc(f.ver)}"><img loading="lazy" src="https://drive.google.com/thumbnail?id=${esc(f.id)}&sz=w300" alt="">${f.tipo.startsWith('video/') ? '<i>▶</i>' : ''}</button>`).join('')}</div>`;
  }

  /* ================= TANDA 5: práctica con YouTube, acordes, afinaciones, notas, plan y acta, entradas, logros ================= */

  /* ---------- Reproductor de práctica (YouTube con velocidad y bucle A–B) ---------- */
  function idYoutube(u) {
    const m = String(u || '').match(/(?:youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/|embed\/|live\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/);
    return m ? m[1] : '';
  }
  const Prac = { player: null, id: '', a: null, b: null, loop: false, vel: 1, timer: 0, listo: false };
  function cargarApiYT() {
    if (window.YT && window.YT.Player) return Promise.resolve();
    return new Promise((ok, ko) => {
      const prev = window.onYouTubeIframeAPIReady;
      window.onYouTubeIframeAPIReady = () => { if (prev) try { prev(); } catch { /* nada */ } ok(); };
      const s = document.createElement('script'); s.src = 'https://www.youtube.com/iframe_api'; s.onerror = () => ko(new Error('sin conexión con YouTube'));
      document.head.appendChild(s);
      setTimeout(() => ko(new Error('YouTube no responde')), 15000);
    });
  }
  function practicaHTML(r) {
    const c = cancion(r.cancion);
    return `<div class="panel-inner">
      <button class="back" data-act="close">${svg('back')} Volver</button>
      <h1 class="h-title" style="margin:6px 0 2px">Practicar</h1>
      <div class="hint" style="margin:0 0 10px">${esc(c ? c.titulo : '')} · ${esc(r.titulo || 'Vídeo')}</div>
      <div class="yt-wrap"><div id="yt-player"></div></div>
      <div id="yt-error" class="hint" style="color:#d93025"></div>
      <div class="section-label"><span>Velocidad</span><small id="yt-vel">${Prac.vel}×</small></div>
      <div class="seg">${[0.5, 0.75, 0.85, 1].map(v => `<button class="${Prac.vel === v ? 'on' : ''}" data-yvel="${v}">${v}×</button>`).join('')}</div>
      <div class="section-label"><span>Bucle A–B</span><small id="yt-ab">${abTexto()}</small></div>
      <div class="rsvp cuatro"><button data-act="yt-a">Marcar A</button><button data-act="yt-b">Marcar B</button>
        <button class="${Prac.loop ? 'on ok' : ''}" data-act="yt-loop">${Prac.loop ? '🔁 Activo' : '🔁 Bucle'}</button><button data-act="yt-borrar">Borrar</button></div>
      <div class="rsvp cuatro" style="margin-top:8px"><button data-act="yt-atras">⏪ 5 s</button><button data-act="yt-play">⏯</button><button data-act="yt-adelante">5 s ⏩</button><button data-act="yt-ira">Ir a A</button></div>
      <p class="hint">Marca A al empezar el trozo difícil y B al acabarlo, activa el bucle y ve subiendo la velocidad cuando te salga. Si el vídeo no carga aquí, ábrelo en YouTube (ahí también puedes cambiar la velocidad).</p>
      ${linkBtn(r.url, 'Abrir en YouTube', 'Por si no se ve aquí', 'play', true)}
    </div>`;
  }
  const mmss = (t) => t == null ? '—' : `${Math.floor(t / 60)}:${pad(Math.floor(t % 60))}`;
  const abTexto = () => `A ${mmss(Prac.a)} · B ${mmss(Prac.b)}`;
  async function abrirPractica(r) {
    Prac.id = idYoutube(r.url); Prac.a = Prac.b = null; Prac.loop = false; Prac.listo = false;
    S.practicaRec = r; abrirDetalle('ytprac', r.url);
    try {
      await cargarApiYT();
      Prac.player = new YT.Player('yt-player', {
        videoId: Prac.id, width: '100%', height: '100%',
        playerVars: { playsinline: 1, rel: 0, modestbranding: 1, origin: location.origin },
        events: {
          onReady: () => { Prac.listo = true; try { Prac.player.setPlaybackRate(Prac.vel); } catch { /* nada */ } },
          onError: (e) => { const el = document.getElementById('yt-error'); if (el) el.textContent = e.data === 101 || e.data === 150 ? 'Este vídeo no se deja ver dentro de otras apps: ábrelo en YouTube.' : 'No se pudo cargar el vídeo.'; }
        }
      });
      clearInterval(Prac.timer);
      Prac.timer = setInterval(() => {
        if (!Prac.listo || !Prac.loop || Prac.a == null || Prac.b == null) return;
        try { if (Prac.player.getCurrentTime() >= Prac.b) Prac.player.seekTo(Prac.a, true); } catch { /* nada */ }
      }, 150);
    } catch (e) { const el = document.getElementById('yt-error'); if (el) el.textContent = 'No se pudo cargar YouTube: ' + e.message; }
  }
  function cerrarPractica() { clearInterval(Prac.timer); try { Prac.player && Prac.player.destroy(); } catch { /* nada */ } Prac.player = null; Prac.listo = false; }
  const ytT = () => { try { return Prac.player.getCurrentTime(); } catch { return 0; } };

  /* ---------- Diagramas de acordes ---------- */
  const INTERVALOS = { '': [0, 4, 7], m: [0, 3, 7], 7: [0, 4, 7, 10], m7: [0, 3, 7, 10], maj7: [0, 4, 7, 11], sus2: [0, 2, 7], sus4: [0, 5, 7],
    dim: [0, 3, 6], dim7: [0, 3, 6, 9], aug: [0, 4, 8], 5: [0, 7], 6: [0, 4, 7, 9], m6: [0, 3, 7, 9], 9: [0, 4, 7, 10, 14], add9: [0, 4, 7, 14], m9: [0, 3, 7, 10, 14], m7b5: [0, 3, 6, 10] };
  function analizarAcorde(ac) {
    const m = String(ac).match(/^([A-G](?:#|b)?)(.*?)(?:\/([A-G](?:#|b)?))?$/); if (!m) return null;
    let q = m[2].replace(/^min/, 'm').replace(/^M7/, 'maj7').replace(/^maj$/, '').replace(/^ø/, 'm7b5').replace(/^°/, 'dim').replace(/^\+/, 'aug');
    if (!(q in INTERVALOS)) { if (q.startsWith('m7')) q = 'm7'; else if (q.startsWith('maj')) q = 'maj7'; else if (q.startsWith('m')) q = 'm'; else if (q.startsWith('7')) q = '7'; else if (q.startsWith('sus')) q = 'sus4'; else q = ''; }
    const idx = (n) => NOTAS_S.indexOf(BEMOL[n] || n);
    return { raiz: idx(m[1]), q, bajo: m[3] ? idx(m[3]) : -1, nombre: ac };
  }
  // Posiciones abiertas típicas (cuerdas de 6.ª a 1.ª; -1 = no se toca)
  const ABIERTOS = {
    C: [-1, 3, 2, 0, 1, 0], D: [-1, -1, 0, 2, 3, 2], E: [0, 2, 2, 1, 0, 0], G: [3, 2, 0, 0, 0, 3], A: [-1, 0, 2, 2, 2, 0],
    Am: [-1, 0, 2, 2, 1, 0], Dm: [-1, -1, 0, 2, 3, 1], Em: [0, 2, 2, 0, 0, 0],
    C7: [-1, 3, 2, 3, 1, 0], D7: [-1, -1, 0, 2, 1, 2], E7: [0, 2, 0, 1, 0, 0], G7: [3, 2, 0, 0, 0, 1], A7: [-1, 0, 2, 0, 2, 0], B7: [-1, 2, 1, 2, 0, 2],
    Am7: [-1, 0, 2, 0, 1, 0], Dm7: [-1, -1, 0, 2, 1, 1], Em7: [0, 2, 0, 0, 0, 0],
    Cmaj7: [-1, 3, 2, 0, 0, 0], Dmaj7: [-1, -1, 0, 2, 2, 2], Fmaj7: [-1, -1, 3, 2, 1, 0], Gmaj7: [3, 2, 0, 0, 0, 2], Amaj7: [-1, 0, 2, 1, 2, 0],
    Asus2: [-1, 0, 2, 2, 0, 0], Asus4: [-1, 0, 2, 2, 3, 0], Dsus2: [-1, -1, 0, 2, 3, 0], Dsus4: [-1, -1, 0, 2, 3, 3], Esus4: [0, 2, 2, 2, 0, 0], Cadd9: [-1, 3, 2, 0, 3, 0]
  };
  const FORMA_E = { '': [0, 2, 2, 1, 0, 0], m: [0, 2, 2, 0, 0, 0], 7: [0, 2, 0, 1, 0, 0], m7: [0, 2, 0, 0, 0, 0], maj7: [0, -1, 1, 1, 0, -1], sus4: [0, 2, 2, 2, 0, 0], 5: [0, 2, 2, -1, -1, -1], 6: [0, 2, 2, 1, 2, 0], m6: [0, 2, 2, 0, 2, 0] };
  const FORMA_A = { '': [-1, 0, 2, 2, 2, 0], m: [-1, 0, 2, 2, 1, 0], 7: [-1, 0, 2, 0, 2, 0], m7: [-1, 0, 2, 0, 1, 0], maj7: [-1, 0, 2, 1, 2, 0], sus2: [-1, 0, 2, 2, 0, 0],
    sus4: [-1, 0, 2, 2, 3, 0], 5: [-1, 0, 2, 2, -1, -1], dim: [-1, 0, 1, 2, 1, -1], aug: [-1, 0, 3, 2, 2, 1], 6: [-1, 0, 2, 2, 2, 2], m6: [-1, 0, 2, 2, 1, 2], add9: [-1, 0, 2, 4, 2, 0], m7b5: [-1, 0, 1, 0, 1, -1], dim7: [-1, 0, 1, 2, 1, 2] };
  const SIMPLE = { 9: '7', m9: 'm7', add9: '', dim7: 'dim', m7b5: 'm7' };
  function posicionGuitarra(a) {
    const nombreBase = NOTAS_S[a.raiz] + a.q;
    const conBemol = Object.keys(BEMOL).find(k => BEMOL[k] === NOTAS_S[a.raiz]);
    if (ABIERTOS[nombreBase]) return ABIERTOS[nombreBase];
    if (conBemol && ABIERTOS[conBemol + a.q]) return ABIERTOS[conBemol + a.q];
    const q = a.q;
    const fE = (a.raiz - 4 + 12) % 12, fA = (a.raiz - 9 + 12) % 12;
    const forma = (F, f) => F.map(x => x < 0 ? -1 : x + f);
    const opE = FORMA_E[q] || FORMA_E[SIMPLE[q]], opA = FORMA_A[q] || FORMA_A[SIMPLE[q]];
    if (opE && (!opA || fE <= fA)) return forma(opE, fE);
    if (opA) return forma(opA, fA);
    return forma(FORMA_E[''], fE);
  }
  function svgGuitarra(pos) {
    const tocadas = pos.filter(x => x > 0); const min = tocadas.length ? Math.min(...tocadas) : 1, max = tocadas.length ? Math.max(...tocadas) : 1;
    const ini = max <= 4 ? 1 : min; const filas = 5;
    const X = (i) => 18 + i * 16, Y = (f) => 22 + (f - ini + 0.5) * 18;
    let s = `<svg viewBox="0 0 116 124" class="diag">`;
    s += ini === 1 ? `<rect x="17" y="20" width="82" height="4" fill="currentColor"/>` : `<text x="4" y="${Y(ini) + 4}" font-size="10" fill="currentColor">${ini}</text>`;
    for (let f = 0; f <= filas; f++) s += `<line x1="18" y1="${22 + f * 18}" x2="98" y2="${22 + f * 18}" stroke="currentColor" stroke-opacity=".35"/>`;
    for (let i = 0; i < 6; i++) s += `<line x1="${X(i)}" y1="22" x2="${X(i)}" y2="${22 + filas * 18}" stroke="currentColor" stroke-opacity=".6"/>`;
    pos.forEach((p, i) => {
      if (p < 0) s += `<text x="${X(i)}" y="14" font-size="10" text-anchor="middle" fill="currentColor">✕</text>`;
      else if (p === 0) s += `<circle cx="${X(i)}" cy="10" r="4" fill="none" stroke="currentColor"/>`;
      else s += `<circle cx="${X(i)}" cy="${Y(p)}" r="6" fill="#1f4fff"/>`;
    });
    return s + `</svg>`;
  }
  function svgPiano(notas, raiz) {
    const blancas = [0, 2, 4, 5, 7, 9, 11], negras = [1, 3, 6, 8, 10], posNegra = { 1: 1, 3: 2, 6: 4, 8: 5, 10: 6 };
    const on = new Set(notas.map(n => n % 24));
    let s = `<svg viewBox="0 0 196 70" class="diag piano">`;
    for (let o = 0; o < 2; o++) blancas.forEach((b, i) => { const n = b + o * 12, x = (o * 7 + i) * 14;
      s += `<rect x="${x}" y="0" width="14" height="68" rx="2" fill="${on.has(n) ? (n % 12 === raiz ? '#1f4fff' : '#8fb0ff') : '#fff'}" stroke="#0b1030" stroke-opacity=".4"/>`; });
    for (let o = 0; o < 2; o++) negras.forEach(b => { const n = b + o * 12, x = (o * 7 + posNegra[b]) * 14 - 4.5;
      s += `<rect x="${x}" y="0" width="9" height="42" rx="1.5" fill="${on.has(n) ? (n % 12 === raiz ? '#1f4fff' : '#5f86ff') : '#0b1030'}"/>`; });
    return s + `</svg>`;
  }
  function svgBajo(notasPc, raiz) {
    const cuerdas = [7, 2, 9, 4]; // G D A E (de arriba abajo)
    let s = `<svg viewBox="0 0 230 72" class="diag bajo">`;
    for (let f = 0; f <= 12; f++) s += `<line x1="${10 + f * 17.5}" y1="8" x2="${10 + f * 17.5}" y2="62" stroke="currentColor" stroke-opacity="${f === 0 ? .9 : .25}" stroke-width="${f === 0 ? 3 : 1}"/>`;
    [3, 5, 7, 9].forEach(f => s += `<circle cx="${10 + (f - .5) * 17.5}" cy="68" r="1.6" fill="currentColor" opacity=".4"/>`);
    s += `<circle cx="${10 + 11.5 * 17.5}" cy="68" r="1.6" fill="currentColor" opacity=".4"/>`;
    cuerdas.forEach((c0, i) => { const y = 12 + i * 16;
      s += `<line x1="10" y1="${y}" x2="220" y2="${y}" stroke="currentColor" stroke-opacity=".6"/>`;
      for (let f = 0; f <= 12; f++) { const n = (c0 + f) % 12; if (!notasPc.includes(n)) continue;
        const x = f === 0 ? 4 : 10 + (f - .5) * 17.5;
        s += n === raiz ? `<circle cx="${x}" cy="${y}" r="5.5" fill="#1f4fff"/>` : `<circle cx="${x}" cy="${y}" r="4.5" fill="none" stroke="#1f4fff" stroke-width="1.6"/>`; } });
    return s + `</svg>`;
  }
  /* ================= Todo sobre los acordes ================= */
  const TIPOS_AC = [
    ['', 'Mayor', 'mayor', 'Alegre y estable. El acorde «de casa» de casi todas las canciones.'],
    ['m', 'Menor', 'menor', 'Triste u oscuro. Solo cambia una nota respecto al mayor: la 3.ª baja medio tono.'],
    ['7', 'Séptima', 'séptima', 'Tenso: pide resolver al acorde de la tónica. Es el sonido del blues y del rock and roll.'],
    ['m7', 'Menor séptima', 'menor séptima', 'Menor pero suave y relajado. Muy de pop, funk y jazz.'],
    ['maj7', 'Séptima mayor', 'séptima mayor', 'Soñador y luminoso. Típico de baladas, bossa y lo-fi.'],
    ['sus2', 'Suspendido 2.ª', 'suspendido segunda', 'Abierto, ni alegre ni triste: no tiene 3.ª. Suena moderno.'],
    ['sus4', 'Suspendido 4.ª', 'suspendido cuarta', 'Queda «en el aire» y pide volver al mayor. Muy usado justo antes de un acorde mayor.'],
    ['5', 'Quinta (power chord)', 'quinta', 'Solo raíz y 5.ª. Es el acorde del rock y el metal con distorsión.'],
    ['add9', 'Añadida 9.ª', 'con novena añadida', 'Un mayor con una nota extra arriba: brillante y con aire.'],
    ['6', 'Sexta', 'sexta', 'Mayor con un toque vintage, de swing y de rock clásico.'],
    ['m6', 'Menor sexta', 'menor sexta', 'Menor con color misterioso, de tango y de cine.'],
    ['9', 'Novena', 'novena', 'Séptima con más color: funk y soul.'],
    ['m9', 'Menor novena', 'menor novena', 'Menor séptima con más color: neo-soul y jazz.'],
    ['dim', 'Disminuido', 'disminuido', 'Muy tenso e inestable. Se usa de paso entre dos acordes.'],
    ['m7b5', 'Semidisminuido', 'semidisminuido', 'El acorde del 7.º grado. Tenso pero menos que el disminuido.'],
    ['dim7', 'Disminuido séptima', 'disminuido séptima', 'De película de suspense. Sirve para enlazar casi cualquier cosa.'],
    ['aug', 'Aumentado', 'aumentado', 'Raro y misterioso: la 5.ª sube medio tono.']
  ];
  const NOMBRE_INT = { 0: '1', 2: '2', 3: '♭3', 4: '3', 5: '4', 6: '♭5', 7: '5', 8: '♯5', 9: '6', 10: '♭7', 11: '7', 14: '9' };
  const NOMBRE_INT_LARGO = { 0: 'raíz', 2: 'segunda', 3: 'tercera menor', 4: 'tercera mayor', 5: 'cuarta', 6: 'quinta disminuida', 7: 'quinta', 8: 'quinta aumentada', 9: 'sexta', 10: 'séptima menor', 11: 'séptima mayor', 14: 'novena' };
  const nombreLatino = (raiz, q) => { const t = TIPOS_AC.find(x => x[0] === q); return `${NOTAS_ES[NOTAS_S[raiz]]}${t && t[2] !== 'mayor' ? ' ' + t[2] : ' mayor'}`; };
  // Todas las formas de guitarra que conocemos para un acorde
  function posicionesGuitarra(a) {
    const out = [], ya = new Set();
    const add = (pos, nombre, cej) => { const k = pos.join(','); if (ya.has(k) || !pos.some(x => x >= 0)) return; ya.add(k); out.push({ pos, nombre, cej }); };
    const base = NOTAS_S[a.raiz] + a.q, bem = Object.keys(BEMOL).find(k => BEMOL[k] === NOTAS_S[a.raiz]);
    if (ABIERTOS[base]) add(ABIERTOS[base], 'Al aire');
    else if (bem && ABIERTOS[bem + a.q]) add(ABIERTOS[bem + a.q], 'Al aire');
    const q = a.q, fE = (a.raiz - 4 + 12) % 12, fA = (a.raiz - 9 + 12) % 12;
    const forma = (F, f) => F.map(x => x < 0 ? -1 : x + f);
    const opE = FORMA_E[q] || FORMA_E[SIMPLE[q]], opA = FORMA_A[q] || FORMA_A[SIMPLE[q]];
    const cejE = (f) => f > 0 ? { traste: f, desde: 0, hasta: 5 } : null, cejA = (f) => f > 0 ? { traste: f, desde: 1, hasta: 5 } : null;
    const fE2 = fE || (out.length ? 12 : 0), fA2 = fA || (out.length ? 12 : 0);
    if (opE) add(forma(opE, fE2), fE2 ? `Cejilla en el ${fE2} (forma de Mi)` : 'Forma de Mi', cejE(fE2));
    if (opA) add(forma(opA, fA2), fA2 ? `Cejilla en el ${fA2} (forma de La)` : 'Forma de La', cejA(fA2));
    if (!out.length) add(posicionGuitarra(a), 'Posición');
    if (a.bajo >= 0 && a.bajo !== a.raiz) {
      const v = voicingGuitarra([...new Set((INTERVALOS[a.q] || INTERVALOS['']).filter(i => i < 12).map(i => (a.raiz + i) % 12))].concat(a.bajo).filter((x, i, l) => l.indexOf(x) === i), a.bajo);
      if (v) { out.unshift({ pos: v, nombre: `Con ${NOTAS_S[a.bajo]} en el bajo` }); }
    }
    return out;
  }
  function svgGuitarraCej(p) {
    let s = svgGuitarra(p.pos);
    if (p.cej) {
      const tocadas = p.pos.filter(x => x > 0), min = Math.min(...tocadas), max = Math.max(...tocadas), ini = max <= 4 ? 1 : min;
      const y = 22 + (p.cej.traste - ini + 0.5) * 18, x1 = 18 + p.cej.desde * 16, x2 = 18 + p.cej.hasta * 16;
      s = s.replace('</svg>', `<rect x="${x1 - 6}" y="${y - 6}" width="${x2 - x1 + 12}" height="12" rx="6" fill="#1f4fff" opacity=".85"/></svg>`);
    }
    return s;
  }
  // Sonido: cuerda pulsada (Karplus-Strong) para la guitarra y nota suave para el piano
  let audioAc = null;
  const ctxAc = () => { audioAc = audioAc || new (window.AudioContext || window.webkitAudioContext)(); if (audioAc.state === 'suspended') audioAc.resume(); return audioAc; };
  const freqM = (m) => 440 * Math.pow(2, (m - 69) / 12);
  function pulsar(midi, cuando, dur = 1.8, vol = 0.32) {
    const c = ctxAc(), sr = c.sampleRate, f = freqM(midi), N = Math.max(2, Math.round(sr / f));
    const len = Math.round(sr * dur), buf = c.createBuffer(1, len, sr), d = buf.getChannelData(0);
    const ring = new Float32Array(N); for (let i = 0; i < N; i++) ring[i] = Math.random() * 2 - 1;
    let k = 0;
    for (let i = 0; i < len; i++) { const a = ring[k], b = ring[(k + 1) % N]; d[i] = a; ring[k] = (a + b) * 0.4985; k = (k + 1) % N; }
    const src = c.createBufferSource(), g = c.createGain(); src.buffer = buf; g.gain.value = vol;
    src.connect(g).connect(c.destination); src.start(c.currentTime + cuando);
  }
  function tecla(midi, cuando, dur = 1.6, vol = 0.16) {
    const c = ctxAc(), t = c.currentTime + cuando;
    [1, 2].forEach((h, i) => { const o = c.createOscillator(), g = c.createGain(); o.type = i ? 'sine' : 'triangle'; o.frequency.value = freqM(midi) * h;
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol / (i + 1), t + 0.01); g.gain.exponentialRampToValueAtTime(0.0005, t + dur);
      o.connect(g).connect(c.destination); o.start(t); o.stop(t + dur + 0.05); });
  }
  const CUERDAS_MIDI = [40, 45, 50, 55, 59, 64];
  function sonarAcorde(nombre, como = 'guitarra', cuando = 0) {
    const a = typeof nombre === 'string' ? analizarAcorde(nombre) : nombre; if (!a || a.raiz < 0) return;
    if (como === 'piano') {
      const ints = INTERVALOS[a.q] || INTERVALOS[''];
      if (a.bajo >= 0) tecla(36 + a.bajo, cuando, 1.8, 0.14);
      ints.forEach(i => tecla(48 + a.raiz + i + (a.raiz > 6 ? -12 : 0), cuando));
    } else if (como === 'arpegio') {
      const ints = INTERVALOS[a.q] || INTERVALOS[''];
      [...ints, 12].forEach((i, k) => pulsar(48 + a.raiz + i, cuando + k * 0.22, 1.4));
    } else {
      const p = posicionesGuitarra(a)[0];
      p.pos.forEach((f, i) => { if (f >= 0) pulsar(CUERDAS_MIDI[i] + f, cuando + i * 0.028); });
    }
  }
  function verAcorde(nombre) {
    const a = analizarAcorde(nombre); if (!a || a.raiz < 0) return;
    const m = document.getElementById('modal');
    m.innerHTML = `<div class="modal-in">
      <div class="eq-head"><b style="text-transform:none;font-size:28px">${esc(nombre)}</b><button class="mini" data-act="cerrar-modal">✕</button></div>
      ${fichaAcorde(a, true)}
      <button class="btn sec" style="margin-top:10px" data-acdic="${a.raiz}|${esc(a.q)}">📖 Ver en el diccionario de acordes</button></div>`;
    m.classList.add('open');
    sonarAcorde(a);
  }
  function fichaAcorde(a, compacta) {
    const ints = INTERVALOS[a.q] || INTERVALOS[''], t = TIPOS_AC.find(x => x[0] === a.q) || TIPOS_AC[0];
    const pc = [...new Set(ints.map(i => (a.raiz + i) % 12))];
    const inst = S.perfil.inst, pos = posicionesGuitarra(a);
    const nom = NOTAS_S[a.raiz] + a.q + (a.bajo >= 0 ? '/' + NOTAS_S[a.bajo] : '');
    return `<p class="ac-lat">${esc(nombreLatino(a.raiz, a.q))}${a.bajo >= 0 ? ' con ' + esc(NOTAS_ES[NOTAS_S[a.bajo]]) + ' en el bajo' : ''}</p>
      <div class="ac-notas">${ints.map(i => { const n = notaDeIntervalo(a.raiz, i); return `<span><b>${esc(n)}</b><small>${esc(n.length > 1 && n[1] === 'b' ? NOTAS_ES[n[0]] + 'b' : NOTAS_ES[n])} · ${NOMBRE_INT[i]}</small></span>`; }).join('')}</div>
      <p class="hint" style="margin:6px 0 10px">${esc(t[3])} Fórmula: ${ints.map(i => NOMBRE_INT_LARGO[i]).join(' + ')}.</p>
      <div class="ac-oir"><button class="btn" data-acsonar="${esc(nom)}|guitarra">▶ Guitarra</button><button class="btn sec" data-acsonar="${esc(nom)}|piano">▶ Piano</button><button class="btn sec" data-acsonar="${esc(nom)}|arpegio">▶ Nota a nota</button></div>
      <div class="diags ${inst === 'bajo' ? 'bajo-primero' : inst === 'teclado' ? 'piano-primero' : ''}">
        <div class="dg-g"><small>Guitarra${pos.length > 1 ? ` · ${pos.length} formas` : ''}</small><div class="ac-formas">${pos.slice(0, compacta ? 2 : 4).map(p => `<figure>${svgGuitarraCej(p)}<figcaption>${esc(p.nombre)}</figcaption></figure>`).join('')}</div></div>
        <div class="dg-p"><small>Piano (azul fuerte = raíz)</small>${svgPiano(ints.map(i => a.raiz + i), a.raiz)}</div>
        <div class="dg-b"><small>Bajo: la raíz rellena, las demás notas del acorde en círculo</small>${svgBajo(a.bajo >= 0 ? [...pc, a.bajo] : pc, a.bajo >= 0 ? a.bajo : a.raiz)}</div>
      </div>`;
  }
  /* ---------- Inversiones ---------- */
  // Busca en la guitarra una postura que tenga la nota pedida en el bajo (cuerda más grave que suena)
  function voicingGuitarra(pcs, bajo) {
    const set = new Set(pcs), imprescindibles = pcs.length >= 4 ? pcs.filter((p, i) => i !== 2) : pcs;   // en cuatriadas se puede quitar la 5.ª
    let mejor = null, mejorP = -1e9;
    for (let b = 0; b <= 10; b++) {
      const ops = CUERDAS_MIDI.map(m => { const o = [-1]; if (set.has(m % 12)) o.push(0); for (let f = Math.max(1, b); f <= b + 3; f++) if (set.has((m + f) % 12)) o.push(f); return o; });
      const rec = (i, pos) => {
        if (i === 6) {
          const sue = pos.map((f, k) => f < 0 ? null : (CUERDAS_MIDI[k] + f) % 12);
          const k0 = sue.findIndex(x => x !== null); if (k0 < 0 || sue[k0] !== bajo) return;
          const suenan = sue.filter(x => x !== null); if (suenan.length < 3) return;
          if (!imprescindibles.every(p => suenan.includes(p))) return;
          const huecos = pos.slice(k0).filter(f => f < 0).length; if (huecos > 1) return;
          const dedos = pos.filter(f => f > 0); if (new Set(dedos).size > 4 || dedos.length > 4 && new Set(dedos).size > 3) return;
          const p = suenan.length * 3 - huecos * 4 - b * 1.2 - (Math.max(0, ...dedos) - Math.min(99, ...dedos.length ? dedos : [0])) * 0.5 + pos.filter(f => f === 0).length * 0.4;
          if (p > mejorP) { mejorP = p; mejor = pos.slice(); }
          return;
        }
        for (const f of ops[i]) { pos.push(f); rec(i + 1, pos); pos.pop(); }
      };
      rec(0, []);
    }
    return mejor;
  }
  // Nota de un acorde escrita como toca: la ♭3 de C es Eb (no D#) y la ♭7 es Bb (no A#)
  const notaDeIntervalo = (raiz, i) => { const pc = (raiz + i) % 12; return [3, 6, 8, 10].includes(i) && [1, 3, 6, 8, 10].includes(pc) && ![1, 3, 6, 8, 10].includes(raiz) ? ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'][pc] : NOTAS_S[pc]; };
  const NOMBRE_INV = ['Estado fundamental', '1.ª inversión', '2.ª inversión', '3.ª inversión'];
  const QUE_BAJO = { 0: 'la raíz', 3: 'la tercera', 4: 'la tercera', 6: 'la quinta', 7: 'la quinta', 8: 'la quinta', 9: 'la sexta', 10: 'la séptima', 11: 'la séptima', 2: 'la segunda', 5: 'la cuarta' };
  function inversionesDe(a) {
    const ints = [...new Set((INTERVALOS[a.q] || INTERVALOS['']).filter(i => i < 12))].slice(0, 4);
    if (ints.length < 3) return [];
    return ints.map((iBajo, k) => {
      const rot = [...ints.slice(k), ...ints.slice(0, k)];
      const bajo = (a.raiz + iBajo) % 12;
      const notas = []; let prev = -1;
      rot.forEach(i => { let n = (a.raiz + i) % 12; while (n <= prev) n += 12; notas.push(n); prev = n; });
      const nombre = NOTAS_S[a.raiz] + a.q + (k ? '/' + notaDeIntervalo(a.raiz, iBajo) : '');
      const nombresNotas = rot.map(i => notaDeIntervalo(a.raiz, i));
      const g = voicingGuitarra(ints.map(i => (a.raiz + i) % 12), bajo);
      return { k, nombre, bajo, notas, iBajo, g, nombresNotas };
    });
  }
  function bloqueInversiones(a) {
    const inv = inversionesDe(a); if (!inv.length) return '';
    return `<div class="section-label" style="margin-top:16px"><span>Inversiones</span><small>${inv.length}</small></div>
      <p class="hint" style="margin-top:0">Son el mismo acorde con otra nota abajo del todo (en el bajo). Suenan parecido pero cambia el «suelo» del acorde. Se escriben con barra: <b>${esc(inv[1].nombre)}</b> = ${esc(NOTAS_S[a.raiz] + a.q)} con ${esc(inv[1].nombresNotas[0])} en el bajo.</p>
      <div class="ac-invs">${inv.map(v => `<div class="ac-inv">
        <div class="ac-inv-cab"><div><b>${esc(v.nombre)}</b><small>${NOMBRE_INV[v.k]} · ${esc(QUE_BAJO[v.iBajo] || 'otra nota')} en el bajo</small></div>
          <button class="icon-btn" data-acinv="${v.notas.join(',')}" aria-label="Escuchar ${esc(v.nombre)}">▶</button></div>
        <p class="ac-inv-notas">${v.nombresNotas.map((n, i) => `<span class="${i === 0 ? 'bajo' : ''}">${esc(n)}</span>`).join('<i>›</i>')}<small> (de grave a agudo)</small></p>
        <div class="ac-inv-diags">${svgPiano(v.notas, v.bajo)}${v.g ? `<figure>${svgGuitarra(v.g)}<figcaption>Guitarra</figcaption></figure>` : ''}</div>
      </div>`).join('')}</div>
      <p class="hint"><b>¿Para qué sirven?</b> Para que el bajo camine por notas cercanas en vez de saltar (por ejemplo C → G/B → Am suena a escalera bajando), para enlazar acordes más suaves y para cambiar el color sin cambiar de acorde. <b>Bajista:</b> en un acorde con barra, toca la nota que va después de la barra.</p>`;
  }

  /* ---------- Aprende: explicaciones de los acordes ---------- */
  const TEMAS_AC = [
    ['que', '🧩 Qué es un acorde', `<p>Un acorde son <b>3 o más notas sonando a la vez</b>. La nota que le da nombre es la <b>raíz</b> (en C, la raíz es Do).</p>
      <p>Las demás notas se cuentan desde la raíz: la <b>tercera</b> decide si es mayor o menor, la <b>quinta</b> le da cuerpo y la <b>séptima</b> u otras notas añaden color.</p>
      <p>Ejemplos: <span class="acb" data-acorde="C">C</span> <span class="acb" data-acorde="Am">Am</span> <span class="acb" data-acorde="G7">G7</span></p>`],
    ['int', '📏 Intervalos: la distancia entre notas', `<p>Se mide en <b>semitonos</b> (1 semitono = una tecla del piano o un traste).</p>
      <table class="tabla ac-tabla"><tr><th>Semitonos</th><th>Intervalo</th><th>Desde Do</th></tr>
      ${[[3, 'Tercera menor', 'Mib'], [4, 'Tercera mayor', 'Mi'], [5, 'Cuarta', 'Fa'], [6, 'Quinta disminuida', 'Solb'], [7, 'Quinta justa', 'Sol'], [8, 'Quinta aumentada', 'Sol#'], [9, 'Sexta', 'La'], [10, 'Séptima menor', 'Sib'], [11, 'Séptima mayor', 'Si'], [14, 'Novena', 'Re (agudo)']].map(([n, i, d]) => `<tr><td>${n}</td><td>${i}</td><td>${d}</td></tr>`).join('')}</table>`],
    ['triadas', '🔺 Las 4 triadas', `<p>Una triada son 3 notas apiladas de tercera en tercera. Según los semitonos entre ellas hay 4 tipos:</p>
      <ul class="ac-ul"><li><b>Mayor</b> = 4 + 3 semitonos → <span class="acb" data-acorde="C">C</span> (Do Mi Sol). Alegre.</li>
      <li><b>Menor</b> = 3 + 4 → <span class="acb" data-acorde="Cm">Cm</span> (Do Mib Sol). Triste.</li>
      <li><b>Disminuida</b> = 3 + 3 → <span class="acb" data-acorde="Cdim">Cdim</span> (Do Mib Solb). Tensa.</li>
      <li><b>Aumentada</b> = 4 + 4 → <span class="acb" data-acorde="Caug">Caug</span> (Do Mi Sol#). Misteriosa.</li></ul>`],
    ['septimas', '7️⃣ Acordes de séptima', `<p>Se le suma una cuarta nota encima de la triada:</p>
      <ul class="ac-ul"><li><span class="acb" data-acorde="Cmaj7">Cmaj7</span> mayor + séptima mayor: soñador.</li>
      <li><span class="acb" data-acorde="C7">C7</span> mayor + séptima menor: la «dominante», pide resolver (C7 → F). Blues.</li>
      <li><span class="acb" data-acorde="Cm7">Cm7</span> menor + séptima menor: suave.</li>
      <li><span class="acb" data-acorde="Cm7b5">Cm7b5</span> disminuida + séptima menor (semidisminuido, ø).</li>
      <li><span class="acb" data-acorde="Cdim7">Cdim7</span> disminuida + séptima disminuida (°7): de película de miedo.</li></ul>`],
    ['sus', '⏸️ Suspendidos y power chords', `<p>Los <b>sus</b> quitan la tercera: no son ni mayores ni menores.</p>
      <ul class="ac-ul"><li><span class="acb" data-acorde="Csus2">Csus2</span> cambia la tercera por la segunda (Do Re Sol).</li>
      <li><span class="acb" data-acorde="Csus4">Csus4</span> cambia la tercera por la cuarta (Do Fa Sol). Suele volver a C: Csus4 → C.</li>
      <li><span class="acb" data-acorde="C5">C5</span> el <b>power chord</b>: solo raíz y quinta. Con distorsión suena enorme; es la base del rock y del metal.</li></ul>`],
    ['ext', '✨ Novenas, sextas y «add»', `<p>Notas de color por encima de la octava:</p>
      <ul class="ac-ul"><li><span class="acb" data-acorde="Cadd9">Cadd9</span> mayor + novena (sin séptima). Brillante, muy de pop.</li>
      <li><span class="acb" data-acorde="C9">C9</span> séptima + novena. Funk y soul.</li>
      <li><span class="acb" data-acorde="C6">C6</span> mayor + sexta. Sonido vintage.</li></ul>
      <p>La 9.ª es la misma nota que la 2.ª pero una octava más arriba (Re en Do).</p>`],
    ['inv', '🔄 Inversiones', `<p>Un acorde está <b>invertido</b> cuando la nota más grave no es la raíz:</p>
      <ul class="ac-ul"><li><b>Estado fundamental</b>: la raíz abajo → <span class="acb" data-acorde="C">C</span> (Do Mi Sol).</li>
      <li><b>1.ª inversión</b>: la tercera abajo → <span class="acb" data-acorde="C/E">C/E</span> (Mi Sol Do).</li>
      <li><b>2.ª inversión</b>: la quinta abajo → <span class="acb" data-acorde="C/G">C/G</span> (Sol Do Mi).</li>
      <li><b>3.ª inversión</b> (solo con séptima): la séptima abajo → <span class="acb" data-acorde="C7/Bb">C7/Bb</span>.</li></ul>
      <p>La barra «/» dice qué nota va en el bajo. A veces es una nota que ni siquiera está en el acorde (<span class="acb" data-acorde="D/C">D/C</span>): se llama <b>acorde con bajo añadido</b>.</p>
      <p>Truco típico: <span class="acb" data-acorde="C">C</span> → <span class="acb" data-acorde="G/B">G/B</span> → <span class="acb" data-acorde="Am">Am</span>: el bajo baja Do → Si → La como una escalera.</p>`],
    ['cifrado', '🔤 Cómo leer el cifrado', `<table class="tabla ac-tabla"><tr><th>Se escribe</th><th>Significa</th></tr>
      ${[['C', 'Do mayor'], ['Cm · C-', 'Do menor'], ['C7', 'Do séptima (dominante)'], ['Cmaj7 · CΔ · C7M', 'Do séptima mayor'], ['Cm7', 'Do menor séptima'], ['C° · Cdim', 'Do disminuido'], ['Cø · Cm7b5', 'Do semidisminuido'], ['C+ · Caug', 'Do aumentado'], ['Csus4', 'Do suspendido cuarta'], ['C5', 'Power chord de Do'], ['Cadd9', 'Do mayor con novena'], ['C/E', 'Do con Mi en el bajo'], ['C# · Db', 'Do sostenido = Re bemol (misma tecla)']].map(([a, b]) => `<tr><td><b>${esc(a)}</b></td><td>${esc(b)}</td></tr>`).join('')}</table>`],
    ['grados', '🎼 Grados: los acordes de un tono', `<p>En un tono mayor hay 7 acordes que «pegan». Se numeran con números romanos: mayúscula = mayor, minúscula = menor.</p>
      <p><b>I ii iii IV V vi vii°</b>. En Do: C Dm Em F G Am Bdim.</p>
      <p>Los más importantes son <b>I</b> (casa), <b>IV</b> (se aleja) y <b>V</b> (tensión que vuelve a casa). Con esos tres se tocan miles de canciones. Míralo en la pestaña <b>Tonalidades</b>.</p>`],
    ['inst', '🎸 Consejos por instrumento', `<ul class="ac-ul"><li><b>Bajo:</b> casi siempre toca la raíz en el 1 del compás; en acordes con barra, la nota de después de la barra. Para «caminar», usa notas del acorde (raíz, tercera, quinta).</li>
      <li><b>Guitarra:</b> las formas de Mi y de La con cejilla sirven para cualquier acorde: mueve la misma postura de traste. En el diccionario sale dónde va la cejilla.</li>
      <li><b>Teclado:</b> mano izquierda con la raíz (o la nota del bajo); mano derecha con el acorde en la inversión que quede más cerca del anterior, para no saltar.</li>
      <li><b>Voz:</b> la melodía suele apoyarse en notas del acorde en los tiempos fuertes.</li></ul>`]
  ];
  function seccionAprendeAc() {
    const ab = S.acTema;
    return `<p class="hint" style="margin-top:0">Toca un tema para abrirlo. Los acordes en azul se pueden tocar para oírlos y ver cómo se tocan.</p>
      <div class="ac-temas">${TEMAS_AC.map(([k, t, html]) => `<div class="ac-tema ${ab === k ? 'on' : ''}"><button class="ac-tema-cab" data-actema="${k}" aria-expanded="${ab === k}"><b>${t}</b><span>${ab === k ? '−' : '+'}</span></button>${ab === k ? `<div class="ac-tema-txt">${html}</div>` : ''}</div>`).join('')}</div>`;
  }

  /* ================= Por instrumento: batería, bajo, teclado, voz y guitarra ================= */
  // --- Sonidos de batería sintetizados ---
  let ruidoBuf = null;
  function bufRuido(c) { if (ruidoBuf) return ruidoBuf; const b = c.createBuffer(1, c.sampleRate * 0.5, c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; return (ruidoBuf = b); }
  function golpe(tipo, cuando) {
    const c = ctxAc(), t = c.currentTime + cuando;
    if (tipo === 'K') {
      const o = c.createOscillator(), g = c.createGain(); o.frequency.setValueAtTime(140, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.12);
      g.gain.setValueAtTime(1, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.35); o.connect(g).connect(c.destination); o.start(t); o.stop(t + 0.36);
    } else {
      const n = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); n.buffer = bufRuido(c);
      f.type = 'highpass'; f.frequency.value = tipo === 'S' ? 1200 : 7000;
      const dur = tipo === 'S' ? 0.18 : tipo === 'O' ? 0.3 : 0.05, vol = tipo === 'S' ? 0.55 : 0.22;
      g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      n.connect(f).connect(g).connect(c.destination); n.start(t); n.stop(t + dur + 0.02);
      if (tipo === 'S') { const o = c.createOscillator(), go = c.createGain(); o.frequency.value = 190; go.gain.setValueAtTime(0.35, t); go.gain.exponentialRampToValueAtTime(0.001, t + 0.1); o.connect(go).connect(c.destination); o.start(t); o.stop(t + 0.12); }
    }
  }
  const RITMOS = [
    ['Rock', 'El de siempre: bombo en 1 y 3, caja en 2 y 4, charles en corcheas.', { K: 'x.......x.x.....', S: '....x.......x...', H: 'x.x.x.x.x.x.x.x.' }],
    ['Pop / disco', 'Bombo en cada tiempo («four on the floor») y charles abierto a contratiempo.', { K: 'x...x...x...x...', S: '....x.......x...', O: '..x...x...x...x.' }],
    ['Half-time', 'La caja solo en el 3: suena el doble de lento aunque el tempo sea el mismo.', { K: 'x.....x...x.....', S: '........x.......', H: 'x.x.x.x.x.x.x.x.' }],
    ['Punk', 'Bombo y caja alternando muy rápido. Mucha energía.', { K: 'x...x...x...x...', S: '..x...x...x...x.', H: 'x.x.x.x.x.x.x.x.' }],
    ['Funk', 'Charles en semicorcheas y bombo sincopado.', { K: 'x.........x..x..', S: '....x..x....x...', H: 'xxxxxxxxxxxxxxxx' }],
    ['Reggae (one drop)', 'Bombo y caja juntos solo en el 3. El 1 se deja vacío.', { K: '........x.......', S: '........x.......', H: '..x...x...x...x.' }],
    ['Bossa nova', 'Bombo suave constante y aro de caja con un patrón brasileño.', { K: 'x..xx..xx..xx..x', S: 'x..x..x...x..x..', H: 'x.x.x.x.x.x.x.x.' }],
    ['Metal (doble bombo)', 'Bombo en semicorcheas con dos pedales. Empieza muy lento.', { K: 'xxxxxxxxxxxxxxxx', S: '....x.......x...', H: 'x...x...x...x...' }]
  ];
  const FILAS_BAT = [['H', 'Charles'], ['O', 'Charles abierto'], ['S', 'Caja'], ['K', 'Bombo']];
  const RUDIMENTOS = [['Golpe sencillo', 'R L R L R L R L', 'La base de todo: alterna manos con el mismo volumen.'], ['Golpe doble', 'R R L L R R L L', 'Dos golpes por mano. Clave para redobles rápidos.'], ['Paradiddle', 'R L R R L R L L', 'Mezcla de sencillo y doble: ideal para ritmos en el charles y la caja.'], ['Seisillo', 'R L L R L L', 'Para fills de tresillo y ritmos en 6/8.']];
  const Bat = { on: false, timer: null, paso: 0, next: 0, ritmo: 0, bpm: 90, rud: null };
  function batParar() { Bat.on = false; clearInterval(Bat.timer); Bat.timer = null; document.querySelectorAll('.bat-col.on').forEach(e => e.classList.remove('on')); }
  function batTocar(i) {
    batParar(); Bat.ritmo = i; Bat.rud = null; Bat.on = true; Bat.paso = 0; Bat.next = ctxAc().currentTime + 0.08;
    Bat.timer = setInterval(() => {
      const grid = document.getElementById('bat-grid'); if (!grid) return batParar();
      const c = ctxAc(), dur = 60 / Bat.bpm / 4, R = RITMOS[Bat.ritmo][2];
      while (Bat.next < c.currentTime + 0.12) {
        const p = Bat.paso % 16;
        Object.keys(R).forEach(k => { if (R[k][p] === 'x') golpe(k, Bat.next - c.currentTime); });
        const q = p, cuando = (Bat.next - c.currentTime) * 1000;
        setTimeout(() => { document.querySelectorAll('#bat-grid .bat-col').forEach((e, j) => e.classList.toggle('on', j === q)); }, cuando);
        Bat.next += dur; Bat.paso++;
      }
    }, 25);
  }
  function rudTocar(i) {
    batParar(); const pat = RUDIMENTOS[i][1].split(' '), dur = 60 / Bat.bpm / 4;
    for (let v = 0; v < 2; v++) pat.forEach((m, k) => golpe('S', 0.05 + (v * pat.length + k) * dur));
  }
  function bloqueBateria() {
    const r = RITMOS[Bat.ritmo];
    return `<p class="hint" style="margin-top:0">Cada cuadro es una semicorchea: 4 cuadros = 1 tiempo, 16 = un compás de 4/4. Pulsa ▶ para oírlo en bucle y ver por dónde va.</p>
      <div class="chips-f">${RITMOS.map((x, i) => `<button class="chip-f ${Bat.ritmo === i ? 'on' : ''}" data-batrit="${i}">${esc(x[0])}</button>`).join('')}</div>
      <div class="bat-card"><div class="bat-cab"><div><b>${esc(r[0])}</b><small>${esc(r[1])}</small></div><button class="icon-btn" data-act="bat-play" aria-label="Tocar o parar">${Bat.on ? '■' : '▶'}</button></div>
        <div id="bat-grid" class="bat-grid"><div class="bat-nombres">${FILAS_BAT.filter(([k]) => r[2][k]).map(([, n]) => `<span>${n}</span>`).join('')}</div>
          <div class="bat-pasos">${Array.from({ length: 16 }, (_, p) => `<div class="bat-col ${p % 4 === 0 ? 'tiempo' : ''}">${FILAS_BAT.filter(([k]) => r[2][k]).map(([k]) => `<i class="${r[2][k][p] === 'x' ? 'x f-' + k : ''}"></i>`).join('')}<small>${p % 4 === 0 ? p / 4 + 1 : p % 4 === 2 ? 'y' : ''}</small></div>`).join('')}</div></div>
        <label class="bat-bpm">Tempo <input type="range" min="50" max="180" value="${Bat.bpm}" id="bat-bpm"><b id="bat-bpm-v">${Bat.bpm}</b> bpm</label></div>
      <div class="section-label"><span>Rudimentos</span></div>
      ${RUDIMENTOS.map(([n, p, d], i) => `<div class="rud"><div><b>${n}</b><code>${p}</code><small>${d}</small></div><button class="icon-btn" data-rud="${i}" aria-label="Oír ${n}">▶</button></div>`).join('')}
      <div class="section-label"><span>Tocar con la banda</span></div>
      <ul class="ac-ul"><li><b>El bombo va con el bajo:</b> escucha al bajista y haz que los golpes de bombo coincidan con sus notas largas.</li>
        <li><b>Estrofa suave, estribillo fuerte:</b> en la estrofa charles cerrado; en el estribillo, charles abierto o ride y más fuerza.</li>
        <li><b>Fills cada 4 u 8 compases:</b> un fill corto al final avisa al resto de que llega otra parte. Termina siempre en el 1 con un platillo.</li>
        <li><b>Tú eres el metrónomo de la banda:</b> mejor sencillo y estable que complicado y corriendo. Practica con el metrónomo progresivo.</li>
        <li><b>Leer batería:</b> en el pentagrama, el bombo va en el espacio de abajo, la caja en el 3.er espacio y el charles con una «x» encima de todo.</li></ul>`;
  }
  // --- Bajo: patrones sobre un acorde ---
  const PATRONES_BAJO = [
    ['Raíz en negras', 'Lo más importante: la raíz en cada tiempo. Si dudas, esto siempre funciona.', [0, 0, 0, 0]],
    ['Raíz y quinta', 'Raíz en el 1 y quinta en el 3. Típico de country, rock y punk.', [0, 7, 0, 7]],
    ['Octavas', 'Raíz grave y la misma una octava arriba. Muy de disco y pop.', [0, 12, 0, 12]],
    ['Arpegio', 'Las notas del acorde una detrás de otra: raíz, tercera, quinta y octava.', 'arp'],
    ['Caminante (walking)', 'Sube por notas del acorde y una de paso hacia el siguiente. Blues, jazz y rock and roll.', 'walk']
  ];
  function notasPatronBajo(p, a) {
    const ints = INTERVALOS[a.q] || INTERVALOS[''];
    const ter = ints.includes(3) ? 3 : ints.includes(4) ? 4 : ints.includes(5) ? 5 : 2;
    const qui = ints.includes(7) ? 7 : ints.includes(6) ? 6 : ints.includes(8) ? 8 : 7;
    if (p[2] === 'arp') return [0, ter, qui, 12];
    if (p[2] === 'walk') return [0, ter, qui, ints.includes(10) ? 10 : 9];
    return p[2].map(i => i === 7 ? qui : i);
  }
  function bloqueBajo() {
    const a = { raiz: S.instRaiz ?? 9, q: S.instTipo ?? 'm', bajo: -1 };
    const base = 28 + ((a.raiz - 4 + 12) % 12);   // la nota más grave posible desde Mi
    return `<p class="hint" style="margin-top:0">Elige un acorde y mira 5 formas de acompañarlo con el bajo. Pulsa ▶ para oírla.</p>
      ${selectorAcordeInst(a)}
      ${PATRONES_BAJO.map((p, k) => { const ns = notasPatronBajo(p, a); return `<div class="pat-b"><div class="pat-b-cab"><div><b>${esc(p[0])}</b><small>${esc(p[1])}</small></div><button class="icon-btn" data-patb="${ns.map(i => base + i).join(',')}" aria-label="Oír">▶</button></div>
        <p class="ac-inv-notas">${ns.map((i, k2) => `<span class="${k2 === 0 ? 'bajo' : ''}">${esc(notaDeIntervalo(a.raiz, i % 12))}</span>`).join('<i>›</i>')}<small> (un compás: 1 2 3 4)</small></p>
        ${k === 3 ? svgBajo([...new Set(ns.map(i => (a.raiz + i) % 12))], a.raiz) : ''}</div>`; }).join('')}
      <div class="section-label"><span>Consejos</span></div>
      <ul class="ac-ul"><li><b>Con barra</b> (C/E): toca la nota de después de la barra.</li><li><b>Engánchate al bombo:</b> el bajo y el bombo son un solo instrumento.</li>
        <li><b>Menos es más:</b> en los estribillos, notas largas; en las estrofas, más movimiento.</li><li><b>Notas de paso:</b> para ir de un acorde a otro, usa la nota que está entre medias en el último tiempo.</li></ul>`;
  }
  // --- Teclado: enlazar acordes con inversiones cercanas ---
  function voicingCercano(pcs, previo) {
    let mejor = null, coste = 1e9;
    for (let base = 52; base <= 64; base++) {
      if (!pcs.includes(base % 12)) continue;
      const v = [base]; let ok = true;
      for (let k = 1; k < pcs.length; k++) { let n = v[k - 1] + 1; while (!pcs.includes(n % 12) || v.some(x => x % 12 === n % 12)) { n++; if (n > 80) { ok = false; break; } } v.push(n); }
      if (!ok || v[v.length - 1] > 71) continue;
      const c = previo ? v.reduce((t, n, i) => t + Math.abs(n - (previo[i] ?? previo[previo.length - 1])), 0) : Math.abs(v[0] - 60);
      if (c < coste) { coste = c; mejor = v; }
    }
    return mejor || pcs.map((p, i) => 60 + p);
  }
  function bloqueTeclado() {
    const r = S.acTono ?? 0, pi = S.instProg ?? 0, p = PROGRESIONES[pi];
    const acs = acordesProgresion(p, r).slice(0, 4);
    let prev = null;
    const vs = acs.map(n => { const a = analizarAcorde(n); const pcs = [...new Set((INTERVALOS[a.q] || INTERVALOS['']).filter(i => i < 12).map(i => (a.raiz + i) % 12))].slice(0, 3); const v = voicingCercano(pcs, prev); prev = v; return { n, a, v }; });
    return `<p class="hint" style="margin-top:0">El truco del teclado: en vez de tocar todos los acordes en estado fundamental (saltando), coge la <b>inversión más cercana</b> al acorde anterior. La mano derecha casi no se mueve y suena mucho más fino. La mano izquierda toca la raíz.</p>
      <div class="ac-raices">${NOTAS_S.map((n, i) => `<button class="${r === i ? 'on' : ''}" data-actono="${i}"><b>${n}</b><small>${NOTAS_ES[n]}</small></button>`).join('')}</div>
      <div class="chips-f">${PROGRESIONES.slice(0, 6).map((x, i) => `<button class="chip-f ${pi === i ? 'on' : ''}" data-instprog="${i}">${esc(x[0])}</button>`).join('')}</div>
      <div class="tec-prog">${vs.map(x => `<div class="tec-ac"><div class="tec-cab"><b>${esc(x.n)}</b><small>${esc(x.v.map(m => NOTAS_S[m % 12]).join(' '))}</small></div>${svgPiano(x.v.map(m => m - 48), x.a.raiz)}<small class="tec-izq">Izq.: ${esc(NOTAS_S[x.a.raiz])}</small></div>`).join('')}</div>
      <button class="btn" data-tecprog="${esc(JSON.stringify(vs.map(x => [x.a.raiz, x.v])))}">▶ Oír la progresión</button>
      <div class="section-label"><span>Consejos</span></div>
      <ul class="ac-ul"><li><b>Ritmo:</b> en baladas, acordes largos; en rock, corcheas con la derecha; en pop, prueba a tocar en el 2 y el 4.</li>
        <li><b>No pises al bajo:</b> si hay bajista, la izquierda puede tocar menos o más agudo.</li><li><b>Dejar espacio a la voz:</b> en las estrofas, toca más suave y más arriba.</li>
        <li><b>Sonidos:</b> piano en baladas, órgano en rock clásico, pads en partes tranquilas y sintes en pop.</li></ul>`;
  }
  // --- Voz ---
  const TESITURAS = [['Soprano', 'Do4 – La5', 60, 81], ['Mezzosoprano', 'La3 – Fa5', 57, 77], ['Contralto', 'Fa3 – Re5', 53, 74], ['Tenor', 'Do3 – La4', 48, 69], ['Barítono', 'La2 – Fa4', 45, 65], ['Bajo', 'Mi2 – Re4', 40, 62]];
  function bloqueVoz() {
    const a = { raiz: S.instRaiz ?? 0, q: S.instTipo ?? '', bajo: -1 };
    const ints = (INTERVALOS[a.q] || INTERVALOS['']).filter(i => i < 12);
    const escala = ints.includes(3) ? ESC_MEN : ESC_MAY;
    const mel = [0, 1, 2, 3, 4].map(k => escala[k]);
    const terc = mel.map((_, k) => escala[(k + 2) % 7] + (k + 2 >= 7 ? 12 : 0));
    return `<p class="hint" style="margin-top:0">Elige un acorde para ver qué notas son «seguras» para cantar encima y cómo hacer una segunda voz.</p>
      ${selectorAcordeInst(a)}
      <div class="section-label"><span>Notas seguras sobre ${esc(NOTAS_S[a.raiz] + a.q)}</span></div>
      <p class="ac-inv-notas">${ints.map(i => `<span>${esc(notaDeIntervalo(a.raiz, i))} <small>(${NOMBRE_INT[i]})</small></span>`).join(' ')}</p>
      <p class="hint">Las notas del acorde suenan siempre bien en los tiempos fuertes. Las demás de la escala sirven de paso entre ellas.</p>
      <button class="btn sec" data-vozarp="${a.raiz}|${esc(a.q)}">▶ Oír el acorde y sus notas</button>
      <div class="section-label"><span>Segunda voz: terceras</span></div>
      <p class="hint" style="margin-top:0">La armonía más fácil: canta la misma melodía pero <b>una tercera por encima</b> (2 notas de la escala más arriba).</p>
      <div class="voz-arm"><div><small>Melodía</small>${mel.map(i => `<span>${esc(notaDeIntervalo(a.raiz, i % 12))}</span>`).join('')}</div><div><small>2.ª voz</small>${terc.map(i => `<span>${esc(notaDeIntervalo(a.raiz, i % 12))}</span>`).join('')}</div></div>
      <button class="btn sec" data-vozarm="${esc(JSON.stringify([a.raiz, mel, terc]))}">▶ Oír melodía con segunda voz</button>
      <div class="section-label"><span>Calentamiento</span></div>
      <p class="hint" style="margin-top:0">Escala de 5 notas subiendo y bajando, medio tono más alta cada vez. Canta con «mmm» primero y luego con «a».</p>
      <button class="btn" data-vozcal="${a.raiz}">▶ Calentamiento (4 repeticiones)</button>
      <div class="section-label"><span>Tipos de voz</span></div>
      <table class="tabla ac-tabla"><tr><th>Voz</th><th>Rango aproximado</th></tr>${TESITURAS.map(([n, r]) => `<tr><td>${n}</td><td>${r}</td></tr>`).join('')}</table>
      <p class="hint">Si una canción te queda alta o baja, usa el <b>Transportador</b> para cambiarle el tono a toda la banda.</p>
      <ul class="ac-ul"><li><b>Respira con la tripa,</b> no subiendo los hombros.</li><li><b>Agua y nada de gritar</b> antes de ensayar.</li><li><b>Escúchate:</b> graba con la Grabadora y compara.</li></ul>`;
  }
  function bloqueGuitarraInst() {
    return `<p class="hint" style="margin-top:0">Para la guitarra está casi todo en el <b>Diccionario</b> (varias formas de cada acorde, con cejilla) y en las <b>Inversiones</b>. Aquí, lo básico para tocar en banda:</p>
      <ul class="ac-ul"><li><b>Formas de Mi y de La:</b> con ellas y la cejilla puedes tocar cualquier acorde mayor, menor o de séptima en cualquier traste.</li>
        <li><b>Power chords (C5, G5…):</b> solo dos o tres cuerdas; con distorsión son la base del rock. Mira C5 en el diccionario.</li>
        <li><b>Si hay dos guitarras,</b> que una toque abajo (acordes abiertos) y la otra arriba (inversiones o cejilla en el 5-7).</li>
        <li><b>Rasgueo base:</b> abajo, abajo-arriba, arriba-abajo-arriba («D DU UDU»). Cuenta 1 2 y y 3 y 4 y.</li>
        <li><b>Cejilla:</b> si la cantante necesita otro tono, el Transportador te dice en qué traste ponerla.</li></ul>
      <button class="btn sec" data-actab="dic">📖 Ir al diccionario</button>`;
  }
  function selectorAcordeInst(a) {
    return `<div class="ac-raices">${NOTAS_S.map((n, i) => `<button class="${a.raiz === i ? 'on' : ''}" data-instraiz="${i}"><b>${n}</b><small>${NOTAS_ES[n]}</small></button>`).join('')}</div>
      <div class="ac-tipos2">${['', 'm', '7', 'm7', 'maj7', 'sus4', '5'].map(q => `<button class="${a.q === q ? 'on' : ''}" data-insttipo="${q}">${esc(NOTAS_S[a.raiz] + q)}</button>`).join('')}</div>`;
  }
  function seccionInstrumentos() {
    const inst = S.acInst || (['bateria', 'bajo', 'teclado', 'voz', 'guitarra'].includes(S.perfil.inst) ? S.perfil.inst : 'bajo');
    const ops = [['bateria', '🥁 Batería'], ['bajo', '🎸 Bajo'], ['teclado', '🎹 Teclado'], ['voz', '🎤 Voz'], ['guitarra', '🎸 Guitarra']];
    return `<div class="seg inst-seg">${ops.map(([k, l]) => `<button class="${inst === k ? 'on' : ''}" data-acinst="${k}">${l}</button>`).join('')}</div>
      ${inst === 'bateria' ? bloqueBateria() : inst === 'bajo' ? bloqueBajo() : inst === 'teclado' ? bloqueTeclado() : inst === 'voz' ? bloqueVoz() : bloqueGuitarraInst()}`;
  }

  // Tonalidades
  const GRADOS_MAY = [['I', '', 'Tónica'], ['ii', 'm', 'Subdominante'], ['iii', 'm', 'Tónica'], ['IV', '', 'Subdominante'], ['V', '', 'Dominante'], ['vi', 'm', 'Tónica'], ['vii°', 'dim', 'Dominante']];
  const GRADOS_MEN = [['i', 'm', 'Tónica'], ['ii°', 'dim', 'Subdominante'], ['III', '', 'Tónica'], ['iv', 'm', 'Subdominante'], ['v', 'm', 'Dominante'], ['VI', '', 'Subdominante'], ['VII', '', 'Dominante']];
  const ESC_MAY = [0, 2, 4, 5, 7, 9, 11], ESC_MEN = [0, 2, 3, 5, 7, 8, 10];
  // Las tonalidades «con bemoles» se escriben con bemoles (Bb, Eb…), las demás con sostenidos
  const NOTAS_B = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];
  const usaBemoles = (raiz, menor) => (menor ? [2, 7, 0, 5, 10, 3] : [5, 10, 3, 8, 1, 6]).includes(raiz);
  const notaTono = (pc, raiz, menor) => (usaBemoles(raiz, menor) ? NOTAS_B : NOTAS_S)[pc % 12];
  const latinoDe = (n) => n.length > 1 && n[1] === 'b' ? NOTAS_ES[n[0]] + 'b' : NOTAS_ES[n];
  function acordesTono(raiz, menor) {
    const esc_ = menor ? ESC_MEN : ESC_MAY, gr = menor ? GRADOS_MEN : GRADOS_MAY;
    return gr.map(([num, q, fun], i) => ({ num, q, fun, raiz: (raiz + esc_[i]) % 12, nombre: notaTono(raiz + esc_[i], raiz, menor) + q }));
  }
  const PROGRESIONES = [
    ['Pop de siempre', 'I V vi IV', [0, 4, 5, 3], 'Miles de canciones de pop y rock usan esta.'],
    ['Rock clásico', 'I IV V', [0, 3, 4], 'Tres acordes y a tocar: rock and roll, punk, folk.'],
    ['Años 50', 'I vi IV V', [0, 5, 3, 4], 'Doo-wop y baladas clásicas.'],
    ['Emotiva', 'vi IV I V', [5, 3, 0, 4], 'La del pop melancólico: empieza en menor.'],
    ['Jazz', 'ii V I', [1, 4, 0], 'La cadencia más importante del jazz.'],
    ['Punk / indie', 'I IV vi V', [0, 3, 5, 4], 'Con mucha energía y un punto nostálgico.'],
    ['Blues de 12 compases', 'I I I I · IV IV I I · V IV I V', [0, 0, 0, 0, 3, 3, 0, 0, 4, 3, 0, 4], 'Toda la historia del rock sale de aquí.'],
    ['Andaluza', 'i VII VI V', 'andaluza', 'Bajando en menor hasta un V mayor: flamenco, rock español y metal.']
  ];
  function acordesProgresion(p, raiz) {
    if (p[2] === 'andaluza') { const r = (raiz + 9) % 12; return [[r, 'm'], [(r + 10) % 12, ''], [(r + 8) % 12, ''], [(r + 7) % 12, '']].map(([x, q]) => notaTono(x, r, true) + q); }
    const ac = acordesTono(raiz, false); return p[2].map(i => ac[i].nombre);
  }
  // Identificar un acorde a partir de sus notas
  function identificar(notasPc, bajo) {
    const set = [...new Set(notasPc)].sort((a, b) => a - b); if (set.length < 2) return [];
    const res = [];
    for (let r = 0; r < 12; r++) for (const [q] of TIPOS_AC) {
      const pc = [...new Set((INTERVALOS[q] || []).map(i => (r + i) % 12))].sort((a, b) => a - b);
      if (pc.length === set.length && pc.every((x, i) => x === set[i])) res.push(NOTAS_S[r] + q + (bajo >= 0 && bajo !== r ? '/' + NOTAS_S[bajo] : ''));
    }
    return res.sort((a, b) => (bajo >= 0 ? (a.startsWith(NOTAS_S[bajo]) ? -1 : 1) - (b.startsWith(NOTAS_S[bajo]) ? -1 : 1) : 0) || a.length - b.length);
  }
  function svgPianoToque(sel) {
    const blancas = [0, 2, 4, 5, 7, 9, 11], negras = [1, 3, 6, 8, 10], posNegra = { 1: 1, 3: 2, 6: 4, 8: 5, 10: 6 };
    let s = `<svg viewBox="0 0 196 80" class="diag piano toque">`;
    for (let o = 0; o < 2; o++) blancas.forEach((b, i) => { const n = b + o * 12, x = (o * 7 + i) * 14;
      s += `<rect data-pnota="${n}" x="${x}" y="0" width="14" height="78" rx="2" fill="${sel.includes(n) ? '#1f4fff' : '#fff'}" stroke="#0b1030" stroke-opacity=".4"/>`; });
    for (let o = 0; o < 2; o++) negras.forEach(b => { const n = b + o * 12, x = (o * 7 + posNegra[b]) * 14 - 4.5;
      s += `<rect data-pnota="${n}" x="${x}" y="0" width="9" height="48" rx="1.5" fill="${sel.includes(n) ? '#1f4fff' : '#0b1030'}"/>`; });
    return s + '</svg>';
  }
  // Acordes que salen en las letras del repertorio
  function acordesDeCancion(c) {
    const out = [];
    String(c.letra || '').split(/\n/).forEach(l => {
      const toks = l.trim().split(/\s+/).filter(Boolean);
      if (toks.length && toks.every(t => RE_ACORDE.test(t))) out.push(...toks);
      (l.match(/\[([^\]]+)\]/g) || []).forEach(x => { const t = x.slice(1, -1); if (RE_ACORDE.test(t)) out.push(t); });
    });
    return out;
  }
  // Oído: ¿qué tipo de acorde suena?
  const OIDO_NIVELES = [['', 'm'], ['', 'm', '7'], ['', 'm', '7', 'maj7', 'm7'], ['', 'm', 'sus4', 'dim', 'aug'], ['', 'm', '7', 'maj7', 'm7', 'sus2', 'sus4', 'dim', 'aug']];
  function nuevoOido() {
    const nv = S.oidoNivel || 0, tipos = OIDO_NIVELES[nv];
    S.oido = { raiz: Math.floor(Math.random() * 12), q: tipos[Math.floor(Math.random() * tipos.length)], resp: null };
    setTimeout(() => sonarAcorde({ raiz: S.oido.raiz, q: S.oido.q, bajo: -1 }, 'piano'), 120);
  }
  function seccionAcordes() {
    const tab = S.acTab || 'dic';
    const tabs = [['aprende', '📘 Aprende'], ['inst', '🎚️ Por instrumento'], ['dic', '📖 Diccionario'], ['tono', '🎼 Tonalidades'], ['prog', '🔁 Progresiones'], ['id', '🔎 ¿Qué acorde es?'], ['rep', '🎸 Del repertorio'], ['oido', '👂 Oído']];
    const raizSel = (attr, val) => `<div class="ac-raices">${NOTAS_S.map((n, i) => `<button class="${val === i ? 'on' : ''}" data-${attr}="${i}"><b>${n}</b><small>${NOTAS_ES[n]}</small></button>`).join('')}</div>`;
    let cuerpo = '';
    if (tab === 'aprende') cuerpo = seccionAprendeAc();
    else if (tab === 'inst') cuerpo = seccionInstrumentos();
    else if (tab === 'dic') {
      const r = S.acRaiz ?? 0, q = S.acTipo ?? '';
      cuerpo = `${raizSel('acraiz', r)}
        <div class="ac-tipos2">${TIPOS_AC.map(([k, n]) => `<button class="${q === k ? 'on' : ''}" data-actipo="${esc(k)}" title="${esc(n)}" aria-label="${esc(NOTAS_S[r] + ' ' + n)}">${esc(NOTAS_S[r] + k)}</button>`).join('')}</div>
        <div class="ac-ficha"><h2>${esc(NOTAS_S[r] + q)}</h2>${fichaAcorde({ raiz: r, q, bajo: -1 })}<button class="btn sec" style="margin-top:10px" data-acenmi="${r}|${esc(q)}">🎚️ Cómo acompañarlo con bajo, teclado o voz</button>${construccion({ raiz: r, q })}${bloqueInversiones({ raiz: r, q, bajo: -1 })}</div>`;
    } else if (tab === 'tono') {
      const r = S.acTono ?? 0, men = !!S.acMenor, ac = acordesTono(r, men);
      const rel = men ? `${notaTono(r + 3, r, true)} (${latinoDe(notaTono(r + 3, r, true))} mayor)` : `${notaTono(r + 9, r, false)}m (${latinoDe(notaTono(r + 9, r, false))} menor)`;
      cuerpo = `${raizSel('actono', r)}
        <div class="seg" style="margin:8px 0">${[[0, 'Mayor'], [1, 'Menor']].map(([v, l]) => `<button class="${+men === v ? 'on' : ''}" data-acmenor="${v}">${l}</button>`).join('')}</div>
        <p class="hint">Los 7 acordes que «pegan» en ${esc(notaTono(r, r, men))} ${men ? 'menor' : 'mayor'} (${esc(latinoDe(notaTono(r, r, men)))} ${men ? 'menor' : 'mayor'}). Su relativo ${men ? 'mayor' : 'menor'} es ${esc(rel)}: comparten las mismas notas.</p>
        <div class="ac-grados">${ac.map(x => `<button class="ac-grado f-${x.fun === 'Tónica' ? 't' : x.fun === 'Dominante' ? 'd' : 's'}" data-acorde="${esc(x.nombre)}"><small>${esc(x.num)}</small><b>${esc(x.nombre)}</b><em>${esc(x.fun)}</em></button>`).join('')}</div>
        <p class="hint"><b>Tónica</b> = reposo · <b>Subdominante</b> = se aleja · <b>Dominante</b> = tensión que vuelve a la tónica. Toca uno para ver cómo se toca y oírlo.</p>
        <div class="section-label"><span>Escala</span></div><p class="ac-escala">${(men ? ESC_MEN : ESC_MAY).map(i => `<b>${notaTono(r + i, r, men)}<small> ${latinoDe(notaTono(r + i, r, men))}</small></b>`).join(' ')}</p>`;
    } else if (tab === 'prog') {
      const r = S.acTono ?? 0;
      cuerpo = `${raizSel('actono', r)}
        <p class="hint">Progresiones famosas en ${esc(NOTAS_S[r])} (${esc(NOTAS_ES[NOTAS_S[r]])}). Pulsa ▶ para oírlas o un acorde para ver cómo se toca.</p>
        ${PROGRESIONES.map((p, i) => { const acs = acordesProgresion(p, r); return `<div class="ac-prog"><div class="ac-prog-cab"><div><b>${esc(p[0])}</b><small>${esc(p[1])}</small></div><button class="icon-btn" data-acprog="${i}" aria-label="Escuchar ${esc(p[0])}">▶</button></div>
          <div class="ac-prog-acs">${acs.map(a => `<span class="acb" data-acorde="${esc(a)}">${esc(a)}</span>`).join('')}</div><small class="hint">${esc(p[3])}</small></div>`; }).join('')}`;
    } else if (tab === 'id') {
      const sel = S.acSel || [], pcs = sel.map(n => n % 12), bajo = sel.length ? Math.min(...sel) % 12 : -1;
      const res = identificar(pcs, bajo);
      cuerpo = `<p class="hint">Toca en el piano las notas que suenan (la más grave cuenta como bajo) y te digo qué acorde es.</p>
        <div class="ac-piano-toque">${svgPianoToque(sel)}</div>
        <p class="ac-sel">${sel.length ? sel.slice().sort((a, b) => a - b).map(n => `${NOTAS_S[n % 12]} <small>(${NOTAS_ES[NOTAS_S[n % 12]]})</small>`).join(' · ') : 'Ninguna nota elegida'}</p>
        ${sel.length >= 2 ? (res.length ? `<div class="ac-res">${res.slice(0, 4).map((x, i) => `<button class="${i ? 'sec' : ''} btn" data-acorde="${esc(x)}">${esc(x)}</button>`).join('')}</div>` : '<p class="empty-state" style="padding:10px">No conozco un acorde con esas notas. Prueba quitando alguna.</p>') : ''}
        <div class="btns2" style="margin-top:8px"><button class="btn sec" data-act="acid-oir">▶ Oír</button><button class="btn sec" data-act="acid-borrar">Borrar notas</button></div>`;
    } else if (tab === 'rep') {
      const cuenta = {}; const por = [];
      S.data.canciones.forEach(c => { const acs = acordesDeCancion(c); if (acs.length) por.push([c, [...new Set(acs)]]); acs.forEach(a => cuenta[a] = (cuenta[a] || 0) + 1); });
      const top = Object.entries(cuenta).sort((a, b) => b[1] - a[1]);
      cuerpo = top.length ? `<p class="hint">Los acordes que salen en las letras con acordes de vuestras canciones. Toca uno para ver cómo se toca.</p>
        <div class="section-label"><span>Los que más usáis</span><small>${top.length} distintos</small></div>
        <div class="ac-top">${top.slice(0, 24).map(([a, n]) => `<button class="acb" data-acorde="${esc(a)}">${esc(a)}<small>${n}</small></button>`).join('')}</div>
        <div class="section-label"><span>Por canción</span></div>
        ${por.map(([c, acs]) => `<div class="ac-cancion"><b>${esc(c.titulo)}</b><div>${acs.map(a => `<span class="acb" data-acorde="${esc(a)}">${esc(a)}</span>`).join('')}</div></div>`).join('')}`
        : '<p class="empty-state">Todavía ninguna canción tiene letra con acordes. Se ponen en la hoja, columna «letra» de la pestaña Canciones (acordes encima de la letra o entre corchetes: [Am]).</p>';
    } else if (tab === 'oido') {
      if (!S.oido) nuevoOido();
      const o = S.oido, nv = S.oidoNivel || 0, tipos = OIDO_NIVELES[nv], rec = store.get('oidoRecord', 0);
      cuerpo = `<p class="hint">Suena un acorde: ¿de qué tipo es? Empieza con mayor contra menor y ve subiendo de nivel.</p>
        <div class="seg" style="margin-bottom:10px">${OIDO_NIVELES.map((_, i) => `<button class="${nv === i ? 'on' : ''}" data-oidonv="${i}">Nivel ${i + 1}</button>`).join('')}</div>
        <div class="oido"><button class="oido-play" data-act="oido-oir" aria-label="Volver a oír">🔊</button>
          <div class="oido-mark"><b>🔥 ${S.oidoRacha || 0}</b><small>seguidos · récord ${rec}</small></div></div>
        <div class="ac-res oido-ops">${tipos.map(q => { const t = TIPOS_AC.find(x => x[0] === q); const cls = o.resp == null ? '' : q === o.q ? 'bien' : q === o.resp ? 'mal' : ''; return `<button class="btn sec ${cls}" data-oido="${esc(q)}" ${o.resp != null ? 'disabled' : ''}>${esc(t[1])}</button>`; }).join('')}</div>
        ${o.resp != null ? `<div class="aviso ${o.resp === o.q ? 'ok' : ''}">${o.resp === o.q ? '✓ ¡Bien!' : '✕ Era'} <b>${esc(NOTAS_S[o.raiz] + o.q)}</b> (${esc((TIPOS_AC.find(x => x[0] === o.q) || [])[1] || '')})</div><button class="btn" data-act="oido-sig" style="margin-top:8px">Siguiente ›</button>` : ''}
        <p class="hint">Truco: el mayor suena alegre y el menor triste; la séptima pide «seguir»; el disminuido suena a suspense y el aumentado a sueño raro.</p>`;
    }
    return `<h1 class="h-title" style="margin:6px 0 4px">Acordes</h1>
      <div class="chips-f ac-tabs">${tabs.map(([k, l]) => `<button class="chip-f ${tab === k ? 'on' : ''}" data-actab="${k}">${l}</button>`).join('')}</div>
      ${cuerpo}`;
  }
  // Cómo se construye: los saltos en semitonos entre notas del acorde
  function construccion(a) {
    const ints = [...new Set((INTERVALOS[a.q] || INTERVALOS['']))].sort((x, y) => x - y);
    if (ints.length < 2) return '';
    let html = `<span class="cn-n">${esc(NOTAS_S[a.raiz])}</span>`;
    for (let k = 1; k < ints.length; k++) html += `<span class="cn-s">+${ints[k] - ints[k - 1]}</span><span class="cn-n">${esc(notaDeIntervalo(a.raiz, ints[k]))}</span>`;
    return `<div class="section-label" style="margin-top:14px"><span>Cómo se construye</span></div>
      <div class="cn">${html}</div><p class="hint" style="margin-top:4px">Los números son los semitonos (teclas o trastes) que hay que subir de una nota a la siguiente.${a.q === '' ? ' Mayor = 4 + 3.' : a.q === 'm' ? ' Menor = 3 + 4: la tercera está medio tono más baja que en el mayor.' : ''}</p>`;
  }
  function tocarProgresion(i) {
    const p = PROGRESIONES[i]; if (!p) return;
    const acs = acordesProgresion(p, S.acTono ?? 0), dur = 60 / 92 * 2;
    acs.forEach((a, k) => {
      sonarAcorde(a, 'guitarra', k * dur); sonarAcorde(a, 'guitarra', k * dur + dur / 2);
      setTimeout(() => { document.querySelectorAll('.ac-prog')[i]?.querySelectorAll('.acb').forEach((el, j) => el.classList.toggle('sonando', j === k)); }, k * dur * 1000);
    });
    setTimeout(() => document.querySelectorAll('.ac-prog .acb.sonando').forEach(el => el.classList.remove('sonando')), acs.length * dur * 1000 + 200);
  }

  /* ---------- Afinaciones alternativas ---------- */
  const frecNota = (n) => { const m = n.match(/^([A-G]#?)(\d)$/); return 440 * Math.pow(2, (NOTAS_S.indexOf(m[1]) + (+m[2] + 1) * 12 - 69) / 12); };
  const AFINACIONES = {
    guitarra: { 'Estándar': ['E2', 'A2', 'D3', 'G3', 'B3', 'E4'], 'Drop D': ['D2', 'A2', 'D3', 'G3', 'B3', 'E4'], 'Medio tono abajo': ['D#2', 'G#2', 'C#3', 'F#3', 'A#3', 'D#4'],
      'Un tono abajo': ['D2', 'G2', 'C3', 'F3', 'A3', 'D4'], 'Drop C#': ['C#2', 'G#2', 'C#3', 'F#3', 'A#3', 'D#4'], 'Open G': ['D2', 'G2', 'D3', 'G3', 'B3', 'D4'] },
    bajo: { 'Estándar': ['E1', 'A1', 'D2', 'G2'], 'Drop D': ['D1', 'A1', 'D2', 'G2'], 'Medio tono abajo': ['D#1', 'G#1', 'C#2', 'F#2'], 'Un tono abajo': ['D1', 'G1', 'C2', 'F2'], '5 cuerdas': ['B0', 'E1', 'A1', 'D2', 'G2'] }
  };
  function cuerdasActuales() {
    const af = AFINACIONES[Tuner.modo][Tuner.afinacion || 'Estándar'] || AFINACIONES[Tuner.modo]['Estándar'];
    return af.map(n => [n, frecNota(n)]);
  }

  /* ---------- Mis notas por canción (privadas, en el móvil) ---------- */
  function bloqueMisNotas(c) {
    return `<div class="section-label"><span>Mis notas</span><small>Solo las ves tú</small></div>
      <textarea class="inp" data-minota="${esc(c.id)}" rows="3" placeholder="Ej.: ojo al cambio del puente, entrar después del 4.º golpe…">${esc(store.get('nota:' + c.id, ''))}</textarea>`;
  }

  /* ---------- Plan del ensayo ---------- */
  function planDe(e) {
    const r = (S.planes || {})[claveEv(e)];
    if (r) { try { return JSON.parse(r.detalle); } catch { /* nada */ } }
    return null;
  }
  function planPropuesto(e) {
    try { const r = planHoy(); if (r.e && r.e.id === e.id && r.bloques.length > 2) return r.bloques.map(b => ({ t: b.t, m: b.m })); } catch { /* usa el sencillo */ }
    const ids = e.canciones.length ? e.canciones : S.data.canciones.slice(0, 6).map(c => c.id);
    const total = e.inicio && e.fin ? (toDate(e.fecha, e.fin) - toDate(e.fecha, e.inicio)) / 60000 : 180;
    const porCancion = Math.max(8, Math.floor((total - 30) / Math.max(1, ids.length)));
    return [{ t: 'Montar y afinar', m: 15 }, ...ids.map(id => ({ t: cancion(id)?.titulo || id, m: porCancion })), { t: 'Repaso final y recoger', m: 15 }];
  }
  /* ---------- «¿Qué ensayamos hoy?»: plan automático ----------
     Puntúa cada canción por lo poco que se la sabe la banda («Me la sé») y por el tiempo que hace
     que no se ensaya; reparte el tiempo del ensayo y acaba con un pase de las que mejor salen. */
  function planHoy() {
    const hoy = isoDay(new Date());
    const e = (S.data.eventos || []).filter(x => x.fecha >= hoy && x.tipo !== 'concierto').sort((a, b) => (a.fecha + a.inicio).localeCompare(b.fecha + b.inicio))[0] || null;
    const total = S.hoyMin || (e && e.inicio && e.fin ? Math.round((toDate(e.fecha, e.fin) - toDate(e.fecha, e.inicio)) / 60000) : 120);
    const ms = CFG.miembros || [], nM = ms.length || 1;
    const ultima = {};
    (S.data.eventos || []).filter(x => x.fecha < hoy && x.tipo !== 'concierto').forEach(x => { const a = actaDe(x); const vs = valoracionesDe(x); [...(a && a.canciones ? a.canciones : x.canciones), ...vs.flatMap(v => [...v.bien, ...v.repasar])].forEach(id => { if (!ultima[id] || ultima[id] < x.fecha) ultima[id] = x.fecha; }); });
    const base = e && e.canciones.length ? e.canciones : S.data.canciones.map(c => c.id);
    const RU = repasoUltimo();
    const info = base.map(id => {
      const c = cancion(id); if (!c) return null;
      const p = (S.progreso || {})[id] || {};
      const sabe = ms.filter(m => p[m.nombre] && p[m.nombre].respuesta === 'sabe').length;
      const proc = ms.filter(m => p[m.nombre] && p[m.nombre].respuesta === 'proceso').length;
      const flojo = 1 - (sabe + proc * 0.5) / nM;
      const dias = ultima[id] ? Math.round((Date.now() - toDate(ultima[id])) / DIA) : null;
      const imp = norm(c.estado || '').startsWith('impres');
      const rep = RU.rep[id] || 0, bien = RU.bien[id] || 0;
      const score = 0.6 * flojo + 0.4 * (dias == null ? 1 : Math.min(dias, 42) / 42) + (imp ? 0.15 : 0) + 0.45 * rep - 0.1 * bien;
      const motivo = [rep ? '🦝 a repasar según el último ensayo' : '', `${sabe} de ${nM} se la saben`, dias == null ? 'sin ensayar todavía' : dias <= 7 ? 'se tocó hace poco' : `hace ${dias >= 14 ? Math.round(dias / 7) + ' semanas' : dias + ' días'} que no se toca`, imp ? 'imprescindible' : ''].filter(Boolean).join(' · ');
      return { id, c, flojo, score, motivo, m: flojo >= 0.6 || rep >= 0.5 ? 15 : flojo >= 0.3 || rep ? 10 : 6 };
    }).filter(Boolean);
    const bloques = [{ t: 'Montar y afinar', m: 15, tipo: 'montar' }];
    const finalM = total >= 90 ? 15 : 10;
    let queda = total - 15 - finalM;
    const usadas = new Set();
    const desc = total >= 150 ? Math.round(total / 2) : 0;
    let llevado = 15;
    for (const x of info.slice().sort((a, b) => b.score - a.score)) {
      if (queda < 6) break;
      const m = Math.min(x.m, queda);
      if (desc && llevado < desc && llevado + m >= desc) { bloques.push({ t: 'Descanso', m: 5, tipo: 'descanso' }); queda -= 5; llevado += 5; }
      bloques.push({ t: x.c.titulo, m, id: x.id, motivo: x.motivo, tipo: 'cancion' }); usadas.add(x.id); queda -= m; llevado += m;
    }
    const pase = info.slice().sort((a, b) => a.flojo - b.flojo).slice(0, 3).map(x => x.c.titulo);
    if (pase.length) bloques.push({ t: 'Pase seguido: ' + pase.join(', '), m: finalM + Math.max(0, queda), tipo: 'pase' });
    const sinMarcar = info.filter(x => !Object.keys((S.progreso || {})[x.id] || {}).length).length;
    return { e, total, bloques, sinMarcar, fuera: info.filter(x => !usadas.has(x.id)).map(x => x.c.titulo) };
  }
  function seccionHoy() {
    const r = planHoy(), e = r.e;
    const guardado = e && planDe(e);
    let reloj = e && e.inicio ? toDate(e.fecha, e.inicio) : null;
    const hora = () => { if (!reloj) return ''; const h = `${pad(reloj.getHours())}:${pad(reloj.getMinutes())}`; return h; };
    const cuando = e ? `${cap1(cuentaAtras(e).toLowerCase())} · ${cap1(fmt(toDate(e.fecha), { weekday: 'long', day: 'numeric', month: 'long' }))}${e.inicio ? ' · ' + e.inicio + (e.fin ? '–' + e.fin : '') : ''}${e.lugar ? ' · ' + e.lugar : ''}` : 'No hay ningún ensayo en el calendario';
    const EMO = { montar: '🔌', descanso: '☕', pase: '🔥', cancion: '🎵' };
    return `<h1 class="h-title" style="margin:6px 0 4px">¿Qué ensayamos hoy?</h1>
      <p class="hint" style="margin-top:0">Un plan automático con lo que menos se sabe la banda y lo que hace más tiempo que no se toca. Acaba con un pase de las que mejor salen, para irse con buen sabor de boca.</p>
      <div class="hoy-ev"><b>${e ? '📅 Para el próximo ensayo' : '📅 Ensayo libre'}</b><small>${esc(cuando)}</small></div>
      <div class="seg" style="margin:10px 0 4px">${[60, 90, 120, 180].map(m => `<button class="${r.total === m ? 'on' : ''}" data-hoymin="${m}">${m < 120 ? m + ' min' : m / 60 + ' h'}</button>`).join('')}</div>
      ${guardado ? `<div class="aviso">📋 ${esc(ADMIN())} ya ha preparado un plan para este ensayo. Lo tienes en el ensayo, en el calendario. Este es solo una propuesta automática.</div>` : ''}
      ${r.sinMarcar ? `<div class="aviso">💡 ${r.sinMarcar} ${r.sinMarcar > 1 ? 'canciones' : 'canción'} sin marcar en «Me la sé». Cuanto más marquéis, mejor acierta el plan.</div>` : ''}
      <div class="hoy-plan">${r.bloques.map(b => { const h = hora(); if (reloj) reloj = new Date(reloj.getTime() + b.m * 60000);
        return `<div class="hoy-b ${b.tipo}">${h ? `<span class="hoy-h">${h}</span>` : ''}<span class="hoy-e">${EMO[b.tipo] || '🎵'}</span><span class="hoy-t">${b.id ? `<button class="lnk" data-song="${esc(b.id)}">${esc(b.t)}</button>` : `<b>${esc(b.t)}</b>`}${b.motivo ? `<small>${esc(b.motivo)}</small>` : ''}</span><span class="chip">${b.m} min</span></div>`; }).join('')}</div>
      ${r.fuera.length ? `<p class="hint">No caben hoy: ${esc(r.fuera.join(', '))}.</p>` : ''}
      <button class="btn" style="margin-top:12px" data-act="hoy-empezar">▶ Empezar y seguir el plan</button>
      ${e && esAdmin() ? `<button class="btn sec" style="margin-top:8px" data-act="hoy-guardar">${S.guardando ? 'Guardando…' : guardado ? '📋 Sustituir el plan del ensayo por este' : '📋 Guardar como plan del ensayo'}</button>` : ''}
      <p class="hint">Durante el ensayo: pantalla grande con el tiempo de cada paso, aviso al acabar y la pantalla no se apaga.</p>`;
  }

  function bloquePlan(e) {
    const plan = planDe(e);
    if (!plan && !esAdmin()) return '';
    const p = plan || [];
    let reloj = e.inicio ? toDate(e.fecha, e.inicio) : null;
    return `<div class="section-label"><span>Plan del ensayo</span><small>${p.length ? p.reduce((t, x) => t + (+x.m || 0), 0) + ' min' : ''}</small></div>
      ${p.length ? `<div class="att-list">${p.map(b => { const h = reloj ? `${pad(reloj.getHours())}:${pad(reloj.getMinutes())}` : ''; if (reloj) reloj = new Date(reloj.getTime() + (+b.m || 0) * 60000);
          return `<div class="att"><span><b>${esc(b.t)}</b><small>${h}</small></span><span class="chip">${+b.m || 0} min</span></div>`; }).join('')}</div>
        <button class="btn" style="margin-top:10px" data-act="plan-empezar">▶ Empezar ensayo (temporizador)</button>` : '<p class="hint" style="margin-top:0">Aún no hay plan.</p>'}
      ${esAdmin() ? `<button class="btn sec" style="margin-top:8px" data-act="plan-editar">${p.length ? '✏️ Editar plan' : '+ Crear plan del ensayo'}</button>` : ''}`;
  }
  function editorPlanHTML() {
    const e = evento(S.editPlan.ev); if (!e) return '';
    const total = S.editPlan.bloques.reduce((t, b) => t + (+b.m || 0), 0);
    return `<div class="panel-inner">
      <button class="back" data-act="close">${svg('back')} Volver</button>
      <h1 class="h-title" style="margin:6px 0 4px">Plan del ensayo</h1>
      <p class="hint" style="margin-top:0">${esc(cap1(fmt(toDate(e.fecha), { weekday: 'long', day: 'numeric', month: 'long' })))} · ${total} min en total${e.inicio && e.fin ? ` de ${Math.round((toDate(e.fecha, e.fin) - toDate(e.fecha, e.inicio)) / 60000)} disponibles` : ''}</p>
      <div class="plan-ed">${S.editPlan.bloques.map((b, i) => `<div class="plan-row"><input class="inp" data-pt="${i}" value="${esc(b.t)}" placeholder="Qué se hace"><input class="inp" data-pm="${i}" type="number" min="1" max="180" value="${+b.m || 10}"><span>min</span><button class="mini" data-pquitar="${i}">✕</button></div>`).join('')}</div>
      <div class="btns2" style="margin-top:10px"><button class="btn sec" data-act="plan-mas">+ Añadir paso</button><button class="btn sec" data-act="plan-propuesta">Propuesta automática</button></div>
      <button class="btn" style="margin-top:10px" data-act="plan-guardar">${S.guardando ? 'Guardando…' : 'Guardar plan'}</button>
    </div>`;
  }
  function leerEditorPlan() {
    S.editPlan.bloques.forEach((b, i) => { const t = document.querySelector(`[data-pt="${i}"]`), m = document.querySelector(`[data-pm="${i}"]`); if (t) b.t = t.value; if (m) b.m = Math.max(1, parseInt(m.value, 10) || 1); });
  }
  const Plan = { ev: null, i: 0, fin: 0, pausa: 0, timer: 0, lock: null, bloques: null };
  const bloquesPlan = () => { if (Plan.bloques) return Plan.bloques; const e = evento(Plan.ev); return e ? planDe(e) || [] : []; };
  function planRunHTML() {
    const p = bloquesPlan();
    const b = p[Plan.i]; const sig = p[Plan.i + 1];
    const queda = Plan.pausa || Math.max(0, Plan.fin - Date.now());
    return `<div class="escena">
      <div class="esc-top"><button data-act="close">✕</button><span>Paso ${Math.min(Plan.i + 1, p.length)} / ${p.length}</span><span></span><button data-act="plan-pausa">${Plan.pausa ? '▶' : '⏸'}</button></div>
      ${b ? `<div class="esc-cancion"><div class="esc-n">AHORA</div><h1>${esc(b.t)}</h1>
          <div class="plan-cuenta ${queda < 60000 ? 'casi' : ''}" id="plan-cuenta">${mmss(queda / 1000)}</div>
          <div class="bar" style="margin-top:14px;background:#1b2244"><i id="plan-bar" style="width:${100 - queda / ((+b.m || 1) * 600)}%"></i></div></div>`
        : '<div class="esc-cancion"><h1>¡Ensayo terminado! 🤘</h1></div>'}
      <div class="esc-bottom"><button data-act="plan-ant" ${Plan.i === 0 ? 'disabled' : ''}>◀</button><div class="esc-sig">${sig ? 'Después: <b>' + esc(sig.t) + '</b> (' + sig.m + ' min)' : b ? 'Último paso' : ''}</div><button data-act="plan-sig" ${!b ? 'disabled' : ''}>▶</button></div>
    </div>`;
  }
  function pitido() {
    try { const ctx = new (window.AudioContext || window.webkitAudioContext)(); [0, 0.25, 0.5].forEach(t => { const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.value = 880; g.gain.setValueAtTime(0.4, ctx.currentTime + t); g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + t + 0.2); o.connect(g).connect(ctx.destination); o.start(ctx.currentTime + t); o.stop(ctx.currentTime + t + 0.22); }); setTimeout(() => ctx.close(), 1200); } catch { /* nada */ }
    try { navigator.vibrate && navigator.vibrate([300, 150, 300]); } catch { /* nada */ }
  }
  function planIr(i) {
    const p = bloquesPlan();
    Plan.i = Math.max(0, Math.min(i, p.length)); Plan.pausa = 0;
    Plan.fin = p[Plan.i] ? Date.now() + (+p[Plan.i].m || 1) * 60000 : 0;
    pintarPlan();
  }
  function pintarPlan() { const pn = document.getElementById('panel'); pn.innerHTML = planRunHTML(); }
  function planTick() {
    if (Plan.pausa || !Plan.fin) return;
    const queda = Plan.fin - Date.now();
    const c = document.getElementById('plan-cuenta'); if (c) { c.textContent = mmss(Math.max(0, queda) / 1000); c.classList.toggle('casi', queda < 60000); }
    const b = bloquesPlan()[Plan.i];
    const bar = document.getElementById('plan-bar'); if (bar && b) bar.style.width = Math.min(100, 100 - queda / ((+b.m || 1) * 600)) + '%';
    if (queda <= 0) { pitido(); toast('⏰ ¡Tiempo! Siguiente paso'); planIr(Plan.i + 1); }
  }
  function cerrarPlan() { clearInterval(Plan.timer); Plan.timer = 0; Plan.fin = 0; try { Plan.lock && Plan.lock.release(); } catch { /* nada */ } Plan.lock = null; }

  /* ---------- Acta del ensayo ---------- */
  function actaDe(e) { const r = (S.actas || {})[claveEv(e)]; if (!r) return null; try { return { ...JSON.parse(r.detalle), autor: r.nombre, t: r.t }; } catch { return null; } }
  function bloqueActa(e) {
    if (e.fecha > isoDay(new Date())) return '';
    const a = actaDe(e);
    return `<div class="section-label"><span>Acta del ensayo</span>${a ? `<small>por ${esc(apodoDe(a.autor))}</small>` : ''}</div>
      ${a ? `<div class="acta">
          ${a.bien ? `<div><b>👍 Salió bien</b><p>${esc(a.bien)}</p></div>` : ''}
          ${a.repasar ? `<div><b>🔁 A repasar</b><p>${esc(a.repasar)}</p></div>` : ''}
          ${a.deberes ? `<div><b>📝 Deberes</b><p>${esc(a.deberes)}</p></div>` : ''}
          ${a.canciones && a.canciones.length ? `<div><b>🎵 Se ensayó</b><p>${a.canciones.map(id => esc(cancion(id)?.titulo || id)).join(', ')}</p></div>` : ''}
        </div>` : '<p class="hint" style="margin-top:0">Nadie ha escrito el acta todavía.</p>'}
      ${respuestasOK() && S.perfil.nombre ? `<button class="btn sec" style="margin-top:8px" data-act="acta-editar">${a ? '✏️ Editar acta' : '+ Escribir acta'}</button>` : ''}`;
  }
  function editorActaHTML() {
    const e = evento(S.editActa); if (!e) return '';
    const a = actaDe(e) || {};
    const sel = new Set(a.canciones || e.canciones);
    return `<div class="panel-inner">
      <button class="back" data-act="close">${svg('back')} Volver</button>
      <h1 class="h-title" style="margin:6px 0 4px">Acta del ensayo</h1>
      <p class="hint" style="margin-top:0">${esc(cap1(fmt(toDate(e.fecha), { weekday: 'long', day: 'numeric', month: 'long' })))}</p>
      <form class="form" onsubmit="return false">
        <label>👍 Qué salió bien<textarea id="acta-bien" rows="3">${esc(a.bien || '')}</textarea></label>
        <label>🔁 Qué hay que repasar<textarea id="acta-repasar" rows="3">${esc(a.repasar || '')}</textarea></label>
        <label>📝 Deberes (quién practica qué)<textarea id="acta-deberes" rows="3" placeholder="Juan: el solo de By the Way a 0,75×…">${esc(a.deberes || '')}</textarea></label>
        <div class="lbl">🎵 Canciones que se ensayaron</div>
        <div id="acta-canc" class="checks">${S.data.canciones.map(c => `<label class="chk"><input type="checkbox" value="${esc(c.id)}" ${sel.has(c.id) ? 'checked' : ''}><span>${c.pos}. ${esc(c.titulo)}</span></label>`).join('')}</div>
        <button class="btn" data-act="acta-guardar">${S.guardando ? 'Guardando…' : 'Guardar acta'}</button>
      </form></div>`;
  }

  /* ---------- Canciones más y menos ensayadas ---------- */
  function seccionEnsayadas() {
    const hoy = isoDay(new Date());
    const pasados = S.data.eventos.filter(e => e.fecha <= hoy && e.tipo !== 'concierto');
    const cuenta = {}, ultima = {};
    pasados.forEach(e => { const a = actaDe(e); const ids = a && a.canciones ? a.canciones : e.canciones;
      ids.forEach(id => { cuenta[id] = (cuenta[id] || 0) + 1; if (!ultima[id] || ultima[id] < e.fecha) ultima[id] = e.fecha; }); });
    const filas = S.data.canciones.map(c => ({ c, n: cuenta[c.id] || 0, ult: ultima[c.id] })).sort((a, b) => b.n - a.n);
    const max = Math.max(1, ...filas.map(f => f.n));
    const olvidadas = filas.filter(f => f.c.estado && norm(f.c.estado).startsWith('impres') && (!f.ult || (new Date() - toDate(f.ult)) / DIA > 14));
    return `<h1 class="h-title" style="margin:6px 0 4px">Ensayadas</h1>
      <p class="hint" style="margin-top:0">Cuántas veces ha salido cada canción en los ensayos (según el acta o, si no hay, las canciones asignadas a cada ensayo).</p>
      ${olvidadas.length ? `<div class="aviso" style="margin-top:10px">⚠️ Imprescindibles sin ensayar en más de 2 semanas: <b>${olvidadas.map(f => esc(f.c.titulo)).join(', ')}</b></div>` : ''}
      <div class="att-list" style="margin-top:12px">${filas.map(f => `<div class="att"><span><button class="lnk" style="display:block" data-song="${esc(f.c.id)}">${esc(f.c.titulo)}</button><small>${f.ult ? 'Última vez: ' + esc(fmt(toDate(f.ult), { day: 'numeric', month: 'short' })) : 'Nunca'}</small></span>
        <span class="att-r" style="min-width:36%"><b>${f.n}×</b><span class="bar" style="width:100%"><i style="width:${f.n / max * 100}%"></i></span></span></div>`).join('')}</div>`;
  }

  /* ---------- Entradas vendidas ---------- */
  function bloqueEntradas(e) {
    if (e.tipo !== 'concierto') return '';
    const r = (S.entradas || {})[claveEv(e)] || {};
    const ms = CFG.miembros || [];
    const total = ms.reduce((t, m) => t + (parseInt(r[m.nombre]?.respuesta, 10) || 0), 0);
    const obj = parseInt(((S.objetivos || {})[claveEv(e)] || {}).respuesta, 10) || 0;
    const mias = parseInt(r[S.perfil.nombre]?.respuesta, 10) || 0;
    const pasado = e.fecha < isoDay(new Date());
    return `<div class="section-label"><span>Entradas vendidas</span><small>${total}${obj ? ' de ' + obj : ''}</small></div>
      <div class="dur"><div class="dur-top"><b>🎟️ ${total}</b><span>${obj ? `objetivo ${obj} · ${Math.round(total / obj * 100)}%` : 'sin objetivo'}</span></div>
        ${obj ? `<div class="bar"><i style="width:${Math.min(100, total / obj * 100)}%"></i></div>` : ''}
        ${!pasado && respuestasOK() && S.perfil.nombre ? `<div class="entr"><span>Las mías:</span><button class="mini" data-entr="-1">−</button><b id="entr-mias">${mias}</b><button class="mini" data-entr="1">+</button><button class="mini pri" data-act="entr-guardar">Guardar</button></div>` : ''}
        ${esAdmin() ? `<div class="entr"><span>Objetivo:</span><input id="entr-obj" class="inp" type="number" min="0" value="${obj || ''}" style="width:90px;padding:8px"><button class="mini pri" data-act="obj-guardar">Fijar</button></div>` : ''}
      </div>
      <div class="att-list" style="margin-top:8px">${ms.filter(m => r[m.nombre]).map(m => `<div class="att"><span class="att-p">${avatar(m.nombre, 28)}<b>${esc(m.apodo || m.nombre)}</b></span><b>${parseInt(r[m.nombre].respuesta, 10) || 0}</b></div>`).join('')}</div>`;
  }

  /* ---------- Logros ---------- */
  function logrosDe(nombre) {
    const prac = (S.practica || []).filter(p => p.nombre === nombre);
    const minTot = prac.reduce((t, p) => t + p.min, 0);
    const rach = racha(nombre);
    const canc = S.data.canciones;
    const sabe = canc.filter(c => ((S.progreso || {})[c.id] || {})[nombre]?.respuesta === 'sabe').length;
    const hoy = isoDay(new Date()); const mes = hoy.slice(0, 7);
    const pasadosMes = S.data.eventos.filter(e => e.fecha < hoy && e.fecha.startsWith(mes));
    const fueMes = pasadosMes.filter(e => ['si', 'tarde'].includes((((S.asis || {})[claveEv(e)] || {})[nombre] || {}).respuesta)).length;
    const pasados = S.data.eventos.filter(e => e.fecha < hoy && Object.keys((S.asis || {})[claveEv(e)] || {}).length);
    const fue = pasados.filter(e => ['si', 'tarde'].includes((((S.asis || {})[claveEv(e)] || {})[nombre] || {}).respuesta)).length;
    const abiertas = (S.propuestas || []).filter(p => !p.cerrada);
    const votadas = abiertas.filter(p => ((S.votos || {})[p.id] || {})[nombre]).length;
    const entr = Object.values(S.entradas || {}).reduce((t, x) => t + (parseInt(x[nombre]?.respuesta, 10) || 0), 0);
    const juegos = (window.JUEGOS && JUEGOS.lista) || [];
    const misRec = juegos.map(j => recordsJuego(j.id).find(r => r.nombre === nombre)).filter(Boolean);
    const camp = campeonesJuegos();
    const coments = (S.comentarios || []).filter(c => c.autor === nombre).length;
    const props = (S.propuestas || []).filter(p => p.por === nombre).length;
    const mapaHecho = Object.values(S.mapas || {}).some(m => m.autor === nombre || m.porQuien === nombre);
    const postsHechos = (S.posts || []).filter(p => p.estado === 'hecho' && (p.autor === nombre || p.porQuien === nombre)).length;
    const concFue = S.data.eventos.filter(e => e.tipo === 'concierto' && e.fecha < hoy && ['si', 'tarde'].includes((((S.asis || {})[claveEv(e)] || {})[nombre] || {}).respuesta)).length;
    const L = [
      ['🎸', 'Primera práctica', 'Apunta tu primera práctica', prac.length > 0, 'pua', false],
      ['🔥', 'Racha de 3 días', 'Practica 3 días seguidos', rach >= 3, 'practica', false],
      ['🔥🔥', 'Semana imparable', 'Practica 7 días seguidos', rach >= 7, 'practica', true],
      ['⏱️', '10 horas', '10 horas de práctica en total', minTot >= 600, 'reloj', false],
      ['⏱️⏱️', '50 horas', '50 horas de práctica en total', minTot >= 3000, 'reloj', true],
      ['✅', 'Medio setlist', 'Márcate «Me la sé» en la mitad del setlist', canc.length && sabe >= canc.length / 2, 'mitad', false],
      ['🏆', 'Setlist dominado', '«Me la sé» en todas las canciones', canc.length && sabe === canc.length, 'trofeo', true],
      ['📅', 'Mes perfecto', 'Ir a todos los ensayos del mes (mín. 2)', pasadosMes.length >= 2 && fueMes === pasadosMes.length, 'fechas', false],
      ['🤝', 'Siempre presente', 'Asistencia del 90% o más (mín. 5 fechas)', pasados.length >= 5 && fue / pasados.length >= 0.9, 'persona', true],
      ['🗳️', 'Voto responsable', 'Votar todas las propuestas abiertas', abiertas.length > 0 && votadas === abiertas.length, 'votos', false],
      ['🎟️', 'Vendedor', 'Vender 10 entradas', entr >= 10, 'entrada', false],
      ['📸', 'Con cara', 'Poner foto o icono de perfil', !!(S.fotos || {})[nombre], 'camara', false],
      ['🎛️', 'Equipado', 'Rellenar tu equipo', !!(S.equipo || {})[nombre] && Object.keys((S.equipo || {})[nombre]).length > 1, 'equipo', false],
      ['🎮', 'Jugón', 'Tener récord en todos los juegos', juegos.length && misRec.length === juegos.length, 'juegos', false],
      ['🕹️', 'Nivel 10', 'Llegar al nivel 10 en un juego', misRec.some(r => r.nivel >= 10), 'juegos', true],
      ['🥇', 'Rey del arcade', 'Ser 1º en la tabla general de juegos', camp.length > 1 && camp[0].nombre === nombre, 'trofeo', true],
      ['💬', 'Opinador', 'Dejar 10 comentarios', coments >= 10, 'avisos', false],
      ...(CHAT_ON ? [['🗨️', 'Parlanchín', 'Escribir 50 mensajes en el chat', (S.chat || []).filter(m => m.autor === nombre).length >= 50, 'chat', false]] : []),
      ['💡', 'Cazacanciones', 'Proponer 3 canciones', props >= 3, 'votos', false],
      ['🧠', 'Creativo', 'Apuntar 5 ideas', (S.ideas || []).filter(i => i.autor === nombre).length >= 5, 'ideas', false],
      ['🏁', 'Retador', 'Cumplir 4 retos de la semana', Object.values(S.retos || {}).filter(w => w[nombre]).length >= 4, 'reto', false],
      ['🎓', 'Teórico', 'Superar todas las lecciones de la Escuela', Object.keys((S.lecciones || {})[nombre] || {}).length >= LECCIONES.length, 'escuela', true],
      ['🗺️', 'Cartógrafo', 'Hacer o editar el mapa de una canción', mapaHecho, 'ensayadas', false],
      ['📣', 'Community manager', 'Publicar 5 cosas en redes', postsHechos >= 5, 'redes', false],
      ['🎤', 'Primer bolo', 'Tocar en un concierto', concFue >= 1, 'entrada', false],
      ['🌟', 'Veterano del escenario', 'Tocar en 5 conciertos', concFue >= 5, 'entrada', true]
    ];
    return L.map(([i, t, d, ok, k, oro]) => ({ i, t, d, ok: !!ok, k, oro }));
  }
  // Logros de toda la banda: se consiguen entre todos
  function logrosBanda() {
    const ms = (CFG.miembros || []).map(m => m.nombre);
    const hoy = isoDay(new Date());
    const pasados = S.data.eventos.filter(e => e.fecha < hoy);
    const ensayos = pasados.filter(e => e.tipo !== 'concierto').length, conciertos = pasados.filter(e => e.tipo === 'concierto').length;
    const fueron = (e) => ms.filter(n => ['si', 'tarde'].includes((((S.asis || {})[claveEv(e)] || {})[n] || {}).respuesta)).length;
    const completo = ms.length > 1 && pasados.some(e => fueron(e) === ms.length);
    const horas = Math.floor((S.practica || []).reduce((t, p) => t + p.min, 0) / 60);
    const canc = S.data.canciones;
    const todosSaben = canc.filter(c => ms.length && ms.every(n => ((S.progreso || {})[c.id] || {})[n]?.respuesta === 'sabe')).length;
    const entr = Object.values(S.entradas || {}).reduce((t, x) => t + Object.values(x).reduce((u, r) => u + (parseInt(r.respuesta, 10) || 0), 0), 0);
    const saldo = (S.caja || []).reduce((t, c) => t + (c.importe || 0), 0);
    const posts = (S.posts || []).filter(p => p.estado === 'hecho').length;
    const coments = (S.comentarios || []).length;
    const juegos = (window.JUEGOS && JUEGOS.lista) || [];
    const jugadores = new Set(juegos.flatMap(j => recordsJuego(j.id).map(r => r.nombre))).size;
    const L = [
      ['🎸', 'Arrancamos', 'Primer ensayo hecho', ensayos, 1, 'fechas', false],
      ['🔟', 'Diez ensayos', '10 ensayos hechos', ensayos, 10, 'fechas', false],
      ['💯', 'Cincuenta ensayos', '50 ensayos hechos', ensayos, 50, 'fechas', true],
      ['🎤', 'Primer concierto', 'Tocar en directo por primera vez', conciertos, 1, 'entrada', false],
      ['🌟', 'Banda de gira', '5 conciertos tocados', conciertos, 5, 'entrada', true],
      ['🤝', 'Al completo', 'Un ensayo o concierto con todos', completo ? 1 : 0, 1, 'persona', false],
      ['🎵', 'Repertorio', '10 canciones en el setlist', canc.length, 10, 'ensayadas', false],
      ['📀', 'Para un disco', '20 canciones en el setlist', canc.length, 20, 'ensayadas', true],
      ['✅', 'Todos a una', '5 canciones que se sabe toda la banda', todosSaben, 5, 'mitad', false],
      ['⏱️', 'Cien horas', '100 horas de práctica entre todos', horas, 100, 'reloj', true],
      ['🎟️', 'Sala llena', '50 entradas vendidas entre todos', entr, 50, 'entrada', false],
      ['💰', 'Hucha sana', '100 € en la caja', Math.max(0, Math.floor(saldo)), 100, 'caja', false],
      ['📣', 'En redes', '10 publicaciones hechas', posts, 10, 'redes', false],
      ['💬', 'Mucho que contar', '100 comentarios entre todos', coments, 100, 'avisos', false],
      ...(CHAT_ON ? [['🗨️', 'Grupo charlatán', '500 mensajes en el chat', (S.chat || []).length, 500, 'chat', false]] : []),
      ['🎮', 'Banda arcade', 'Que todos tengan un récord en los juegos', jugadores, Math.max(1, ms.length), 'juegos', false]
    ];
    return L.map(([i, t, d, v, meta, k, oro]) => ({ i, t, d, v: Math.min(v, meta), meta, ok: v >= meta, k, oro }));
  }
  function seccionLogros() {
    const ms = CFG.miembros || [];
    const yo = S.perfil.nombre;
    const mios = yo ? logrosDe(yo) : [];
    const banda = logrosBanda();
    return `<h1 class="h-title" style="margin:6px 0 4px">Logros</h1>
      <div class="section-label"><span>De la banda</span><small>${banda.filter(l => l.ok).length}/${banda.length}</small></div>
      <p class="hint" style="margin-top:0">Se consiguen entre todos.</p>
      <div class="logros">${banda.map(l => `<div class="logro ${l.ok ? 'ok' : ''}"><span>${window.ARTE ? ARTE.medalla(l.k, l.ok, l.oro) : l.i}</span><b>${esc(l.t)}</b><small>${esc(l.d)}</small>
        ${l.ok ? '' : `<span class="bar lg-bar"><i style="width:${l.v / l.meta * 100}%"></i></span><small>${l.v}/${l.meta}</small>`}</div>`).join('')}</div>
      ${yo ? `<div class="section-label"><span>Los tuyos</span><small>${mios.filter(l => l.ok).length}/${mios.length}</small></div>
        <div class="logros">${mios.map(l => `<div class="logro ${l.ok ? 'ok' : ''}"><span>${window.ARTE ? ARTE.medalla(l.k, l.ok, l.oro) : l.i}</span><b>${esc(l.t)}</b><small>${esc(l.d)}</small></div>`).join('')}</div>` : ''}
      <div class="section-label"><span>Ranking de la banda</span></div>
      <div class="att-list">${ms.map(m => ({ m, l: logrosDe(m.nombre) })).sort((a, b) => b.l.filter(x => x.ok).length - a.l.filter(x => x.ok).length)
        .map(({ m, l }) => `<div class="att"><span class="att-p">${avatar(m.nombre)}<span><b>${esc(m.apodo || m.nombre)}</b><small class="mini-med">${l.filter(x => x.ok).map(x => window.ARTE ? ARTE.medalla(x.k, true, x.oro, true) : x.i).join(window.ARTE ? '' : ' ') || 'Ninguno aún'}</small></span></span><b>${l.filter(x => x.ok).length}</b></div>`).join('')}</div>`;
  }
  function comprobarLogrosNuevos() {
    // Solo con los datos completos de la hoja (no con la copia guardada ni los de ejemplo)
    if (!S.perfil.nombre || S.origen !== 'sheets' || quienBloqueado()) return;
    const todos = [...logrosDe(S.perfil.nombre), ...logrosBanda().map(l => ({ ...l, t: '🎸 ' + l.t }))];
    const ahora = todos.filter(l => l.ok).map(l => l.t);
    // Lista de logros ya enseñados a esta persona en este móvil: solo crece, nunca se borra,
    // así un logro que desaparece un momento (datos a medio cargar, racha…) no se repite.
    const k = 'logrosVistos:' + S.perfil.nombre;
    const vistos = store.get(k, null);
    if (!vistos) { store.set(k, ahora); return; }        // primera vez: no celebra lo que ya tenía
    // Al estrenar logros nuevos (v2: juegos, banda…) no se celebra de golpe lo que ya estaba conseguido
    if (store.get('logrosVer:' + S.perfil.nombre, 1) < 2) { store.set('logrosVer:' + S.perfil.nombre, 2); store.set(k, [...new Set([...vistos, ...ahora])]); return; }
    const nuevos = ahora.filter(t => !vistos.includes(t));
    if (!nuevos.length) return;
    store.set(k, [...vistos, ...nuevos]);
    setTimeout(() => { const l = todos.find(x => x.t === nuevos[0]); if (window.ARTE && l) ARTE.celebrar(l); else toast('🏅 ¡Logro conseguido: ' + nuevos[0] + '!'); }, 800);
  }

  /* ---------------- Edición del calendario (solo Samuel, firmado con su contraseña maestra) ---------------- */
  /* Lo que se apunta de un ensayo (asistencia, plan, material…) va por «fecha hora». Si luego se le cambia la hora o el día,
     estas mudanzas llevan lo ya apuntado a la fecha nueva, para no volver a preguntar a quien ya contestó. */
  const claveOp = (ev) => `${parseFecha(ev.fecha) || ''} ${parseHora(ev.inicio || ev.hora || ev.hora_inicio) || ''}`.trim();
  const minutosDe = (k) => { const m = String(k).match(/ (\d{1,2}):(\d{2})$/); return m ? +m[1] * 60 + +m[2] : null; };
  function mudarClave(k, t, tipo, vivas) {
    for (const m of S.mudanzas || []) {
      if (m.de !== k || (t > m.t && vivas.has(k))) continue;
      // La asistencia solo se conserva si es el mismo día y cambia 2 horas o menos; si no, hay que volver a preguntar
      if (tipo === 'asistencia' || tipo === 'viaje') {
        const a = minutosDe(m.de), b = minutosDe(m.a);
        if (m.de.slice(0, 10) !== m.a.slice(0, 10) || a === null || b === null || Math.abs(a - b) > 120) return k;
      }
      k = m.a;
    }
    return k;
  }
  const TIPOS_DE_ENSAYO = new Set(['asistencia', 'viaje', 'setlist', 'plan', 'objetivo', 'acta', 'entradas', 'tarea', 'prep', 'valora', 'voz', 'profe']);
  function aplicarEventosApp(ops, opsC = []) {
    S.mudanzas = [];
    if (!S.raw) return;
    const base = S.raw.eventos || [];
    if (!ops.length && !opsC.length && !S.eventosAppAplicados) return;
    const mapa = new Map();
    base.forEach(r => { const f = parseFecha(r.fecha); if (!f) return; const id = `h:${f} ${parseHora(r.inicio || r.hora || r.hora_inicio) || ''}`.trim(); mapa.set(id, { ...r, _id: id }); });
    ops.forEach(o => {
      if (o.op === 'del') { mapa.delete(o.id); return; }
      const prev = mapa.get(o.id) || {}, nuevo = { ...prev, ...o.ev, _id: o.id };
      if (mapa.has(o.id)) { const de = claveOp(prev), a = claveOp(nuevo); if (de && a && de !== a) S.mudanzas.push({ de, a, t: o.t || 0 }); }
      mapa.set(o.id, nuevo);
    });
    S.eventosAppAplicados = ops.length > 0 || opsC.length > 0;
    S.data = normalizar({ ...S.raw, eventos: [...mapa.values()], canciones: aplicarCancionesApp(S.raw.canciones || [], opsC) });
  }
  const ESTADOS_CANCION = [['', '— Sin etiqueta —'], ['Imprescindible', 'Imprescindible'], ['Nueva', 'Nueva'], ['Repasar', 'Repasar'], ['En pausa', 'En pausa']];
  /* ---------- Repertorio: carpetas con las canciones que nos sabemos ----------
     Solo Samuel las crea y las cambia (firmado). Se guardan como un cambio de canciones con
     «orden» vacío, para que los móviles con versiones anteriores lo acepten sin tocar el setlist
     y la cadena de firmas siga igual en todos. */
  const EMOJIS_CARPETA = ['📁', '🎸', '🔥', '🤘', '🎤', '💿', '⭐', '🌙', '🎉', '🍻', '💔', '🌊', '🏆', '🧪', '🎃', '🎄'];
  const COLORES_CARPETA = [['#1f4fff', 'Azul'], ['#00a8ff', 'Celeste'], ['#0f9d58', 'Verde'], ['#f29900', 'Naranja'], ['#d93025', 'Rojo'], ['#e91e8c', 'Rosa'], ['#8e24aa', 'Morado'], ['#5d4037', 'Marrón'], ['#455a64', 'Gris']];
  const MAX_CARPETA = 300;
  function limpiaCarpeta(f) {
    const txt = (v, n) => String(v ?? '').trim().slice(0, n);
    const col = COLORES_CARPETA.some(c => c[0] === f.color) ? f.color : '#1f4fff';
    return {
      nombre: txt(f.nombre, 40) || 'Carpeta', emoji: EMOJIS_CARPETA.includes(f.emoji) ? f.emoji : '📁', color: col, desc: txt(f.desc, 200),
      canciones: (Array.isArray(f.canciones) ? f.canciones : []).slice(0, MAX_CARPETA).map(c => ({ t: txt(c && c.t, 80), a: txt(c && c.a, 80), tono: txt(c && c.tono, 20), nota: txt(c && c.nota, 200) })).filter(c => c.t)
    };
  }
  function construirCarpetas(ops) {
    const m = new Map();
    (ops || []).forEach(o => {
      if (!String(o.id).startsWith('carpeta:') || !o.carpeta) return;
      const id = String(o.id).slice(8), cp = o.carpeta;
      if (cp.op === 'del') { m.delete(id); return; }
      if (cp.op === 'add' || cp.op === 'edit') {
        const prev = m.get(id);
        m.set(id, { ...limpiaCarpeta(cp.f || {}), id, t: prev ? prev.t : o.t || 0 });
      }
    });
    return [...m.values()].sort((a, b) => (a.t || 0) - (b.t || 0));
  }
  const carpeta = (id) => (S.carpetas || []).find(c => c.id === id);
  const enSetlist = (c) => S.data.canciones.find(x => x.id === slug(c.t) || norm(x.titulo) === norm(c.t));
  // «Título - Artista - Tono», una por línea (vale también « – », «|» o «/»)
  function leerLineasCanciones(txt) {
    return String(txt || '').split('\n').map(l => l.replace(/^\s*\d+[.)-]\s*/, '').trim()).filter(Boolean)
      .map(l => { const [t, a, tono] = l.split(/\s+[-–—|]\s+|\s*\|\s*/).map(x => x.trim()); return { t, a: a || '', tono: tono || '', nota: '' }; }).filter(c => c.t);
  }
  async function guardarCarpeta(op, id, f, msg) {
    if (S.guardando) return false;
    const datos = op === 'del' ? {} : limpiaCarpeta(f);
    const json = JSON.stringify(datos);
    if (json.length > 30000) { toast('La carpeta es demasiado grande: divídela en dos'); return false; }
    try {
      const fm = await firmaGestor();
      S.guardando = true;
      setSesion(S.perfil.nombre, fm.av, true);
      await enviarRespuesta({ tipo: 'cancionapp', ensayo: 'carpeta:' + id, respuesta: 'orden', detalle: JSON.stringify({ ids: [], carpeta: { op, f: datos }, ...fm }) });
      procesarRespuestas();
      toast(msg || (op === 'add' ? `Carpeta «${datos.nombre}» creada 📁` : op === 'del' ? 'Carpeta borrada' : 'Carpeta guardada'));
      S.guardando = false; renderPanel(true); render();
      return true;
    } catch (e) { if (e && e.message !== 'cancelado') toast('No se pudo guardar: ' + (e.message || e)); }
    S.guardando = false; renderPanel(true); render();
    return false;
  }
  function vistaRepertorio() {
    const cs = S.carpetas || [], total = cs.reduce((n, c) => n + c.canciones.length, 0), adm = puedeCan();
    let h = `<div class="section-label"><span>Lo que nos sabemos${total ? ` · ${total} ${total === 1 ? 'canción' : 'canciones'}` : ''}</span>${adm ? '<small><button class="lnk" data-carp="nueva">＋ Carpeta</button></small>' : ''}</div>`;
    if (!cs.length) return h + `<div class="carp-vacio"><span>📁</span><p>${adm ? 'Crea carpetas con las canciones que os sabéis: por estilo, para fiestas, para conciertos, las de calentar…' : 'Todavía no hay carpetas. Cuando Samuel las cree, aquí verás todas las canciones que os sabéis, ordenadas por carpetas.'}</p>${adm ? '<button class="btn" data-carp="nueva">＋ Crear la primera carpeta</button>' : ''}</div>`;
    if (total > 8) h += `<div class="buscador"><input class="inp" id="buscar-rep" type="search" inputmode="search" autocomplete="off" placeholder="Buscar en todas las carpetas…" aria-label="Buscar en el repertorio" value="${esc(S.buscaRep || '')}"></div><div id="rep-res"></div>`;
    h += `<div class="carps">${cs.map(c => `<button class="carp" data-sec="carpeta:${esc(c.id)}" style="--cc:${c.color}"><span class="carp-tab"></span><span class="carp-e">${c.emoji}</span><b>${esc(c.nombre)}</b><small>${c.canciones.length} ${c.canciones.length === 1 ? 'canción' : 'canciones'}</small></button>`).join('')}</div>`;
    if (S.buscaRep) setTimeout(buscarRepertorio, 0);
    return h;
  }
  function seccionRepertorio() { return `<h1 class="h-title" style="margin:6px 0 12px">Repertorio</h1>${vistaRepertorio()}`; }
  function filaCancionCarpeta(c, i, f, adm) {
    const sl = enSetlist(c);
    const yt = 'https://www.youtube.com/results?search_query=' + encodeURIComponent(`${c.t} ${c.a}`.trim());
    const info = `<span class="cpc-n">${i + 1}</span><span class="rt"><b>${esc(c.t)}</b><small>${esc(c.a || '')}${c.tono ? `${c.a ? ' · ' : ''}Tono ${esc(c.tono)}` : ''}${sl ? `${c.a || c.tono ? ' · ' : ''}<span class="cpc-sl">en el setlist</span>` : ''}</small>${c.nota ? `<small class="cpc-nota">${esc(c.nota)}</small>` : ''}</span>`;
    return `<li class="cpc" data-busca="${esc(norm(c.t + ' ' + c.a))}">
      ${sl ? `<button class="cpc-main" data-song="${esc(sl.id)}">${info}</button>` : `<div class="cpc-main">${info}</div>`}
      ${!sl ? `<button class="icon-btn" data-url="${esc(yt)}" aria-label="Buscar ${esc(c.t)} en YouTube">▶</button>` : ''}
      ${adm ? `<button class="icon-btn" data-cpcan="${esc(f.id)}|${i}" aria-label="Cambiar ${esc(c.t)}">✎</button>` : ''}</li>`;
  }
  function seccionCarpeta(id) {
    const f = carpeta(id);
    if (!f) return '<p class="empty-state">Esta carpeta ya no existe.</p>';
    const adm = puedeCan();
    return `<div class="carp-top" style="--cc:${f.color}"><span class="carp-e">${f.emoji}</span><div><h1 class="h-title" style="margin:0">${esc(f.nombre)}</h1><small>${f.canciones.length} ${f.canciones.length === 1 ? 'canción' : 'canciones'}</small></div></div>
      ${f.desc ? `<p class="hint">${esc(f.desc)}</p>` : ''}
      ${adm ? `<div class="btns2" style="margin:8px 0 12px"><button class="btn" data-carpadd="${esc(f.id)}">＋ Añadir canciones</button><button class="btn sec" data-carp="${esc(f.id)}">✎ Editar carpeta</button></div>` : ''}
      ${f.canciones.length > 8 ? `<div class="buscador"><input class="inp" id="buscar-carp" type="search" inputmode="search" autocomplete="off" placeholder="Buscar en esta carpeta…" aria-label="Buscar en la carpeta"></div>` : ''}
      ${f.canciones.length ? `<ul class="cpcs">${f.canciones.map((c, i) => filaCancionCarpeta(c, i, f, adm)).join('')}</ul><p class="empty-state" id="carp-vacio" hidden>Ninguna canción coincide.</p>
        <button class="btn sec" data-carpcopiar="${esc(f.id)}" style="margin-top:12px">📋 Copiar la lista</button>`
        : `<p class="empty-state">Carpeta vacía.${adm ? ' Pulsa «Añadir canciones».' : ''}</p>`}
      <p class="hint">Las que también están en el setlist se abren con todo (tutoriales, letra, «Me la sé»). Las demás tienen ▶ para buscarlas en YouTube.</p>`;
  }
  function buscarRepertorio() {
    const q = norm(S.buscaRep || '').trim(), box = document.getElementById('rep-res'); if (!box) return;
    if (!q) { box.innerHTML = ''; return; }
    const res = [];
    (S.carpetas || []).forEach(f => f.canciones.forEach((c, i) => { if (norm(c.t + ' ' + c.a).includes(q)) res.push([f, c, i]); }));
    box.innerHTML = res.length ? `<ul class="cpcs" style="margin-bottom:14px">${res.slice(0, 40).map(([f, c, i]) => filaCancionCarpeta(c, i, f, false).replace('<span class="rt">', `<span class="rt"><em class="cpc-f">${f.emoji} ${esc(f.nombre)}</em>`)).join('')}</ul>` : '<p class="empty-state">Ninguna canción coincide.</p>';
  }
  document.addEventListener('input', (e) => {
    if (e.target.id === 'buscar-rep') { S.buscaRep = e.target.value; buscarRepertorio(); }
    if (e.target.id === 'buscar-carp') {
      const q = norm(e.target.value).trim(); let n = 0;
      document.querySelectorAll('#panel .cpcs .cpc').forEach(li => { const ok = !q || li.dataset.busca.includes(q); li.hidden = !ok; if (ok) n++; });
      const v = document.getElementById('carp-vacio'); if (v) v.hidden = n > 0;
    }
  });
  function editorCarpeta(id) {
    if (!puedeCan()) return toast('Solo ' + ADMIN() + ' y los coordinadores pueden cambiar las carpetas');
    const f = id === 'nueva' ? null : carpeta(id);
    formModal(f ? 'Editar carpeta' : 'Nueva carpeta', [
      { k: 'nombre', label: 'Nombre', req: true, ph: 'Ej.: Rock en español, Para fiestas…', max: 40 },
      { k: 'emoji', label: 'Icono', type: 'select', opts: EMOJIS_CARPETA },
      { k: 'color', label: 'Color', type: 'select', opts: COLORES_CARPETA },
      { k: 'desc', label: 'Descripción (opcional)', type: 'textarea', ph: 'Para qué es esta carpeta' },
      ...(f ? [] : [{ k: 'lista', label: 'Canciones (opcional, una por línea: Título - Artista - Tono)', type: 'textarea', ph: 'Sin documentos - Los Rodríguez\nLa flaca - Jarabe de Palo - Am' }])
    ], f || { emoji: '📁', color: '#1f4fff' }, async (v) => {
      if (f) await guardarCarpeta('edit', f.id, { ...f, nombre: v.nombre, emoji: v.emoji, color: v.color, desc: v.desc });
      else {
        const nid = slug(v.nombre).slice(0, 24) + '-' + Date.now().toString(36).slice(-4);
        if (await guardarCarpeta('add', nid, { nombre: v.nombre, emoji: v.emoji, color: v.color, desc: v.desc, canciones: leerLineasCanciones(v.lista) })) abrirDetalle('seccion', 'carpeta:' + nid);
      }
    }, f ? () => { if (confirm(`¿Borrar la carpeta «${f.nombre}» y su lista de ${f.canciones.length} canciones? Las canciones del setlist no se tocan.`)) { if (S.detalle && S.detalle.id === 'carpeta:' + f.id) cerrarDetalle(); guardarCarpeta('del', f.id, {}); } } : null);
  }
  function anadirACarpeta(id) {
    const f = carpeta(id); if (!f || !puedeCan()) return;
    const ya = new Set(f.canciones.map(c => norm(c.t)));
    const del = S.data.canciones.filter(c => !ya.has(norm(c.titulo)));
    const m = document.getElementById('modal');
    m.innerHTML = `<div class="modal-in">
      <div class="eq-head"><b style="text-transform:none;font-size:22px">Añadir a ${esc(f.emoji + ' ' + f.nombre)}</b><button class="mini" data-act="cerrar-modal">✕</button></div>
      <form id="carp-form" style="display:grid;gap:10px">
        <label class="lab">Escríbelas, una por línea: Título - Artista - Tono<textarea class="inp" rows="5" id="carp-lineas" placeholder="Sin documentos - Los Rodríguez&#10;Rebelde - Lori Meyers - Em">${esc(S.prefillCarp || '')}</textarea></label>
        ${del.length ? `<div class="lab">O márcalas del setlist<div class="checks">${del.map(c => `<label class="chk"><input type="checkbox" value="${esc(c.id)}"><span>${esc(c.titulo)}${c.artista ? ' · ' + esc(c.artista) : ''}</span></label>`).join('')}</div></div>` : ''}
        <button class="btn" type="submit">Añadir</button></form></div>`;
    S.prefillCarp = '';
    m.classList.add('open');
    m.querySelector('#carp-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const nuevas = leerLineasCanciones(m.querySelector('#carp-lineas').value);
      m.querySelectorAll('.checks input:checked').forEach(i => { const c = cancion(i.value); if (c) nuevas.push({ t: c.titulo, a: c.artista || '', tono: c.tono || '', nota: '' }); });
      const fuera = nuevas.filter(c => !ya.has(norm(c.t)) && (ya.add(norm(c.t)) || true));
      if (!fuera.length) return toast(nuevas.length ? 'Esas ya estaban en la carpeta' : 'Escribe o marca alguna canción');
      if (f.canciones.length + fuera.length > MAX_CARPETA) return toast(`Caben ${MAX_CARPETA} canciones por carpeta`);
      m.classList.remove('open');
      await guardarCarpeta('edit', f.id, { ...f, canciones: [...f.canciones, ...fuera] }, fuera.length === 1 ? `«${fuera[0].t}» añadida` : `${fuera.length} canciones añadidas`);
    });
  }
  function editorCancionCarpeta(fid, idx) {
    const f = carpeta(fid), c = f && f.canciones[idx]; if (!c || !puedeCan()) return;
    const otras = (S.carpetas || []).filter(x => x.id !== fid);
    formModal('Canción de la carpeta', [
      { k: 't', label: 'Título', req: true, max: 80 },
      { k: 'a', label: 'Grupo o artista', max: 80 },
      { k: 'tono', label: 'Tono', ph: 'Ej.: Am, Original, -1…', max: 20 },
      { k: 'nota', label: 'Nota (opcional)', ph: 'Ej.: la cantamos más lenta, solo para fiestas…', max: 200 },
      { k: 'pos', label: 'Posición en la lista', type: 'number', ph: String(idx + 1) },
      ...(otras.length ? [{ k: 'mover', label: 'Carpeta', type: 'select', opts: [['', f.emoji + ' ' + f.nombre + ' (esta)'], ...otras.map(o => [o.id, o.emoji + ' ' + o.nombre])] }] : [])
    ], { ...c, pos: idx + 1 }, async (v) => {
      const nueva = { t: v.t, a: v.a, tono: v.tono, nota: v.nota };
      const lista = f.canciones.slice(); lista.splice(idx, 1);
      if (v.mover) {
        const dest = carpeta(v.mover);
        if (dest.canciones.some(x => norm(x.t) === norm(nueva.t))) return toast('Ya está en «' + dest.nombre + '»');
        if (await guardarCarpeta('edit', dest.id, { ...dest, canciones: [...dest.canciones, nueva] }, 'Pasada a ' + dest.nombre))
          await guardarCarpeta('edit', f.id, { ...f, canciones: lista }, `«${nueva.t}» movida a ${dest.emoji} ${dest.nombre}`);
        return;
      }
      const p = Math.min(Math.max(1, parseInt(v.pos, 10) || idx + 1), lista.length + 1) - 1;
      lista.splice(p, 0, nueva);
      await guardarCarpeta('edit', f.id, { ...f, canciones: lista }, 'Canción guardada');
    }, () => { const lista = f.canciones.slice(); lista.splice(idx, 1); guardarCarpeta('edit', f.id, { ...f, canciones: lista }, `«${c.t}» quitada de la carpeta`); });
  }

  /* ---------- Recomendaciones (estilo foro): listas de canciones para tocar o escuchar ---------- */
  const CLASES_REC = { tocar: ['🎸', 'Para tocar'], escuchar: ['🎧', 'Para escuchar'] };
  const hace = (t) => { const m = Math.round((Date.now() - t) / 60000); return m < 1 ? 'ahora' : m < 60 ? `hace ${m} min` : m < 1440 ? `hace ${Math.round(m / 60)} h` : m < 10080 ? `hace ${Math.round(m / 1440)} d` : new Date(t).toLocaleDateString('es-ES', { day: 'numeric', month: 'short' }); };
  const respuestasDe = (id) => (S.comentarios || []).filter(x => x.sobre === 'rec:' + id);
  const enRepertorio = (t) => (S.carpetas || []).find(f => f.canciones.some(c => norm(c.t) === norm(t)));
  function leerLineasRec(txt) {
    return String(txt || '').split('\n').map(l => l.replace(/^\s*\d+[.)-]\s*/, '').trim()).filter(Boolean).map(l => {
      const link = (l.match(/https?:\/\/\S+/) || [''])[0];
      const [t, a] = l.replace(link, '').split(/\s+[-–—|]\s+|\s*\|\s*/).map(x => x.trim()).filter(Boolean);
      return { t: t || '', a: a || '', link: safeUrl(link) };
    }).filter(c => c.t).slice(0, 60);
  }
  function seccionRecs() {
    const filtro = S.recFiltro || 'todas', orden = S.recOrden || 'nuevas';
    let lista = (S.recs || []).filter(x => filtro === 'todas' || x.clase === filtro);
    const votos = (x) => ((S.recVotos || {})[x.id] || []).length;
    const ultimo = (x) => Math.max(x.t, x.tEd || 0, ...respuestasDe(x.id).map(c => c.t));
    lista = lista.slice().sort(orden === 'gustan' ? (a, b) => votos(b) - votos(a) || b.t - a.t : (a, b) => ultimo(b) - ultimo(a));
    const visto = store.get('recVisto:' + (S.perfil.nombre || ''), 0);
    setTimeout(() => store.set('recVisto:' + (S.perfil.nombre || ''), Date.now()), 1500);
    const yo = S.perfil.nombre;
    return `<h1 class="h-title" style="margin:6px 0 4px">Recomendaciones</h1>
      <p class="hint" style="margin-top:0">Listas de canciones que recomendáis: para tocar en la banda o solo para escuchar. Comentad, dadle ❤️ a las que os molen y de ahí salen las próximas.</p>
      ${yo && respuestasOK() ? '<button class="btn" data-recnueva="1" style="margin:4px 0 12px">＋ Nueva recomendación</button>' : ''}
      <div class="chips-f rec-fil">${[["todas", "Todas"], ['tocar', '🎸 Para tocar'], ['escuchar', '🎧 Para escuchar']].map(([k, l]) => `<button class="chip-f ${filtro === k ? 'on' : ''}" data-recfil="${k}">${l}</button>`).join('')}
        <button class="chip-f" data-record="${orden === 'gustan' ? 'nuevas' : 'gustan'}">${orden === 'gustan' ? '❤️ Más gustadas' : '🕓 Recientes'} ⇅</button></div>
      ${lista.length ? `<div class="recs">${lista.map(x => {
        const nv = votos(x), nr = respuestasDe(x.id).length, nueva = yo && x.autor !== yo && ultimo(x) > visto, [ce, cl] = CLASES_REC[x.clase];
        return `<button class="rec" data-sec="rec:${esc(x.id)}" style="--mc:${colorMiembro(x.autor)}">
          <div class="rec-h">${avatar(x.autor, 30)}<span><b>${esc(apodoDe(x.autor))}</b><small>${esc(hace(x.t))}</small></span><span class="rec-c ${x.clase}">${ce} ${cl}</span>${nueva ? '<i class="rec-nuevo">Nuevo</i>' : ''}</div>
          <div class="rec-t">${esc(x.titulo)}</div>
          <div class="rec-l">${x.canciones.slice(0, 3).map(c => `<span>♪ ${esc(c.t)}${c.a ? ' · ' + esc(c.a) : ''}</span>`).join('')}${x.canciones.length > 3 ? `<span class="rec-mas">y ${x.canciones.length - 3} más</span>` : ''}</div>
          <div class="rec-pie"><span>🎵 ${x.canciones.length}</span><span>❤️ ${nv}</span><span>💬 ${nr}</span></div></button>`; }).join('')}</div>`
        : `<div class="carp-vacio"><span>⭐</span><p>${filtro === 'todas' ? 'Todavía nadie ha recomendado nada. ¡Abre el primer hilo con tus canciones favoritas!' : 'No hay recomendaciones de este tipo.'}</p></div>`}`;
  }
  function seccionRec(id) {
    const x = (S.recs || []).find(y => y.id === id);
    if (!x) return '<p class="empty-state">Esta recomendación ya no existe.</p>';
    const yo = S.perfil.nombre, votos = (S.recVotos || {})[x.id] || [], mio = votos.includes(yo), [ce, cl] = CLASES_REC[x.clase];
    const puede = puedeTocar(x), adm = puedeCan();
    return `<div class="rec-top" style="--mc:${colorMiembro(x.autor)}">
        <div class="rec-h">${avatar(x.autor, 38)}<span><b>${esc(apodoDe(x.autor))}</b><small>${esc(hace(x.t))}${x.tEd ? ' · editada' : ''}</small></span><span class="rec-c ${x.clase}">${ce} ${cl}</span></div>
        <h1 class="h-title" style="margin:10px 0 0;text-transform:none">${esc(x.titulo)}</h1>
        ${x.texto ? `<p class="rec-txt">${esc(x.texto)}</p>` : ''}</div>
      <ul class="cpcs">${x.canciones.map((c, i) => {
        const sl = enSetlist(c), rp = enRepertorio(c.t);
        const url = c.link || 'https://www.youtube.com/results?search_query=' + encodeURIComponent(`${c.t} ${c.a}`.trim());
        return `<li class="cpc"><div class="cpc-main"><span class="cpc-n">${i + 1}</span><span class="rt"><b>${esc(c.t)}</b><small>${esc(c.a || '')}${sl ? `${c.a ? ' · ' : ''}<span class="cpc-sl">en el setlist</span>` : rp ? `${c.a ? ' · ' : ''}<span class="cpc-sl">${rp.emoji} ya nos la sabemos</span>` : ''}</small></span></div>
          <button class="icon-btn" data-url="${esc(url)}" aria-label="Escuchar ${esc(c.t)}">▶</button></li>`; }).join('')}</ul>
      <div class="btns2" style="margin:12px 0 4px">
        <button class="btn ${mio ? '' : 'sec'}" data-recvoto="${esc(x.id)}" ${!yo || !respuestasOK() ? 'disabled' : ''}>${mio ? '❤️ Te gusta' : '🤍 Me gusta'}${votos.length ? ' · ' + votos.length : ''}</button>
        <button class="btn sec" data-reccopiar="${esc(x.id)}">📋 Copiar lista</button></div>
      ${votos.length ? `<p class="hint" style="margin:4px 0 0">Le gusta a ${esc(votos.map(apodoDe).join(', '))}</p>` : ''}
      ${adm && x.canciones.length ? `<button class="btn sec" data-recrep="${esc(x.id)}" style="margin-top:8px;width:100%">📁 Pasar canciones al repertorio</button>` : ''}
      ${puede ? `<div class="btns2" style="margin-top:8px"><button class="btn sec" data-recedit="${esc(x.id)}">✎ Editar</button><button class="btn sec danger" data-recdel="${esc(x.id)}">Borrar</button></div>` : ''}
      ${bloqueComentarios('rec:' + x.id).replace('<span>Comentarios</span>', '<span>Respuestas</span>').replace('Nadie ha comentado todavía.', 'Nadie ha respondido todavía. ¿Qué te parece la lista? ¿Añadirías alguna?').replace('Escribe un comentario para la banda…', 'Responde o recomienda otra canción…')}`;
  }
  function editorRec(id) {
    const x = id === 'nueva' ? null : (S.recs || []).find(y => y.id === id);
    if (x && !puedeTocar(x)) return toast('Solo puede cambiarla quien la escribió o ' + ADMIN());
    if (!S.perfil.nombre || !respuestasOK()) return toast('Primero elige quién eres en «Yo»');
    formModal(x ? 'Editar recomendación' : 'Nueva recomendación', [
      { k: 'clase', label: 'Es para…', type: 'select', opts: [['tocar', '🎸 Tocar en la banda'], ['escuchar', '🎧 Escuchar']] },
      { k: 'titulo', label: 'Título', req: true, ph: 'Ej.: Temazos para el próximo bolo, Lo que escucho esta semana…', max: 80 },
      { k: 'texto', label: 'Por qué las recomiendas (opcional)', type: 'textarea', ph: 'Cuéntale a la banda qué tienen de bueno' },
      { k: 'lista', label: 'Canciones, una por línea: Título - Artista (puedes pegar un enlace)', type: 'textarea', ph: 'Mr. Brightside - The Killers\nLa Grange - ZZ Top https://youtu.be/…' }
    ], x ? { ...x, lista: x.canciones.map(c => [c.t, c.a].filter(Boolean).join(' - ') + (c.link ? ' ' + c.link : '')).join('\n') } : { clase: S.recFiltro === 'escuchar' ? 'escuchar' : 'tocar' }, (v) => {
      const canciones = leerLineasRec(v.lista);
      if (!canciones.length) return toast('Pon al menos una canción');
      const datos = { clase: v.clase, titulo: v.titulo.slice(0, 80), texto: v.texto.slice(0, 2000), canciones };
      if (JSON.stringify(datos).length > 20000) return toast('Lista demasiado larga');
      const nid = x ? x.id : 'r:' + nuevoId();
      enviarCol('rec', nid, x ? 'edit' : 'add', datos, x ? 'Recomendación guardada' : 'Recomendación publicada ⭐').then(() => { if (!x) abrirDetalle('seccion', 'rec:' + nid); });
    });
  }
  function recARepertorio(id) {
    const x = (S.recs || []).find(y => y.id === id); if (!x) return;
    const lineas = x.canciones.filter(c => !enRepertorio(c.t)).map(c => [c.t, c.a].filter(Boolean).join(' - ')).join('\n');
    if (!lineas) return toast('Ya están todas en el repertorio');
    const cs = S.carpetas || [];
    if (!cs.length) { editorCarpeta('nueva'); setTimeout(() => { const t = document.querySelector('#gen-form [data-k="lista"]'); if (t) t.value = lineas; const n = document.querySelector('#gen-form [data-k="nombre"]'); if (n) n.value = x.titulo.slice(0, 40); }, 30); return; }
    S.prefillCarp = lineas;
    if (cs.length === 1) { anadirACarpeta(cs[0].id); return; }
    elegirCarpeta();
  }

  // Enlace para crear este ensayo en Google Calendar (en Android abre la app de Calendar ya rellena)
  function urlGoogleEvento(e) {
    const f = e.fecha.replace(/-/g, ''), h = (x) => x.replace(':', '') + '00';
    let fechas;
    if (e.inicio) {
      let fin = e.fin;
      if (!fin || fin <= e.inicio) { const d = toDate(e.fecha, e.inicio); d.setHours(d.getHours() + (e.tipo === 'concierto' ? 3 : 2)); fin = `${pad(d.getHours())}:${pad(d.getMinutes())}`; }
      fechas = `${f}T${h(e.inicio)}/${f}T${h(fin)}`;
    } else { const d = toDate(e.fecha); d.setDate(d.getDate() + 1); fechas = `${f}/${isoDay(d).replace(/-/g, '')}`; }
    const titulo = e.tipo === 'concierto' ? `🎤 Concierto${e.lugar ? ': ' + e.lugar : ''} · Resakon` : `🎸 ${e.tipoLabel || 'Ensayo'} · Resakon`;
    const canc = (e.canciones || []).map(id => (cancion(id) || {}).titulo).filter(Boolean);
    const det = [canc.length ? 'Canciones: ' + canc.join(', ') : '', e.notas || ''].filter(Boolean).join('\n\n');
    return 'https://calendar.google.com/calendar/render?action=TEMPLATE&text=' + encodeURIComponent(titulo) + '&dates=' + fechas + '&ctz=Europe%2FMadrid' + (e.lugar ? '&location=' + encodeURIComponent(e.lugar) : '') + (det ? '&details=' + encodeURIComponent(det) : '');
  }
  /* ---------- Widget de Android «Próximo ensayo»: la app le deja los próximos ensayos ---------- */
  let widgetUltimo = '';
  function actualizarWidget() {
    actualizarCalNativo();
    if (!isNative || !S.perfil.nombre) return;
    const P = plugin('Preferences'); if (!P) return;
    try {
      const hoy = isoDay(new Date()), yo = S.perfil.nombre;
      const eventos = (S.data.eventos || []).filter(e => e.fecha >= hoy).slice(0, 6).map(e => {
        const a = (S.asis || {})[claveEv(e)] || {};
        return { fecha: e.fecha, inicio: e.inicio || '', fin: e.fin || '', lugar: e.lugar || '', concierto: e.tipo === 'concierto', van: Object.values(a).filter(r => r.respuesta === 'si' || r.respuesta === 'tarde').length, mia: (a[yo] || {}).respuesta || '' };
      });
      const ce = proximoConcierto(); let conc = null;
      if (ce && diasHasta(ce) <= 120) { const p = prepConcierto(ce); conc = { fecha: ce.fecha, inicio: ce.inicio || '', lugar: ce.lugar || '', prep: p.pct, flojas: p.can.flojas.length }; }
      const v = JSON.stringify({ yo, eventos, conc });
      if (v === widgetUltimo) return;
      widgetUltimo = v;
      P.set({ key: 'widget', value: v }).catch(() => {});
    } catch { /* el widget es opcional */ }
  }
  /* ---------- Cuenta atrás al próximo concierto: canciones flojas, material y transporte ---------- */
  const MATERIAL_CONCIERTO = ['Instrumentos con su funda', 'Pedales y fuentes de alimentación', 'Cables de repuesto (jack y XLR)', 'Cuerdas, púas y baquetas de repuesto', 'Afinadores', 'Regleta y alargador', 'Setlist impreso para el escenario', 'Agua y toallas'];
  function proximoConcierto() {
    const hoy = isoDay(new Date());
    return (S.data.eventos || []).filter(e => e.tipo === 'concierto' && e.fecha >= hoy).sort((a, b) => (a.fecha + a.inicio).localeCompare(b.fecha + b.inicio))[0] || null;
  }
  function diasHasta(e) { const h = new Date(); h.setHours(0, 0, 0, 0); const d = toDate(e.fecha); d.setHours(0, 0, 0, 0); return Math.round((d - h) / DIA); }
  // Quién se espera que vaya: todos menos los que han dicho «No puedo»
  function vanAl(e) { const a = (S.asis || {})[claveEv(e)] || {}; return (CFG.miembros || []).filter(m => (a[m.nombre] || {}).respuesta !== 'no').map(m => m.nombre); }
  function materialDe(e) {
    const items = {}; let n = 0;
    MATERIAL_CONCIERTO.forEach(t => { items[slug(t)] = { k: slug(t), t, listo: false, quien: '', n: n++ }; });
    for (const r of (S.prepFilas || {})[claveEv(e)] || []) {
      const d = leerJSON(r.detalle) || {}; const k = String(d.k || ''); if (!k) continue;
      if (r.respuesta === 'add') { if (!items[k] || items[k].borrado) items[k] = { k, t: String(d.t || '').trim().slice(0, 60), listo: false, quien: '', n: n++ }; continue; }
      const it = items[k]; if (!it) continue;
      if (r.respuesta === 'del') it.borrado = true;
      else if (r.respuesta === 'listo') it.listo = true;
      else if (r.respuesta === 'pendiente') it.listo = false;
      else if (r.respuesta === 'llevo') it.quien = r.nombre;
      else if (r.respuesta === 'suelto' && it.quien === r.nombre) it.quien = '';
    }
    return Object.values(items).filter(i => !i.borrado && i.t).sort((a, b) => a.n - b.n);
  }
  function viajeDe(e) {
    const v = (S.viaje || {})[claveEv(e)] || {}, van = vanAl(e), modo = {};
    van.forEach(n => { const r = v[n]; if (!r) return; const d = leerJSON(r.detalle) || {}; modo[n] = { modo: r.respuesta, plazas: Math.max(1, Math.min(8, parseInt(d.plazas, 10) || 3)), con: String(d.con || '') }; });
    const coches = van.filter(n => (modo[n] || {}).modo === 'coche').map(n => ({ n, plazas: modo[n].plazas, pas: van.filter(p => (modo[p] || {}).modo === 'con' && modo[p].con === n) }));
    const ok = (n) => { const m = modo[n]; return !!m && (m.modo === 'coche' || m.modo === 'solo' || (m.modo === 'con' && coches.some(c => c.n === m.con))); };
    const sinPlan = van.filter(n => !ok(n));
    return { van, modo, coches, ok: van.length - sinPlan.length, total: van.length, sinPlan, necesitan: sinPlan.filter(n => modo[n]) };
  }
  function cancionesConcierto(e) { const ids = e.canciones && e.canciones.length ? e.canciones : S.data.canciones.map(c => c.id); return ids.map(cancion).filter(Boolean); }
  function flojasDe(e) {
    const van = vanAl(e), n = van.length || 1;
    const info = cancionesConcierto(e).map(c => {
      const p = (S.progreso || {})[c.id] || {}, est = (x) => (p[x] || {}).respuesta;
      const sabe = van.filter(x => est(x) === 'sabe').length, proc = van.filter(x => est(x) === 'proceso').length;
      const cuesta = van.filter(x => est(x) === 'cuesta'), faltan = van.filter(x => est(x) !== 'sabe');
      return { c, nivel: (sabe + proc * 0.5) / n, faltan, cuesta, floja: cuesta.length > 0 || sabe < n / 2 };
    });
    return { info, flojas: info.filter(i => i.floja).sort((a, b) => a.nivel - b.nivel), pct: info.length ? info.reduce((s, i) => s + i.nivel, 0) / info.length : 1 };
  }
  function prepConcierto(e) {
    const can = flojasDe(e), mat = materialDe(e), via = viajeDe(e);
    const mHechos = mat.filter(i => i.listo).length;
    const pct = Math.round((can.pct + (mat.length ? mHechos / mat.length : 1) + (via.total ? via.ok / via.total : 1)) / 3 * 100);
    return { e, dias: diasHasta(e), can, mat, mHechos, via, pct };
  }
  const nFlojas = (n) => `${n} canci${n === 1 ? 'ón floja' : 'ones flojas'}`;
  function tarjetaConcierto() {
    const e = proximoConcierto(); if (!e) return '';
    const p = prepConcierto(e); if (p.dias > 120) return '';
    const d = toDate(e.fecha, e.inicio);
    const falta = [p.can.flojas.length ? '🎵 ' + nFlojas(p.can.flojas.length) : '🎵 ✓', `🎒 ${p.mHechos}/${p.mat.length}`, `🚗 ${p.via.ok}/${p.via.total}`];
    return `<button class="conc-cd ${p.dias <= 7 ? 'cerca' : ''}" data-sec="conc">
      <span class="cd-num">${p.dias === 0 ? '<b class="hoy">¡HOY!</b>' : `<b>${p.dias}</b><small>${p.dias === 1 ? 'día' : 'días'}</small>`}</span>
      <span class="cd-info"><span class="cd-k">🎤 Cuenta atrás · ${esc(e.lugar || 'Concierto')}</span>
        <span class="cd-t">${esc(cap1(fmt(d, { weekday: 'long', day: 'numeric', month: 'long' })))}${e.inicio ? ' · ' + esc(e.inicio) : ''}</span>
        <span class="cd-bar"><i style="width:${p.pct}%"></i></span>
        <small>${p.pct}% preparado · ${falta.join(' · ')}</small></span><span class="chev">›</span></button>`;
  }
  function anilloPrep(pct) {
    const r = 42, l = 2 * Math.PI * r;
    return `<svg viewBox="0 0 100 100" class="prep-ring" aria-hidden="true"><circle cx="50" cy="50" r="${r}" class="pr-f"/><circle cx="50" cy="50" r="${r}" class="pr-v" stroke-dasharray="${(l * pct / 100).toFixed(1)} ${l.toFixed(1)}"/><text x="50" y="49" text-anchor="middle">${pct}%</text><text x="50" y="64" text-anchor="middle" class="pr-s">listo</text></svg>`;
  }
  function seccionConcierto() {
    const e = proximoConcierto();
    if (!e) return `<h1 class="h-title" style="margin:6px 0 4px">Próximo concierto</h1><p class="empty-state">No hay ningún concierto en el calendario. Cuando Samuel añada uno, aquí saldrá la cuenta atrás y lo que falta por preparar.</p>${bloqueConciertosPasados()}`;
    const p = prepConcierto(e), yo = S.perfil.nombre, puede = respuestasOK() && !!yo;
    const d = toDate(e.fecha, e.inicio);
    const nombres = (l) => l.map(n => esc(apodoDe(n))).join(', ');
    const fl = p.can.flojas;
    const canciones = fl.length ? `<ul class="prep-list">${fl.slice(0, 15).map(i => `<li><button class="row" data-song="${esc(i.c.id)}"><div class="rt">${esc(i.c.titulo)}${i.faltan.includes(yo) ? ' <span class="chip warn">Te falta a ti</span>' : ''}<small>${i.cuesta.length ? '😬 Le cuesta a ' + nombres(i.cuesta) + ' · ' : ''}${!i.faltan.length ? '' : i.faltan.length === vanAl(e).length ? 'Nadie ha marcado «Me la sé» todavía' : 'Sin «Me la sé»: ' + nombres(i.faltan)}</small></div><span class="prep-pct">${Math.round(i.nivel * 100)}%</span></button></li>`).join('')}</ul>
        ${fl.length > 15 ? `<p class="hint">Y ${fl.length - 15} más.</p>` : ''}<p class="hint">Entra en cada canción y marca «Me la sé» cuando la tengas: la barra sube sola.</p>`
      : `<p class="hint">🎉 Todas las canciones del concierto las sabe al menos la mitad y a nadie le cuestan.</p>`;
    const material = `<div class="prep-mat">${p.mat.map(i => `<div class="pm ${i.listo ? 'ok' : ''}">
        <button class="pm-chk" ${puede ? `data-prep="${i.listo ? 'pendiente' : 'listo'}" data-pk="${esc(i.k)}"` : 'disabled'} aria-label="${i.listo ? 'Desmarcar' : 'Marcar como listo'}">${i.listo ? '✓' : ''}</button>
        <span class="pm-t">${esc(i.t)}<small>${i.quien ? 'Lo lleva ' + esc(apodoDe(i.quien)) : 'Nadie lo lleva todavía'}</small></span>
        ${puede ? `<button class="mini ${i.quien === yo ? '' : 'pri'}" data-prep="${i.quien === yo ? 'suelto' : 'llevo'}" data-pk="${esc(i.k)}">${i.quien === yo ? 'Soltar' : 'Lo llevo'}</button><button class="mini pm-x" data-prep="del" data-pk="${esc(i.k)}" aria-label="Quitar de la lista">✕</button>` : ''}</div>`).join('')}</div>
      ${puede ? `<div class="prep-add"><input id="prep-nuevo" class="inp" maxlength="60" placeholder="Añadir algo que hay que llevar"><button class="btn sec" data-act="prep-add">Añadir</button></div>` : ''}`;
    const v = p.via, mio = v.modo[yo] || {}, voy = v.van.includes(yo);
    const libres = (c) => c.plazas - c.pas.length;
    const coches = v.coches.length ? v.coches.map(c => `<div class="coche"><b>🚗 Coche de ${esc(apodoDe(c.n))}</b><small>${libres(c) > 0 ? libres(c) + (libres(c) === 1 ? ' plaza libre' : ' plazas libres') : 'Lleno'}</small>
        <div class="mini-team">${c.pas.map(x => `<span class="chip">${esc(apodoDe(x))}</span>`).join('') || '<span class="chip">Sin pasajeros aún</span>'}</div>
        ${puede && voy && c.n !== yo && mio.con !== c.n && libres(c) > 0 && mio.modo !== 'coche' ? `<button class="mini pri" data-viaje="con" data-con="${esc(c.n)}">Voy con ${esc(apodoDe(c.n))}</button>` : ''}</div>`).join('')
      : '<p class="hint">Nadie ha dicho todavía que lleva coche.</p>';
    const misBotones = puede && voy ? `<div class="viaje-yo">
        <div class="rsvp"><button class="${mio.modo === 'coche' ? 'on ok' : ''}" data-viaje="coche">🚗 Llevo coche</button><button class="${mio.modo === 'necesito' || mio.modo === 'con' ? 'on warn' : ''}" data-viaje="necesito">🙋 Necesito que me lleven</button><button class="${mio.modo === 'solo' ? 'on ok' : ''}" data-viaje="solo">🚶 Voy por mi cuenta</button></div>
        <label class="lab viaje-plazas">Plazas libres en tu coche<select id="viaje-plazas" class="inp">${[1, 2, 3, 4, 5, 6].map(n => `<option ${(mio.plazas || 3) === n ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
        ${mio.modo === 'con' ? `<p class="hint">Vas en el coche de <b>${esc(apodoDe(mio.con))}</b>${v.coches.some(c => c.n === mio.con) ? '' : ' (ya no lleva coche: elige otro)'}.</p>` : ''}</div>` : '';
    return `<h1 class="h-title" style="margin:6px 0 4px">Próximo concierto</h1>
      <div class="conc-head">${anilloPrep(p.pct)}<div><div class="kicker">🎤 ${p.dias === 0 ? '¡Hoy tocamos!' : p.dias === 1 ? 'Mañana tocamos' : 'Faltan ' + p.dias + ' días'}</div>
        <div class="conc-lugar">${esc(e.lugar || 'Concierto')}</div>
        <small>${esc(cap1(fmt(d, { weekday: 'long', day: 'numeric', month: 'long' })))}${e.inicio ? ' · ' + esc(e.inicio) : ''}</small>
        <div class="conc-mini"><span>🎵 ${p.can.flojas.length ? nFlojas(p.can.flojas.length) : 'Canciones ✓'}</span><span>🎒 ${p.mHechos}/${p.mat.length}</span><span>🚗 ${v.ok}/${v.total}</span></div></div></div>
      <div class="btns2" style="margin:10px 0 4px"><button class="btn sec" data-ev="${esc(e.id)}">Ver el concierto</button><button class="btn sec" data-cerati="cuenta" data-evc="${esc(e.id)}">🦝 Cerati Jr. avisa</button></div>
      <div class="section-label"><span>🎵 Canciones flojas</span><small>${fl.length} de ${p.can.info.length}</small></div>${canciones}
      <div class="section-label"><span>🎒 Material</span><small>${p.mHechos}/${p.mat.length} listo</small></div>${material}
      <div class="section-label"><span>🚗 Transporte</span><small>${v.ok}/${v.total} con plan</small></div>
      ${misBotones}${coches}
      ${v.sinPlan.length ? `<p class="hint">Sin plan todavía: <b>${nombres(v.sinPlan)}</b>.</p>` : v.total ? '<p class="hint">✓ Todos saben cómo van a llegar.</p>' : ''}
      ${bloqueConciertosPasados()}`;
  }

  /* ---------- Cerati Jr. 🦝: el mapache de Resakon escribe el mensaje para el grupo de WhatsApp ---------- */
  const azar = (l) => l[Math.floor(Math.random() * l.length)];
  const urlWeb = () => urlCalendario().replace(/calendario\.ics$/, '');
  function mensajeCerati(e, modo) {
    const gig = e.tipo === 'concierto', d = toDate(e.fecha, e.inicio), n = diasHasta(e);
    const a = (S.asis || {})[claveEv(e)] || {}, ms = CFG.miembros || [];
    const de = (k) => ms.filter(m => (a[m.nombre] || {}).respuesta === k).map(m => apodoDe(m.nombre));
    const si = de('si'), tarde = de('tarde'), no = de('no'), nose = de('nose'), sin = ms.filter(m => !a[m.nombre]).map(m => apodoDe(m.nombre));
    const cuando = cap1(fmt(d, { weekday: 'long', day: 'numeric', month: 'long' }));
    const cuanto = n === 0 ? 'HOY' : n === 1 ? 'mañana' : `en ${n} días`;
    const hora = e.inicio ? e.inicio + (e.fin ? '–' + e.fin : '') : '';
    const que = gig ? 'concierto' : String(e.tipoLabel || 'ensayo').toLowerCase();
    const canc = (e.canciones || []).map(id => (cancion(id) || {}).titulo).filter(Boolean);
    const L = ['🦝 *Cerati Jr. al habla*', ''];
    if (modo === 'resumen') {
      L.push(textoResumen(e, resumenDe(e), true));
    } else if (modo === 'recordar') {
      if (!sin.length) L.push(azar(['Ya ha respondido todo el mundo 🎉 Hoy no me toca dar la lata.', '¡Todos han contestado! Me voy a celebrarlo con una galleta 🍪']));
      else {
        L.push(azar(['Toc, toc 🚪 Soy yo, vuestro mapache favorito.', 'Psst… 👀 Aquí vuestro mapache de confianza.', 'Perdonad que os moleste entre riff y riff 🎸']));
        L.push(`Todavía no sé si venís al *${que}* del ${cuando}${e.inicio ? ' a las ' + e.inicio : ''} (${cuanto}):`, '', ...sin.map(x => '👉 ' + x), '');
        L.push(azar(['Contestad en la app (✅ Voy · ⏱ Llego tarde · ❌ No puedo), que si no me pongo nervioso y me como los cables 🔌', 'Respondéis en la app en 2 segundos. El que no conteste carga con el ampli más pesado 💪', 'Un toque en la app y listo. Si no, voy a vuestra casa a revolver la basura 🗑️']));
      }
    } else if (modo === 'cuenta' && gig) {
      const p = prepConcierto(e);
      L.push(`🎤 Quedan *${n === 0 ? '¡0! ¡Es HOY!' : n + (n === 1 ? ' día' : ' días')}* para tocar en *${e.lugar || 'el concierto'}*`, `🗓️ ${cuando}${hora ? ' · ' + hora : ''}`, `📊 Vamos al *${p.pct}%* de preparación`, '');
      if (p.can.flojas.length) L.push('🎵 *Canciones a repasar*', ...p.can.flojas.slice(0, 6).map(i => `• ${i.c.titulo}${i.faltan.length && i.faltan.length <= 3 ? ' (' + i.faltan.map(apodoDe).join(', ') + ')' : ''}`), ...(p.can.flojas.length > 6 ? [`• …y ${p.can.flojas.length - 6} más`] : []), '');
      else L.push('🎵 Las canciones, controladas ✅', '');
      const pend = p.mat.filter(i => !i.listo);
      if (pend.length) L.push('🎒 *Material pendiente*', ...pend.slice(0, 8).map(i => `• ${i.t}${i.quien ? ' → ' + apodoDe(i.quien) : ' → ¿quién lo lleva?'}`), '');
      else L.push('🎒 Material listo ✅', '');
      const v = p.via;
      if (v.coches.length) L.push('🚗 *Coches*', ...v.coches.map(c => `• ${apodoDe(c.n)}${c.pas.length ? ' con ' + c.pas.map(apodoDe).join(', ') : ''} (${Math.max(0, c.plazas - c.pas.length)} libres)`));
      if (v.sinPlan.length) L.push(`🙋 Sin transporte todavía: ${v.sinPlan.map(apodoDe).join(', ')}`);
      L.push('', azar(['¡A darle caña, Resakon! 🤘', 'Yo ya estoy ensayando mi pose para la foto 📸', 'Recordad: afinar antes de subir. Lo digo por experiencia 🦝🎸']));
    } else {
      L.push(gig ? azar(['¡Ey, banda! Se acerca el bolo y yo ya me he peinado la cola 🤘', '¡Atención, Resakon! Sacad las púas de mi escondite: ¡tenemos concierto! 🎤'])
        : azar(['¡Ey, banda! Que no se os olvide el próximo ensayo 🎸', 'Buenas, humanos. Toca ensayar (yo vigilo los cables 🔌)', '¡Rock and roll, gente! Ensayo a la vista 🤘', 'He mirado el calendario entre galleta y galleta 🍪 y hay ensayo:']), '');
      L.push(`${gig ? '🎤' : '🎸'} *${gig ? 'Concierto' : cap1(que)}* · ${cuando} (${cuanto})`);
      if (hora) L.push('🕔 ' + hora);
      if (e.lugar) L.push('📍 ' + e.lugar);
      if (canc.length) L.push(`🎵 ${canc.length} canci${canc.length === 1 ? 'ón' : 'ones'}: ${canc.slice(0, 8).join(', ')}${canc.length > 8 ? '…' : ''}`);
      if (respuestasOK()) {
        L.push('');
        if (si.length) L.push(`✅ Van (${si.length}): ${si.join(', ')}`);
        if (tarde.length) L.push(`⏱ Llegan tarde: ${tarde.join(', ')}`);
        if (no.length) L.push(`❌ No pueden: ${no.join(', ')}`);
        if (nose.length) L.push(`🤔 Aún no lo saben: ${nose.join(', ')}`);
        if (sin.length) L.push(`⏳ Sin responder: ${sin.join(', ')}`);
        L.push('', sin.length ? azar(['Los que faltáis, responded en la app, que me pongo nervioso 🙃', 'Confirmad en la app, que yo ya he afinado mis bigotes 🤘']) : 'Ya ha respondido todo el mundo. ¡Así me gusta! 🦝✨');
      }
    }
    L.push('', '— Cerati Jr. 🦝, mapache oficial de Resakon', '📲 ' + urlWeb());
    return L.join('\n');
  }
  function abrirCerati(e, modo) {
    const m = document.getElementById('modal');
    const modos = finEvento(e) <= new Date() ? [['resumen', '📝 Resumen del ensayo']] : [['anuncio', '📣 Anunciar'], ['recordar', '⏳ Recordar a los que faltan'], ...(e.tipo === 'concierto' ? [['cuenta', '🎤 Cuenta atrás']] : [])];
    m.innerHTML = `<div class="modal-in cerati">
      <div class="eq-head"><span class="cer-who"><img src="img/cerati.png" alt="" class="cer-av"><span><b>Cerati Jr.</b><small>Mapache oficial de Resakon</small></span></span><button class="mini" data-act="cerrar-modal" aria-label="Cerrar">✕</button></div>
      <div class="cer-modos">${modos.map(([k, t]) => `<button class="chip-f ${k === modo ? 'on' : ''}" data-cerati="${k}" data-evc="${esc(e.id)}">${t}</button>`).join('')}</div>
      <textarea id="cer-txt" class="inp cer-txt" rows="12" aria-label="Mensaje">${esc(mensajeCerati(e, modo))}</textarea>
      <p class="hint" style="margin:6px 0 10px">Puedes cambiar el texto. Se abre WhatsApp para que elijas el grupo de la banda.</p>
      <div class="btns2"><button class="btn wa" data-act="cerati-wa">Enviar por WhatsApp</button><button class="btn sec" data-act="cerati-copiar">Copiar</button></div>
      <button class="lnk" data-cerati="${modo}" data-evc="${esc(e.id)}" style="margin-top:10px">🎲 Que lo diga de otra forma</button></div>`;
    m.classList.add('open');
  }

  /* ---------- Cerati Jr. 🦝 explica las novedades de cada versión (como Duo en Duolingo) ---------- */
  const APP_V = 74;
  const NOVEDADES = [
    { v: 74, fecha: '2026-12-25', titulo: 'Ya no pregunto lo mismo', items: [
      ['✅', 'Si cambia la hora de un ensayo, tu respuesta se conserva (solo te vuelvo a preguntar si cambia de día o más de 2 horas).', ''],
      ['🦝', 'Al contestar te digo que está guardado y si lo siguiente es otro ensayo. Y puedes decirme «Mañana me preguntas».', ''],
    ] },
    { v: 73, fecha: '2026-12-25', titulo: 'El tablón, desde la app', items: [
      ['📌', 'Los avisos del tablón se ponen, cambian, fijan y borran desde la app, y pueden quitarse solos el día que digas.', 'avisos'],
      ['🔑', 'Samuel puede darte también el permiso «Tablón» para que pongas avisos tú.', ''],
    ] },
    { v: 72, fecha: '2026-12-21', titulo: 'Revisión a fondo', items: [
      ['🔧', 'Tocar dos veces «Guardar» ya no crea cambios repetidos, y el widget sigue abriendo la app aunque cambie el icono.', ''],
      ['🔑', 'Si tienes permisos, el botón «＋» te enseña aparte lo que puedes gestionar.', ''],
    ] },
    { v: 71, fecha: '2026-12-21', titulo: 'Me disfrazo según la época', items: [
      ['🎄', 'El icono de la app cambia por temporadas: Navidad, Año nuevo, Reyes, Fallas, Pascua, Sant Joan, verano, Halloween y el aniversario de la banda.', ''],
      ['🦝', 'Puedes dejarlo en automático, ponerlo siempre normal o elegir tu disfraz favorito en Yo → Apariencia.', ''],
    ] },
    { v: 70, fecha: '2026-12-21', titulo: 'Fondos nuevos y permisos', items: [
      ['🎬', '15 fondos nuevos en Yo → Apariencia: cine clásico, fantasía épica y nuestro rock. Toca uno y listo (también se guarda en la web).', ''],
      ['🔑', 'Samuel puede dar a cada miembro el permiso que quiera: calendario, canciones y carpetas, o caja y cuotas. Cada uno firma con su contraseña.', ''],
    ] },
    { v: 69, fecha: '2026-12-21', titulo: 'Coordinadores y «No lo sé»', items: [
      ['🤔', 'Nuevo botón «No lo sé» en cada ensayo. Dos días antes te vuelvo a preguntar (con aviso y en la pantalla principal) para que digas si vas.', ''],
      ['⭐', 'Samuel puede nombrar coordinadores: pueden crear y cambiar ensayos, canciones y carpetas, firmando con su propia contraseña.', ''],
      ['↕', 'Cambiar el orden de las canciones ahora es mucho más cómodo: arrastra, usa flechas o pon el número, y se guarda todo de una vez.', ''],
      ['🔐', 'La contraseña para firmar cambios se recuerda 15 minutos en tu móvil, aunque cierres la app.', '']
    ] },
    { v: 68, fecha: '2026-12-21', titulo: 'Ya no se me olvida', items: [
      ['🧠', 'Tu tema, colores, letra y fondo se guardan también en la hoja de la banda: si entras desde otro móvil o en navegación privada, los recupero solos.', ''],
      ['💬', 'El contador del chat ya no se queda pegado: lo que lees (o escribes) cuenta como leído en todos tus dispositivos.', ''],
      ['🦝', 'Y yo ya no te repito las novedades cada vez que entras: me acuerdo de lo que ya te he contado.', '']
    ] },
    { v: 67, fecha: '2026-12-21', titulo: 'Más cómoda', items: [
      ['🗓️', 'Cada lunes te pregunto qué días te viene bien ensayar esa semana (mañana, tarde o noche). Samuel ve el mejor hueco y crea el ensayo con un toque.', 'semdisp'],
      ['👉', 'Dentro de una canción, desliza a la izquierda o a la derecha para pasar a la siguiente o a la anterior. También hay flechas arriba.', ''],
      ['📍', 'En cada canción, «¿Cómo la llevas?» está ahora arriba del todo, y hay atajos para saltar a la letra, el metrónomo, la práctica o el material.', ''],
      ['💬', 'El botón del chat se esconde al bajar por una lista y vuelve al subir, para que no tape nada.', '']
    ] },
    { v: 66, fecha: '2026-12-17', titulo: 'Un montón de cosas nuevas', items: [
      ['🔥', 'Rachas como en Duolingo: si llevas días practicando y hoy aún no, te lo recuerdo (y a las 20:30 te aviso de que tu racha está en peligro).', ''],
      ['🏆', 'Liga de la semana en «Práctica»: podio, campeón de la semana pasada y cuánto te falta para adelantar al de arriba.', 'practica'],
      ['🎙️', 'Notas de voz en cada canción y en cada ensayo: grabas el riff o la idea y la dejas para toda la banda.', ''],
      ['🧑‍🏫', 'Modo profe: si a alguien le cuesta una canción que tú te sabes, puedes ofrecerte a enseñársela (está dentro de cada canción).', ''],
      ['🗳️', 'Cuando se cierra una votación de fechas, anuncio el día ganador y Samuel lo convierte en ensayo con un toque.', 'fechas'],
      ['🎂', 'Felicito los cumpleaños (y el aniversario del primer ensayo) y te dejo el mensaje listo para WhatsApp.', ''],
      ['📸', 'Recuerdos de cada concierto: fotos, lo que se tocó y la nota que le pusisteis. Y en Wrapped, una imagen para Instagram.', 'wrapped'],
      ['🦝', 'Pegatinas mías para mandar al grupo y un tema nuevo de la app con mi estilo (Yo → Apariencia → «Cerati Jr.»).', 'pegatinas']
    ] },
    { v: 65, fecha: '2026-12-16', titulo: 'Lo que dice cada uno', items: [
      ['🗣️', 'En el resumen del ensayo ahora sale la opinión de cada uno: su carita, lo que le salió bien, lo que quiere repasar y su comentario. También va en el mensaje de WhatsApp.', '']
    ] },
    { v: 64, fecha: '2026-12-16', titulo: 'Resumen del ensayo', items: [
      ['📝', 'Al acabar cada ensayo te pregunto qué tal fue: una carita, qué salió bien y qué hay que repasar. Tardas 20 segundos.', ''],
      ['🦝', 'Con lo que digáis todos hago un resumen del ensayo (nota media, lo mejor, lo que hay que repasar y vuestros comentarios). Está dentro de cada ensayo: «Resumen de Cerati Jr.».', ''],
      ['📣', 'Ese resumen lo puedes mandar al grupo de WhatsApp con un botón.', ''],
      ['📋', 'Lo que marquéis para repasar sale primero en el plan del siguiente ensayo («¿Qué ensayamos hoy?»).', 'hoy']
    ] },
    { v: 63, fecha: '2026-12-16', titulo: '¡Hola! Soy Cerati Jr.', items: [
      ['🦝', 'Soy el mapache de Resakon. A partir de ahora te cuento yo lo nuevo de cada versión y te aviso de los ensayos. Prometo no ser muy pesado… bueno, un poco.', ''],
      ['🎤', 'Cuenta atrás al próximo concierto: en Canciones verás los días que faltan, el % preparado, las canciones flojas, el material y quién lleva coche.', 'conc'],
      ['📣', 'Yo escribo los mensajes para el grupo de WhatsApp: dentro de cada ensayo, «Cerati Jr. lo avisa por WhatsApp». Anuncio, recordatorio para los que no responden y cuenta atrás.', ''],
      ['📴', 'Sin cobertura también funciona: lo que apuntes se guarda en el móvil y lo envío yo en cuanto vuelva la conexión.', ''],
      ['📅', 'En Android puedes tener los ensayos directamente en el calendario del móvil: Yo → Avisos → «Ensayos en el calendario del móvil».', 'yo:avisos'],
      ['🧩', 'El widget de la pantalla de inicio ahora también dice cuánto falta para el concierto.', '']
    ] },
    { v: 61, fecha: '2026-12-16', titulo: 'Icono nuevo y widget', items: [
      ['🎨', 'Icono nuevo de la app (sí, soy yo).', ''],
      ['🧩', 'Widget «Próximo ensayo» para la pantalla de inicio de Android.', ''],
      ['📸', 'Los Instagram de la banda y de cada uno.', 'redes']
    ] },
    { v: 59, fecha: '2026-12-15', titulo: 'Calendario y plan de ensayo', items: [
      ['📲', 'Los ensayos en el calendario de tu móvil (suscripción).', 'suscribir'],
      ['📋', '«¿Qué ensayamos hoy?»: plan automático con las canciones que más hacen falta.', 'hoy'],
      ['✅', 'Responder Voy / No puedo desde el aviso de la víspera.', '']
    ] }
  ];
  const ceratiImg = (cls) => `<img src="img/cerati.png" alt="Cerati Jr." class="${cls || 'cer-av'}">`;
  function mostrarNovedades(forzar) {
    const vista = novVista();
    const nuevas = forzar ? NOVEDADES.slice(0, 1) : NOVEDADES.filter(n => n.v > vista && n.v <= APP_V).slice(0, 2);
    if (!nuevas.length) return false;
    const pasos = nuevas.flatMap(n => n.items.map(it => ({ n, it })));
    S.nov = { pasos, i: 0 };
    pintarNovedad();
    const yaApuntada = novVista() >= APP_V;
    store.set('novedadVista', APP_V);
    if (!yaApuntada) apuntarVisto({ nov: APP_V });
    return true;
  }
  function pintarNovedad() {
    const m = document.getElementById('modal'), N = S.nov; if (!N) return;
    const { n, it } = N.pasos[N.i], ult = N.i === N.pasos.length - 1;
    m.innerHTML = `<div class="modal-in nov">
      <div class="nov-top"><span class="nov-k">${N.i === 0 ? '¡Novedades!' : 'Novedades'} · ${esc(n.titulo)}</span><button class="mini" data-act="nov-cerrar" aria-label="Cerrar">✕</button></div>
      <div class="nov-escena">${ceratiImg('nov-cer')}<div class="nov-bocadillo"><span class="nov-e">${it[0]}</span><p>${esc(it[1])}</p></div></div>
      <div class="nov-puntos">${N.pasos.map((_, j) => `<i class="${j === N.i ? 'on' : j < N.i ? 'ya' : ''}"></i>`).join('')}</div>
      <div class="btns2">${it[2] ? `<button class="btn sec" data-act="nov-probar" data-nsec="${esc(it[2])}">Probarlo</button>` : N.i > 0 ? '<button class="btn sec" data-act="nov-atras">Atrás</button>' : '<span></span>'}
        <button class="btn" data-act="${ult ? 'nov-cerrar' : 'nov-sig'}">${ult ? '¡Entendido! 🤘' : 'Siguiente'}</button></div>
    </div>`;
    m.classList.add('open', 'nov-modal');
  }
  function cerrarNovedades() { const m = document.getElementById('modal'); m.classList.remove('open', 'nov-modal'); S.nov = null; }
  function seccionNovedades() {
    return `<h1 class="h-title" style="margin:6px 0 4px">Novedades</h1>
      <div class="nov-hist-head">${ceratiImg('cer-av')}<p>Aquí apunto todo lo nuevo de la app. Cada vez que haya una versión nueva te lo cuento al abrirla.</p></div>
      <button class="btn" data-act="nov-ver" style="margin:8px 0 6px">🦝 Que me lo cuente otra vez</button>
      ${NOVEDADES.map(n => `<div class="section-label"><span>${esc(n.titulo)}</span><small>${esc(fechaCorta(n.fecha))}</small></div>
        <ul class="nov-lista">${n.items.map(it => `<li><span>${it[0]}</span><span>${esc(it[1])}</span></li>`).join('')}</ul>`).join('')}`;
  }

  /* ---------- Cerati Jr. te pregunta si vas (en la pantalla principal) ---------- */
  function tarjetaCeratiAsis() {
    if (!respuestasOK() || !S.perfil.nombre || (S.cargando && S.origen !== 'sheets')) return '';   // sin los datos de hoy podría preguntar algo ya contestado
    const luego = store.get('asisLuego', {});
    const hoy = isoDay(new Date()), lim = new Date(); lim.setDate(lim.getDate() + 4);
    const faltan = (S.data.eventos || []).filter(x => x.fecha >= hoy && x.fecha <= isoDay(lim) && toDate(x.fecha, x.inicio || '23:59') > new Date())
      .filter(x => { if (luego[claveEv(x)] === hoy) return false;
        const r = (((S.asis || {})[claveEv(x)] || {})[S.perfil.nombre]);
        return !r || (r.respuesta === 'nose' && diasHasta(x) <= 2 && isoDay(new Date(r.t)) < hoy); });   // «No lo sé»: como mucho una vez al día
    const e = faltan[0], ult = S.asisUlt && Date.now() - S.asisUlt.t < 60000 ? S.asisUlt : null;
    const guardado = ult ? `<p class="asis-ok">✓ Guardado: ${esc(ult.dia)} → ${esc(ult.txt)}</p>` : '';
    if (!e) return ult ? `<div class="cer-asis">${ceratiImg('cer-asis-av')}<div class="cer-asis-c">${guardado}<small>No me falta nada más tuyo. ¡Gracias! 🦝</small></div></div>` : '';
    const nose = ((((S.asis || {})[claveEv(e)] || {})[S.perfil.nombre]) || {}).respuesta === 'nose';
    const dia = diasHasta(e) === 0 ? 'hoy' : diasHasta(e) === 1 ? 'mañana' : 'el ' + fmt(toDate(e.fecha), { weekday: 'long' });
    const que = e.tipo === 'concierto' ? 'al concierto' : 'al ensayo';
    const frases = [`¿Vienes ${que} de ${dia}? Aún no me lo has dicho 👀`, `Oye, ${apodoDe(S.perfil.nombre)}: ${dia} hay ${e.tipo === 'concierto' ? 'concierto' : 'ensayo'}. ¿Te apunto?`, `Me falta tu respuesta para ${dia}. Sin presión… bueno, un poco 🦝`];
    const f = nose ? `Pusiste «No lo sé» para ${que.replace('al ', 'el ')} de ${dia}. ¿Ya lo sabes? 🤔` : frases[(e.fecha.charCodeAt(9) + S.perfil.nombre.length) % frases.length];
    return `<div class="cer-asis">${ceratiImg('cer-asis-av')}<div class="cer-asis-c">${guardado}<p>${ult ? `Ahora otro distinto: ${esc(dia)}. ¿Vienes?` : esc(f)}${faltan.length > 1 ? ` <span class="asis-n">1 de ${faltan.length}</span>` : ''}</p><small>${esc(cap1(fmt(toDate(e.fecha), { weekday: 'long', day: 'numeric', month: 'short' })))}${e.inicio ? ' · ' + esc(e.inicio) : ''}${e.lugar ? ' · ' + esc(e.lugar) : ''}</small>
      <div class="cer-asis-b">${Object.entries(ESTADOS).map(([k, v]) => `<button class="mini ${k === 'si' ? 'pri' : ''}" data-rsvp="${k}" data-rsvp-ev="${esc(e.id)}">${v.icon} ${v.label}</button>`).join('')}<button class="mini" data-act="asis-luego" data-vev="${esc(e.id)}">Mañana me preguntas</button></div></div></div>`;
  }

  /* ---------- Textos de los avisos del móvil, con la voz de Cerati Jr. ---------- */
  function avisoCerati(tipo, ev, extra) {
    const que = ev ? (ev.tipo === 'concierto' ? 'concierto' : String(ev.tipoLabel || 'ensayo').toLowerCase()) : '';
    const donde = ev && ev.lugar ? ` en ${ev.lugar}` : '';
    const hora = ev && ev.inicio ? ` a las ${ev.inicio}` : '';
    const instr = { bajo: 'el bajo', guitarra: 'la guitarra', bateria: 'las baquetas', teclado: 'el teclado', voz: 'la voz (y agua)' }[S.perfil.inst] || 'el instrumento';
    const elige = (l) => l[(hashId((ev ? ev.fecha + (ev.inicio || '') + ev.id : String(new Date().getDate())) + tipo + (S.perfil.nombre || '')) >>> 0) % l.length];
    if (tipo === 'vispera') {
      const ya = extra;
      if (ev.tipo === 'concierto') return ya === 'no' ? ['🦝 Mañana tocamos sin ti 🥲', `Concierto${hora}${donde}. Te echaremos de menos.`] : [`🦝 ¡Mañana tocamos${donde}! 🎤`, `${ev.inicio ? 'A las ' + ev.inicio + '. ' : ''}Revisa el material y el coche en la app, y duerme bien 😴${ya ? '' : ' ¡Y dime si vienes!'}`];
      if (!ya) return elige([['🦝 ¿Vienes mañana o qué?', `Mañana hay ${que}${hora}${donde} y aún no me has dicho nada. Estoy aquí mirando el móvil 👀`],
        ['🦝 Cerati Jr. te busca', `Mañana: ${que}${hora}${donde}. Responde con un botón, que me pongo nervioso y me como los cables.`],
        ['🦝 Una cosita…', `Mañana ${que}${hora}${donde}. ¿Voy apuntándote o qué?`]]);
      if (ya === 'no') return ['🦝 Mañana te echaremos de menos', `Tienes puesto «No puedo» para el ${que}${hora}. Si cambia algo, aquí estoy.`];
      return elige([['🦝 ¡Mañana se ensaya! 🤘', `${cap1(que)}${hora}${donde}. Te tengo apuntado: ${ya === 'tarde' ? 'llegas tarde' : 'vas'}. Afina antes de llegar 😉`],
        ['🦝 Mañana nos vemos', `${cap1(que)}${hora}${donde}. No te olvides ${instr}.`]]);
    }
    if (tipo === 'antes') return ev.tipo === 'concierto' ? ['🦝 ¡En 2 horas tocamos! 🎤', `${ev.lugar || 'Concierto'} a las ${ev.inicio}. Respira, afina y a darlo todo.`]
      : elige([['🦝 Ensayo en 2 horas ⏰', `A las ${ev.inicio}${donde}. Coge ${instr}, que te conozco.`], ['🦝 Que se hace tarde', `En 2 horas: ${que}${donde}. Yo ya estoy calentando la cola 🎸`]]);
    if (tipo === 'concierto') return [`🦝 ¡Quedan ${extra.dias} días para ${ev.lugar || 'el concierto'}!`, `Vamos al ${extra.pct}% preparado${extra.flojas ? ` y hay ${nFlojas(extra.flojas)}` : ''}. Mira qué falta en la app.`];
    if (tipo === 'nose') return elige([[`🦝 ¿Ya sabes si vienes${ev.tipo === 'concierto' ? ' al concierto' : ''}?`, `Pusiste «No lo sé» para el ${que} de pasado mañana${hora}${donde}. ¿Voy apuntándote? Responde con un botón.`],
      ['🦝 Oye, que quedan 2 días…', `Para el ${que}${hora}${donde} tienes «No lo sé». Dime algo, que tengo que organizar los cables 🔌`]]);
    if (tipo === 'tras') return ev.tipo === 'concierto' ? ['🦝 ¡¿Qué tal el concierto?!', 'Cuéntamelo en 20 segundos y hago el resumen para la banda 🎤'] : elige([['🦝 ¿Qué tal el ensayo?', 'Cuéntamelo en 20 segundos: qué salió bien y qué hay que repasar. Yo hago el resumen 📝'], ['🦝 ¿Cómo ha ido?', 'Toca aquí, pon una carita y marca lo que hay que repasar. El próximo plan lo preparo yo.']]);
    if (tipo === 'practica') return elige([['🦝 Cerati Jr. te echa de menos', 'Hace días que no abres la app. ¿Practicamos un poco? Aunque sea una canción 🎸'], ['🦝 Esto está muy tranquilo…', 'Tus canciones te están esperando. 10 minutos y apuntas la práctica 💪']]);
    return ['Resakon', ''];
  }

  /* ---------- Cerati Jr. resume el ensayo: cada uno dice qué tal fue y él lo junta ---------- */
  const CARAS = [['1', '😖', 'Fatal'], ['2', '😕', 'Regular'], ['3', '🙂', 'Bien'], ['4', '😃', 'Muy bien'], ['5', '🤩', '¡Brutal!']];
  const finEvento = (e) => e.inicio ? (e.fin && e.fin > e.inicio ? toDate(e.fecha, e.fin) : new Date(toDate(e.fecha, e.inicio).getTime() + (e.tipo === 'concierto' ? 3 : 2) * 3600000)) : toDate(e.fecha, '22:00');
  function valoracionesDe(e) {
    const v = (S.valora || {})[claveEv(e)] || {};
    return Object.values(v).map(r => { const d = leerJSON(r.detalle) || {}; return { nombre: r.nombre, nota: Math.max(1, Math.min(5, parseInt(r.respuesta, 10) || 3)), bien: Array.isArray(d.bien) ? d.bien : [], repasar: Array.isArray(d.repasar) ? d.repasar : [], nota_t: String(d.nota || '').slice(0, 300) }; });
  }
  function cancionesDelEnsayo(e) {
    const a = actaDe(e);
    const ids = a && a.canciones && a.canciones.length ? a.canciones : e.canciones && e.canciones.length ? e.canciones : S.data.canciones.map(c => c.id);
    return ids.map(cancion).filter(Boolean);
  }
  function ensayoPorValorar() {
    if (!respuestasOK() || !S.perfil.nombre) return null;
    const ahora = new Date(), yo = S.perfil.nombre, saltados = store.get('valoraSaltada', []);
    return (S.data.eventos || []).filter(e => { const f = finEvento(e); return f <= ahora && ahora - f < 3 * DIA; })
      .filter(e => ((((S.asis || {})[claveEv(e)] || {})[yo] || {}).respuesta) !== 'no' && !((S.valora || {})[claveEv(e)] || {})[yo] && !saltados.includes(claveEv(e)))
      .sort((a, b) => finEvento(b) - finEvento(a))[0] || null;
  }
  function resumenDe(e) {
    const vs = valoracionesDe(e), cuenta = (k) => { const m = {}; vs.forEach(v => v[k].forEach(id => { m[id] = (m[id] || 0) + 1; })); return Object.entries(m).map(([id, n]) => ({ c: cancion(id), n })).filter(x => x.c).sort((a, b) => b.n - a.n); };
    const media = vs.length ? vs.reduce((s, v) => s + v.nota, 0) / vs.length : 0;
    const fueron = (CFG.miembros || []).map(m => m.nombre).filter(n => ((((S.asis || {})[claveEv(e)] || {})[n] || {}).respuesta) !== 'no');
    return { vs, media, bien: cuenta('bien'), repasar: cuenta('repasar'), notas: vs.filter(v => v.nota_t), faltan: fueron.filter(n => !vs.some(v => v.nombre === n)) };
  }
  // Lo que la banda marcó para repasar en el último ensayo con opiniones (lo usa el plan del siguiente)
  function repasoUltimo() {
    const hoy = isoDay(new Date());
    const e = (S.data.eventos || []).filter(x => x.fecha <= hoy && finEvento(x) <= new Date() && valoracionesDe(x).length).sort((a, b) => finEvento(b) - finEvento(a))[0];
    if (!e) return { e: null, rep: {}, bien: {} };
    const R = resumenDe(e), n = R.vs.length || 1, rep = {}, bien = {};
    R.repasar.forEach(x => { rep[x.c.id] = x.n / n; }); R.bien.forEach(x => { bien[x.c.id] = x.n / n; });
    return { e, rep, bien };
  }
  function textoResumen(e, R, paraWhatsApp) {
    const gig = e.tipo === 'concierto', que = gig ? 'concierto' : String(e.tipoLabel || 'ensayo').toLowerCase();
    const dia = fmt(toDate(e.fecha), { weekday: 'long', day: 'numeric', month: 'long' });
    const cara = R.media ? CARAS[Math.round(R.media) - 1] : null;
    const b = paraWhatsApp ? (t) => `*${t}*` : (t) => t;
    const L = [];
    if (!R.vs.length) return `Todavía nadie me ha contado qué tal fue el ${que} del ${dia}. ¡Cuéntamelo tú primero!`;
    L.push(`${b(`Resumen del ${que} del ${dia}`)} ${cara ? cara[1] : ''}`);
    L.push(`${R.vs.length === 1 ? 'Me lo ha contado 1 persona' : `Me lo han contado ${R.vs.length} personas`} y la nota media es ${R.media.toFixed(1).replace('.', ',')}/5 (${cara ? cara[2].toLowerCase() : ''}).`);
    L.push(R.media >= 4.3 ? '¡Qué nivel! Así da gusto vigilar los cables 🔌' : R.media >= 3.5 ? 'Buen ensayo, se nota que vamos sonando 🤘' : R.media >= 2.5 ? 'Ni fu ni fa. El próximo lo petamos 💪' : 'Un ensayo de esos… Tranquilos, hasta los mejores tienen días malos 🫂');
    if (R.bien.length) L.push('', `👍 ${b('Salió bien')}: ${R.bien.slice(0, 6).map(x => x.c.titulo + (x.n > 1 ? ` (${x.n})` : '')).join(', ')}`);
    if (R.repasar.length) L.push('', `🔁 ${b('Hay que repasar')}: ${R.repasar.slice(0, 6).map(x => x.c.titulo + (x.n > 1 ? ` (${x.n})` : '')).join(', ')}`, 'Las pongo arriba en el plan del próximo ensayo 📋');
    if (paraWhatsApp) {     // en la pantalla esto sale en tarjetas debajo
      if (R.vs.length) L.push('', `🗣️ ${b('Lo que dice cada uno')}`, ...R.vs.map(v => opinionLinea(v)));
      if (R.faltan.length) L.push('', `⏳ Falta que me lo cuenten: ${R.faltan.map(apodoDe).join(', ')}`);
    } else if (R.notas.length || R.vs.length > 1) L.push('', 'Abajo tienes lo que ha dicho cada uno 👇');
    return L.join('\n');
  }
  const titulos = (ids) => ids.map(id => (cancion(id) || {}).titulo).filter(Boolean);
  function opinionLinea(v) {
    const c = CARAS[v.nota - 1] || CARAS[2], p = [];
    if (v.bien.length) p.push('bien: ' + titulos(v.bien).join(', '));
    if (v.repasar.length) p.push('repasar: ' + titulos(v.repasar).join(', '));
    return `• ${apodoDe(v.nombre)} ${c[1]} ${c[2]}${p.length ? ' · ' + p.join(' · ') : ''}${v.nota_t ? ` · «${v.nota_t}»` : ''}`;
  }
  function tarjetaCeratiValora() {
    const e = ensayoPorValorar();
    if (!e) return '';
    const cuando = isoDay(new Date()) === e.fecha ? 'de hoy' : diasHasta(e) === -1 ? 'de ayer' : 'del ' + fmt(toDate(e.fecha), { weekday: 'long' });
    const que = e.tipo === 'concierto' ? 'el concierto' : 'el ensayo';
    return `<div class="cer-asis cer-valora">${ceratiImg('cer-asis-av')}<div class="cer-asis-c"><p>¿Qué tal ${que} ${cuando}? Cuéntamelo y hago el resumen para la banda 📝</p>
      <div class="caras">${CARAS.map(([k, em, t]) => `<button class="cara" data-vcara="${k}" data-vev="${esc(e.id)}" aria-label="${t}">${em}</button>`).join('')}</div>
      <button class="lnk" data-act="valora-saltar" data-vev="${esc(e.id)}">Ahora no</button></div></div>`;
  }
  function seccionValorar(id) {
    const e = evento(id);
    if (!e) return '<p class="empty-state">No encuentro ese ensayo.</p>';
    const yo = S.perfil.nombre, mio = valoracionesDe(e).find(v => v.nombre === yo);
    const B = S.valoraBorr && S.valoraBorr.id === id ? S.valoraBorr : (S.valoraBorr = { id, nota: mio ? String(mio.nota) : '', bien: new Set(mio ? mio.bien : []), rep: new Set(mio ? mio.repasar : []), texto: mio ? mio.nota_t : '' });
    const que = e.tipo === 'concierto' ? 'el concierto' : 'el ensayo';
    const cs = cancionesDelEnsayo(e);
    const chips = (k, set) => `<div class="v-chips">${cs.map(c => `<button class="chip-f ${set.has(c.id) ? 'on' : ''}" data-vchip="${k}" data-vid="${esc(c.id)}">${esc(c.titulo)}</button>`).join('')}</div>`;
    return `<h1 class="h-title" style="margin:6px 0 4px">¿Qué tal fue?</h1>
      <div class="nov-escena v-escena">${ceratiImg('nov-cer')}<div class="nov-bocadillo"><p>Cuéntame qué tal ${que} del ${esc(fmt(toDate(e.fecha), { weekday: 'long', day: 'numeric' }))}. Con lo que digáis todos hago un resumen y preparo el siguiente plan.</p></div></div>
      <div class="section-label"><span>¿Cómo ha ido?</span></div>
      <div class="caras grandes">${CARAS.map(([k, em, t]) => `<button class="cara ${B.nota === k ? 'on' : ''}" data-vcara="${k}" data-vev="${esc(e.id)}"><span>${em}</span><small>${t}</small></button>`).join('')}</div>
      <div class="section-label"><span>👍 ¿Qué salió bien?</span><small>Toca las canciones</small></div>${chips('bien', B.bien)}
      <div class="section-label"><span>🔁 ¿Qué hay que repasar?</span><small>Saldrán primero en el próximo plan</small></div>${chips('rep', B.rep)}
      <div class="section-label"><span>💬 ¿Algo más?</span><small>Opcional</small></div>
      <textarea id="v-texto" class="inp" rows="3" maxlength="300" placeholder="El final de By the Way se nos va de tempo…">${esc(B.texto || '')}</textarea>
      <button class="btn" style="margin-top:12px" data-act="valora-enviar" data-vev="${esc(e.id)}">${S.guardando ? 'Enviando…' : mio ? 'Cambiar mi opinión' : 'Contárselo a Cerati Jr. 🦝'}</button>`;
  }
  function seccionResumen(id) {
    const e = evento(id);
    if (!e) return '<p class="empty-state">No encuentro ese ensayo.</p>';
    const R = resumenDe(e), yo = S.perfil.nombre, mio = R.vs.find(v => v.nombre === yo);
    const fui = ((((S.asis || {})[claveEv(e)] || {})[yo] || {}).respuesta) !== 'no';
    const cara = R.media ? CARAS[Math.round(R.media) - 1] : null;
    const lista = (l, cls) => l.length ? `<div class="v-res ${cls}">${l.map(x => `<button class="row" data-song="${esc(x.c.id)}"><div class="rt">${esc(x.c.titulo)}</div><span class="v-n">${'●'.repeat(Math.min(x.n, 6))}</span></button>`).join('')}</div>` : '<p class="hint">Nadie ha marcado ninguna.</p>';
    return `<h1 class="h-title" style="margin:6px 0 4px">Resumen de Cerati Jr.</h1>
      <div class="nov-escena v-escena">${ceratiImg('nov-cer')}<div class="nov-bocadillo"><p class="v-texto">${esc(textoResumen(e, R, false))}</p></div></div>
      ${R.vs.length ? `<div class="v-stats"><div><b>${cara ? cara[1] : ''} ${R.media.toFixed(1).replace('.', ',')}</b><small>nota media</small></div><div><b>${R.vs.length}</b><small>opiniones</small></div><div><b>${R.repasar.length}</b><small>a repasar</small></div></div>
        <div class="section-label"><span>🔁 A repasar</span><small>Van primero en el próximo plan</small></div>${lista(R.repasar, 'rep')}
        <div class="section-label"><span>👍 Salió bien</span></div>${lista(R.bien, 'bien')}
        <div class="section-label"><span>🗣️ Lo que dice cada uno</span><small>${R.vs.length} de ${R.vs.length + R.faltan.length}</small></div>
        <div class="v-ops">${R.vs.slice().sort((a, b) => (a.nombre === yo ? -1 : b.nombre === yo ? 1 : b.nota - a.nota)).map(v => { const c = CARAS[v.nota - 1] || CARAS[2]; return `<div class="v-op">
          <div class="v-op-h">${avatar(v.nombre, 34)}<b>${esc(apodoDe(v.nombre))}${v.nombre === yo ? ' <small>(tú)</small>' : ''}</b><span class="v-op-c" title="${c[2]}">${c[1]}<small>${c[2]}</small></span></div>
          ${v.bien.length ? `<p><span>👍</span>${titulos(v.bien).map(esc).join(', ')}</p>` : ''}
          ${v.repasar.length ? `<p><span>🔁</span>${titulos(v.repasar).map(esc).join(', ')}</p>` : ''}
          ${v.nota_t ? `<p class="v-op-t"><span>💬</span>${esc(v.nota_t)}</p>` : ''}
          ${!v.bien.length && !v.repasar.length && !v.nota_t ? '<p class="hint" style="margin:4px 0 0">Solo puso la carita.</p>' : ''}</div>`; }).join('')}</div>
        ${R.faltan.length ? `<p class="hint">⏳ Falta que lo cuenten: ${R.faltan.map(n => esc(apodoDe(n))).join(', ')}</p>` : ''}` : ''}
      <div class="btns2" style="margin-top:12px">${R.vs.length ? `<button class="btn wa" data-cerati="resumen" data-evc="${esc(e.id)}">📣 Mandar al grupo</button>` : ''}
        ${respuestasOK() && yo && fui ? `<button class="btn sec" data-sec="valorar:${esc(e.id)}">${mio ? '✏️ Cambiar mi opinión' : '🦝 Dar mi opinión'}</button>` : ''}</div>
      ${R.repasar.length ? '<button class="row prep-link" data-sec="hoy" style="margin-top:10px"><div class="rt">📋 Ver el plan del próximo ensayo<small>Ya tiene en cuenta lo que hay que repasar</small></div><span>›</span></button>' : ''}`;
  }

  /* =================== v66 · Tanda de Cerati Jr. =================== */
  // ---------- Rachas estilo Duolingo y liga semanal ----------
  const practicoHoy = (n) => (S.practica || []).some(p => p.nombre === n && isoDay(new Date(p.t)) === isoDay(new Date()));
  function ligaSemana(desdeMs, hastaMs) {
    return (CFG.miembros || []).map(m => ({ n: m.nombre, min: (S.practica || []).filter(p => p.nombre === m.nombre && p.t >= desdeMs && p.t < hastaMs).reduce((t, p) => t + p.min, 0) })).filter(x => x.min > 0).sort((a, b) => b.min - a.min);
  }
  function bloqueLiga() {
    const ini = inicioSemana(), antes = ini - 7 * DIA;
    const ahora = ligaSemana(ini, Date.now() + DIA), pasada = ligaSemana(antes, ini);
    const med = ['🥇', '🥈', '🥉'];
    const yo = S.perfil.nombre, mia = ahora.findIndex(x => x.n === yo);
    const frase = !ahora.length ? 'Nadie ha practicado esta semana todavía. ¿Quién abre la liga? 👀'
      : mia === 0 ? '¡Vas primero en la liga! Que no te pillen 🏃'
      : mia > 0 ? `Vas ${mia + 1}.º. Te faltan ${ahora[mia - 1].min - ahora[mia].min + 1} min para adelantar a ${apodoDe(ahora[mia - 1].n)} 💪`
      : `Lidera ${apodoDe(ahora[0].n)} con ${ahora[0].min} min. ¡Apunta algo y entras en la liga!`;
    return `<div class="section-label"><span>🏆 Liga de la semana</span><small>se reinicia el lunes</small></div>
      <div class="cer-mini">${ceratiImg('cer-mini-av')}<p>${esc(frase)}</p></div>
      ${ahora.length ? `<div class="podio">${[1, 0, 2].map(i => ahora[i] ? `<div class="pod p${i + 1}">${avatar(ahora[i].n, i === 0 ? 54 : 44)}<b>${esc(apodoDe(ahora[i].n))}</b><small>${ahora[i].min} min</small><span>${med[i]}</span></div>` : '<div class="pod vacio"></div>').join('')}</div>` : ''}
      ${pasada.length ? `<p class="hint">👑 Campeón de la semana pasada: <b>${esc(apodoDe(pasada[0].n))}</b> con ${pasada[0].min} min.</p>` : ''}`;
  }
  function tarjetaRacha() {
    const yo = S.perfil.nombre; if (!yo || !respuestasOK()) return '';
    const n = racha(yo); if (!n || practicoHoy(yo)) return '';
    return `<div class="cer-asis cer-racha">${ceratiImg('cer-asis-av')}<div class="cer-asis-c"><p>🔥 Llevas ${n} día${n > 1 ? 's' : ''} seguido${n > 1 ? 's' : ''} practicando. ¡Hoy aún no! No la pierdas…</p>
      <small>Apunta aunque sean 10 minutos desde cualquier canción.</small><div class="cer-asis-b"><button class="mini pri" data-view="setlist">🎸 Elegir canción</button><button class="mini" data-sec="practica">Ver la liga</button></div></div></div>`;
  }

  // ---------- Notas de voz pegadas a una canción o a un ensayo ----------
  const VozRec = { para: '', ok: false };
  function notasVozDe(clave) {
    const v = (S.voz || {})[clave] || [];
    return v.filter(x => !x.borrado);
  }
  function bloqueNotasVoz(clave, que) {
    const notas = notasVozDe(clave), g = grabando() && VozRec.para === clave, lista = VozRec.para === clave && Rec.url && !grabando();
    const puede = respuestasOK() && S.perfil.nombre;
    return `<div class="section-label"><span>🎙️ Notas de voz</span><small>${notas.length || ''}</small></div>
      ${notas.map(n => `<div class="voz-it">${avatar(n.nombre, 30)}<span class="voz-t"><b>${esc(n.t || 'Nota de voz')}</b><small>${esc(apodoDe(n.nombre))} · ${esc(fmt(new Date(n.ts), { day: 'numeric', month: 'short' }))}</small></span>
        <button class="mini pri" data-url="${esc(n.url)}">▶ Escuchar</button>${puede && (n.nombre === S.perfil.nombre || esAdmin()) ? `<button class="mini" data-voz-del="${esc(n.k)}" data-voz-c="${esc(clave)}" aria-label="Quitar">✕</button>` : ''}</div>`).join('')}
      ${puede ? (g ? `<div class="rec on voz-rec"><div class="rec-dot"></div><div id="rec-t" class="rec-t">${fmtDur((Date.now() - Rec.t0) / 1000)}</div><button class="btn rojo" data-act="voz-parar">■ Parar</button></div>`
        : lista ? `<div class="voz-nueva"><audio controls src="${Rec.url}"></audio>
            <input id="voz-tit" class="inp" maxlength="60" placeholder="Qué es (p. ej. «Riff del puente»)">
            ${driveDirecto() ? `<button class="btn" data-act="voz-subir" data-voz-c="${esc(clave)}">⬆ Guardar para la banda</button>`
              : `<div class="btns2"><button class="btn" data-act="voz-compartir">1. Compartir / subir</button><button class="btn sec" data-act="voz-descartar">Descartar</button></div>
                 <input id="voz-url" class="inp" style="margin-top:8px" placeholder="2. Pega aquí el enlace (Drive, WhatsApp…)" inputmode="url"><button class="btn sec" style="margin-top:6px" data-act="voz-enlace" data-voz-c="${esc(clave)}">Guardar el enlace</button>
                 <p class="hint">Súbela a la carpeta del Drive de la banda (o donde quieras) y pega el enlace: así la escucha todo el mundo.</p>`}</div>`
        : `<button class="btn sec" data-act="voz-grabar" data-voz-c="${esc(clave)}">🎙️ Grabar una nota de voz ${esc(que)}</button>`) : ''}
      ${!notas.length && !puede ? '<p class="hint">Sin notas de voz.</p>' : ''}`;
  }

  // ---------- Votación de fechas: Cerati anuncia la ganadora ----------
  function ganadoraEncuesta(enc) {
    const disp = (S.disp || {})[enc.id] || {}, ms = CFG.miembros || [];
    const votos = enc.opciones.map((o, i) => ({ o, i, n: ms.filter(m => String((disp[m.nombre] || {}).detalle || '').split(',').includes(String(i))).length }));
    const max = Math.max(0, ...votos.map(v => v.n));
    return max ? votos.filter(v => v.n === max)[0] : null;
  }
  function tarjetaFechaGanadora() {
    const hoy = isoDay(new Date());
    const enc = encuestas().find(x => x.cerrada && !store.get('encVista', []).includes(x.id));
    if (!enc) return '';
    const g = ganadoraEncuesta(enc); if (!g || g.o.fecha < hoy) return '';
    const yaHay = (S.data.eventos || []).some(e => e.fecha === g.o.fecha);
    const d = toDate(g.o.fecha);
    return `<div class="cer-asis">${ceratiImg('cer-asis-av')}<div class="cer-asis-c"><p>🗳️ ¡Ya tenemos día! Para «${esc(enc.titulo || 'el ensayo')}» gana el ${esc(fmt(d, { weekday: 'long', day: 'numeric', month: 'long' }))}${g.o.inicio ? ' a las ' + esc(g.o.inicio) : ''} (${g.n} pueden).</p>
      <div class="cer-asis-b">${puedeCal() && !yaHay ? `<button class="mini pri" data-act="enc-ensayo" data-enc="${esc(enc.id)}">📅 Crear el ensayo</button>` : ''}<button class="mini" data-sec="fechas">Ver la votación</button><button class="mini" data-act="enc-visto" data-enc="${esc(enc.id)}">✓ Visto</button></div></div></div>`;
  }

  // ---------- Cumpleaños y aniversario de la banda ----------
  function primerEnsayo() { const f = (CFG.fundacion || '').trim() || ((S.data.eventos || []).map(e => e.fecha).sort()[0] || ''); return /^\d{4}-\d{2}-\d{2}$/.test(f) ? f : ''; }
  function tarjetaFiesta() {
    const hoy = new Date(), dm = `${hoy.getDate()}/${hoy.getMonth() + 1}`, vistos = store.get('fiestaVista', '');
    if (vistos === isoDay(hoy)) return '';
    const cumple = Object.entries(S.cumples || {}).filter(([, d]) => String(d).replace(/^0/, '').replace('/0', '/') === dm).map(([n]) => n);
    const f = primerEnsayo(); let años = 0;
    if (f && f.slice(5) === isoDay(hoy).slice(5)) años = hoy.getFullYear() - +f.slice(0, 4);
    if (!cumple.length && años < 1) return '';
    const yo = S.perfil.nombre;
    const txt = cumple.length ? (cumple.includes(yo) ? `🎂 ¡Feliz cumpleaños, ${apodoDe(yo)}! Toda la banda (y un mapache) te desea un año lleno de rock 🤘` : `🎂 ¡Hoy es el cumple de ${cumple.map(apodoDe).join(' y ')}! ¿Le felicitamos?`)
      : `🎉 ¡Hoy hace ${años} año${años > 1 ? 's' : ''} del primer ensayo de Resakon! Gracias por cada ensayo, banda.`;
    const msg = cumple.length ? `🦝 *Cerati Jr. al habla*\n\n🎂 ¡Hoy es el cumpleaños de ${cumple.map(apodoDe).join(' y ')}!\nQue cumplas muchos más, con muchos ensayos, conciertos y riffs 🤘\n\n— Cerati Jr. 🦝, mapache oficial de Resakon`
      : `🦝 *Cerati Jr. al habla*\n\n🎉 ¡Hoy hace ${años} año${años > 1 ? 's' : ''} del primer ensayo de Resakon!\nGracias por cada ensayo, cada canción y cada cable que me he comido. ¡A por muchos más! 🤘\n\n— Cerati Jr. 🦝`;
    return `<div class="cer-asis cer-fiesta">${ceratiImg('cer-asis-av')}<div class="cer-asis-c"><p>${esc(txt)}</p>
      <div class="cer-asis-b">${cumple.length && cumple.includes(yo) && cumple.length === 1 ? '' : `<button class="mini pri" data-url="${esc('https://wa.me/?text=' + encodeURIComponent(msg))}">📣 Felicitar por WhatsApp</button>`}<button class="mini" data-act="fiesta-vista">✓ Gracias, Cerati</button></div></div></div>`;
  }

  // ---------- Modo profe: quien se la sabe ayuda a quien le cuesta ----------
  function profesDe(cid) {
    const r = (S.profe || {})[cid] || {};
    return Object.values(r).filter(x => x.respuesta === 'si').map(x => ({ profe: x.nombre, alumno: x.alumno }));
  }
  function bloqueProfe(c) {
    const yo = S.perfil.nombre; if (!yo || !respuestasOK()) return '';
    const p = (S.progreso || {})[c.id] || {}, est = (n) => (p[n] || {}).respuesta;
    const ms = (CFG.miembros || []).map(m => m.nombre);
    const cuesta = ms.filter(n => n !== yo && (est(n) === 'cuesta' || est(n) === 'proceso'));
    const pares = profesDe(c.id), mios = pares.filter(x => x.alumno === yo), doy = pares.filter(x => x.profe === yo);
    const yoSe = est(yo) === 'sabe', yoCuesta = est(yo) === 'cuesta' || est(yo) === 'proceso';
    const saben = ms.filter(n => n !== yo && est(n) === 'sabe');
    if (!mios.length && !doy.length && !(yoSe && cuesta.length) && !(yoCuesta && saben.length)) return '';
    return `<div class="section-label"><span>🧑‍🏫 Modo profe</span></div>
      ${mios.map(x => `<div class="cer-mini">${ceratiImg('cer-mini-av')}<p><b>${esc(apodoDe(x.profe))}</b> se ofrece a enseñarte esta canción. ¡Quedad un rato antes del ensayo!</p></div>`).join('')}
      ${doy.map(x => `<div class="voz-it">${avatar(x.alumno, 30)}<span class="voz-t"><b>Le enseñas a ${esc(apodoDe(x.alumno))}</b><small>Gracias, profe 🦝</small></span><button class="mini" data-profe="no" data-alumno="${esc(x.alumno)}" data-pc="${esc(c.id)}">Ya no</button></div>`).join('')}
      ${yoSe ? cuesta.filter(n => !doy.some(x => x.alumno === n)).map(n => `<div class="voz-it">${avatar(n, 30)}<span class="voz-t"><b>A ${esc(apodoDe(n))} le ${est(n) === 'cuesta' ? 'cuesta' : 'falta un poco'}</b><small>Tú te la sabes</small></span><button class="mini pri" data-profe="si" data-alumno="${esc(n)}" data-pc="${esc(c.id)}">Yo se la enseño</button></div>`).join('') : ''}
      ${yoCuesta && !mios.length && saben.length ? `<p class="hint">Se la saben: ${saben.map(n => esc(apodoDe(n))).join(', ')}. Cuando alguien se ofrezca a enseñártela, te avisa Cerati.</p>` : ''}`;
  }
  function tarjetaProfe() {
    const yo = S.perfil.nombre; if (!yo) return '';
    const vistos = store.get('profeVisto', []);
    for (const [cid, r] of Object.entries(S.profe || {})) for (const x of Object.values(r)) {
      if (x.respuesta === 'si' && x.alumno === yo && !vistos.includes(cid + '|' + x.nombre)) { const c = cancion(cid); if (!c) continue;
        return `<div class="cer-asis">${ceratiImg('cer-asis-av')}<div class="cer-asis-c"><p>🧑‍🏫 ¡Buenas noticias! ${esc(apodoDe(x.nombre))} se ofrece a enseñarte «${esc(c.titulo)}».</p>
          <div class="cer-asis-b"><button class="mini pri" data-song="${esc(cid)}">Ver la canción</button><button class="mini" data-act="profe-visto" data-pv="${esc(cid + '|' + x.nombre)}">✓ Genial</button></div></div></div>`; }
    }
    return '';
  }

  // ---------- Galería de cada concierto ----------
  function bloqueRecuerdos(e) {
    if (e.tipo !== 'concierto' || finEvento(e) > new Date()) return '';
    const fotos = (S.galeria || []).filter(g => g.fecha === e.fecha);
    const a = actaDe(e), ids = a && a.canciones && a.canciones.length ? a.canciones : e.canciones;
    const R = resumenDe(e);
    return `<div class="section-label"><span>📸 Recuerdos del concierto</span></div>
      ${fotos.length ? fotos.map(g => linkBtn(g.url, g.titulo || cap1(g.tipo || 'foto'), dominio(g.url), g.tipo && g.tipo.startsWith('vid') ? 'play' : 'music')).join('') : '<p class="hint">Aún no hay fotos de este concierto. Se añaden en la hoja (pestaña Galería) con la fecha del concierto, o en el Drive de la banda.</p>'}
      ${ids.length ? `<div class="recuerdo-set"><b>🎵 Se tocó</b><ol>${ids.map(cancion).filter(Boolean).map(c => `<li>${esc(c.titulo)}</li>`).join('')}</ol></div>` : ''}
      ${R.vs.length ? `<p class="hint">🦝 La banda le puso un ${R.media.toFixed(1).replace('.', ',')}/5 (${(CARAS[Math.round(R.media) - 1] || [])[1] || ''}).</p>` : ''}`;
  }
  function bloqueConciertosPasados() {
    const hoy = isoDay(new Date());
    const l = (S.data.eventos || []).filter(e => e.tipo === 'concierto' && e.fecha < hoy).sort((a, b) => b.fecha.localeCompare(a.fecha));
    if (!l.length) return '';
    return `<div class="section-label"><span>📸 Conciertos anteriores</span><small>${l.length}</small></div>
      ${l.slice(0, 10).map(e => `<button class="row" data-ev="${esc(e.id)}"><div class="rt">${esc(e.lugar || 'Concierto')}<small>${esc(cap1(fmt(toDate(e.fecha), { day: 'numeric', month: 'long', year: 'numeric' })))} · ${(S.galeria || []).filter(g => g.fecha === e.fecha).length} fotos/vídeos</small></div><span>›</span></button>`).join('')}`;
  }

  // ---------- Pegatinas de Cerati Jr. ----------
  const PEGATINAS = [['¡ENSAYO!', '#1f4fff'], ['VOY 🤘', '#0f9d58'], ['NO PUEDO 🥲', '#d93025'], ['¡BRUTAL!', '#f29900'], ['AFINA ANTES', '#7b3fe4'], ['ME LA SÉ', '#00a8ff'], ['¿QUIÉN TIENE EL CABLE?', '#444'], ['¡CONCIERTO!', '#e8336d']];
  function seccionPegatinas() {
    return `<h1 class="h-title" style="margin:6px 0 4px">Pegatinas de Cerati Jr.</h1>
      <div class="cer-mini">${ceratiImg('cer-mini-av')}<p>Tócame y me mandas al grupo. En WhatsApp, abre la imagen y pulsa «Crear sticker» (o usa una app de stickers) para tenerme siempre a mano.</p></div>
      <div class="pegatinas">${PEGATINAS.map((p, i) => `<button class="pegatina" data-peg="${i}"><canvas width="256" height="256" data-pegc="${i}"></canvas></button>`).join('')}</div>`;
  }
  function dibujarPegatina(cv, i, tam) {
    const [txt, col] = PEGATINAS[i], ctx = cv.getContext('2d'), W = cv.width;
    const img = document.querySelector('img.cer-cache') || Object.assign(new Image(), { src: 'img/cerati.png' });
    const pinta = () => {
      ctx.clearRect(0, 0, W, W);
      ctx.save(); ctx.shadowColor = 'rgba(0,0,0,.25)'; ctx.shadowBlur = W * .03; ctx.drawImage(img, W * .12, W * .02, W * .76, W * .76); ctx.restore();
      ctx.font = `900 ${Math.round(W * (txt.length > 14 ? .075 : txt.length > 9 ? .1 : .13))}px system-ui, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      const tw = Math.min(W * .94, ctx.measureText(txt).width + W * .1), y = W * .84;
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.roundRect ? ctx.roundRect((W - tw) / 2 - 6, y - W * .09 - 6, tw + 12, W * .18 + 12, W * .07) : ctx.rect((W - tw) / 2 - 6, y - W * .09 - 6, tw + 12, W * .18 + 12); ctx.fill();
      ctx.fillStyle = col; ctx.beginPath(); ctx.roundRect ? ctx.roundRect((W - tw) / 2, y - W * .09, tw, W * .18, W * .06) : ctx.rect((W - tw) / 2, y - W * .09, tw, W * .18); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.fillText(txt, W / 2, y + 1, W * .9);
    };
    if (img.complete && img.naturalWidth) pinta(); else img.onload = pinta;
  }
  function pintarPegatinas() { document.querySelectorAll('canvas[data-pegc]').forEach(cv => dibujarPegatina(cv, +cv.dataset.pegc)); }
  async function compartirPegatina(i) {
    const cv = document.createElement('canvas'); cv.width = cv.height = 512; dibujarPegatina(cv, i);
    await new Promise(r => setTimeout(r, 150));
    const blob = await new Promise(r => cv.toBlob(r, 'image/png'));
    const nombre = `cerati-jr-${i + 1}.png`;
    const FS = plugin('Filesystem'), SH = plugin('Share');
    if (FS && SH) { const b64 = await new Promise((ok, ko) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(',')[1]); r.onerror = ko; r.readAsDataURL(blob); }); const w = await FS.writeFile({ path: nombre, data: b64, directory: 'CACHE' }); await SH.share({ title: 'Cerati Jr.', files: [w.uri], dialogTitle: 'Mandar a Cerati Jr.' }); return; }
    const file = new File([blob], nombre, { type: 'image/png' });
    if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], title: 'Cerati Jr.' }); return; }
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = nombre; document.body.appendChild(a); a.click(); a.remove();
  }

  // ---------- Wrapped: imagen para Instagram ----------
  async function imagenWrapped() {
    const d = datosWrapped(), cv = document.createElement('canvas'); cv.width = 1080; cv.height = 1920;
    const x = cv.getContext('2d');
    const g = x.createLinearGradient(0, 0, 1080, 1920); g.addColorStop(0, '#0a1a6b'); g.addColorStop(.55, '#1f4fff'); g.addColorStop(1, '#00a8ff');
    x.fillStyle = g; x.fillRect(0, 0, 1080, 1920);
    const img = new Image(); img.src = 'img/cerati.png'; await new Promise(r => { img.onload = r; img.onerror = r; });
    x.fillStyle = '#fff'; x.textAlign = 'center';
    x.font = '900 92px system-ui, sans-serif'; x.fillText('RESAKON', 540, 210);
    x.font = '800 64px system-ui, sans-serif'; x.fillText(`WRAPPED ${d.año}`, 540, 300);
    if (img.naturalWidth) x.drawImage(img, 340, 360, 400, 400);
    const h = (m) => m >= 60 ? `${Math.floor(m / 60)} h` : `${m} min`;
    const filas = [['🎸', `${d.ensayos}`, 'ensayos'], ['🎤', `${d.conciertos.length}`, d.conciertos.length === 1 ? 'concierto' : 'conciertos'], ['🔥', h(d.minTot), 'practicando en casa'], ['✅', `${d.sabeTot}`, 'veces «Me la sé»'], ['🏅', `${d.medallas}`, 'medallas']];
    filas.forEach(([e, n, t], i) => { const y = 880 + i * 165; x.fillStyle = 'rgba(255,255,255,.14)'; x.beginPath(); x.roundRect ? x.roundRect(120, y, 840, 135, 34) : x.rect(120, y, 840, 135); x.fill();
      x.fillStyle = '#fff'; x.textAlign = 'left'; x.font = '70px system-ui'; x.fillText(e, 160, y + 92); x.font = '900 72px system-ui, sans-serif'; x.fillText(n, 270, y + 94); const w = x.measureText(n).width; x.font = '600 42px system-ui, sans-serif'; x.fillText(t, 290 + w, y + 90); });
    x.textAlign = 'center'; x.font = '700 44px system-ui, sans-serif';
    if (d.top && d.top[1]) x.fillText(`La que más os sabéis: ${d.top[0].titulo}`.slice(0, 44), 540, 1740);
    x.font = '600 36px system-ui, sans-serif'; x.fillText(`@${IG_BANDA()} · con Cerati Jr. 🦝`, 540, 1830);
    const blob = await new Promise(r => cv.toBlob(r, 'image/png'));
    const nombre = `resakon-wrapped-${d.año}.png`, FS = plugin('Filesystem'), SH = plugin('Share');
    if (FS && SH) { const b64 = await new Promise((ok, ko) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(',')[1]); r.onerror = ko; r.readAsDataURL(blob); }); const w = await FS.writeFile({ path: nombre, data: b64, directory: 'CACHE' }); await SH.share({ title: 'Resakon Wrapped', files: [w.uri], dialogTitle: 'Compartir en Instagram' }); return; }
    const file = new File([blob], nombre, { type: 'image/png' });
    if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], title: 'Resakon Wrapped' }); return; }
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = nombre; document.body.appendChild(a); a.click(); a.remove();
  }

  /* =================== v67 · Más cómoda: deslizar canciones y «¿qué día te viene bien?» =================== */
  // ---------- Pasar de canción deslizando (o con las flechas) ----------
  function irCancion(delta) {
    if (!S.detalle || S.detalle.tipo !== 'cancion') return;
    const l = S.data.canciones, i = l.findIndex(c => c.id === S.detalle.id), n = l[i + delta];
    if (!n) { toast(delta > 0 ? 'Es la última canción' : 'Es la primera canción'); return; }
    pararHerramientas(); store.set('pistaDeslizar', 1);
    S.detalle = { tipo: 'cancion', id: n.id }; S.instDetalle = null;
    const p = document.getElementById('panel'); p.dataset.key = '';
    renderPanel(); p.scrollTop = 0;
    const inn = p.querySelector('.panel-inner');
    if (inn) { inn.classList.remove('sl-izq', 'sl-der'); void inn.offsetWidth; inn.classList.add(delta > 0 ? 'sl-izq' : 'sl-der'); }
    store.set('pistaDeslizar', 1);
  }
  function navCancion(c) {
    const l = S.data.canciones, i = l.indexOf(c);
    if (i < 0) return '';
    return `<div class="can-nav"><button class="icon-btn" data-act="can-prev" ${i === 0 ? 'disabled' : ''} aria-label="Canción anterior">‹</button>
      <span>${i + 1} / ${l.length}${store.get('pistaDeslizar', 0) ? '' : ' · desliza ← → para cambiar'}</span>
      <button class="icon-btn" data-act="can-next" ${i === l.length - 1 ? 'disabled' : ''} aria-label="Canción siguiente">›</button></div>`;
  }
  function indiceCancion() {
    const ir = [['letra', 'Letra'], ['metro', 'Metrónomo'], ['practica', 'Práctica'], ['material', 'Material'], ['notas', 'Mis notas']];
    return `<div class="can-ir">${ir.map(([k, t]) => `<button class="chip-f" data-ir="${k}">${t}</button>`).join('')}</div>`;
  }
  const IR_TEXTO = { progreso: /c[oó]mo la llevas/i, letra: /letra/i, metro: /metr[oó]nomo/i, practica: /apuntar pr[aá]ctica|pr[aá]ctica/i, material: /material por instrumento/i, notas: /mis notas/i };

  // ---------- Cada lunes: «¿Qué días te viene bien ensayar esta semana?» ----------
  const FRANJAS = [['m', 'Mañana', '10:00', '13:00', '🌅'], ['t', 'Tarde', '17:00', '20:00', '🌇'], ['n', 'Noche', '20:00', '23:00', '🌙']];
  const claveSemana = () => isoDay(new Date(inicioSemana()));
  function diasSemana() {
    const ini = new Date(inicioSemana()), hoy = isoDay(new Date());
    return Array.from({ length: 7 }, (_, i) => { const d = new Date(ini); d.setDate(d.getDate() + i); const k = isoDay(d); return { k, d, pasado: k < hoy }; });
  }
  function semDispDe(k) {
    const v = (S.semdisp || {})[k] || {};
    return Object.fromEntries(Object.entries(v).map(([n, r]) => [n, { no: r.respuesta === 'no', sel: new Set(String(r.detalle || '').split(',').filter(Boolean)) }]));
  }
  function rankingSemana(k) {
    const v = semDispDe(k), dias = diasSemana().filter(d => !d.pasado), out = [];
    for (const d of dias) for (const f of FRANJAS) { if (franjaPasada(d, f)) continue; const quien = Object.entries(v).filter(([, x]) => x.sel.has(d.k + '|' + f[0])).map(([n]) => n); if (quien.length) out.push({ d, f, quien }); }
    return out.sort((a, b) => b.quien.length - a.quien.length || a.d.k.localeCompare(b.d.k));
  }
  const franjaPasada = (d, f) => d.k === isoDay(new Date()) && new Date() >= toDate(d.k, f[3]);
  const nomFranja = (x) => `${fmt(x.d.d, { weekday: 'long' })} ${x.d.d.getDate()} por la ${x.f[1].toLowerCase()}`;
  function quedanDias() { return diasSemana().filter(d => !d.pasado).length; }
  function abrirSemDisp() {
    const k = claveSemana(), mio = semDispDe(k)[S.perfil.nombre];
    S.sdBorr = { k, sel: new Set(mio ? mio.sel : []) };
    pintarSemDisp(); if (sdPreguntada() < k) { store.set('sdPreguntada', k); apuntarVisto({ sd: k }); }
  }
  function pintarSemDisp() {
    const m = document.getElementById('modal'), B = S.sdBorr; if (!B) return;
    const lunes = new Date().getDay() === 1;
    m.innerHTML = `<div class="modal-in sd">
      <div class="nov-top"><span class="nov-k">🗓️ Esta semana</span><button class="mini" data-act="sd-luego" aria-label="Cerrar">✕</button></div>
      <div class="nov-escena v-escena">${ceratiImg('nov-cer')}<div class="nov-bocadillo"><p>${lunes ? '¡Lunes! ' : ''}¿Qué días te viene bien ensayar esta semana? Toca las franjas que puedas.</p></div></div>
      <div class="sd-grid">${diasSemana().filter(d => !d.pasado).map(d => `<div class="sd-dia"><b>${esc(cap1(fmt(d.d, { weekday: 'short' })))}<small>${d.d.getDate()}</small></b>
        ${FRANJAS.map(f => franjaPasada(d, f) ? `<span class="sd-f pasada"><span>${f[4]}</span>${f[1]}</span>` : `<button class="sd-f ${B.sel.has(d.k + '|' + f[0]) ? 'on' : ''}" data-sdf="${d.k}|${f[0]}" aria-pressed="${B.sel.has(d.k + '|' + f[0])}"><span>${f[4]}</span>${f[1]}</button>`).join('')}</div>`).join('')}</div>
      <p class="hint" style="margin:8px 0 10px">Mañana 10–13 h · Tarde 17–20 h · Noche 20–23 h. Samuel verá el mejor hueco.</p>
      <div class="btns2"><button class="btn sec" data-act="sd-nada">Esta semana no puedo</button><button class="btn" data-act="sd-guardar">${B.sel.size ? `Guardar (${B.sel.size})` : 'Guardar'}</button></div>
    </div>`;
    m.classList.add('open');
  }
  function guardarSemDisp(nada) {
    const B = S.sdBorr; if (!B || S.guardando) return;
    if (!nada && !B.sel.size) { toast('Toca al menos una franja, o «Esta semana no puedo»'); return; }
    S.guardando = true;
    enviarRespuesta({ tipo: 'semdisp', ensayo: B.k, respuesta: nada ? 'no' : 'ok', detalle: nada ? '' : [...B.sel].sort().join(',') })
      .then(() => { document.getElementById('modal').classList.remove('open'); S.sdBorr = null; toast(nada ? '🦝 Apuntado: esta semana no puedes. ¡Otra vez será!' : '🦝 ¡Gracias! Se lo cuento a Samuel'); if (window.ARTE) ARTE.sonido('acorde'); })
      .catch(err => toast('No se pudo guardar: ' + err.message)).finally(() => { S.guardando = false; render(); });
  }
  function seccionSemDisp() {
    const k = claveSemana(), v = semDispDe(k), ms = (CFG.miembros || []).map(m => m.nombre), yo = S.perfil.nombre;
    const rk = rankingSemana(k), top = rk[0];
    const sin = ms.filter(n => !v[n]), nopueden = ms.filter(n => v[n] && v[n].no);
    const frase = !Object.keys(v).length ? 'Todavía nadie ha dicho qué días le vienen bien. ¡Sé el primero!'
      : top ? `Lo mejor de momento: ${nomFranja(top)} (${top.quien.length} de ${ms.length}).${sin.length ? ` Faltan ${sin.length} por responder.` : ' ¡Ya ha respondido todo el mundo!'}`
      : 'Nadie tiene huecos esta semana… 🥲';
    const dias = diasSemana().filter(d => !d.pasado);
    return `<h1 class="h-title" style="margin:6px 0 4px">¿Cuándo ensayamos?</h1>
      <div class="nov-escena v-escena">${ceratiImg('nov-cer')}<div class="nov-bocadillo"><p>${esc(frase)}</p></div></div>
      ${respuestasOK() && yo ? `<button class="btn ${v[yo] ? 'sec' : ''}" data-act="sd-abrir" style="margin:6px 0 10px">${v[yo] ? '✏️ Cambiar mis días' : '🗓️ Decir qué días puedo'}</button>` : ''}
      ${rk.length ? `<div class="section-label"><span>🏆 Mejores huecos</span></div>
        ${rk.slice(0, 3).map((x, i) => `<div class="sd-top ${i === 0 ? 'mejor' : ''}"><span class="sd-medalla">${['🥇', '🥈', '🥉'][i]}</span><span class="sd-t"><b>${esc(cap1(nomFranja(x)))}</b><small>${x.quien.length} de ${ms.length}: ${x.quien.map(n => esc(apodoDe(n))).join(', ')}</small></span>
          ${puedeCal() && !(S.data.eventos || []).some(e => e.fecha === x.d.k) ? `<button class="mini pri" data-act="sd-crear" data-sdk="${x.d.k}|${x.f[0]}">📅 Crear</button>` : (S.data.eventos || []).some(e => e.fecha === x.d.k) ? '<span class="chip">Ya hay ensayo</span>' : ''}</div>`).join('')}` : ''}
      <div class="section-label"><span>Toda la semana</span><small>cuántos pueden</small></div>
      <div class="sd-mapa"><span></span>${FRANJAS.map(f => `<b>${f[4]} ${f[1]}</b>`).join('')}
        ${dias.map(d => `<b class="sd-d">${esc(cap1(fmt(d.d, { weekday: 'short' })))} ${d.d.getDate()}</b>${FRANJAS.map(f => { const n = Object.values(v).filter(x => x.sel.has(d.k + '|' + f[0])).length; return `<span class="sd-c" style="--p:${ms.length ? n / ms.length : 0}">${n || ''}</span>`; }).join('')}`).join('')}</div>
      ${nopueden.length ? `<p class="hint">🙅 Esta semana no pueden: ${nopueden.map(n => esc(apodoDe(n))).join(', ')}</p>` : ''}
      ${sin.length ? `<p class="hint">⏳ Sin responder: ${sin.map(n => esc(apodoDe(n))).join(', ')}</p>` : ''}`;
  }
  function tarjetaSemDisp() {
    const yo = S.perfil.nombre; if (!yo || !respuestasOK() || quedanDias() < 1 || (S.cargando && S.origen !== 'sheets')) return '';
    const k = claveSemana(), v = semDispDe(k);
    if (!v[yo]) return `<div class="cer-asis">${ceratiImg('cer-asis-av')}<div class="cer-asis-c"><p>🗓️ ¿Qué días te viene bien ensayar esta semana?</p><small>Toca las franjas que puedas y Samuel verá el mejor hueco.</small>
      <div class="cer-asis-b"><button class="mini pri" data-act="sd-abrir">Responder</button><button class="mini" data-sec="semdisp">Ver cómo va</button></div></div></div>`;
    return '';
  }
  // Para Samuel: cuando ya hay respuestas y aún no hay ensayo esta semana
  function tarjetaSemDispAdmin() {
    if (!puedeCal()) return '';
    const k = claveSemana(), rk = rankingSemana(k), top = rk[0];
    if (!top || top.quien.length < 2) return '';
    const hay = (S.data.eventos || []).some(e => diasSemana().some(d => !d.pasado && d.k === e.fecha));
    if (hay || store.get('sdAdminVisto', '') === k) return '';
    return `<div class="cer-asis">${ceratiImg('cer-asis-av')}<div class="cer-asis-c"><p>🗓️ Esta semana el mejor hueco es el ${esc(nomFranja(top))}: pueden ${top.quien.length} de ${(CFG.miembros || []).length}.</p>
      <div class="cer-asis-b"><button class="mini pri" data-act="sd-crear" data-sdk="${top.d.k}|${top.f[0]}">📅 Crear el ensayo</button><button class="mini" data-sec="semdisp">Ver todo</button><button class="mini" data-act="sd-admin-visto">Luego</button></div></div></div>`;
  }

  /* ---------- Fondos de Resakon: originales, en el espíritu del cine clásico, la fantasía épica y nuestro rock ---------- */
  const FONDOS_APP = [
    ['cine-negro', 'Cine negro', 'cine'],
    ['oeste', 'Atardecer del oeste', 'cine'],
    ['ciencia-ficcion', 'Ciencia ficción retro', 'cine'],
    ['gran-musical', 'Gran musical', 'cine'],
    ['cine-mudo', 'Cine mudo', 'cine'],
    ['ceniza-bruma', 'Ceniza y bruma', 'fantasia'],
    ['tormenta-luz', 'Tormenta de luz', 'fantasia'],
    ['mesetas', 'Mesetas y abismos', 'fantasia'],
    ['mar-estrellas', 'Mar de polvo de estrellas', 'fantasia'],
    ['neon-80', 'Neón ochentero', 'rock'],
    ['garaje', 'Local de ensayo', 'rock'],
    ['rock-gotico', 'Rock gótico', 'rock'],
    ['carretera', 'Carretera de noche', 'rock'],
    ['psicodelico', 'Psicodélico', 'rock'],
    ['escenario', 'Luces de escenario', 'rock']
  ];
  const GRUPOS_FONDO = [['cine', '🎬 Cine clásico'], ['fantasia', '📚 Fantasía épica'], ['rock', '🎸 Nuestro rock']];
  const rutaFondo = (k) => `img/fondos/${k}.jpg`;
  /* ---------- 🦝 Icono de temporada: Cerati Jr. se disfraza según la época ---------- */
  const ICONOS_TEMP = [
    ['navidad', 'Navidad', '🎄', '1–30 dic'], ['anonuevo', 'Año nuevo', '🥂', '31 dic–2 ene'], ['reyes', 'Reyes', '👑', '3–6 ene'],
    ['sanvalentin', 'San Valentín', '💘', '12–14 feb'], ['fallas', 'Fallas', '🔥', '1–19 mar'], ['pascua', 'Pascua', '🪁', 'Semana Santa y Pascua'],
    ['santjoan', 'Sant Joan', '🎆', '20–24 jun'], ['verano', 'Verano', '☀️', 'julio y agosto'], ['halloween', 'Halloween', '🎃', '27 oct–1 nov'],
    ['aniversario', 'Aniversario', '🎉', 'el día del primer ensayo y 2 más']];
  function domingoPascua(y) {   // algoritmo de Meeus/Butcher (calendario gregoriano)
    const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3);
    const h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
    const mes = Math.floor((h + l - 7 * m + 114) / 31), dia = ((h + l - 7 * m + 114) % 31) + 1;
    return new Date(y, mes - 1, dia);
  }
  function temporadaDe(fecha) {
    const f = fecha || new Date(), d = new Date(f.getFullYear(), f.getMonth(), f.getDate()), y = d.getFullYear(), md = (d.getMonth() + 1) * 100 + d.getDate();
    const pe = S.data ? primerEnsayo() : '';
    if (pe && y > +pe.slice(0, 4)) { const dif = Math.round((d - new Date(y, +pe.slice(5, 7) - 1, +pe.slice(8, 10))) / 864e5); if (dif >= 0 && dif <= 2) return 'aniversario'; }
    if (md >= 1231 || md <= 102) return 'anonuevo';
    if (md >= 1201) return 'navidad';
    if (md >= 103 && md <= 106) return 'reyes';
    if (md >= 212 && md <= 214) return 'sanvalentin';
    if (md >= 301 && md <= 319) return 'fallas';
    const dp = Math.round((d - domingoPascua(y)) / 864e5); if (dp >= -3 && dp <= 8) return 'pascua';
    if (md >= 620 && md <= 624) return 'santjoan';
    if (md >= 701 && md <= 831) return 'verano';
    if (md >= 1027 && md <= 1101) return 'halloween';
    return 'normal';
  }
  const iconoValido = (k) => k === 'normal' || ICONOS_TEMP.some(x => x[0] === k);
  const iconoElegido = () => { const k = !S.iconoApp || S.iconoApp === 'auto' ? temporadaDe() : S.iconoApp; return iconoValido(k) ? k : 'normal'; };
  const rutaIcono = (k) => k === 'normal' ? 'img/icon-192.png' : `img/iconos/${k}.png`;
  const nombreIcono = (k) => k === 'normal' ? 'Normal' : ((ICONOS_TEMP.find(x => x[0] === k) || [])[1] || k);
  let iconoPuesto = '';
  function aplicarIcono() {
    const k = iconoElegido();
    if (k === iconoPuesto) return;
    iconoPuesto = k;
    document.querySelectorAll('link[rel="icon"], link[rel="apple-touch-icon"]').forEach(l => { l.href = rutaIcono(k); });
    const P = plugin('IconoResakon');
    if (P && P.poner) P.poner({ nombre: k }).catch(() => {});
    // Cerati avisa una vez cada temporada (solo en automático)
    if (k !== 'normal' && (S.iconoApp || 'auto') === 'auto' && S.perfil.nombre) {
      const id = k + '-' + new Date().getFullYear();
      if (store.get('iconoAvisado', '') !== id) {
        store.set('iconoAvisado', id);
        setTimeout(() => toast(`🦝 Me he vestido de ${nombreIcono(k)}${isNative ? ': el icono de la app cambia cuando salgas de ella' : ': mira el icono de la pestaña'}`), 2500);
      }
    }
  }
  function galeriaIconos() {
    const sel = S.iconoApp || 'auto', hoy = temporadaDe();
    const it = (k, img, t, sub) => `<button class="ico-it ${sel === k ? 'on' : ''}" data-iconoapp="${k}" aria-label="Icono: ${esc(t)}"><img src="${rutaIcono(img)}" alt="" loading="lazy"><b>${esc(t)}</b><small>${esc(sub)}</small></button>`;
    return `<div class="section-label" style="margin-top:18px"><span>🦝 Icono de la app</span></div>
      <p class="hint" style="margin-top:0">Cerati Jr. se disfraza según la época. ${isNative ? 'El icono cambia cuando sales de la app; en algunos móviles el acceso de la pantalla de inicio se recoloca o hay que volver a ponerlo desde el cajón de apps.' : 'En la web cambia el icono de la pestaña; el de la pantalla de inicio del iPhone no se puede cambiar una vez añadido.'}</p>
      <div class="icos">${it('auto', hoy, 'Automático', 'Ahora: ' + nombreIcono(hoy))}${it('normal', 'normal', 'Normal', 'Todo el año')}${ICONOS_TEMP.map(([k, n, e, f]) => it(k, k, e + ' ' + n, f)).join('')}</div>`;
  }
  function galeriaFondos() {
    return `<div class="section-label"><span>Fondos de Resakon</span><small>${FONDOS_APP.length}</small></div>
      ${GRUPOS_FONDO.map(([g, t]) => `<p class="fapp-g">${t}</p><div class="fapp">${FONDOS_APP.filter(f => f[2] === g).map(([k, n]) => `<button class="fapp-it ${fondoURL === rutaFondo(k) ? 'on' : ''}" data-fondoapp="${k}" aria-label="Fondo: ${esc(n)}"><img src="img/fondos/mini/${k}.jpg" alt="" loading="lazy"><span>${esc(n)}</span></button>`).join('')}</div>`).join('')}
      <p class="hint">Dibujados para la app. Al elegir uno se ajusta cuánto se ve para que el texto se lea bien; lo puedes cambiar arriba.</p>`;
  }
  async function ponerFondoApp(k) {
    if (!FONDOS_APP.some(f => f[0] === k)) return;
    const ruta = rutaFondo(k);
    try { await BD.set('fondo', ruta); } catch { store.set('fondo', ruta); }
    if (!S.hayFondo) { S.velo = 0.6; store.set('velo', S.velo); }
    await cargarFondo(); subirFondo(ruta); aparienciaCambiada();
    toast('Fondo: ' + FONDOS_APP.find(f => f[0] === k)[1] + ' 🖼️');
    const p = document.getElementById('panel'); if (p) { p.dataset.key = ''; renderPanel(); }
  }

  /* ---------- Personalización y chat leído también en la hoja ----------
     En la navegación privada del iPhone (y si alguien borra datos) el móvil lo olvida todo al cerrar.
     Así, al volver a entrar, la app recupera tu tema, colores, letra, fondo y hasta dónde leíste el chat. */
  const AP_CLAVES = { tema: 's', color: 's', tamLetra: 's', letraTipo: 's', patron: 's', estiloIco: 's', estilo: 's', velo: 'n', decoracion: 'b', iconoApp: 's' };
  let tAp = null, apRevisado = false;
  function aparienciaCambiada() { store.set('aparLocal', 1); clearTimeout(tAp); tAp = setTimeout(subirApariencia, 4000); }
  function aparienciaActual() { const o = {}; Object.keys(AP_CLAVES).forEach(k => { o[k] = S[k]; }); o.inst = S.perfil.inst || ''; return JSON.stringify(o); }
  function subirApariencia() {
    if (!S.perfil.nombre || !respuestasOK()) return;
    const v = aparienciaActual(); if (v === store.get('aparSubida', '')) return;
    enviarRespuesta({ tipo: 'apariencia', ensayo: '', respuesta: '', detalle: v }).then(() => store.set('aparSubida', v)).catch(() => {});
  }
  function restaurarApariencia() {
    const yo = S.perfil.nombre; if (apRevisado || !yo || S.cargando || S.origen !== 'sheets') return;
    apRevisado = true;
    let algo = false;
    const r = (S.aparRemota || {})[yo];
    if (r && !store.get('aparLocal', 0)) {
      const o = leerJSON(r) || {};
      for (const [k, t] of Object.entries(AP_CLAVES)) {
        const v = o[k];
        if ((t === 's' && typeof v === 'string' && v.length < 30) || (t === 'n' && typeof v === 'number' && v >= 0 && v <= 1.5) || (t === 'b' && typeof v === 'boolean')) { if (S[k] !== v) algo = true; S[k] = v; store.set(k, v); }
      }
      if (typeof o.inst === 'string' && o.inst && INSTR_BY_ID[o.inst] && !S.perfil.inst) { S.perfil.inst = o.inst; guardarPerfil(); }
      store.set('aparLocal', 1); store.set('aparSubida', r);
      if (algo) { aplicarTema(); aplicarFondo(); aplicarIcono(); }
    }
    const f = (S.fondoRemoto || {})[yo];
    if (f && /^img\/fondos\/[a-z0-9-]+\.jpg$/.test(f) && !fondoURL && !store.get('fondoLocal', 0)) {
      store.set('fondoLocal', 1);
      BD.set('fondo', f).catch(() => store.set('fondo', f)).then(cargarFondo).then(() => toast('🦝 He recuperado tu personalización y tu fondo')).catch(() => {});
      return;
    }
    if (f && /^data:image\/(jpeg|png|webp);base64,/.test(f) && !fondoURL && !store.get('fondoLocal', 0)) {
      store.set('fondoLocal', 1);
      fetch(f).then(x => x.blob()).then(bl => BD.set('fondo', bl).catch(() => store.set('fondo', f))).then(cargarFondo).then(() => toast('🦝 He recuperado tu personalización y tu fondo')).catch(() => {});
      return;
    }
    if (algo) toast('🦝 He recuperado tu personalización');
  }
  // El fondo se sube en pequeño (una celda de la hoja admite ~50.000 caracteres)
  function fondoPequeno(dataURL) {
    return new Promise((ok) => {
      const img = new Image();
      img.onload = () => {
        for (const [w, q] of [[560, .55], [460, .5], [380, .45], [300, .4]]) {
          const k = Math.min(1, w / Math.max(img.width, img.height)), c = document.createElement('canvas');
          c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
          c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
          const d = c.toDataURL('image/jpeg', q); if (d.length < 45000) return ok(d);
        }
        ok('');
      };
      img.onerror = () => ok('');
      img.src = dataURL;
    });
  }
  async function subirFondo(dataURL) {
    store.set('fondoLocal', 1);
    if (!S.perfil.nombre || !respuestasOK()) return;
    const d = !dataURL ? '' : /^img\/fondos\/[a-z0-9-]+\.jpg$/.test(dataURL) ? dataURL : await fondoPequeno(dataURL);
    if (dataURL && !d) return;
    enviarRespuesta({ tipo: 'fondo', ensayo: '', respuesta: '', detalle: d }).catch(() => {});
  }
  // Lo que ya te ha enseñado Cerati (novedades vistas y pregunta de la semana), también desde la hoja
  const novVista = () => Math.max(store.get('novedadVista', 0), ((S.vistoR || {})[S.perfil.nombre] || {}).nov || 0);
  const sdPreguntada = () => { const a = store.get('sdPreguntada', ''), b = ((S.vistoR || {})[S.perfil.nombre] || {}).sd || ''; return a > b ? a : b; };
  function apuntarVisto(cambio) {
    if (!S.perfil.nombre || !respuestasOK()) return;
    const v = { nov: novVista(), sd: sdPreguntada(), ...cambio };
    (S.vistoR = S.vistoR || {})[S.perfil.nombre] = v;
    enviarRespuesta({ tipo: 'visto', ensayo: '', respuesta: '', detalle: JSON.stringify(v) }).catch(() => {});
  }
  const ultimoMioChat = () => { const yo = S.perfil.nombre; return Math.max(0, ...(S.chat || []).filter(m => m.autor === yo).map(m => m.t)); };

  /* ---------- Sin conexión: lo que se apunta se guarda en el móvil y se envía al volver la red ---------- */
  const esFalloRed = (err) => !navigator.onLine || err instanceof TypeError || /failed to fetch|networkerror|load failed|network|internet/i.test(String(err && err.message || ''));
  const enCola = () => store.get('misRespuestas', []).filter(l => l.cola).length;
  let vaciando = false;
  async function vaciarCola() {
    const f = formCfg();
    if (!f || vaciando || !enCola()) return 0;
    vaciando = true; let ok = 0; const hechos = []; let fallo = '';
    try {
      for (const l of store.get('misRespuestas', []).filter(x => x.cola)) {
        const body = new URLSearchParams();
        for (const k of ['nombre', 'tipo', 'ensayo', 'respuesta', 'detalle']) if (f.campos[k]) body.append(f.campos[k], l[k] ?? '');
        try { await postFormulario(f, body); ok++; hechos.push(l); }
        catch (err) { if (esFalloRed(err)) { fallo = String(err && err.message || err).slice(0, 120) || 'sin conexión'; break; } hechos.push(l); }     // si Google lo rechaza, lo reintenta el reenvío normal
      }
    } finally {
      // Se vuelve a leer por si mientras tanto se apuntó algo más
      const loc = store.get('misRespuestas', []), ahora = Date.now();
      hechos.forEach(h => { const x = loc.find(y => y.cola && y.t === h.t && firmaResp(y) === firmaResp(h)); if (x) { delete x.cola; delete x.err; delete x.intentos; x.env = 1; x.t = ahora; x.ult = ahora; } });
      if (fallo) loc.filter(y => y.cola).forEach(y => { y.intentos = (y.intentos || 0) + 1; y.err = fallo; });
      store.set('misRespuestas', loc); vaciando = false;
    }
    if (ok) { toast(`📶 Conexión recuperada: enviado${ok > 1 ? 's' : ''} ${ok} cambio${ok > 1 ? 's' : ''} que apuntaste sin red`); procesarRespuestas(); render(); }
    return ok;
  }

  /* ---------- Ensayos directamente en el calendario del móvil (solo APK de Android) ---------- */
  const calNativo = () => plugin('CalendarioResakon');
  function eventosCalNativo() {
    const desde = new Date(); desde.setDate(desde.getDate() - 60); const d0 = isoDay(desde);
    return (S.data.eventos || []).filter(e => e.fecha >= d0).map(e => {
      const gig = e.tipo === 'concierto';
      const canc = (e.canciones || []).map(id => (cancion(id) || {}).titulo).filter(Boolean);
      const notas = [canc.length ? 'Canciones: ' + canc.join(', ') : '', e.notas || '', 'Responde si vas en la app de Resakon.'].filter(Boolean).join('\n\n');
      const base = { titulo: gig ? `🎤 Concierto${e.lugar ? ': ' + e.lugar : ''} · Resakon` : `🎸 ${e.tipoLabel || 'Ensayo'} · Resakon`, lugar: e.lugar || '', notas, fecha: e.fecha };
      if (!e.inicio) return { ...base, todoDia: true };
      const ini = toDate(e.fecha, e.inicio);
      let fin = e.fin && e.fin > e.inicio ? toDate(e.fecha, e.fin) : new Date(ini.getTime() + (gig ? 3 : 2) * 3600000);
      return { ...base, inicio: ini.getTime(), fin: fin.getTime() };
    });
  }
  let calUltimo = '';
  async function sincronizarCalNativo(pedir) {
    const P = calNativo(); if (!P || !store.get('calNativo', false)) return null;
    const evs = eventosCalNativo(), v = JSON.stringify(evs);
    if (!pedir && v === calUltimo) return null;
    const r = await P.sincronizar({ eventos: evs, pedir: !!pedir });
    calUltimo = v;
    return r;
  }
  function actualizarCalNativo() { if (isNative && store.get('calNativo', false)) sincronizarCalNativo(false).catch(() => {}); }
  async function alternarCalNativo() {
    const P = calNativo();
    if (!P) return toast('Esta APK aún no lo trae: instala la última versión');
    if (store.get('calNativo', false)) {
      store.set('calNativo', false); calUltimo = '';
      try { await P.quitar(); toast('Quitado el calendario «Resakon» del móvil'); } catch (e) { toast('No se pudo quitar: ' + e.message); }
      return render();
    }
    store.set('calNativo', true);
    try { const r = await sincronizarCalNativo(true); toast(`📅 ${(r && r.n) || 0} ensayos y conciertos en el calendario «Resakon» del móvil`); }
    catch (e) { store.set('calNativo', false); toast(/permiso/i.test(e.message) ? 'Sin permiso de calendario: actívalo en Ajustes → Apps → Resakon → Permisos' : 'No se pudo: ' + e.message); }
    render();
  }

  /* ---------- Suscribirse al calendario desde el móvil (calendario.ics que publica GitHub varias veces al día) ---------- */
  function filaCalNativo() {
    if (!isNative) return '';
    return `<div class="row"><div class="rt">📅 Ensayos en el calendario del móvil<small>${store.get('calNativo', false) ? 'Activado: salen en el calendario «Resakon» y se actualizan al momento' : 'Crea el calendario «Resakon» en tu móvil, sin pasar por Google'}</small></div>
      <button class="switch ${store.get('calNativo', false) ? 'on' : ''}" data-act="t-calnativo" aria-label="Ensayos en el calendario del móvil"></button></div>`;
  }
  function urlCalendario() { const [o, r] = String(CFG.repo || 'secr-ubw/Resakon').split('/'); return CFG.calendarioIcs || `https://${o.toLowerCase()}.github.io/${r}/calendario.ics`; }
  function seccionSuscribir() {
    const u = urlCalendario(), wc = u.replace(/^https:/, 'webcal:');
    const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
    const google = 'https://calendar.google.com/calendar/r?cid=' + encodeURIComponent(wc);
    return `<h1 class="h-title" style="margin:6px 0 4px">Calendario en tu móvil</h1>
      ${isNative ? `<div class="cal-nativo"><b>Lo más rápido en esta app</b>${filaCalNativo()}<p class="hint" style="margin:4px 0 0">Los cambios llegan al momento. También puedes suscribirte con Google (abajo) si lo prefieres.</p></div>` : ''}<p class="hint" style="margin-top:0">Suscríbete una vez y los ensayos y conciertos de Resakon aparecen en el calendario de tu móvil, junto a tus cosas. Se actualizan solos y te avisan con las alarmas normales del móvil, aunque no abras la app.</p>
      <div class="sub-ops">
        <button class="sub-op ${ios ? 'rec' : ''}" data-webcal="${esc(wc)}"><span>🍎</span><b>iPhone / iPad / Mac</b><small>Se abre el Calendario y pulsas «Suscribirse»</small></button>
        <button class="sub-op ${ios ? '' : 'rec'}" data-url="${esc(google)}"><span>📅</span><b>Google Calendar (Android)</b><small>Se abre Google Calendar y pulsas «Añadir»</small></button>
        <button class="sub-op" data-copiar-txt="${esc(u)}"><span>🔗</span><b>Copiar el enlace</b><small>Para Outlook u otros calendarios: «Añadir calendario desde URL»</small></button>
      </div>
      <div class="section-label"><span>Bueno saber</span></div>
      <div class="aviso">⏱️ <b>Google Calendar</b> tarda en actualizar (a veces hasta un día). Si te urge un cambio, mira la app: ahí está al momento. En el iPhone los cambios también pueden tardar unas horas.</div>
      <div class="aviso">📱 En <b>Android</b>, si el botón de Google no te deja añadirlo, abre <b>calendar.google.com</b> en el navegador → «Otros calendarios» → «＋» → «Desde URL» y pega el enlace. Luego en la app de Google Calendar → ☰ → activa «Resakon».</div>
      <div class="aviso">🔕 Para dejar de verlo, borra el calendario «Resakon» de tu app de calendario. La asistencia se sigue confirmando en esta app.</div>`;
  }

  /* ---------- Botón «＋» de la barra de abajo ---------- */
  function opcionesAnadir() {
    const adm = puedeEditar() || puedeCaja() || puedeTab();
    const o = [
      ['idea', '💡', 'Idea', 'Para una canción, un álbum, una letra…'],
      ['rec', '⭐', 'Recomendación', 'Canciones para tocar o escuchar'],
      ['practica', '⏱️', 'Práctica', 'Apunta lo que has practicado'],
      ['propuesta', '🎵', 'Proponer canción', 'Para votarla entre todos'],
      ['fecha', '🗓️', 'Votar fechas', 'Para buscar cuándo podéis todos'],
      ['compra', '🛒', 'Algo que hace falta', 'Cuerdas, baquetas, cables…'],
      ['prestamo', '🤝', 'Préstamo', 'Material que has prestado o te han dejado'],
      ['contacto', '📇', 'Contacto', 'Salas, técnicos, otros grupos…'],
      ['post', '📣', 'Publicación', 'Idea para las redes']
    ];
    if (adm) o.unshift(...[
      puedeCal() && ['evento', '📅', 'Ensayo o concierto', 'Al calendario de todos'],
      puedeCan() && ['cancion', '🎶', 'Canción al setlist', 'Con tono, tempo y letra'],
      puedeCan() && ['carpeta', '📁', 'Carpeta del repertorio', 'Con una lista de canciones'],
      puedeCan() && ['acarpeta', '➕', 'Canciones a una carpeta', 'Lo que ya os sabéis'],
      puedeCaja() && ['caja', '💶', 'Dinero en la caja', 'Entrada o gasto'],
      puedeTab() && ['aviso', '📌', 'Aviso en el tablón', 'Para que lo vea toda la banda'],
      esAdmin() && ['miembro', '👤', 'Miembro', 'Alguien nuevo en la banda']].filter(Boolean));
    return o;
  }
  function menuAnadir() {
    const m = document.getElementById('modal');
    const ops = opcionesAnadir(), nG = ops.findIndex(o => o[0] === 'idea');
    const bloque = (arr) => `<div class="mas-grid">${arr.map(([k, e, t, d]) => `<button class="mas-op" data-mas="${k}"><span class="mas-e">${e}</span><b>${esc(t)}</b><small>${esc(d)}</small></button>`).join('')}</div>`;
    m.innerHTML = `<div class="modal-in">
      <div class="eq-head"><b style="text-transform:none;font-size:22px">¿Qué quieres añadir?</b><button class="mini" data-act="cerrar-modal">✕</button></div>
      ${nG > 0 ? `<div class="section-label"><span>${esAdmin() ? `Solo tú (${esc(ADMIN())})` : '🔑 Con tus permisos'}</span></div>${bloque(ops.slice(0, nG))}<div class="section-label"><span>Para todos</span></div>${bloque(ops.slice(nG))}` : bloque(ops)}
    </div>`;
    m.classList.add('open');
    vibrar(8);
  }
  function irYPulsar(sec, sel) {
    S.view = 'banda'; store.set('view', S.view); S.detalle = null; S.pila = []; render();
    abrirDetalle('seccion', sec);
    if (sel) setTimeout(() => { const b = document.querySelector('#panel ' + sel); if (b) b.click(); }, 80);
  }
  function elegirCarpeta() {
    const cs = S.carpetas || [];
    if (!cs.length) { editorCarpeta('nueva'); return; }
    if (cs.length === 1) { anadirACarpeta(cs[0].id); return; }
    const m = document.getElementById('modal');
    m.innerHTML = `<div class="modal-in"><div class="eq-head"><b style="text-transform:none;font-size:22px">¿A qué carpeta?</b><button class="mini" data-act="cerrar-modal">✕</button></div>
      <div class="carps">${cs.map(c => `<button class="carp" data-carpadd="${esc(c.id)}" style="--cc:${c.color}"><span class="carp-tab"></span><span class="carp-e">${c.emoji}</span><b>${esc(c.nombre)}</b><small>${c.canciones.length} canciones</small></button>`).join('')}</div></div>`;
    m.classList.add('open');
  }
  function accionAnadir(k) {
    document.getElementById('modal').classList.remove('open');
    if (!S.perfil.nombre) { toast('Primero elige quién eres en «Yo»'); return; }
    switch (k) {
      case 'evento': S.view = 'calendario'; store.set('view', S.view); S.detalle = null; S.pila = []; render(); abrirDetalle('form', { fecha: S.diaSel || null }); break;
      case 'cancion': editorCancion('nueva'); break;
      case 'carpeta': editorCarpeta('nueva'); break;
      case 'acarpeta': elegirCarpeta(); break;
      case 'caja': irYPulsar('caja', '[data-caja="nuevo-in"]'); break;
      case 'aviso': irYPulsar('avisos'); editorAviso('nuevo'); break;
      case 'miembro': irYPulsar('maestro'); S.mbEdit = ''; renderPanel(true); setTimeout(() => { const i = document.getElementById('mb-nombre'); if (i) { i.scrollIntoView({ block: 'center' }); i.focus(); } }, 120); break;
      case 'idea': editorIdea('nueva'); break;
      case 'rec': irYPulsar('recs'); editorRec('nueva'); break;
      case 'practica': irYPulsar('practica'); break;
      case 'propuesta': irYPulsar('votos', '[data-act="proponer"]'); break;
      case 'fecha': irYPulsar('fechas'); break;
      case 'compra': irYPulsar('semana'); editorCompra(null); break;
      case 'prestamo': irYPulsar('prestamos', '[data-prestamo="nuevo"]'); break;
      case 'contacto': irYPulsar('contactos', '[data-contacto="nuevo"]'); break;
      case 'post': irYPulsar('redes', '[data-post="nuevo"]'); break;
    }
  }

  function seccionGestionCanciones() {
    if (!puedeCan()) return '<p class="empty-state">Solo Samuel y los coordinadores pueden cambiar las canciones.</p>';
    const cs = S.data.canciones;
    if (S.ordenBorr) return `<h1 class="h-title" style="margin:6px 0 4px">Cambiar el orden</h1>
      <div class="orden-barra"><p>Arrastra con <b>≡</b>, usa las flechas o toca el número para mandarla a otra posición. No se guarda nada hasta que pulses «Guardar».</p>
        <div class="btns2"><button class="btn sec" data-act="orden-cancelar">Cancelar</button><button class="btn" data-act="orden-guardar" ${ordenCambiado() ? '' : 'disabled'}>Guardar orden</button></div></div>
      <div class="gcan orden" id="gcan-orden">${listaOrden()}</div>`;
    return `<h1 class="h-title" style="margin:6px 0 4px">Canciones del setlist</h1>
      <p class="hint" style="margin-top:0">Añade, cambia, quita o reordena. Cada cambio se firma (te pide la contraseña como mucho cada ${MIN_FIRMA} min), sale en el Historial y se puede anular desde el Control maestro.</p>
      <div class="btns2" style="margin:6px 0 12px"><button class="btn" data-gcan="nueva">＋ Añadir canción</button><button class="btn sec" data-act="orden-empezar">↕ Cambiar el orden</button></div>
      <div class="gcan">${cs.map((c, i) => `<div class="gcan-it"><span class="gcan-n">${i + 1}</span>
        <span class="rt"><b>${esc(c.titulo)}</b><small>${esc(c.artista || '')}${c.estado ? ' · ' + esc(c.estado) : ''}${c.app ? ' · añadida en la app' : ''}</small></span>
        <button class="icon-btn" data-gcan="${esc(c.id)}" aria-label="Editar ${esc(c.titulo)}">✎</button></div>`).join('')}</div>
      <p class="hint">Si quitas una canción, desaparece del setlist y de los ensayos, pero lo que hizo la banda con ella (me la sé, notas, comentarios) se queda guardado: si la vuelves a añadir con el mismo título, vuelve todo. Las canciones de la hoja de Google también se pueden cambiar aquí; la hoja no se toca.</p>`;
  }
  /* ---- Modo «Cambiar el orden»: todo en local y una sola firma al guardar ---- */
  const ordenCambiadoTras = (ids) => ids.join('|') !== S.data.canciones.map(c => c.id).join('|');
  const ordenCambiado = () => !!S.ordenBorr && S.ordenBorr.join('|') !== S.data.canciones.map(c => c.id).join('|');
  function listaOrden() {
    const orig = S.data.canciones.map(c => c.id), l = S.ordenBorr || [];
    return l.map((id, i) => { const c = cancion(id) || { titulo: id }; const movida = orig.indexOf(id) !== i;
      return `<div class="gcan-it ${movida ? 'movida' : ''} ${S.arrastra === id ? 'arrastrando' : ''}" data-oid="${esc(id)}">
        <span class="gcan-asa" data-asa="${esc(id)}" aria-label="Arrastrar ${esc(c.titulo)}">≡</span>
        <button class="gcan-n" data-opos="${esc(id)}" aria-label="Mover a otra posición">${i + 1}</button>
        <span class="rt"><b>${esc(c.titulo)}</b><small>${esc(c.artista || '')}${movida ? ` · antes ${orig.indexOf(id) + 1}.ª` : ''}</small></span>
        <button class="icon-btn" data-omov="${esc(id)}|-1" ${i === 0 ? 'disabled' : ''} aria-label="Subir">↑</button>
        <button class="icon-btn" data-omov="${esc(id)}|1" ${i === l.length - 1 ? 'disabled' : ''} aria-label="Bajar">↓</button></div>`; }).join('');
  }
  function repintarOrden() {
    const el = document.getElementById('gcan-orden'); if (el) el.innerHTML = listaOrden();
    const g = document.querySelector('[data-act="orden-guardar"]'); if (g) g.disabled = !ordenCambiado();
  }
  function moverOrden(id, a) {
    const l = S.ordenBorr, i = l.indexOf(id); if (i < 0) return;
    const j = Math.max(0, Math.min(l.length - 1, a)); if (i === j) return;
    l.splice(i, 1); l.splice(j, 0, id); vibrar(5); repintarOrden();
  }
  // Arrastrar con el dedo (o el ratón) desde ≡
  (function arrastreOrden() {
    let id = null, y0 = 0;
    document.addEventListener('pointerdown', (e) => {
      const a = e.target.closest && e.target.closest('[data-asa]'); if (!a || !S.ordenBorr) return;
      e.preventDefault(); id = a.dataset.asa; y0 = e.clientY; S.arrastra = id; repintarOrden();
    });
    document.addEventListener('pointermove', (e) => {
      if (!id) return; e.preventDefault();
      const filas = [...document.querySelectorAll('#gcan-orden .gcan-it')];
      const i = S.ordenBorr.indexOf(id);
      const sobre = filas.findIndex(f => { const r = f.getBoundingClientRect(); return e.clientY >= r.top && e.clientY < r.bottom; });
      if (sobre >= 0 && sobre !== i) { moverOrden(id, sobre); y0 = e.clientY; }
      const p = document.getElementById('panel'); if (p) { const r = p.getBoundingClientRect(); if (e.clientY < r.top + 70) p.scrollTop -= 12; else if (e.clientY > r.bottom - 70) p.scrollTop += 12; }
    }, { passive: false });
    const fin = () => { if (!id) return; id = null; S.arrastra = null; repintarOrden(); };
    document.addEventListener('pointerup', fin); document.addEventListener('pointercancel', fin);
  })();
  function editorCancion(id) {
    const c = id === 'nueva' ? null : cancion(id);
    formModal(c ? 'Editar canción' : 'Nueva canción', [
      { k: 'titulo', label: 'Título', req: true, ph: 'Ej.: Sin documentos', max: 80 },
      { k: 'artista', label: 'Grupo o artista', ph: 'Ej.: Los Rodríguez (o «Resakon» si es nuestra)', max: 80 },
      { k: 'estado', label: 'Etiqueta', type: 'select', opts: ESTADOS_CANCION },
      { k: 'tono', label: 'Tono', ph: 'Ej.: Am, Original, -1…', max: 20 },
      { k: 'bpm', label: 'Tempo (bpm)', type: 'number', ph: '120' },
      { k: 'duracion', label: 'Duración', ph: '3:45', max: 8 },
      { k: 'explicacion', label: 'Cómo la tocamos', type: 'textarea', ph: 'Estructura, quién empieza, detalles…' },
      { k: 'letra', label: 'Letra y acordes (opcional)', type: 'textarea', ph: 'Acordes encima de la letra o entre corchetes: [Am]' }
    ], c || {}, async (v) => {
      v.titulo = String(v.titulo || '').trim();
      if (!c && S.data.canciones.some(x => x.id === slug(v.titulo))) return toast('Ya hay una canción con ese título');
      await guardarCancion(c ? 'edit' : 'add', c ? c.id : slug(v.titulo), v);
    }, c ? () => guardarCancion('del', c.id, {}) : null);
  }
  async function guardarCancion(op, id, datos) {
    if (S.guardando) return;
    try {
      const f = await firmaGestor();
      S.guardando = true;
      setSesion(S.perfil.nombre, f.av, true);
      await enviarRespuesta({ tipo: 'cancionapp', ensayo: id, respuesta: op, detalle: JSON.stringify({ ...(op === 'orden' ? { ids: datos.ids } : { c: op === 'del' ? {} : datos }), ...f }) });
      procesarRespuestas();
      if (op === 'del' && S.detalle && S.detalle.tipo === 'cancion' && S.detalle.id === id) S.detalle = { tipo: 'seccion', id: 'gcanciones' };
      toast(op === 'add' ? `«${datos.titulo}» añadida al setlist 🎵` : op === 'del' ? 'Canción quitada' : op === 'orden' ? 'Orden guardado' : 'Canción guardada');
    } catch (e) { if (e && e.message !== 'cancelado') toast('No se pudo guardar: ' + (e.message || e)); }
    S.guardando = false; renderPanel(true); render();
  }
  // Canciones: las de la hoja + lo que Samuel añade, cambia, quita o reordena desde la app (firmado)
  function aplicarCancionesApp(base, ops) {
    ops = ops.filter(o => !String(o.id).startsWith('carpeta:'));
    if (!ops.length) return base;
    const lista = base.map((c, i) => ({ ...c, _id: slug(String(c.titulo || c.cancion || '')), orden: parseInt(c.orden, 10) || i + 1 })).filter(c => c._id);
    const limpia = (c) => { const o = {}; ['titulo', 'artista', 'tono', 'bpm', 'duracion', 'estado', 'explicacion', 'letra'].forEach(k => { if (c[k] !== undefined) o[k] = String(c[k]).slice(0, k === 'letra' ? 8000 : k === 'explicacion' ? 1000 : 80); }); return o; };
    ops.forEach(o => {
      const i = lista.findIndex(c => c._id === o.id);
      if (o.op === 'del') { if (i >= 0) lista.splice(i, 1); return; }
      if (o.op === 'orden') { (o.ids || []).forEach((id, k) => { const c = lista.find(x => x._id === id); if (c) c.orden = k + 1; }); return; }
      const datos = limpia(o.c || {});
      if (i >= 0) lista[i] = { ...lista[i], ...datos, _id: o.id };
      else if (datos.titulo) lista.push({ ...datos, _id: o.id, _app: true, orden: Math.max(0, ...lista.map(c => c.orden || 0)) + 1 });
    });
    return lista.sort((a, b) => a.orden - b.orden);
  }
  const puedeEditar = () => puedeCal() || puedeCan();   // hay algo que puede gestionar (Samuel o alguien con permisos)
  const editor = () => puedeCal();

  async function llamarScript(datos) {
    const res = await fetch(CFG.urls.editar, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ ...datos, pin: datos.pin ?? S.pin })
    });
    const txt = await res.text();
    let j; try { j = JSON.parse(txt); } catch { throw new Error('El script no responde bien (¿está implementado para «Cualquier usuario»?)'); }
    if (!j.ok) throw new Error(j.error || 'Error desconocido');
    return j;
  }

  const aDMY = (iso) => { const [y, m, d] = iso.split('-'); return `${d}/${m}/${y}`; };
  const filaRaw = (ev) => ({ fecha: aDMY(ev.fecha), inicio: ev.inicio, fin: ev.fin, tipo: ev.tipo, lugar: ev.lugar, canciones: ev.canciones, notas: ev.notas });


  async function guardarMiembro(op, nombre, m) {
    if (S.guardando) return;
    try {
      const f = await firmaMaestra();
      S.guardando = true;
      setSesion(ADMIN(), f.av, true);
      await enviarRespuesta({ tipo: 'miembro', ensayo: nombre, respuesta: op, detalle: JSON.stringify({ m: op === 'del' ? {} : m, ...f }) });
      S.mbEdit = null;
      procesarRespuestas();
      toast(op === 'add' ? `${nombre} añadido a la banda 🎸` : op === 'del' ? `${nombre} ya no está en la banda` : 'Cambios guardados');
    } catch (e) { if (e && e.message !== 'cancelado') toast('No se pudo guardar: ' + (e.message || e)); }
    S.guardando = false; renderPanel(true); render();
  }

  async function guardarEvento(accion, ev, orig) {
    if (S.guardando) return;
    try {
      const f = await firmaGestor();
      S.guardando = true; renderPanel();
      setSesion(S.perfil.nombre, f.av, true);
      const id = orig ? orig.rid : 'e:' + nuevoId();
      await enviarRespuesta({ tipo: 'evento', ensayo: id, respuesta: accion === 'crear' ? 'add' : accion === 'editar' ? 'edit' : 'del', detalle: JSON.stringify({ ev: accion === 'borrar' ? {} : filaRaw(ev), ...f }) });
      S.pila = []; S.confirmarBorrar = false;
      if (accion === 'borrar') S.detalle = null;
      else {
        const nuevo = S.data.eventos.find(e => e.fecha === ev.fecha && e.inicio === (ev.inicio || ''));
        S.detalle = nuevo ? { tipo: 'evento', id: nuevo.id } : null;
      }
      S.view = 'calendario'; S.diaSel = null;
      const [y, m] = ev.fecha.split('-').map(Number); S.mes = new Date(y, m - 1, 1);
      toast(accion === 'crear' ? 'Ensayo añadido' : accion === 'editar' ? 'Cambios guardados' : 'Ensayo borrado');
      programarAvisos();
    } catch (err) {
      if (err.message !== 'cancelado') toast('No se pudo guardar: ' + err.message);
    } finally {
      S.guardando = false; render();
    }
  }

  function leerFormulario() {
    const v = (id) => (document.getElementById(id)?.value || '').trim();
    const canciones = [...document.querySelectorAll('#f-canciones input:checked')].map(i => i.value);
    return { fecha: v('f-fecha'), inicio: v('f-inicio'), fin: v('f-fin'), tipo: v('f-tipo') || 'Ensayo', lugar: v('f-lugar'), canciones: canciones.join('; '), notas: v('f-notas') };
  }

  function detalleFormulario(det) {
    const e = det.id ? evento(det.id) : null;
    const base = e || { fecha: det.fecha || isoDay(new Date()), inicio: det.inicio || '18:00', fin: det.fin || '20:00', tipoLabel: 'Ensayo', lugar: (S.data.eventos.filter(x => x.tipo !== 'concierto').slice(-1)[0] || {}).lugar || '', canciones: [], notas: '' };
    const sel = new Set(base.canciones);
    return `<div class="panel-inner">
      <button class="back" data-act="close">${svg('back')} Cancelar</button>
      <div class="detail-head"><div class="num">${e ? 'Editar' : 'Nuevo'}</div><h1>${e ? esc(base.tipoLabel) : 'Ensayo'}</h1></div>
      <form class="form" onsubmit="return false">
        <label>Fecha<input id="f-fecha" type="date" value="${esc(base.fecha)}" required></label>
        <div class="two"><label>Empieza<input id="f-inicio" type="time" value="${esc(base.inicio)}"></label>
          <label>Termina<input id="f-fin" type="time" value="${esc(base.fin || '')}"></label></div>
        <label>Tipo<select id="f-tipo">${['Ensayo', 'Concierto'].map(t => `<option ${norm(base.tipoLabel) === norm(t) ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
        <label>Lugar<input id="f-lugar" type="text" value="${esc(base.lugar)}" placeholder="Local de ensayo"></label>
        <div class="lbl">Canciones a preparar <button type="button" class="mini" data-act="todas">Todas</button><button type="button" class="mini" data-act="ninguna">Ninguna</button></div>
        <div id="f-canciones" class="checks">${S.data.canciones.map(c => `<label class="chk"><input type="checkbox" value="${esc(c.titulo)}" ${sel.has(c.id) ? 'checked' : ''}><span>${c.pos}. ${esc(c.titulo)}</span></label>`).join('')}</div>
        <label>Notas<textarea id="f-notas" rows="3" placeholder="Traed afinadores…">${esc(base.notas)}</textarea></label>
        <button class="btn" data-act="guardar-ev">${S.guardando ? 'Guardando…' : 'Guardar'}</button>
      </form>
    </div>`;
  }

  /* ================= Notificaciones push (servidor: Apps Script + Firebase) =================
     Cada móvil se apunta en la hoja con una fila «push» (su token y qué quiere recibir).
     Cuando llega una respuesta nueva al formulario, el Apps Script de la hoja decide a quién avisar. */
  const PUSH = () => CFG.push || {};
  const pushListo = () => isNative ? !!PUSH().android : !!(PUSH().firebase && PUSH().vapidKey);
  const esIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const instaladaWeb = () => (window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true;
  function idDispositivo() { let id = store.get('pushDisp', ''); if (!id) { id = 'd:' + nuevoId(); store.set('pushDisp', id); } return id; }
  function estadoPush() {
    if (!pushListo()) return 'sin-servidor';
    if (!isNative && esIOS() && !instaladaWeb()) return 'ios-instalar';
    if (!isNative && !('PushManager' in window && 'serviceWorker' in navigator && 'Notification' in window)) return 'no-soporta';
    return store.get('pushToken', '') && store.get('pushNombre', '') === S.perfil.nombre ? 'activo' : 'apagado';
  }
  let pushOyentes = false;
  async function tokenAndroid(pedir) {
    const PN = plugin('PushNotifications'); if (!PN) throw new Error('falta el módulo de notificaciones (actualiza la app)');
    let perm = await PN.checkPermissions();
    if (perm.receive !== 'granted') { if (!pedir) return null; perm = await PN.requestPermissions(); }
    if (perm.receive !== 'granted') throw new Error('sin permiso para notificaciones');
    try { await PN.createChannel({ id: 'resakon', name: 'Resakon', description: 'Chat y avisos de la banda', importance: 5, visibility: 1, vibration: true }); } catch { /* ya existe */ }
    oyentesPush();
    return await new Promise((ok, ko) => {
      const t = setTimeout(() => ko(new Error('Firebase no responde')), 20000);
      PN.addListener('registration', (r) => { clearTimeout(t); ok(r.value); });
      PN.addListener('registrationError', (e) => { clearTimeout(t); ko(new Error(e.error || 'error al registrar')); });
      PN.register();
    });
  }
  let fbMensajes = null;
  async function tokenWeb(pedir) {
    if (Notification.permission !== 'granted') { if (!pedir) return null; if (await Notification.requestPermission() !== 'granted') throw new Error('sin permiso para notificaciones'); }
    const reg = await navigator.serviceWorker.register('sw.js');
    await navigator.serviceWorker.ready;
    const V = '10.12.2';
    const { initializeApp } = await import(`https://www.gstatic.com/firebasejs/${V}/firebase-app.js`);
    const { getMessaging, getToken } = await import(`https://www.gstatic.com/firebasejs/${V}/firebase-messaging.js`);
    fbMensajes = fbMensajes || getMessaging(initializeApp(PUSH().firebase));
    oyentesPush();
    return await getToken(fbMensajes, { vapidKey: PUSH().vapidKey, serviceWorkerRegistration: reg });
  }
  // Apunta este móvil (o lo quita) en la hoja para que el servidor sepa a quién avisar
  async function activarPush(pedir) {
    const yo = S.perfil.nombre;
    if (!yo || !respuestasOK() || !pushListo() || S.perfil.push === false) return;
    if (estadoPush() === 'ios-instalar' || estadoPush() === 'no-soporta') return;
    try {
      const token = isNative ? await tokenAndroid(pedir) : await tokenWeb(pedir);
      if (!token) return;
      const prefs = S.perfil.pushChat || 'todo';
      const firma = [token, yo, prefs].join('|');
      if (store.get('pushFirma', '') !== firma) {
        await enviarRespuesta({ tipo: 'push', ensayo: idDispositivo(), respuesta: 'add', detalle: JSON.stringify({ token, plat: isNative ? 'android' : 'web', chat: prefs }) });
        store.set('pushFirma', firma);
      }
      store.set('pushToken', token); store.set('pushNombre', yo);
      if (pedir) toast('🔔 Notificaciones activadas en este móvil');
    } catch (e) {
      if (pedir) { toast('No se pudieron activar: ' + e.message); S.perfil.push = false; guardarPerfil(); }
      console.warn('push', e);
    }
    render();
  }
  async function desactivarPush() {
    S.perfil.push = false; guardarPerfil();
    try { if (store.get('pushToken', '')) await enviarRespuesta({ tipo: 'push', ensayo: idDispositivo(), respuesta: 'del', detalle: '' }); } catch { /* se reintenta solo */ }
    store.set('pushToken', ''); store.set('pushFirma', '');
    toast('🔕 Notificaciones desactivadas en este móvil'); render();
  }
  function abrirDesdeAviso(data) {
    const sec = data && (data.sec || (data.data && data.data.sec));
    if (!sec) return;
    if (urlsOK()) actualizarChat();
    if (sec === 'chat' || /^[a-z]+$/.test(sec)) { S.view = 'banda'; abrirDetalle('seccion', sec); }
  }
  function oyentesPush() {
    if (pushOyentes) return; pushOyentes = true;
    const PN = plugin('PushNotifications');
    if (isNative && PN) {
      // Con la app abierta Android no enseña la notificación: se avisa dentro de la app
      PN.addListener('pushNotificationReceived', (n) => { if (!enChat()) toast(`${n.title || 'Resakon'}: ${String(n.body || '').slice(0, 80)}`); actualizarChat(); });
      PN.addListener('pushNotificationActionPerformed', (a) => abrirDesdeAviso(a && a.notification && a.notification.data));
    }
  }
  if (!isNative && 'serviceWorker' in navigator) {
    navigator.serviceWorker.addEventListener('message', (e) => {
      const d = e.data || {};
      if (d.tipo === 'push') { if (!enChat()) toast(`${d.titulo || 'Resakon'}: ${String(d.cuerpo || '').slice(0, 80)}`); actualizarChat(); }
      if (d.tipo === 'abrir') abrirDesdeAviso(d);
    });
  }
  function bloquePush() {
    const st = estadoPush(), on = S.perfil.push !== false && st === 'activo';
    const pref = S.perfil.pushChat || 'todo';
    const txt = {
      'sin-servidor': 'Falta conectar el servidor de notificaciones (lo configura Samuel una vez).',
      'ios-instalar': 'En iPhone primero hay que añadir la web a la pantalla de inicio (Safari → Compartir → «Añadir a pantalla de inicio») y abrirla desde ese icono.',
      'no-soporta': 'Este navegador no admite notificaciones.'
    }[st];
    return `<div class="row"><div class="rt">Notificaciones${CHAT_ON ? ' del chat y la banda' : ' de la banda'}<small>${txt ? esc(txt) : on ? 'Te llegan aunque la app esté cerrada' : CHAT_ON ? 'Mensajes, menciones, cambios del calendario y propuestas' : 'Cambios del calendario y propuestas de canciones'}</small></div>
        ${txt ? '' : `<button class="switch ${on ? 'on' : ''}" data-act="push" aria-label="Notificaciones"></button>`}</div>
      ${on && CHAT_ON ? `<div class="seg" style="margin-top:6px">${[['todo', 'Todo el chat'], ['menciones', 'Solo si me mencionan'], ['nada', 'Sin chat']].map(([k, l]) => `<button class="${pref === k ? 'on' : ''}" data-pushchat="${k}">${l}</button>`).join('')}</div>` : ''}`;
  }

  /* ---------------- Avisos (notificaciones locales) ---------------- */
  function hashId(s) { let h = 0; for (const ch of s) h = (h * 31 + ch.charCodeAt(0)) | 0; return Math.abs(h) % 2000000000 + 1; }

  /* Botones en el aviso de la víspera: responder la asistencia sin abrir el ensayo */
  let accionesListas = false;
  async function prepararAccionesAvisos() {
    const LN = plugin('LocalNotifications');
    if (!LN || accionesListas) return;
    accionesListas = true;
    try {
      await LN.registerActionTypes({ types: [{ id: 'RESAKON_ASIS', actions: [
        { id: 'si', title: '✅ Voy' }, { id: 'tarde', title: '⏱ Llego tarde' }, { id: 'no', title: '✕ No puedo', destructive: true }] }] });
      LN.addListener('localNotificationActionPerformed', async (a) => {
        const ex = (a && a.notification && a.notification.extra) || {}, acc = a && a.actionId;
        if (ex.sec && !ex.ev) { setTimeout(() => abrirDetalle('seccion', ex.sec), 400); return; }
        if (!ex.ev) return;
        if (ESTADOS[acc]) {
          if (!S.perfil.nombre) return;
          const nota = (((S.asis || {})[ex.ev] || {})[S.perfil.nombre] || {}).detalle || '';
          try {
            await enviarRespuesta({ tipo: 'asistencia', ensayo: ex.ev, respuesta: acc, detalle: nota });
            toast(acc === 'no' ? 'Apuntado: no puedes ir' : acc === 'tarde' ? 'Apuntado: llegas tarde' : '¡Apuntado! Vas al ensayo');
          } catch (e) { toast('No se pudo enviar: ' + e.message + '. Se reenviará solo.'); }
          render(); return;
        }
        const e = (S.data.eventos || []).find(x => claveEv(x) === ex.ev);   // tocar el aviso: abre el ensayo
        if (e) { S.view = 'calendario'; S.detalle = null; S.pila = []; render(); abrirDetalle('evento', e.id); }
      });
    } catch (e) { accionesListas = false; console.warn('Acciones de avisos', e); }
  }
  async function programarAvisos(pedirPermiso) {
    const LN = plugin('LocalNotifications');
    if (!LN) return;
    try {
      const pend = await LN.getPending();
      if (pend && pend.notifications && pend.notifications.length) {
        await LN.cancel({ notifications: pend.notifications.map(n => ({ id: n.id })) });
      }
      if (!S.perfil.avisos) return;
      prepararAccionesAvisos();
      let perm = await LN.checkPermissions();
      if (perm.display !== 'granted' && pedirPermiso) perm = await LN.requestPermissions();
      if (perm.display !== 'granted') {
        if (pedirPermiso) { S.perfil.avisos = false; guardarPerfil(); render(); toast('Sin permiso para notificaciones'); }
        return;
      }
      const ahora = new Date();
      const [hv, mv] = (CFG.horaAvisoVispera || '20:00').split(':').map(Number);
      const lista = [];
      for (const ev of S.data.eventos) {
        const inicio = toDate(ev.fecha, ev.inicio || '10:00');
        if (inicio <= ahora) continue;
        const vispera = toDate(ev.fecha); vispera.setDate(vispera.getDate() - 1); vispera.setHours(hv, mv || 0, 0, 0);
        if (vispera > ahora) {
          { const ya = (((S.asis || {})[claveEv(ev)] || {})[S.perfil.nombre] || {}).respuesta, est = ya && ya !== 'nose' && ESTADOS[ya];
            const [tt, bb] = avisoCerati('vispera', ev, est ? ya : '');
            lista.push({ id: hashId(ev.id + 'v'), title: tt, body: bb, largeIcon: 'cerati', schedule: { at: vispera, allowWhileIdle: true },
              actionTypeId: ev.tipo === 'concierto' ? undefined : 'RESAKON_ASIS', extra: { ev: claveEv(ev), id: ev.id } }); }
        }
        // «No lo sé»: dos días antes Cerati vuelve a preguntar (con los botones para responder)
        if (((((S.asis || {})[claveEv(ev)] || {})[S.perfil.nombre] || {}).respuesta) === 'nose') {
          const dos = toDate(ev.fecha); dos.setDate(dos.getDate() - 2); dos.setHours(hv, mv || 0, 0, 0);
          if (dos > ahora) { const [tt, bb] = avisoCerati('nose', ev); lista.push({ id: hashId(ev.id + 'n'), title: tt, body: bb, largeIcon: 'cerati', schedule: { at: dos, allowWhileIdle: true }, actionTypeId: ev.tipo === 'concierto' ? undefined : 'RESAKON_ASIS', extra: { ev: claveEv(ev), id: ev.id } }); }
        }
        if (ev.inicio) {
          const antes = new Date(inicio.getTime() - 2 * 3600000);
          if (antes > ahora) { const [tt, bb] = avisoCerati('antes', ev); lista.push({ id: hashId(ev.id + 'h'), title: tt, body: bb, largeIcon: 'cerati', schedule: { at: antes, allowWhileIdle: true } }); }
          // Al acabar, Cerati pregunta qué tal fue (si no has dicho que no ibas)
          const tras = new Date(finEvento(ev).getTime() + 20 * 60000);
          if (((((S.asis || {})[claveEv(ev)] || {})[S.perfil.nombre] || {}).respuesta) !== 'no') { const [tt, bb] = avisoCerati('tras', ev); lista.push({ id: hashId(ev.id + 't'), title: tt, body: bb, largeIcon: 'cerati', schedule: { at: tras, allowWhileIdle: true }, extra: { sec: 'valorar:' + ev.id } }); }
        }
      }
      // Cuenta atrás del concierto: 7 días y 3 días antes
      { const ce = proximoConcierto(); if (ce) { const p = prepConcierto(ce);
        for (const n of [7, 3]) { const at = toDate(ce.fecha); at.setDate(at.getDate() - n); at.setHours(hv, mv || 0, 0, 0);
          if (at > ahora) { const [tt, bb] = avisoCerati('concierto', ce, { dias: n, pct: p.pct, flojas: p.can.flojas.length }); lista.push({ id: hashId(ce.id + 'c' + n), title: tt, body: bb, largeIcon: 'cerati', schedule: { at, allowWhileIdle: true }, extra: { sec: 'conc' } }); } } } }
      // Racha en peligro (como Duo): hoy a las 20:30 si aún no has practicado
      { const n = racha(S.perfil.nombre); const at = new Date(); at.setHours(20, 30, 0, 0);
        if (n && !practicoHoy(S.perfil.nombre) && at > ahora) lista.push({ id: hashId('cerati-racha'), title: `🦝 ¡Tu racha de ${n} día${n > 1 ? 's' : ''} está en peligro! 🔥`, body: 'Apunta aunque sean 10 minutos de práctica antes de medianoche. Yo te espero aquí.', largeIcon: 'cerati', schedule: { at, allowWhileIdle: true }, extra: { sec: 'practica' } }); }
      // Cumpleaños (a las 10:00)
      cumples().filter(x => x.dias <= 30).forEach(x => { const at = new Date(x.fecha); at.setHours(10, 0, 0, 0); if (at > ahora) lista.push({ id: hashId('cumplehoy' + x.nombre + isoDay(x.fecha)), title: x.nombre === S.perfil.nombre ? '🦝 ¡Feliz cumpleaños! 🎂' : `🦝 ¡Hoy es el cumple de ${apodoDe(x.nombre)}! 🎂`, body: x.nombre === S.perfil.nombre ? 'Toda la banda (y un mapache) te desea un año lleno de rock 🤘' : 'Entra en la app y felicítale por WhatsApp con un toque.', largeIcon: 'cerati', schedule: { at, allowWhileIdle: true } }); });
      // Cada lunes a las 9:30: «¿Qué días te viene bien?» (el de esta semana solo si aún no has respondido)
      { const lun = new Date(inicioSemana()); lun.setHours(9, 30, 0, 0); const sig = new Date(lun); sig.setDate(sig.getDate() + 7);
        const yaEsta = !!semDispDe(claveSemana())[S.perfil.nombre];
        for (const at of [lun, sig]) if (at > ahora && !(at === lun && yaEsta)) lista.push({ id: hashId('semdisp' + isoDay(at)), title: '🦝 ¡Lunes! ¿Qué días te viene bien ensayar?', body: 'Toca las franjas que puedas esta semana y Samuel verá el mejor hueco.', largeIcon: 'cerati', schedule: { at, allowWhileIdle: true }, extra: { sec: 'semdisp' } }); }
      // Como Duo: si pasan 4 días sin abrir la app, Cerati Jr. te echa de menos (se reprograma cada vez que la abres)
      { const at = new Date(); at.setDate(at.getDate() + 4); at.setHours(19, 0, 0, 0); const [tt, bb] = avisoCerati('practica'); lista.push({ id: hashId('cerati-echa-de-menos'), title: tt, body: bb, largeIcon: 'cerati', schedule: { at, allowWhileIdle: true } }); }
      for (const c of cumples().filter(x => x.dias <= 60)) {
        const vis = new Date(c.fecha); vis.setDate(vis.getDate() - 1); vis.setHours(hv, mv || 0, 0, 0);
        const quien = c.nombre === S.perfil.nombre ? null : apodoDe(c.nombre);
        if (quien && vis > ahora) lista.push({ id: hashId('cumple' + c.nombre + isoDay(c.fecha)), title: '🎂 Mañana es el cumple de ' + quien, body: '¡Que no se os olvide felicitarle!', schedule: { at: vis, allowWhileIdle: true } });
      }
      if (lista.length) await LN.schedule({ notifications: lista.slice(0, 60).map(n => ({ ...n, largeBody: n.body })) });
    } catch (e) { console.warn('Avisos', e); }
  }

  /* ---------------- Estado ---------------- */
  const S = {
    data: { canciones: [], recursos: [], eventos: [] },
    view: store.get('view', 'setlist'),
    detalle: null,             // { tipo: 'cancion'|'evento', id }
    instDetalle: null,
    mes: (() => { const d = new Date(); d.setDate(1); return d; })(),
    diaSel: null,
    perfil: store.get('perfil', { nombre: '', inst: '', avisos: true }),
    tema: store.get('tema', 'auto'),
    cvista: store.get('cvista', 'setlist'),          // 'claro' | 'noche' | 'auto'
    velo: store.get('velo', 0.75),            // cuánto se tapa el fondo (0 = foto entera, 1 = nada)
    hayFondo: !!store.get('fondo', null) || store.get('hayFondo', false),
    color: store.get('color', 'resakon'),
    tamLetra: store.get('tamLetra', 'normal'),
    letraTipo: store.get('letraTipo', 'resakon'),
    patron: store.get('patron', 'ninguno'),
    estiloIco: store.get('estiloIco', 'degradado'),
    iconoApp: store.get('iconoApp', 'auto'),     // icono de temporada: 'auto', 'normal' o uno fijo
    estilo: store.get('estilo', 'normal'),
    vibrar: store.get('vibrar', true),
    sonidos: store.get('sonidos', true),
    decoracion: store.get('decoracion', true),
    soloMio: store.get('soloMio', false),
    pin: store.get('pin', ''),                // PIN de edición (solo en el móvil de quien edita)
    raw: null, guardando: false, confirmarBorrar: false,
    avisos: [], caja: [], galeria: [], ficha: {}, propuestas: [], progreso: {}, votos: {}, compras: [], posts: [], contactos: [], prestamos: [], cuotaAviso: {},
    origen: 'ejemplo', actualizado: null, cargando: false
  };
  const guardarPerfil = () => store.set('perfil', S.perfil);
  const apodoDe = (n) => { const mb = (CFG.miembros || []).find(x => x.nombre === n); return (mb && mb.apodo) || n; };

  const cancion = (id) => S.data.canciones.find(c => c.id === id);
  const evento = (id) => S.data.eventos.find(e => e.id === id);
  const futuros = () => { const hoy = isoDay(new Date()); return S.data.eventos.filter(e => e.fecha >= hoy); };
  const recursosDe = (id, inst) => S.data.recursos.filter(r => r.cancion === id && (inst ? r.instrumento === inst : true));

  /* ---------------- Vistas ---------------- */
  function textoCuenta(d) {
    const ms = d - Date.now();
    if (ms <= 0) return Date.now() - d < 5 * 3600000 ? '¡Está pasando ahora!' : '';
    const dias = Math.floor(ms / 86400000), h = Math.floor(ms % 86400000 / 3600000), min = Math.floor(ms % 3600000 / 60000);
    if (dias > 0) return `Faltan ${dias} día${dias > 1 ? 's' : ''} · ${h} h`;
    return `Faltan ${h} h ${min} min`;
  }
  setInterval(() => document.querySelectorAll('[data-cuenta]').forEach(el => { el.textContent = textoCuenta(new Date(el.dataset.cuenta)); }), 30000);
  const esqueleto = (n) => `<div class="skel-lista">${Array.from({ length: n }, () => '<div class="skel-fila"><span class="skel sq"></span><span class="skel-t"><span class="skel l1"></span><span class="skel l2"></span></span></div>').join('')}</div>`;
  /* Portadas: carátula del disco (iTunes) o un degradado con las iniciales */
  function portada(c) {
    const url = (store.get('portadas', {}) || {})[c.id];
    let h = 0; for (const ch of c.titulo + c.artista) h = (h * 31 + ch.charCodeAt(0)) % 360;
    const ini = c.titulo.split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0]).join('').toUpperCase();
    const fondo = `linear-gradient(135deg, hsl(${h} 75% 55%), hsl(${(h + 50) % 360} 80% 42%))`;
    return `<span class="portada" data-portada="${esc(c.id)}" style="background:${fondo}"><i>${esc(ini)}</i>${url ? `<img src="${esc(url)}" alt="" loading="lazy" onerror="this.remove()">` : ''}<em>${c.pos}</em></span>`;
  }
  let portadasEnCurso = false; const portadasIntentadas = new Set();
  async function cargarPortadas() {
    if (portadasEnCurso) return;
    const cache = store.get('portadas', {}) || {};
    const faltan = S.data.canciones.filter(c => !(c.id in cache) && !portadasIntentadas.has(c.id) && c.artista);
    if (!faltan.length) return;
    portadasEnCurso = true;
    for (const c of faltan.slice(0, 12)) {
      portadasIntentadas.add(c.id);
      try {
        const q = encodeURIComponent(`${c.titulo} ${c.artista}`);
        const j = await fetch(`https://itunes.apple.com/search?term=${q}&entity=song&limit=1&country=ES`).then(r => r.ok ? r.json() : null);
        const art = j && j.results && j.results[0] && j.results[0].artworkUrl100;
        cache[c.id] = art ? art.replace('100x100', '200x200') : '';
        store.set('portadas', cache);
        if (art) document.querySelectorAll(`[data-portada="${CSS.escape(c.id)}"]`).forEach(el => { if (!el.querySelector('img')) el.insertAdjacentHTML('afterbegin', `<img src="${esc(cache[c.id])}" alt="" onerror="this.remove()">`); });
      } catch { break; }   // sin conexión o bloqueado: lo intentará otro día
    }
    portadasEnCurso = false;
  }
  /* Gestos en la lista de canciones y para cerrar paneles */
  (function gestos() {
    let x0 = 0, y0 = 0, fila = null, li = null, dx = 0, horiz = null, borde = false, canc = null;
    document.addEventListener('touchstart', (e) => {
      const t = e.touches[0]; x0 = t.clientX; y0 = t.clientY; dx = 0; horiz = null;
      const abierto = document.getElementById('panel').classList.contains('open');
      borde = x0 < 24 && abierto;
      // Deslizar dentro de una canción = pasar a la siguiente/anterior (salvo en controles que ya usan el gesto)
      canc = !borde && abierto && S.detalle && S.detalle.tipo === 'cancion' && !document.querySelector('#modal.open') && e.target.closest && !e.target.closest('input, textarea, select, [contenteditable], .switch, .seg, .chips-f, .can-ir, .chips, .mat-inst, .metro, .metro-pro, canvas, audio, video, .songs, .scroll-x, .pistas, .mapa') ? document.querySelector('#panel .panel-inner') : null;
      fila = e.target.closest && e.target.closest('.songs .song'); li = fila && fila.parentElement;
    }, { passive: true });
    document.addEventListener('touchmove', (e) => {
      const t = e.touches[0]; dx = t.clientX - x0; const dy = t.clientY - y0;
      if (horiz === null && (Math.abs(dx) > 8 || Math.abs(dy) > 8)) horiz = Math.abs(dx) > Math.abs(dy) * 1.3;
      if (borde && horiz) { const p = document.querySelector('#panel'); p.style.transform = `translateX(${Math.max(0, dx)}px)`; p.style.transition = 'none'; return; }
      if (canc && horiz) { canc.style.transition = 'none'; canc.style.transform = `translateX(${dx * 0.35}px)`; canc.style.opacity = String(1 - Math.min(0.35, Math.abs(dx) / 500)); return; }
      if (!fila || !horiz) return;
      const lim = Math.max(-110, Math.min(110, dx));
      fila.style.transform = `translateX(${lim}px)`; fila.style.transition = 'none';
      li.classList.toggle('sw-der', dx > 0); li.classList.toggle('sw-izq', dx < 0); li.classList.toggle('sw-listo', Math.abs(dx) > 80);
    }, { passive: true });
    document.addEventListener('touchend', () => {
      if (canc) {
        const el = canc, d = dx, h = horiz; canc = null;
        el.style.transition = 'transform .2s ease, opacity .2s ease'; el.style.transform = ''; el.style.opacity = '';
        if (h && Math.abs(d) > 90) { vibrar(8); irCancion(d < 0 ? 1 : -1); }
        return;
      }
      if (borde) {
        const p = document.querySelector('#panel'); p.style.transition = ''; p.style.transform = '';
        if (horiz && dx > 90) { vibrar(8); cerrarDetalle(); }
        borde = false; return;
      }
      if (!fila) return;
      const f = fila, l = li, id = f.dataset.song, d = dx, h = horiz;
      f.style.transition = 'transform .25s ease'; f.style.transform = '';
      l.classList.remove('sw-der', 'sw-izq', 'sw-listo'); fila = null;
      if (!h || Math.abs(d) < 80) return;
      f.dataset.swipe = '1'; setTimeout(() => delete f.dataset.swipe, 350);
      vibrar(15);
      if (d > 0) {
        if (!S.perfil.nombre) return toast('Elige quién eres en Yo');
        enviarRespuesta({ tipo: 'progreso', ensayo: id, respuesta: 'sabe' })
          .then(() => { toast('Apuntado: Me la sé ✓'); if (window.ARTE) { ARTE.confeti(80); ARTE.sonido('acorde'); } })
          .catch(err => toast('No se pudo: ' + err.message)).finally(render);
      } else {
        const tut = S.perfil.inst && recursosDe(id, S.perfil.inst).find(r => r.tipo === 'tutorial');
        if (tut) abrir(tut.url); else { abrirDetalle('cancion', id); toast('Aún no hay tutorial: aquí puedes buscar uno'); }
      }
    });
  })();
  /* El botón del chat se esconde al bajar por una lista y vuelve al subir */
  (function fabScroll() {
    let ult = 0;
    const mira = (y) => { const b = document.body; if (y > ult + 12 && y > 120) b.classList.add('fab-fuera'); else if (y < ult - 12 || y < 60) b.classList.remove('fab-fuera'); if (Math.abs(y - ult) > 12) ult = y; };
    window.addEventListener('scroll', () => mira(window.scrollY || document.documentElement.scrollTop), { passive: true });
  })();
  /* Tirar hacia abajo para actualizar (en las pantallas principales) */
  (function tirarParaActualizar() {
    let y0 = null, dy = 0, ind = null;
    const listo = () => !document.getElementById('panel').classList.contains('open') && !document.getElementById('modal')?.classList.contains('open') && (window.scrollY || document.documentElement.scrollTop) <= 0;
    document.addEventListener('touchstart', (e) => {
      y0 = listo() && !(e.target.closest && e.target.closest('.songs .song, input, textarea, .jg-canvas, .seg, .chips-f, .ahora')) ? e.touches[0].clientY : null; dy = 0;
    }, { passive: true });
    document.addEventListener('touchmove', (e) => {
      if (y0 == null) return;
      dy = e.touches[0].clientY - y0;
      if (dy <= 0) { if (ind) ind.style.opacity = 0; return; }
      if (!ind) { ind = document.createElement('div'); ind.className = 'ptr'; ind.innerHTML = svg('refresh'); document.body.appendChild(ind); }
      const p = Math.min(1, dy / 90);
      ind.style.opacity = p; ind.style.transform = `translate(-50%, ${Math.min(70, dy * 0.6)}px) rotate(${p * 270}deg)`;
      ind.classList.toggle('listo', p >= 1);
    }, { passive: true });
    document.addEventListener('touchend', () => {
      if (y0 == null) return; y0 = null;
      const ok = dy >= 90;
      if (ind) { const i = ind; ind = null; i.classList.add(ok ? 'gira' : 'fuera'); setTimeout(() => i.remove(), ok ? 900 : 250); }
      if (ok && !S.cargando) { vibrar(10); cargar(true); comprobarVersion(true); }
    });
  })();
  function vistaSetlist() {
    const prox = futuros()[0];
    const inst = S.perfil.inst;
    const sync = S.origen === 'ejemplo' ? 'Datos de ejemplo'
      : !navigator.onLine && S.actualizado ? `📴 Sin conexión · datos de las ${new Date(S.actualizado).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })}${enCola() ? ` · ${enCola()} por enviar` : ''}`
      : enCola() ? `📤 Enviando ${enCola()} cambio${enCola() > 1 ? 's' : ''} apuntado${enCola() > 1 ? 's' : ''} sin red…`
      : S.actualizado ? `Actualizado ${new Date(S.actualizado).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })}` : '';
    let html = `
      <header class="top">
        <h1 style="margin:0"><img class="logo" src="img/logo.png" alt="Resakon"></h1>
        <div class="sync"><span>${esc(sync)}</span>
          <button class="icon-btn ${S.cargando ? 'spin' : ''}" data-act="refresh" aria-label="Actualizar">${svg('refresh')}</button>
        </div>
      </header>`;

    const avisosArriba = (S.avisos || []).filter(a => a.fijado || (a.fecha && (Date.now() - toDate(a.fecha)) < 10 * 86400000)).slice(0, 2);
    html += bannerVersion();
    html += avisoCola();
    if (avisosArriba.length) html += avisosArriba.map(a => tarjetaAviso(a)).join('');
    const cumpleCerca = cumples().filter(c => c.dias === 1);   // el de hoy lo felicita Cerati Jr. en su tarjeta
    if (cumpleCerca.length) html += cumpleCerca.map(c => `<div class="aviso">🎂 ${c.dias === 0 ? '¡Hoy' : 'Mañana'} es el cumple de <b>${esc(apodoDe(c.nombre))}</b>${c.dias === 0 ? '!' : ''}</div>`).join('');

    if (prox) {
      const d = toDate(prox.fecha, prox.inicio);
      const gig = prox.tipo === 'concierto';
      const hoyGig = gig && prox.fecha === isoDay(new Date());
      if (hoyGig) html += `<div class="hoy-tocamos"><b>¡HOY TOCAMOS!</b><span>${esc(prox.lugar || '')}${prox.inicio ? ' · ' + esc(prox.inicio) : ''}</span></div>`;
      html += `
        <button class="next ${gig ? 'gig' : ''} ${hoyGig ? 'hoy' : ''}" data-ev="${esc(prox.id)}">
          ${gig ? `<span class="cuenta" data-cuenta="${esc(d.toISOString())}">${esc(textoCuenta(d))}</span>` : ''}
          <span class="count">${esc(cuentaAtras(prox))}</span>
          <div class="kicker">Próximo ${gig ? 'concierto' : esc(prox.tipoLabel.toLowerCase())}</div>
          <div class="when">${esc(cap1(fmt(d, { weekday: 'long', day: 'numeric', month: 'long' })))}</div>
          <div class="meta">${prox.inicio ? esc(prox.inicio) + (prox.fin ? '–' + esc(prox.fin) : '') : ''}${prox.lugar ? ' · ' + esc(prox.lugar) : ''}${prox.canciones.length ? ` · ${prox.canciones.length} canciones` : ''}${respuestasOK() ? ` · ✓ ${resumenAsis(prox).van}/${resumenAsis(prox).total} van` : ''}</div>
        </button>`;
    } else {
      html += `<div class="next"><div class="kicker">Calendario</div><div class="when">Sin ensayos a la vista</div><div class="meta">Cuando Samuel añada uno aparecerá aquí.</div></div>`;
    }

    // Una sola tarjeta de Cerati Jr. cada vez, de lo más urgente a lo menos
    html += tarjetaFiesta() || tarjetaCeratiValora() || tarjetaCeratiAsis() || tarjetaSemDispAdmin() || tarjetaSemDisp() || tarjetaFechaGanadora() || tarjetaProfe() || tarjetaRacha();
    html += tarjetaConcierto();
    html += `<div class="seg can-seg" role="tablist"><button class="${S.cvista !== 'carpetas' ? 'on' : ''}" data-cvista="setlist" role="tab">🎵 Setlist</button><button class="${S.cvista === 'carpetas' ? 'on' : ''}" data-cvista="carpetas" role="tab">📁 Repertorio</button></div>`;
    if (S.cvista === 'carpetas') return html + vistaRepertorio();
    const dTotal = duracionSet(S.data.canciones.map(c => c.id));
    html += `<div class="section-label"><span>Setlist · ${S.data.canciones.length} canciones${dTotal.musica ? ' · ' + fmtDur(dTotal.total) : ''}</span>${puedeCan() ? '<small><button class="lnk" data-sec="gcanciones">✎ Añadir o quitar</button></small>' : inst ? `<small>Tu instrumento: ${esc(INSTR_BY_ID[inst]?.label || '')}</small>` : ''}</div>`;
    if (S.cargando && S.origen === 'ejemplo') return html + esqueleto(6);
    if (!S.data.canciones.length) return html + `<p class="empty-state">Todavía no hay canciones.</p>`;
    if (S.data.canciones.length > 6) html += `<div class="buscador"><input class="inp" id="buscar-cancion" type="search" inputmode="search" autocomplete="off" placeholder="Buscar canción o grupo…" aria-label="Buscar canción o grupo" value="${esc(S.busca || '')}"><span class="busca-n" id="busca-n"></span></div>`;
    if (inst) html += `<div class="solo-mio"><button class="chip-f ${S.soloMio ? 'on' : ''}" data-act="solo-mio">${S.soloMio ? '✓ ' : ''}Solo lo mío (${esc(INSTR_BY_ID[inst]?.label || '')})</button><small>Desliza una canción → «Me la sé» · ← tutorial</small></div>`;
    setTimeout(cargarPortadas, 50);

    html += '<ul class="songs">' + S.data.canciones.map(c => {
      const mios = inst ? recursosDe(c.id, inst).length : 0;
      const sm = S.soloMio && inst;
      const chips = [
        c.estado && !sm ? `<span class="chip hot">${esc(c.estado)}</span>` : '',
        c.tono && !sm ? `<span class="chip">${esc(c.tono)}</span>` : '',
        c.bpm && !sm ? `<span class="chip">${esc(c.bpm)} bpm</span>` : '',
        mios ? `<span class="chip mine">${mios} de ${esc(INSTR_BY_ID[inst].label.toLowerCase())}</span>` : '',
        (() => { const x = ((S.progreso || {})[c.id] || {})[S.perfil.nombre]; const st = x && PROG[x.respuesta]; return st ? `<span class="chip ${st.chip}">${st.label}</span>` : ''; })()
      ].join('');
      return `<li class="song-li" data-busca="${esc(norm(c.titulo + ' ' + c.artista))}"><span class="sw-bg"><span>✓ Me la sé</span><span>Tutorial ▶</span></span><button class="song" data-song="${esc(c.id)}">
        ${portada(c)}
        <span><div class="t">${esc(c.titulo)}</div><div class="a">${esc(c.artista)}</div>${chips ? `<div class="chips" style="margin-top:6px">${chips}</div>` : ''}</span>
        <span class="chev">${svg('right').replace('<svg', '<svg width="18" height="18" style="fill:none;stroke:currentColor;stroke-width:2"')}</span>
      </button></li>`;
    }).join('') + '</ul><p class="empty-state" id="busca-vacio" hidden>Ninguna canción coincide.</p>';
    if (S.busca) setTimeout(filtrarCanciones, 0);
    return html;
  }
  function filtrarCanciones() {
    const q = norm(S.busca || '').trim();
    let n = 0;
    document.querySelectorAll('.songs .song-li').forEach(li => { const ok = !q || li.dataset.busca.includes(q); li.hidden = !ok; if (ok) n++; });
    const v = document.getElementById('busca-vacio'); if (v) v.hidden = n > 0;
    const c = document.getElementById('busca-n'); if (c) c.textContent = q && n ? `${n} de ${S.data.canciones.length}` : '';
  }
  document.addEventListener('input', (e) => { if (e.target.id === 'buscar-cancion') { S.busca = e.target.value; filtrarCanciones(); } });

  function vistaCalendario() {
    const m = S.mes;
    const y = m.getFullYear(), mo = m.getMonth();
    const primero = new Date(y, mo, 1);
    const offset = (primero.getDay() + 6) % 7; // lunes primero
    const inicio = new Date(y, mo, 1 - offset);
    const hoy = isoDay(new Date());
    const porDia = {};
    S.data.eventos.forEach(e => { (porDia[e.fecha] = porDia[e.fecha] || []).push(e); });

    let cells = ['L', 'M', 'X', 'J', 'V', 'S', 'D'].map(d => `<div class="dow">${d}</div>`).join('');
    for (let i = 0; i < 42; i++) {
      const d = new Date(inicio); d.setDate(inicio.getDate() + i);
      const k = isoDay(d);
      const evs = porDia[k] || [];
      const cls = ['day',
        d.getMonth() !== mo ? 'out' : '',
        k === hoy ? 'today' : '',
        k === S.diaSel ? 'sel' : '',
        evs.some(e => e.tipo === 'concierto') ? 'has-gig' : evs.length ? 'has-rehearsal' : ''
      ].filter(Boolean).join(' ');
      const dots = evs.length ? `<span class="dots">${evs.slice(0, 3).map(e => `<i class="${e.tipo === 'concierto' ? 'gig' : ''}"></i>`).join('')}</span>` : '';
      cells += `<button class="${cls}" data-day="${k}">${d.getDate()}${dots}${cumpleEn(k).length ? '<span class="tarta">🎂</span>' : ''}</button>`;
      if (i >= 34 && d.getMonth() !== mo && (i + 1) % 7 === 0) break;
    }

    const lista = S.diaSel ? (porDia[S.diaSel] || []) : futuros();
    const cumplesDia = S.diaSel ? cumpleEn(S.diaSel) : [];
    const proxCumples = cumples().filter(c => c.dias <= 45);
    const titulo = S.diaSel ? cap1(fmt(toDate(S.diaSel), { weekday: 'long', day: 'numeric', month: 'long' })) : 'Próximas fechas';

    return `
      <header class="top"><h1 class="h-title">Calendario</h1>${editor() ? '<button class="btn add" data-act="nuevo">+ Nuevo</button>' : ''}</header>
      <button class="cal-sub" data-sec="suscribir"><span>📲</span><span class="cs-t"><b>Ponlo en el calendario de tu móvil</b><small>Google Calendar o iPhone · se actualiza solo</small></span><span class="g-chev2">›</span></button>
      <div class="cal-head">
        <button class="icon-btn" data-act="mes-1" aria-label="Mes anterior">${svg('left')}</button>
        <div class="m">${esc(fmt(m, { month: 'long', year: 'numeric' }))}</div>
        <button class="icon-btn" data-act="mes+1" aria-label="Mes siguiente">${svg('right')}</button>
      </div>
      <div class="grid">${cells}</div>
      <div class="legend"><span>Ensayo</span><span class="g">Concierto</span></div>
      ${cumplesDia.length ? cumplesDia.map(c => `<div class="aviso" style="margin-top:10px">🎂 Cumpleaños de <b>${esc(apodoDe(c.nombre))}</b></div>`).join('') : ''}
      ${!S.diaSel && proxCumples.length ? `<p class="hint">🎂 ${proxCumples.map(c => `${esc(apodoDe(c.nombre))} ${c.dias === 0 ? 'hoy' : c.dias === 1 ? 'mañana' : 'en ' + c.dias + ' días'}`).join(' · ')}</p>` : ''}
      <div class="section-label"><span>${esc(titulo)}</span>${S.diaSel ? '<small><button data-act="clear-day" style="color:var(--accent)">Ver todas</button></small>' : ''}</div>
      ${lista.length ? lista.map(tarjetaEvento).join('') : `<p class="empty-state">${S.diaSel ? 'Nada este día.' : 'No hay fechas próximas.'}</p>`}`;
  }

  function tarjetaEvento(e) {
    const d = toDate(e.fecha, e.inicio);
    const pasado = e.fecha < isoDay(new Date());
    return `<button class="event ${e.tipo === 'concierto' ? 'gig' : ''} ${pasado ? 'past' : ''}" data-ev="${esc(e.id)}">
      <span class="date"><b>${d.getDate()}</b><small>${esc(fmt(d, { month: 'short' }).replace('.', ''))}</small></span>
      <span><div class="et">${esc(e.tipoLabel)}${e.lugar ? ' · ' + esc(e.lugar) : ''}</div>
        <div class="em">${esc(cap1(fmt(d, { weekday: 'long' })))}${e.inicio ? ' · ' + esc(e.inicio) + (e.fin ? '–' + esc(e.fin) : '') : ''}${e.canciones.length ? ' · ' + e.canciones.length + ' canciones' : ''}${respuestasOK() ? ' · ✓ ' + resumenAsis(e).van + '/' + resumenAsis(e).total : ''}</div></span>
      <span class="chip ${e.tipo === 'concierto' ? 'gig' : 'hot'}">${esc(cuentaAtras(e))}</span>
    </button>`;
  }

  const miembroInner = (mb) => `${S.fotos && S.fotos[mb.nombre] ? `<div style="display:flex;justify-content:center;margin-bottom:6px">${avatar(mb.nombre, 44)}</div>` : ''}<b>${esc(mb.apodo || mb.nombre)}</b>${mb.apodo ? `<small>${esc(mb.nombre)}</small>` : ''}<small class="rol">${esc(mb.rol || INSTR_BY_ID[mb.inst]?.label || '')}</small>`;

  /* ---------- Pestaña «Yo»: resumen arriba y los ajustes en subpantallas ---------- */
  const avisoCola = () => (() => { const c = store.get('misRespuestas', []).filter(l => l.cola); if (!c.length || Date.now() - Math.min(...c.map(l => l.t)) < 3 * 60000) return '';
        return `<div class="row aviso-cola" style="display:block"><div class="rt">⚠️ ${c.length} cambio${c.length > 1 ? 's' : ''} tuyo${c.length > 1 ? 's' : ''} sin enviar (${esc([...new Set(c.map(l => ({ asistencia: 'asistencia', progreso: 'canciones', practica: 'práctica' }[l.tipo] || l.tipo)))].join(', '))})<small>Solo los ves tú: el resto de la banda todavía no. ${c[0].err ? 'Error: ' + esc(c[0].err) + '. ' : ''}Cerati lo reintenta cada minuto.</small></div><button class="btn" style="margin-top:10px" data-act="reenviar">Enviar ahora</button></div>`; })();
  function partesYo() {
    const miembros = (CFG.miembros || []).map(mb => `
      <button class="member ${S.perfil.nombre === mb.nombre ? 'on' : ''}" data-member="${esc(mb.nombre)}">
        ${miembroInner(mb)}
      </button>`).join('');
    const origen = { sheets: 'Google Sheets', cache: 'Copia guardada (sin conexión)', ejemplo: 'Datos de ejemplo' }[S.origen];
    return {
      perfil: `      ${bloqueFotoPerfil()}
      ${bloqueCumple()}
      ${bloqueIG()}
      <div class="section-label"><span>Tu instrumento</span></div>
      <div class="seg">${INSTR.map(i => `<button class="${S.perfil.inst === i.id ? 'on' : ''}" data-inst="${i.id}">${i.label}</button>`).join('')}</div>
      <p class="hint">En cada canción verás primero los tutoriales y pistas de tu instrumento.</p>
      ${S.perfil.nombre ? `<div class="section-label"><span>Tu color en la banda</span></div>
      <div class="colores-m">${COLORES_MIEMBRO.map(c => { const d = (S.dueñoColor || {})[c.toLowerCase()], otro = d && d !== S.perfil.nombre;
        return `<button class="cm ${colorMiembro(S.perfil.nombre).toLowerCase() === c.toLowerCase() ? 'on' : ''} ${otro ? 'cogido' : ''}" style="background:${c}" ${otro ? `disabled title="Es el color de ${esc(apodoDe(d))}"` : `data-colorm="${c}"`} aria-label="${otro ? 'Color de ' + esc(apodoDe(d)) : 'Color ' + c}">${otro ? `<span>${esc(apodoDe(d).slice(0, 1).toUpperCase())}</span>` : ''}</button>`; }).join('')}</div>
      <p class="hint">Cada uno tiene un color distinto: los que llevan una letra ya son de otro. Sale en tu avatar, en el chat, en el historial y en las estadísticas.</p>` : ''}
      <div class="section-label"><span>¿No eres tú? Cambia de persona</span></div>
      <div class="members">${miembros}</div>
`,
      avisos: `${isNative ? `<div class="aviso">🧩 <b>Widget en la pantalla de inicio</b>: mantén pulsado un hueco de la pantalla de inicio → <b>Widgets</b> → <b>Resakon</b> → arrástralo. Enseña el próximo ensayo, si vas y cuántos van. Tocarlo abre la app.</div>` : ''}${filaCalNativo()}      <div class="row"><div class="rt">Recordatorios de ensayos<small>La víspera a las ${esc(CFG.horaAvisoVispera || '20:00')} y 2 horas antes</small></div>
        <button class="switch ${S.perfil.avisos ? 'on' : ''}" data-act="avisos" aria-label="Recordatorios"></button></div>
      ${isNative ? '' : '<p class="hint">Los recordatorios solo funcionan en la app instalada (APK).</p>'}
      ${bloquePush()}
`,
      apariencia: `<div class="section-label"><span>Modo</span></div>
      <div class="seg">
        ${[['claro', 'Modo claro'], ['noche', 'Modo noche'], ['auto', 'Automático']].map(([k, l]) => `<button class="${S.tema === k ? 'on' : ''}" data-tema="${k}">${l}</button>`).join('')}
      </div>
      <p class="hint">«Automático» sigue el modo claro u oscuro de tu móvil.</p>
      <div class="section-label"><span>Estilo completo</span></div>
      <div class="estilos">${Object.entries(ESTILOS).map(([k, e]) => `<button class="estilo-op ${(S.estilo || 'normal') === k ? 'on' : ''}" data-estilo="${k}"><span class="es-m es-${k}">${e.e}</span><small>${esc(e.n)}</small></button>`).join('')}</div>
      <p class="hint">Cambia todo de golpe: letra, fondo, iconos, colores y la forma de las tarjetas. Luego puedes retocar cada cosa por separado aquí debajo.</p>
      <div class="section-label"><span>Tipo de letra</span></div>
      <div class="letras">${Object.entries(LETRAS).map(([k, l]) => `<button class="letra-op ${(S.letraTipo || 'resakon') === k ? 'on' : ''}" data-letratipo="${k}"><b class="lt-${k}" style="font-family:${esc(l.d)}">Aa</b><small>${esc(l.n)}</small></button>`).join('')}</div>
      <p class="hint">Cambia los títulos y el texto. Según el móvil, alguna puede verse un poco distinta.</p>
      <div class="section-label"><span>Fondo con dibujo</span></div>
      <div class="patrones">${Object.entries(PATRONES).map(([k, n]) => `<button class="patron-op ${(S.patron || 'ninguno') === k ? 'on' : ''}" data-patron="${k}"><span class="pt-m pt-${k}"></span><small>${esc(n)}</small></button>`).join('')}</div>
      <div class="section-label"><span>Estilo de iconos</span></div>
      <div class="estilos-ico">${Object.entries(ESTILOS_ICO).map(([k, n]) => `<button class="eico-op ${(S.estiloIco || 'degradado') === k ? 'on' : ''}" data-estiloico="${k}"><span class="eico-m" data-iconos-m="${k}">${k === 'emoji' ? '<span class="ico">🎸</span>' : `<span class="ico">${window.ARTE ? ARTE.ico('equipo', true) : ''}</span>`}</span><small>${esc(n)}</small></button>`).join('')}</div>
      <div class="section-label"><span>Tamaño de letra</span></div>
      <div class="seg">${[['peq', 'Pequeña'], ['normal', 'Normal'], ['grande', 'Grande']].map(([k, l]) => `<button class="${(S.tamLetra || 'normal') === k ? 'on' : ''}" data-tamletra="${k}">${l}</button>`).join('')}</div>
      <div class="section-label"><span>Detalles</span></div>
      <div class="row"><div class="rt">Vibración<small>Un toque suave al confirmar cosas importantes</small></div><button class="switch ${S.vibrar !== false ? 'on' : ''}" data-act="t-vibrar" aria-label="Vibración"></button></div>
      <div class="row"><div class="rt">Sonidos<small>Un acorde corto al conseguir un logro o apuntarte a un ensayo</small></div><button class="switch ${S.sonidos !== false ? 'on' : ''}" data-act="t-sonidos" aria-label="Sonidos"></button></div>
      <div class="row"><div class="rt">Decoración de temporada<small>Navidad, Halloween y el día del concierto</small></div><button class="switch ${S.decoracion !== false ? 'on' : ''}" data-act="t-deco" aria-label="Decoración"></button></div>
      <div class="section-label"><span>Color de fondo</span></div>
      <div class="colores">${Object.entries(COLORES).map(([k, p]) => `<button class="color-op ${(S.color || 'resakon') === k ? 'on' : ''}" data-color="${k}" aria-label="${esc(p.n)}">
        <span class="muestra"><i style="background:${p.c[0]}"></i><i style="background:${p.c[2]}"></i><i style="background:${p.o[1]}"></i></span><small>${esc(p.n)}</small></button>`).join('')}</div>
      <p class="hint">Colores suaves para que no canse la vista. Cada uno tiene su versión clara y de noche. Si tienes una foto de fondo, la foto manda.</p>
      <div class="section-label"><span>Fondo de pantalla</span></div>
      ${S.hayFondo ? `
        <div class="fondo-prev" style="background-image:url('${fondoURL || ''}');--velo:${S.velo}"><span>Tu fondo</span></div>
        <div class="row" style="display:block"><div class="rt">Cuánto se ve la foto<small>Más a la izquierda = más foto; más a la derecha = más legible</small></div>
          <input class="slider" type="range" min="0.35" max="0.92" step="0.01" value="${1.27 - S.velo}" data-act="velo-range" aria-label="Visibilidad del fondo"></div>
        <div class="btns2"><button class="btn sec" data-act="fondo">Cambiar foto</button><button class="btn sec" data-act="quitar-fondo">Quitar fondo</button></div>`
      : `<button class="btn sec" data-act="fondo">Elegir una foto de la galería</button>
         <p class="hint">Por ejemplo, una foto de la banda o del local.</p>`}
      ${galeriaFondos()}
      ${galeriaIconos()}

`,
      seguridad: `      ${!esAdmin() && esCoord(S.perfil.nombre) ? `<div class="section-label"><span>🔑 Tus permisos</span></div><div class="row"><div class="rt">${permisosDe(S.perfil.nombre).map(p => { const x = PERMISOS.find(y => y[0] === p); return x ? x[1] + ' ' + x[2] : ''; }).join(' · ')}<small>Te los ha dado ${esc(ADMIN())}. Firmas esos cambios con tu contraseña (te la pide como mucho cada ${MIN_FIRMA} min).</small></div></div>` : ''}${puedeCal() ? `<div class="section-label"><span>Calendario</span></div>
        <div class="row"><div class="rt">✏️ Puedes editar el calendario<small>En Calendario: «+ Nuevo» para añadir, y dentro de cada ensayo «Editar» o «Borrar». ${esAdmin() ? 'Se firma con tu contraseña maestra.' : 'Eres coordinador: se firma con tu contraseña.'} Te la pide como mucho cada ${MIN_FIRMA} min.</small></div></div>` : ''}
      ${(() => { const c = (S.claves || {})[S.perfil.nombre]; return c && c.v ? `<div class="section-label"><span>Seguridad</span></div>
      <div class="row"><div class="rt">🔒 Tu perfil tiene contraseña<small>Te la pide al entrar desde otro móvil o si la cambias en otro sitio</small></div><button class="btn sec" style="width:auto;padding:8px 12px" data-act="cambiar-clave">Cambiar</button></div>` : ''; })()}
`,
      datos: `      ${S.ultimoError ? `<div class="row" style="display:block"><div class="rt">Último problema al actualizar<small style="color:#d93025;word-break:break-word">${esc(S.ultimoError)}</small></div></div>` : ''}
      ${avisoCola()}
      ${(() => { const n = pendientes().length; return n ? `<div class="row" style="display:block"><div class="rt">⚠️ ${n} cambio${n > 1 ? 's' : ''} tuyo${n > 1 ? 's' : ''} aún no ha${n > 1 ? 'n' : ''} llegado a la hoja<small>El resto de la banda no los ve todavía. La app los reenvía sola, pero puedes hacerlo ya.</small></div><button class="btn" style="margin-top:10px" data-act="reenviar">Reenviar ahora</button></div>` : ''; })()}
      <div class="row"><div class="rt">Origen<small>${esc(origen)}${S.actualizado ? ' · ' + esc(new Date(S.actualizado).toLocaleString('es-ES', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })) : ''}</small></div></div>
      <button class="btn" data-act="refresh">${S.cargando ? 'Actualizando…' : 'Actualizar canciones y ensayos'}</button>
      <button class="btn sec" data-sec="diagnostico" style="margin-top:8px">🔎 Comprobar si me llega todo</button>
      <p class="hint">Las canciones, los enlaces y las fechas los gestiona Samuel desde la hoja de Google de la banda. Los cambios llegan solos al abrir la app.</p>`
    };
  }
  const TITULOS_YO = { perfil: 'Mi perfil', avisos: 'Avisos y notificaciones', apariencia: 'Apariencia', seguridad: 'Seguridad', datos: 'Datos y conexión' };
  function seccionYo(k) { const P = partesYo(); return `<h1 class="h-title" style="margin:6px 0 10px">${esc(TITULOS_YO[k] || '')}</h1>${P[k] || ''}`; }
  function vistaPerfil() {
    const yo = S.perfil.nombre;
    if (!yo) {   // aún no ha elegido quién es: lo primero es eso
      const P = partesYo();
      return `<header class="top"><h1 class="h-title">Tu perfil</h1></header>${P.perfil}`;
    }
    const mb = (CFG.miembros || []).find(m => m.nombre === yo) || {};
    const inst = (INSTR_BY_ID[S.perfil.inst] || {}).label || mb.rol || '';
    const est = (ESTILOS[S.estilo || 'normal'] || ESTILOS.normal);
    const modo = { claro: 'claro', noche: 'noche', auto: 'automático' }[S.tema] || 'automático';
    const clave = (S.claves || {})[yo];
    const fila = (k, e, t, sub) => `<button class="yo-it" data-sec="yo:${k}"><span class="yo-e">${e}</span><span class="yo-t"><b>${esc(t)}</b><small>${esc(sub)}</small></span><span class="g-chev2">›</span></button>`;
    return `<header class="top"><h1 class="h-title">Hola, ${esc(apodoDe(yo))}</h1></header>
      ${avisoCuota()}
      ${(() => { const yo = S.perfil.nombre; const mio = (S.prestamos || []).filter(p => p.estado !== 'devuelto' && p.a === yo); return yo && mio.length ? `<button class="aviso aviso-cuota" data-sec="prestamos">🔁 Tienes cosas de otros: ${mio.map(p => esc(p.que) + ' (' + esc(apodoDe(p.de)) + ')').join(', ')}. No te olvides de devolverlas.</button>` : ''; })()}
      <button class="yo-card" data-sec="yo:perfil" style="--mc:${colorMiembro(yo)}">${avatar(yo, 58)}<span class="yo-t"><b>${esc(mb.apodo || yo)}</b><small>${esc(inst)}${(S.cumples || {})[yo] ? ' · 🎂 ' + esc((S.cumples || {})[yo]) : ''}</small></span><span class="yo-edit">Editar</span></button>
      <div class="yo-lista">
        ${fila('avisos', '🔔', 'Avisos y notificaciones', [S.perfil.avisos ? 'Recordatorios sí' : 'Recordatorios no', estadoPush() === 'activo' && S.perfil.push !== false ? 'notificaciones sí' : 'notificaciones no'].join(' · '))}
        ${fila('apariencia', '🎨', 'Apariencia', `${est.e} ${est.n} · modo ${modo}`)}
        ${clave && clave.v || puedeEditar() ? fila('seguridad', '🔒', 'Seguridad', clave && clave.v ? 'Tu perfil tiene contraseña' : 'Contraseña y calendario') : ''}
        ${fila('datos', '🔄', 'Datos y conexión', S.actualizado ? 'Actualizado a las ' + new Date(S.actualizado).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' }) : 'Actualizar y comprobar')}
      </div>
      <div class="seg yo-modo">${[['claro', '☀️ Claro'], ['noche', '🌙 Noche'], ['auto', '⚙️ Auto']].map(([k, l]) => `<button class="${S.tema === k ? 'on' : ''}" data-tema="${k}">${l}</button>`).join('')}</div>
      <button class="yo-it yo-nov" data-sec="novedades"><span class="yo-e"><img src="img/cerati.png" alt=""></span><span class="yo-t"><b>Novedades de la app</b><small>Te las cuenta Cerati Jr.</small></span><span class="g-chev2">›</span></button>
      <button class="ig-yo" data-url="${esc(urlIG(IG_BANDA()))}">📸 Síguenos en Instagram: <b>@${esc(IG_BANDA())}</b></button>`;
  }

  function vistaBienvenida() {
    return `<div class="welcome">
      <img class="logo-big" src="img/logo.png" alt="Resakon">
      <p>Setlist, tutoriales, pistas y ensayos de la banda. Para empezar, dinos quién eres:</p>
      <div class="members">${(CFG.miembros || []).map(mb => `
        <button class="member" data-member="${esc(mb.nombre)}">${miembroInner(mb)}</button>`).join('')}</div>
      <p class="hint" style="margin-top:16px">Puedes cambiarlo luego en la pestaña «Yo».</p>
    </div>`;
  }

  /* ---------- Detalle de canción ---------- */
  function linkBtn(url, titulo, sub, icon, ghost) {
    return `<button class="link ${ghost ? 'ghost' : ''}" data-url="${esc(url)}">
      <span class="ico">${svg(icon)}</span>
      <span class="lt"><b>${esc(titulo)}</b><small>${esc(sub)}</small></span></button>`;
  }
  const dominio = (u) => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return u; } };
  const yt = (q) => 'https://www.youtube.com/results?search_query=' + encodeURIComponent(q);

  function detalleCancion(c) {
    const inst = (S.soloMio && S.perfil.inst) ? S.perfil.inst : (S.instDetalle || S.perfil.inst || 'bajo');
    const I = INSTR_BY_ID[inst];
    const propios = recursosDe(c.id, inst);
    const generales = recursosDe(c.id, 'todos');
    const q = `${c.titulo} ${c.artista}`.trim();

    const grupo = (tipo, lista, fallback) => {
      if (!lista.length && !fallback) return '';
      return `<div class="res-group"><h3>${esc(TIPOS[tipo].label)}</h3>
        ${lista.map(r => linkBtn(r.url, r.titulo || TIPOS[tipo].label.split(' (')[0], dominio(r.url), TIPOS[tipo].icon) + (idYoutube(r.url) ? `<button class="mini pri prac-btn" data-ytu="${esc(r.url)}" data-ytt="${esc(r.titulo || '')}">▶ Practicar lento / en bucle</button>` : '')).join('')}
        ${!lista.length && fallback ? fallback : ''}</div>`;
    };
    const por = (tipo) => propios.filter(r => r.tipo === tipo);

    const proxEns = futuros().find(e => e.canciones.includes(c.id));
    const chips = [
      c.estado ? `<span class="chip hot">${esc(c.estado)}</span>` : '',
      c.tono ? `<span class="chip">Tono: ${esc(c.tono)}</span>` : '',
      c.bpm ? `<span class="chip">${esc(c.bpm)} bpm</span>` : '',
      c.duracion ? `<span class="chip">${esc(c.duracion)}</span>` : ''
    ].join('');

    return `<div class="panel-inner">
      <button class="back" data-act="close">${svg('back')} Volver</button>
      <div class="detail-head">
        ${navCancion(c)}
        <div class="num">Canción ${S.data.canciones.indexOf(c) + 1} del setlist${puedeCan() ? ` · <button class="lnk" data-gcan="${esc(c.id)}">✎ Editar</button>` : ''}</div>
        <h1>${esc(c.titulo)}</h1>
        <div class="a">${esc(c.artista)}</div>
        ${chips ? `<div class="chips">${chips}</div>` : ''}
      </div>
      ${proxEns ? `<button class="fact" data-ev="${esc(proxEns.id)}">${svg('clock')}<span class="ft">Se ensaya ${esc(cuentaAtras(proxEns).toLowerCase())}<small>${esc(cap1(fmt(toDate(proxEns.fecha), { weekday: 'long', day: 'numeric', month: 'long' })))}${proxEns.inicio ? ' · ' + esc(proxEns.inicio) : ''}</small></span></button>` : ''}

      ${bloqueProgreso(c)}
      ${indiceCancion()}
      <div class="section-label"><span>Cómo la tocamos</span></div>
      <div class="notes ${c.explicacion ? '' : 'empty'}">${c.explicacion ? esc(c.explicacion) : 'Samuel todavía no ha escrito la explicación de esta canción.'}</div>

      ${bloquePistas(c)}
      ${bloqueMapa(c)}
      ${bloqueMisNotas(c)}
      ${bloquePractica(c)}
      ${bloqueProfe(c)}
      ${bloqueNotasVoz('c:' + c.id, 'de esta canción')}
      ${bloqueLetra(c)}
      ${bloqueMetronomo(c.id, c.bpm)}

      <div class="section-label"><span>Material por instrumento</span></div>
      ${S.soloMio && S.perfil.inst ? `<p class="hint" style="margin-top:0">Solo lo de ${esc(I.label.toLowerCase())}. Para ver el de los demás, quita «Solo lo mío» en Canciones.</p>` : `<div class="seg">${INSTR.map(i => `<button class="${i.id === inst ? 'on' : ''}" data-dinst="${i.id}">${i.label}${i.id === S.perfil.inst ? ' ★' : ''}</button>`).join('')}</div>`}

      ${grupo('tutorial', por('tutorial'), linkBtn(yt(`${q} ${I.yt}`), `Buscar tutorial de ${I.label.toLowerCase()}`, 'YouTube', 'search', true))}
      ${grupo('aislada', por('aislada'), linkBtn(yt(`${q} isolated ${I.en}`), `Buscar pista de ${I.label.toLowerCase()} aislada`, 'YouTube', 'search', true))}
      ${grupo('sin', por('sin'), linkBtn(yt(`${q} ${I.sin}`), `Buscar versión sin ${I.label.toLowerCase()}`, 'YouTube', 'search', true))}
      ${grupo('acordes', por('acordes'))}
      ${grupo('otro', por('otro').concat(por('original')))}

      <div class="res-group"><h3>¿No hay pista aislada? <span>Sepárala tú</span></h3>
        ${linkBtn('https://moises.ai/', 'Abrir Moises', 'Separa voz, bajo, batería, guitarra y piano de cualquier canción', 'split')}
        ${linkBtn('https://www.lalal.ai/', 'Abrir LALAL.AI', 'Alternativa para aislar instrumentos', 'split')}
      </div>

      ${generales.length ? `<div class="section-label"><span>Para toda la banda</span></div>${generales.map(r => linkBtn(r.url, r.titulo || TIPOS[r.tipo].label.split(' (')[0], dominio(r.url), TIPOS[r.tipo].icon)).join('')}` : ''}
      ${linkBtn(yt(q), 'Escuchar la original', 'YouTube', 'music', true)}
      ${bloqueComentarios('c:' + c.id)}
    </div>`;
  }

  /* ---------- Detalle de evento ---------- */
  function detalleEvento(e) {
    const d = toDate(e.fecha, e.inicio);
    const gig = e.tipo === 'concierto';
    const lista = e.cancionesTexto.map(t => {
      const c = S.data.canciones.find(x => x.id === slug(t)) || S.data.canciones.find(x => String(x.orden) === t) || S.data.canciones.find(x => x.id.startsWith(slug(t)));
      return c ? `<li><button class="song" data-song="${esc(c.id)}"><span class="num">${c.pos}</span><span><div class="t">${esc(c.titulo)}</div><div class="a">${esc(c.artista)}</div></span><span class="chev">›</span></button></li>`
               : `<li><div class="song"><span class="num">·</span><span><div class="t">${esc(t)}</div><div class="a">No está en el setlist</div></span><span></span></div></li>`;
    }).join('');
    return `<div class="panel-inner">
      <button class="back" data-act="close">${svg('back')} Volver</button>
      <div class="detail-head">
        <div class="num" style="color:${gig ? 'var(--gig)' : 'var(--accent)'}">${esc(e.tipoLabel)} · ${esc(cuentaAtras(e))}</div>
        <h1>${esc(cap1(fmt(d, { weekday: 'long', day: 'numeric', month: 'long' })))}</h1>
        <div class="a">${esc(fmt(d, { year: 'numeric' }))}</div>
      </div>
      <div class="facts">
        ${e.inicio ? `<div class="fact">${svg('clock')}<span class="ft">${esc(e.inicio)}${e.fin ? ' – ' + esc(e.fin) : ''}<small>Horario</small></span></div>` : ''}
        ${e.lugar ? `<button class="fact" data-url="${esc('https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(e.lugar))}">${svg('pin')}<span class="ft">${esc(e.lugar)}<small>Abrir en Maps</small></span></button>` : ''}
      </div>
      <div class="cal-add"><button class="mini-link" data-url="${esc(urlGoogleEvento(e))}">📅 Añadir a Google Calendar</button><button class="mini-link" data-sec="suscribir">📲 Todos en mi calendario</button></div>
      ${e.fecha >= isoDay(new Date()) ? `<button class="cerati-btn" data-cerati="anuncio" data-evc="${esc(e.id)}"><img src="img/cerati.png" alt=""><span><b>Cerati Jr. lo avisa por WhatsApp</b><small>Mensaje para el grupo con quién va y quién falta</small></span><span class="chev">›</span></button>` : ''}
      ${editor() ? `<div class="btns2" style="margin-top:12px"><button class="btn sec" data-act="editar-ev">Editar</button><button class="btn sec danger" data-act="borrar-ev">${S.guardando ? 'Borrando…' : S.confirmarBorrar ? '¿Seguro? Toca otra vez' : 'Borrar'}</button></div>` : ''}
      ${e.notas ? `<div class="section-label"><span>Notas</span></div><div class="notes">${esc(e.notas)}</div>` : ''}
      ${bloqueAsistencia(e)}
      ${gig || e.minutos ? bloqueDuracion(e) : ''}
      ${gig && e.fecha >= isoDay(new Date()) ? bloqueSinConexion(e) : ''}
      ${bloqueEntradas(e)}
      ${e.tipo !== 'concierto' ? bloquePlan(e) : ''}
      ${bloqueActa(e)}
      ${gig && proximoConcierto() === e ? `<button class="row prep-link" data-sec="conc"><div class="rt">🎤 Preparación del concierto · ${prepConcierto(e).pct}%<small>Canciones flojas, material y quién lleva a quién</small></div><span>›</span></button>` : ''}
      ${finEvento(e) <= new Date() ? `<button class="cerati-btn" data-sec="resumen:${esc(e.id)}"><img src="img/cerati.png" alt=""><span><b>Resumen de Cerati Jr.</b><small>${(() => { const n = valoracionesDe(e).length; return n ? `${n} opini${n === 1 ? 'ón' : 'ones'} · qué salió bien y qué repasar` : 'Cuéntale qué tal fue y lo resume para la banda'; })()}</small></span><span class="chev">›</span></button>` : ''}
      ${bloqueRecuerdos(e)}
      ${bloqueTareas(e)}
      ${bloqueChecklist(e)}
      ${bloqueNotasVoz(claveEv(e), e.tipo === 'concierto' ? 'del concierto' : 'del ensayo')}
      ${bloqueComentarios('e:' + claveEv(e))}
      <div class="section-label"><span>${gig ? 'Setlist' : 'Canciones a preparar'}</span><small>${e.setlistApp ? 'ordenado desde la app · ' : ''}${e.cancionesTexto.length || ''}</small></div>
      ${puedeCal() ? '<button class="btn sec" data-act="armar-setlist" style="margin-bottom:10px">☰ Armar setlist</button>' : ''}
      <div class="btns2" style="margin-bottom:10px"><button class="btn" data-act="escenario">🎤 Modo escenario</button><button class="btn sec" data-act="pdf-setlist">📄 Setlist en PDF</button></div>
      ${lista ? `<ul class="songs">${lista}</ul>` : '<p class="empty-state">Sin canciones asignadas: repasad todo el setlist.</p>'}
    </div>`;
  }

  /* ---------------- Tema y fondo ---------------- */
  const mqOscuro = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;
  /* Colores de fondo suaves: [fondo, tarjetas, relleno, bordes] en claro y en noche */
  const COLORES = {
    resakon: { n: 'Resakon', c: ['#ffffff', '#f3f6ff', '#e4eaff', '#d9e1f7'], o: ['#070a1a', '#10152b', '#1b2244', '#262e55'] },
    cielo: { n: 'Cielo', c: ['#f2f7ff', '#e6efff', '#d5e3ff', '#c9d9f5'], o: ['#0a1428', '#12203d', '#1c2f57', '#28406f'] },
    menta: { n: 'Menta', c: ['#f1faf6', '#e3f4ec', '#cdeadc', '#c2e3d3'], o: ['#0a1a17', '#112620', '#1b382f', '#26483d'] },
    arena: { n: 'Arena', c: ['#fbf7f0', '#f4ecdf', '#e9dcc6', '#e3d5bd'], o: ['#17130d', '#221c14', '#322a1e', '#433829'] },
    lavanda: { n: 'Lavanda', c: ['#f7f4ff', '#eee8ff', '#ddd3fb', '#d6cdf3'], o: ['#120f22', '#1b1733', '#29234a', '#372f5e'] },
    melocoton: { n: 'Melocotón', c: ['#fff6f2', '#ffeae1', '#fbd8c9', '#f4d0c0'], o: ['#1c110e', '#291914', '#3a251d', '#4d3127'] },
    grafito: { n: 'Grafito', c: ['#f5f6f8', '#eceef2', '#dde1e8', '#d6dae3'], o: ['#0f1114', '#181b20', '#23272e', '#30353e'] },
    bosque: { n: 'Bosque', c: ['#f3f8f1', '#e6f0e2', '#d2e4cb', '#c6dbbd'], o: ['#0b140d', '#132116', '#1d3121', '#29422d'] },
    rubi: { n: 'Rubí', c: ['#fff4f5', '#ffe6e9', '#fbd0d6', '#f3c4cb'], o: ['#1a0b0e', '#281216', '#3a1b21', '#4d252c'] },
    oceano: { n: 'Océano', c: ['#f0fafb', '#e0f3f5', '#c8e8ec', '#bde0e5'], o: ['#071518', '#0e2125', '#163237', '#20434a'] },
    sol: { n: 'Sol', c: ['#fffbeb', '#fff3cc', '#ffe8a3', '#f5df9a'], o: ['#17140a', '#231e10', '#332b17', '#453a20'] },
    carbon: { n: 'Carbón', c: ['#fafafa', '#f0f0f0', '#e4e4e4', '#dadada'], o: ['#000000', '#0c0c0c', '#181818', '#262626'] }
  };
  const LETRAS = {
    resakon: { n: 'Resakon', d: '"sans-serif-condensed", "Roboto Condensed", "Arial Narrow", "Helvetica Neue", system-ui, sans-serif', b: 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif' },
    rock: { n: 'Rock', d: '"Futura-CondensedExtraBold", "Futura Condensed ExtraBold", Impact, "sans-serif-black", "Arial Black", sans-serif', b: 'system-ui, -apple-system, Roboto, sans-serif' },
    fina: { n: 'Fina', d: '"Avenir Next Ultra Light", "Helvetica Neue", "sans-serif-light", "Segoe UI Light", sans-serif', b: '"Avenir Next", "sans-serif-light", "Segoe UI", sans-serif' },
    clasica: { n: 'Clásica', d: '"Didot", "Bodoni 72", Georgia, "Noto Serif", serif', b: 'Georgia, "Noto Serif", "Times New Roman", serif' },
    maquina: { n: 'Máquina', d: '"American Typewriter", "serif-monospace", "Courier New", monospace', b: '"American Typewriter", "serif-monospace", "Courier New", monospace' },
    mano: { n: 'A mano', d: '"Marker Felt", "Chalkboard SE", casual, "Comic Neue", "Comic Sans MS", cursive', b: '"Chalkboard SE", casual, "Comic Neue", system-ui, sans-serif' },
    elegante: { n: 'Elegante', d: '"Snell Roundhand", cursive, "Dancing Script", "Brush Script MT"', b: '"Avenir Next", "Avenir", "Segoe UI", Roboto, sans-serif' },
    pixel: { n: 'Píxel', d: '"serif-monospace", "Courier New", "Lucida Console", monospace', b: '"Droid Sans Mono", "SF Mono", "Roboto Mono", "Courier New", monospace' },
    redonda: { n: 'Redonda', d: '"SF Pro Rounded", ui-rounded, "Arial Rounded MT Bold", "Varela Round", "Nunito", system-ui, sans-serif', b: 'ui-rounded, "SF Pro Rounded", "Nunito", system-ui, sans-serif' },
    tecno: { n: 'Tecno', d: '"sans-serif-smallcaps", "Copperplate", "Avenir Next Condensed", "Eurostile", "Bahnschrift", sans-serif', b: '"Avenir Next", "Bahnschrift", Roboto, sans-serif' }
  };
  const PATRONES = { ninguno: 'Liso', escenario: 'Escenario', pentagrama: 'Pentagrama', puntos: 'Puntos', ondas: 'Ondas', rayas: 'Rayas', vinilo: 'Vinilo', aurora: 'Aurora', cuadros: 'Cuadros', estrellas: 'Estrellas', trama: 'Trama cómic', papel: 'Papel', sakura: 'Sakura', rejilla: 'Rejilla 80s', grunge: 'Grunge', bloques: 'Bloques', pergamino: 'Pergamino', confeti: 'Confeti', notas: 'Notas', ecualizador: 'Ecualizador', hexagonos: 'Hexágonos', galaxia: 'Galaxia' };
  // Estilos completos: cambian letra, fondo, iconos, color y la forma de las tarjetas a la vez
  const ESTILOS = {
    normal: { n: 'Resakon', e: '⚡', letra: 'resakon', patron: 'ninguno', iconos: 'degradado', color: 'resakon' },
    cerati: { n: 'Cerati Jr.', e: '🦝', letra: 'redonda', patron: 'notas', iconos: 'pegatina', color: 'resakon', tema: 'noche' },
    comic: { n: 'Cómic', e: '💥', letra: 'mano', patron: 'trama', iconos: 'pegatina', color: 'resakon', tema: 'claro' },
    indie: { n: 'Indie', e: '🎞️', letra: 'maquina', patron: 'papel', iconos: 'contorno', color: 'arena', tema: 'claro' },
    anime: { n: 'Anime', e: '🌸', letra: 'fina', patron: 'sakura', iconos: 'degradado', color: 'lavanda', tema: 'claro' },
    retro: { n: 'Retro 80s', e: '🕹️', letra: 'tecno', patron: 'rejilla', iconos: 'neon', color: 'resakon', tema: 'noche' },
    punk: { n: 'Punk', e: '🤘', letra: 'rock', patron: 'grunge', iconos: 'plano', color: 'grafito', tema: 'noche' },
    lofi: { n: 'Lo-fi', e: '☕', letra: 'clasica', patron: 'puntos', iconos: 'contorno', color: 'melocoton', tema: 'claro' },
    metal: { n: 'Metal', e: '💀', letra: 'elegante', patron: 'grunge', iconos: 'contorno', color: 'grafito', tema: 'noche' },
    pixel: { n: 'Píxel', e: '🧱', letra: 'pixel', patron: 'bloques', iconos: 'plano', color: 'grafito', tema: 'noche' },
    aventura: { n: 'Aventura', e: '🗡️', letra: 'clasica', patron: 'pergamino', iconos: 'plano', color: 'arena', tema: 'claro' },
    juego: { n: 'Juego', e: '🎮', letra: 'rock', patron: 'confeti', iconos: 'degradado', color: 'cielo', tema: 'claro' },
    jazz: { n: 'Jazz', e: '🎷', letra: 'elegante', patron: 'vinilo', iconos: 'contorno', color: 'arena', tema: 'noche' },
    reggae: { n: 'Reggae', e: '🌴', letra: 'redonda', patron: 'ondas', iconos: 'arcoiris', color: 'bosque', tema: 'claro' },
    gotico: { n: 'Gótico', e: '🦇', letra: 'elegante', patron: 'estrellas', iconos: 'sello', color: 'carbon', tema: 'noche' },
    playa: { n: 'Playa', e: '🏖️', letra: 'redonda', patron: 'ondas', iconos: 'pastel', color: 'oceano', tema: 'claro' },
    espacio: { n: 'Espacio', e: '🚀', letra: 'tecno', patron: 'galaxia', iconos: 'cristal', color: 'resakon', tema: 'noche' },
    minimal: { n: 'Minimal', e: '◻️', letra: 'resakon', patron: 'ninguno', iconos: 'contorno', color: 'grafito', tema: 'claro' },
    terminal: { n: 'Terminal', e: '💻', letra: 'pixel', patron: 'ninguno', iconos: 'plano', color: 'carbon', tema: 'noche' },
    orquesta: { n: 'Orquesta', e: '🎻', letra: 'clasica', patron: 'notas', iconos: 'insignia', color: 'arena', tema: 'claro' },
    festival: { n: 'Festival', e: '🎪', letra: 'rock', patron: 'ecualizador', iconos: 'relieve', color: 'sol', tema: 'claro' },
    hielo: { n: 'Hielo', e: '❄️', letra: 'fina', patron: 'hexagonos', iconos: 'metalico', color: 'cielo', tema: 'claro' }
  };
  const ESTILOS_ICO = { degradado: 'Degradado', plano: 'Plano', contorno: 'Contorno', neon: 'Neón', pegatina: 'Pegatina', emoji: 'Emoji', duotono: 'Duotono', boceto: 'Boceto', grueso: 'Grueso', cristal: 'Cristal', pixel: 'Píxel', insignia: 'Insignia', arcoiris: 'Arcoíris', relieve: 'Relieve', pastel: 'Pastel', sello: 'Sello', metalico: 'Metálico' };
  function eventoTemporada() {
    const h = new Date(), m = h.getMonth() + 1, d = h.getDate();
    const hoy = isoDay(h);
    if ((S.data.eventos || []).some(e => e.tipo === 'concierto' && e.fecha === hoy)) return 'concierto';
    if ((m === 12) || (m === 1 && d <= 6)) return 'navidad';
    if (m === 10 && d >= 20) return 'halloween';
    return '';
  }
  const vibrar = (ms = 12) => { if (S.vibrar !== false && navigator.vibrate) try { navigator.vibrate(ms); } catch { /* nada */ } };
  const alfa = (hex, a) => { const n = parseInt(hex.slice(1), 16); return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`; };
  function aplicarTema() {
    const oscuro = S.tema === 'noche' || (S.tema === 'auto' && mqOscuro && mqOscuro.matches);
    const root = document.documentElement;
    root.dataset.theme = oscuro ? 'dark' : 'light';
    const pal = COLORES[S.color] || COLORES.resakon;
    const [bg, bg2, bg3, line] = oscuro ? pal.o : pal.c;
    if (S.color && S.color !== 'resakon') {
      root.style.setProperty('--bg', bg); root.style.setProperty('--bg-2', bg2); root.style.setProperty('--bg-3', bg3);
      root.style.setProperty('--line', line); root.style.setProperty('--tabs-bg', alfa(bg, oscuro ? .92 : .94));
      root.style.setProperty('--il-b', oscuro ? bg3 : bg2);
    } else ['--bg', '--bg-2', '--bg-3', '--line', '--tabs-bg', '--il-b'].forEach(v => root.style.removeProperty(v));
    root.dataset.color = S.color || 'resakon';
    const L = LETRAS[S.letraTipo] || LETRAS.resakon;
    root.style.setProperty('--display', L.d); root.style.setProperty('--body', L.b);
    root.dataset.letra = S.letraTipo || 'resakon';
    root.dataset.patron = S.patron || 'ninguno';
    root.dataset.iconos = S.estiloIco || 'degradado';
    root.dataset.estilo = S.estilo || 'normal';
    root.style.setProperty('--zoom', { peq: .9, normal: 1, grande: 1.15 }[S.tamLetra] || 1);
    root.dataset.evento = S.decoracion === false ? '' : eventoTemporada();
    const m = document.getElementById('meta-theme'); if (m) m.content = bg;
    const SB = plugin('StatusBar');
    if (SB) { try { SB.setStyle({ style: oscuro ? 'DARK' : 'LIGHT' }); SB.setBackgroundColor && SB.setBackgroundColor({ color: bg }); } catch { /* opcional */ } }
  }
  if (mqOscuro) {
    const f = () => { if (S.tema === 'auto') aplicarTema(); };
    mqOscuro.addEventListener ? mqOscuro.addEventListener('change', f) : mqOscuro.addListener(f);
  }

  /* El fondo se guarda en IndexedDB: tiene mucho más espacio que localStorage
     (que se llena con la copia de la hoja y las fotos de perfil) y no se borra al actualizar. */
  const BD = {
    abrir() { return this._p || (this._p = new Promise((ok, ko) => { try { const r = indexedDB.open('resakon', 1); r.onupgradeneeded = () => r.result.createObjectStore('archivos'); r.onsuccess = () => ok(r.result); r.onerror = () => ko(r.error); } catch (e) { ko(e); } })); },
    async get(k) { const db = await this.abrir(); return new Promise((ok, ko) => { const q = db.transaction('archivos').objectStore('archivos').get(k); q.onsuccess = () => ok(q.result ?? null); q.onerror = () => ko(q.error); }); },
    async set(k, v) { const db = await this.abrir(); return new Promise((ok, ko) => { const tx = db.transaction('archivos', 'readwrite'); tx.objectStore('archivos').put(v, k); tx.oncomplete = () => ok(); tx.onerror = () => ko(tx.error); }); },
    async del(k) { const db = await this.abrir(); return new Promise((ok) => { const tx = db.transaction('archivos', 'readwrite'); tx.objectStore('archivos').delete(k); tx.oncomplete = () => ok(); tx.onerror = () => ok(); }); }
  };
  try { navigator.storage && navigator.storage.persist && navigator.storage.persist(); } catch { /* opcional */ }
  let fondoURL = null;
  async function cargarFondo() {
    let dato = null;
    try { dato = await Promise.race([BD.get('fondo'), new Promise((_, ko) => setTimeout(() => ko(new Error('lento')), 2000))]); } catch { /* sin IndexedDB: usamos lo de antes */ }
    const viejo = store.get('fondo', null);
    if (!dato && viejo) {                       // de versiones anteriores: lo pasamos a IndexedDB
      dato = viejo;
      try { await BD.set('fondo', viejo); localStorage.removeItem('resakon:fondo'); } catch { /* se queda donde estaba */ }
    }
    if (fondoURL && fondoURL.startsWith('blob:')) URL.revokeObjectURL(fondoURL);
    fondoURL = !dato ? null : typeof dato === 'string' ? dato : URL.createObjectURL(dato);
    store.set('hayFondo', !!fondoURL);
    aplicarFondo(); render();
  }
  function aplicarFondo() {
    const url = fondoURL;
    S.hayFondo = !!url;
    const el = document.getElementById('fondo');
    el.style.backgroundImage = url ? `url('${url}')` : '';
    document.documentElement.style.setProperty('--velo', S.velo);
    document.body.classList.toggle('con-fondo', !!url);
  }

  // Reduce la foto (máx. 1400 px) para que quepa en el almacenamiento del móvil
  function leerFoto(file) {
    return new Promise((ok, ko) => {
      const fr = new FileReader();
      fr.onerror = ko;
      fr.onload = () => {
        const img = new Image();
        img.onerror = ko;
        img.onload = () => {
          const max = 1400, k = Math.min(1, max / Math.max(img.width, img.height));
          const c = document.createElement('canvas');
          c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
          c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
          ok(c.toDataURL('image/jpeg', 0.8));
        };
        img.src = fr.result;
      };
      fr.readAsDataURL(file);
    });
  }

  document.getElementById('pick-drive').addEventListener('change', async (e) => {
    const fs = e.target.files ? [...e.target.files] : []; e.target.value = '';
    if (!fs.length) return;
    try { await driveSubir(fs); driveAbrir(S.drive?.actual || ''); } catch (err) { toast('No se pudo subir: ' + err.message); }
  });

  document.getElementById('pick-avatar').addEventListener('change', async (e) => {
    const file = e.target.files && e.target.files[0]; e.target.value = '';
    if (!file) return;
    try { const url = await hacerAvatar(file); S.verIconos = false; guardarFoto(url, 'Foto de perfil guardada'); }
    catch { toast('No se pudo abrir la foto'); }
  });

  document.getElementById('pick-fondo').addEventListener('change', async (e) => {
    const file = e.target.files && e.target.files[0];
    e.target.value = '';
    if (!file) return;
    try {
      const data = await leerFoto(file);
      const blob = await (await fetch(data)).blob();
      try { await BD.set('fondo', blob); }
      catch { store.set('fondo', data); if (store.get('fondo', null) !== data) { toast('No hay espacio para guardar la foto, prueba con otra más pequeña'); return; } }
      await cargarFondo(); toast('Fondo guardado 🖼️'); subirFondo(data);
    } catch { toast('No se pudo abrir la foto'); }
  });

  document.addEventListener('input', (e) => {
    if (e.target.dataset && e.target.dataset.mzVol) { Mez.st[e.target.dataset.mzVol].v = e.target.value / 100; aplicarVolumenes(); return; }
    if (e.target.id === 'mz-pos') { Mez.arrastrando = true; const m = maestro(); if (m && isFinite(m.duration)) { irA(e.target.value / 1000 * m.duration); document.getElementById('mz-t').textContent = fmtT(e.target.value / 1000 * m.duration); } clearTimeout(Mez.tArr); Mez.tArr = setTimeout(() => { Mez.arrastrando = false; }, 400); return; }
    if (e.target.dataset && e.target.dataset.minota) { store.set('nota:' + e.target.dataset.minota, e.target.value); return; }
    if (e.target.dataset.act !== 'velo-range') return;
    S.velo = Math.round((1.27 - parseFloat(e.target.value)) * 100) / 100;
    store.set('velo', S.velo); aparienciaCambiada();
    document.documentElement.style.setProperty('--velo', S.velo);
    const p = document.querySelector('.fondo-prev'); if (p) p.style.setProperty('--velo', S.velo);
  });

  /* ---------------- Render ---------------- */
  function render() {
    try { aplicarIcono(); } catch (e) { /* nada */ }
    const main = $('#main');
    const bloq = (S.candado || S.perfil.nombre) ? quienBloqueado() : null;
    if (bloq) {
      main.innerHTML = vistaCandado(bloq);
      document.querySelector('.tabs').style.display = 'none'; badgeChat();
      $('#panel').classList.remove('open');
      return;
    }
    if (!S.perfil.nombre && !S.perfil.inst) {
      main.innerHTML = vistaBienvenida();
      document.querySelector('.tabs').style.display = 'none'; badgeChat();
      return;
    }
    document.querySelector('.tabs').style.display = '';
    try {
      main.innerHTML = S.view === 'calendario' ? vistaCalendario() : S.view === 'perfil' ? vistaPerfil() : (S.view === 'banda' || S.view === 'equipo') ? vistaBanda() : vistaSetlist();
    } catch (e) {
      // Si algo falla, que no quede la pantalla en blanco
      console.error(e);
      main.innerHTML = pantallaError(e);
    }
    document.querySelectorAll('.tab').forEach(t => t.classList.toggle('on', t.dataset.view === (S.view === 'equipo' ? 'banda' : S.view)));
    badgeChat();
    renderPanel();
    actualizarWidget();
    // Cerati Jr. cuenta las novedades la primera vez que se entra con esta versión
    restaurarApariencia();
    revisarSemDisp();
    if (!novRevisado && !S.cargando && S.origen !== 'ejemplo' && novVista() < APP_V) { novRevisado = true; setTimeout(() => { if (!document.querySelector('#modal.open') && !document.querySelector('.cand-form') && S.perfil.nombre && !S.cargando) mostrarNovedades(false); else novRevisado = false; }, 1800); }
  }
  let novRevisado = false;
  // Cada semana (el lunes, o el primer día que se abra la app) Cerati pregunta qué días le viene bien a cada uno
  let sdRevisado = false;
  function revisarSemDisp() {
    if (sdRevisado || S.cargando || S.origen === 'ejemplo' || !S.perfil.nombre || !respuestasOK() || quedanDias() < 1) return;
    const k = claveSemana();
    if (sdPreguntada() >= k || semDispDe(k)[S.perfil.nombre]) return;
    sdRevisado = true;
    setTimeout(() => { if (document.querySelector('#modal.open') || document.querySelector('.cand-form') || novVista() < APP_V) { sdRevisado = false; return; } abrirSemDisp(); }, 2600);
  }

  /* ---------- Comprobar si a este móvil le llega todo ---------- */
  function seccionDiagnostico() {
    const hoy = isoDay(new Date()), ev = S.data.eventos || [];
    const futuros = ev.filter(e => e.fecha >= hoy);
    const deApp = ev.filter(e => String(e.rid || '').startsWith('e:'));
    const ign = S.data.ignorados || [];
    const rotas = S.firmasRotas || [], rotasHoja = esAdmin() ? firmasRotasHoja() : [];
    const pend = pendientes();
    const hace = S.actualizado ? Math.round((Date.now() - S.actualizado) / 60000) : null;
    const nombresP = { canciones: 'Canciones', eventos: 'Ensayos', respuestas: 'Respuestas', recursos: 'Recursos', avisos: 'Tablón', caja: 'Caja', galeria: 'Fotos', ficha: 'Ficha', propuestas: 'Propuestas', rider: 'Rider', salas: 'Salas' };
    const linea = (ok, t, d) => `<div class="dg ${ok === true ? 'ok' : ok === false ? 'mal' : 'aviso'}"><span>${ok === true ? '✅' : ok === false ? '❌' : '⚠️'}</span><div><b>${t}</b>${d ? `<small>${d}</small>` : ''}</div></div>`;
    const lineas = [
      linea(S.origen === 'sheets', S.origen === 'sheets' ? 'Conectado a la hoja de la banda' : S.origen === 'cache' ? 'Usando la copia guardada (sin conexión con la hoja)' : 'Usando datos de ejemplo', S.ultimoError ? esc(S.ultimoError) : ''),
      linea(hace != null && hace < 30 ? true : null, `Última actualización: ${S.actualizado ? new Date(S.actualizado).toLocaleString('es-ES', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : 'nunca'}`, hace != null && hace >= 30 ? 'Tira hacia abajo o pulsa «Actualizar ahora».' : ''),
      ...(S.pestanas ? [linea(['canciones', 'eventos', 'respuestas'].every(k => S.pestanas.includes(k)), 'Pestañas de la hoja', Object.keys(nombresP).map(k => `${S.pestanas.includes(k) ? '✓' : '✗'} ${nombresP[k]}`).join(' · '))] : []),
      linea(futuros.length > 0 ? true : null, `Calendario: ${futuros.length} ensayo${futuros.length === 1 ? '' : 's'} o concierto${futuros.length === 1 ? '' : 's'} por venir`, futuros.slice(0, 4).map(e => `${cap1(fmt(toDate(e.fecha), { weekday: 'short', day: 'numeric', month: 'short' }))} ${e.inicio || ''} · ${esc(e.tipoLabel)}`).join('<br>') || 'No hay ninguno con fecha futura.'),
      linea(true, `${deApp.length} creado${deApp.length === 1 ? '' : 's'} desde la app por ${esc(ADMIN())}`, ''),
      ...(ign.length ? [linea(false, `${ign.length} fila${ign.length > 1 ? 's' : ''} de la pestaña Ensayos sin fecha que se entienda`, ign.slice(0, 5).map(x => `Fila ${x.fila}: «${esc(x.fecha || 'vacía')}»${x.tipo ? ' · ' + esc(x.tipo) : ''}`).join('<br>') + '<br>Escribe la fecha como 16/12/2026.')] : []),
      linea(!rotas.length, rotas.length ? `${rotas.length} cambio${rotas.length > 1 ? 's' : ''} de ${esc(ADMIN())} que este móvil no puede comprobar` : `Los cambios firmados de ${esc(ADMIN())} se leen bien`, rotas.length ? rotas.slice(0, 4).map(r => esc(describir(r))).join('<br>') : ''),
      ...(esAdmin() ? [linea(!rotasHoja.length, rotasHoja.length ? `En los móviles de los demás fallan ${rotasHoja.length} cambio${rotasHoja.length > 1 ? 's' : ''} tuyo${rotasHoja.length > 1 ? 's' : ''}` : 'Los demás móviles ven todos tus cambios firmados', rotasHoja.length ? 'Más abajo puedes volver a firmarlos en orden con tu contraseña maestra.' : '')] : []),
      ...(() => { const g = (S.firmasRotasG || []).filter(r => esAdmin() || r.nombre === S.perfil.nombre); return g.length ? [linea(false, `${g.length} cambio${g.length > 1 ? 's' : ''} con permiso que los demás no ven`, g.slice(0, 5).map(r => `${esc(apodoDe(r.nombre))}: ${esc(describir(r))}`).join('<br>') + '<br>Suele pasar al firmar desde dos móviles a la vez. Quien lo hizo tiene que repetirlo.')] : []; })(),
      linea(!pend.length, pend.length ? `${pend.length} cosa${pend.length > 1 ? 's' : ''} tuya${pend.length > 1 ? 's' : ''} sin llegar a la hoja` : 'Todo lo que has enviado ha llegado a la hoja', pend.length ? 'Se reenvían solas al actualizar con conexión.' : ''),
      ...(() => { const c = store.get('misRespuestas', []).filter(l => l.cola); return c.length ? [linea(false, `${c.length} cambio${c.length > 1 ? 's' : ''} guardado${c.length > 1 ? 's' : ''} en este móvil sin poder enviar`, `${c.map(l => l.tipo + (l.ensayo ? ' ' + l.ensayo : '') + (l.respuesta ? ' → ' + l.respuesta : '')).slice(0, 6).map(esc).join(' · ')}. Intentos: ${Math.max(...c.map(l => l.intentos || 1))}.${c[0].err ? ' Error: ' + esc(c[0].err) : ''} ${navigator.onLine ? 'El móvil dice que hay conexión.' : 'El móvil dice que NO hay conexión.'}`)] : []; })(),
      ...(isNative && S.miBuild ? [linea(true, `Versión de la app: ${esc(String(S.miBuild))}`, '')] : [])
    ];
    return `<h1 class="h-title" style="margin:6px 0 4px">Comprobar mi app</h1>
      <p class="hint" style="margin-top:0">Si algo no te llega (fechas, cambios…), mira aquí qué pasa. Puedes copiar el informe y mandárselo a ${esc(ADMIN())}.</p>
      <div class="dgs">${lineas.join('')}</div>
      <div class="btns2" style="margin-top:12px"><button class="btn" data-act="refresh">${S.cargando ? 'Actualizando…' : 'Actualizar ahora'}</button><button class="btn sec" data-act="diag-copiar">📋 Copiar informe</button></div>
      ${esAdmin() && rotasHoja.length ? `<div class="section-label" style="margin-top:16px"><span>Reparar mis firmas</span></div>
        <p class="hint" style="margin-top:0">Marca solo lo que hiciste tú. Si alguno no lo reconoces, déjalo sin marcar: podría ser alguien intentando colarse con tu nombre. Lo que está en este móvil sale ya marcado.</p>
        <div class="checks" id="rep-lista">${rotasHoja.map(r => { const mio = (S.localesHist || []).some(l => firmaResp(l) === firmaResp(r)); return `<label class="chk"><input type="checkbox" value="${esc(claveFila(r))}" ${mio ? 'checked' : ''}><span>${esc(new Date(r.t).toLocaleString('es-ES', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }))} · ${esc(describir(r))}</span></label>`; }).join('')}</div>
        <button class="btn" data-act="reparar-firmas" style="margin-top:8px">🛠️ Volver a firmar los marcados</button>` : ''}`;
  }
  // Lo que ven los demás móviles: solo lo que ya está en la hoja
  function firmasRotasHoja() {
    if (S.origen !== 'sheets') return [];
    try { const fs = [...(S.filasHist || [])].sort((a, b) => a.t - b.t), sg = procesarSeguridad(fs); return sinRepetidas(sg.aparcadas, fs, sg.validas).filter(r => !(S.reparadas || new Set()).has(claveFila(r))); } catch { return []; }
  }
  // Vuelve a firmar, en orden, los cambios de Samuel que los demás móviles no pueden comprobar
  async function repararFirmas() {
    const marcadas = new Set([...document.querySelectorAll('#rep-lista input:checked')].map(i => i.value));
    const rotas = firmasRotasHoja().filter(r => marcadas.has(claveFila(r))).sort((a, b) => a.t - b.t);
    if (!rotas.length) return toast('Marca al menos uno');
    if (S.guardando) return;
    if (!confirm(`Se van a volver a enviar ${rotas.length} cambio${rotas.length > 1 ? 's' : ''} firmados de nuevo, en el mismo orden. ¿Seguimos?`)) return;
    try {
      S.guardando = true;
      let hechos = 0;
      // Se firma a partir de lo que ya está en la hoja (lo que ven los demás)
      const filasHoja = [...(S.filasHist || [])].sort((a, b) => a.t - b.t);
      let estado = { ...procesarSeguridad(filasHoja).claves[ADMIN()] };
      for (const r of rotas) {
        const d = leerJSON(r.detalle) || {};
        const f = await firmaMaestra(estado);
        estado = { ...estado, n: estado.n + 1, v: f.av };
        setSesion(ADMIN(), f.av, true);
        const { a, av, rep, ...resto } = d;
        await enviarRespuesta({ tipo: r.tipo, ensayo: r.ensayo, respuesta: r.respuesta, detalle: JSON.stringify({ ...resto, rep: claveFila(r), ...f }) });
        hechos++;
      }
      procesarRespuestas();
      toast(`🛠️ ${hechos} cambio${hechos > 1 ? 's' : ''} reparado${hechos > 1 ? 's' : ''}. En unos minutos les llegará a todos.`);
    } catch (e) { if (e && e.message !== 'cancelado') toast('No se pudo terminar: ' + (e.message || e)); }
    S.guardando = false; renderPanel(true); render();
  }
  function textoDiagnostico() {
    const p = document.querySelector('.dgs'); if (!p) return '';
    return `Comprobación de la app de Resakon · ${S.perfil.nombre || '¿?'} · ${new Date().toLocaleString('es-ES')}\n` + [...p.querySelectorAll('.dg')].map(x => x.innerText.replace(/\n+/g, ' — ')).join('\n');
  }

  function pantallaError(e) {
    return `<div class="error-app">${window.ARTE ? ARTE.escena('afinador') || '' : ''}<h2>Vaya, algo se ha desafinado</h2>
      <p>Esta pantalla no se ha podido mostrar. Prueba a actualizar; si sigue igual, avisa a Samuel con este mensaje:</p>
      <code>${esc(String(e && e.message || e).slice(0, 160))}</code>
      <div class="btns2"><button class="btn" data-act="refresh">Actualizar</button><button class="btn sec" data-act="reparar">Borrar datos guardados</button></div>
      <p class="hint">«Borrar datos guardados» solo quita la copia de la hoja de este móvil. Tu nombre, contraseña y ajustes se quedan.</p></div>`;
  }
  let avisadoError = 0;
  window.addEventListener('error', (ev) => { if (Date.now() - avisadoError > 30000 && ev.message && !/Script error|ResizeObserver/.test(ev.message)) { avisadoError = Date.now(); console.warn(ev.message); } });

  function renderPanel() {
    renderPanel0();
    if (document.querySelector('canvas[data-pegc]')) pintarPegatinas();
  }
  function renderPanel0() {
    const p = $('#panel');
    const det = S.detalle;
    let html = '';
    if (det && det.tipo === 'cancion') { const c = cancion(det.id); if (c) html = detalleCancion(c); }
    if (det && det.tipo === 'evento') { const e = evento(det.id); if (e) html = detalleEvento(e); }
    if (det && det.tipo === 'juego') {
      if (p.classList.contains('open') && p.dataset.key === 'juego:' + det.id) return;
      p.innerHTML = `<div class="panel-inner juego"><button class="back" data-act="close">‹ Volver</button><div id="juego-zona" class="jg-zona"></div></div>`;
      p.dataset.key = 'juego:' + det.id; p.classList.add('open'); p.setAttribute('aria-hidden', 'false'); p.scrollTop = 0;
      const yo = S.perfil.nombre;
      const preset = S.juegoPreset || {}; S.juegoPreset = null;
      if (window.JUEGOS) JUEGOS.abrir(det.id, document.getElementById('juego-zona'), {
        ...preset,
        record: (recordsJuego(det.id).find(r => r.nombre === yo) || {}).pts || store.get('record:' + det.id, 0),
        clave: preset.clave || (S.perfil.inst === 'bajo' ? 'fa' : 'sol'),
        nivelHoja: (recordsJuego(det.id).find(r => r.nombre === yo) || {}).nivel || 1,
        onFin: (pts, nuevo, nivel, desbloquea) => {
          if (nuevo && pts > 0) store.set('record:' + det.id, pts);
          // Se guarda en la hoja cuando hay récord nuevo o se llega a un nivel nuevo
          const mio = recordsJuego(det.id).find(r => r.nombre === yo) || { pts: 0, nivel: 1 };
          if (pts > 0 && (nuevo || desbloquea || nivel > mio.nivel) && yo && respuestasOK())
            enviarRespuesta({ tipo: 'juego', ensayo: det.id, respuesta: String(Math.max(pts, mio.pts)), detalle: JSON.stringify({ nivel: Math.max(nivel || 1, mio.nivel), partida: pts }) }).catch(() => {});
        }
      });
      return;
    }
    if (det && det.tipo === 'mezcla') {
      if (p.classList.contains('open') && p.dataset.key === 'mezcla:' + det.id) return;
      p.innerHTML = mezclaHTML(det.id); p.dataset.key = 'mezcla:' + det.id; p.classList.add('open'); p.setAttribute('aria-hidden', 'false'); p.scrollTop = 0;
      iniciarMezcla(det.id); return;
    }
    if (det && det.tipo === 'ytprac') {
      if (p.classList.contains('open') && p.dataset.key === 'ytprac') return;
      p.innerHTML = practicaHTML(S.practicaRec); p.dataset.key = 'ytprac'; p.classList.add('open'); p.setAttribute('aria-hidden', 'false'); p.scrollTop = 0; return;
    }
    if (det && det.tipo === 'planrun') {
      if (p.classList.contains('open') && p.dataset.key === 'planrun') return;
      p.dataset.key = 'planrun'; p.classList.add('open', 'negro'); p.setAttribute('aria-hidden', 'false'); pintarPlan(); return;
    }
    if (det && det.tipo === 'plan') { const top = p.dataset.key === 'plan' ? p.scrollTop : 0; p.innerHTML = editorPlanHTML(); p.dataset.key = 'plan'; p.classList.add('open'); p.setAttribute('aria-hidden', 'false'); p.scrollTop = top; return; }
    if (det && det.tipo === 'acta') {
      if (p.classList.contains('open') && p.dataset.key === 'acta') return;
      p.innerHTML = editorActaHTML(); p.dataset.key = 'acta'; p.classList.add('open'); p.setAttribute('aria-hidden', 'false'); p.scrollTop = 0; return;
    }
    if (det && det.tipo === 'escenario') {
      if (p.classList.contains('open') && p.dataset.key === 'escenario') return;
      p.dataset.key = 'escenario'; p.classList.add('open', 'negro'); p.setAttribute('aria-hidden', 'false'); pintarEscenario();
      return;
    }
    p.classList.remove('negro');
    if (det && det.tipo === 'letra') {
      const c = cancion(det.id); if (!c) return;
      if (p.classList.contains('open') && p.dataset.key === 'letra' + det.id) return;
      p.innerHTML = letraPanel(c); p.dataset.key = 'letra' + det.id;
      p.classList.add('open'); p.setAttribute('aria-hidden', 'false'); p.scrollTop = S.scrollLetra || 0; S.scrollLetra = 0;
      return;
    }
    if (det && det.tipo === 'setlist') {
      if (!S.editSet) return;
      const top = p.classList.contains('open') && p.dataset.key === 'setlist' ? p.scrollTop : 0;
      p.innerHTML = editorSetlist(); p.dataset.key = 'setlist';
      p.classList.add('open'); p.setAttribute('aria-hidden', 'false'); p.scrollTop = top;
      return;
    }
    if (det && det.tipo === 'seccion') {
      const key = 'sec' + det.id;
      const mismo = p.classList.contains('open') && p.dataset.key === key;
      if (mismo && (det.id === 'afinador' || det.id === 'metronomo' || det.id === 'grabadora')) return;   // no cortar el audio
      if (mismo && det.id === 'chat') { bajarChat(); return; }          // no borrar lo que estás escribiendo
      const top = p.scrollTop;
      let cuerpo; try { cuerpo = seccionHTML(det.id); } catch (e) { console.error(e); cuerpo = `<div class="panel-inner"><button class="back" data-act="close">‹ Volver</button>${pantallaError(e)}</div>`; }
      p.innerHTML = cuerpo; p.dataset.key = key;
      p.classList.add('open'); p.setAttribute('aria-hidden', 'false'); p.scrollTop = mismo ? top : 0;
      if (det.id === 'chat') { requestAnimationFrame(() => { p.scrollTop = p.scrollHeight; }); actualizarChat(); }
      return;
    }
    if (det && det.tipo === 'equipo') {
      if (p.classList.contains('open') && p.dataset.key === 'equipo') {
        const b = p.querySelector('[data-act="guardar-equipo"]'); if (b) b.textContent = S.guardando ? 'Guardando…' : 'Guardar';
        return;
      }
      p.innerHTML = formularioEquipo(); p.dataset.key = 'equipo';
      p.classList.add('open'); p.setAttribute('aria-hidden', 'false'); p.scrollTop = 0;
      return;
    }
    if (det && det.tipo === 'form') {
      const key = 'form' + (det.id || det.fecha || '');
      if (p.classList.contains('open') && p.dataset.key === key) {
        const b = p.querySelector('[data-act="guardar-ev"]'); if (b) b.textContent = S.guardando ? 'Guardando…' : 'Guardar';
        return;
      }
      p.innerHTML = detalleFormulario(det); p.dataset.key = key;
      p.classList.add('open'); p.setAttribute('aria-hidden', 'false'); p.scrollTop = 0;
      return;
    }
    if (html) {
      const keepScroll = p.classList.contains('open') && p.dataset.key === det.tipo + det.id;
      const top = p.scrollTop;
      p.innerHTML = html; p.dataset.key = det.tipo + det.id;
      p.classList.add('open'); p.setAttribute('aria-hidden', 'false');
      p.scrollTop = keepScroll ? top : 0;
    } else {
      p.classList.remove('open'); p.setAttribute('aria-hidden', 'true'); p.dataset.key = '';
    }
  }

  function abrirDetalle(tipo, id) {
    S.pila = S.pila || [];
    if (S.detalle) S.pila.push(S.detalle);
    S.detalle = (id && typeof id === 'object') ? { tipo, ...id } : { tipo, id };
    if (tipo === 'cancion') S.instDetalle = null;
    if (tipo === 'seccion' && typeof id === 'string' && !id.includes(':')) { const u = store.get('usoSec', {}); u[id] = (u[id] || 0) + 1; store.set('usoSec', u); }
    renderPanel();
  }
  function cerrarDetalle() {
    S.pila = S.pila || []; S.confirmarBorrar = false;
    pararHerramientas();
    if (S.detalle && S.detalle.tipo === 'letra') S.semis = 0;
    S.detalle = S.pila.pop() || null;
    renderPanel();
  }

  /* ---------------- Eventos de interfaz ---------------- */
  document.addEventListener('click', (ev) => {
    const pn = ev.target.closest && ev.target.closest('[data-pnota]');
    if (pn) { const n = +pn.getAttribute('data-pnota'); const sel = S.acSel = S.acSel || []; const i = sel.indexOf(n); if (i >= 0) sel.splice(i, 1); else { sel.push(n); tecla(48 + n, 0, 1); } renderPanel(true); return; }
    const ac = ev.target.closest('[data-acorde]');
    if (ac) { verAcorde(ac.dataset.acorde); return; }
    if (ev.target.id === 'modal') { ev.target.classList.remove('open'); return; }
    const zona = ev.target.closest('.esc-cancion');
    if (zona && !ev.target.closest('button') && !zona.querySelector('.esc-letra')) { const e = evento(Esc.ev); const n = e ? (e.canciones.length || S.data.canciones.length) : 0; if (Esc.i < n) { Esc.i++; pintarEscenario(); } return; }
    const el = ev.target.closest('button, [data-url], [data-caja], [data-cmsg]');
    if (!el) return;
    const d = el.dataset;

    if (d.view) { pararHerramientas(); S.view = d.view; store.set('view', S.view); S.detalle = null; S.pila = []; render(); window.scrollTo(0, 0); return; }
    if (d.url) { abrir(d.url); return; }
    if (d.song) { if (d.swipe) return; abrirDetalle('cancion', d.song); return; }
    if (d.ev) { abrirDetalle('evento', d.ev); return; }
    if (d.avico) { guardarFoto(`icono:${d.avico}:${S.colorIcono || ''}`, 'Icono guardado'); return; }
    if (d.avcol) { S.colorIcono = d.avcol; render(); return; }
    if (d.prac) {
      const c = S.detalle && cancion(S.detalle.id); if (!c || S.guardando) return;
      S.guardando = true;
      enviarRespuesta({ tipo: 'practica', ensayo: c.id, respuesta: d.prac })
        .then(() => { const n = racha(S.perfil.nombre); toast(`Apuntados ${d.prac} min de ${c.titulo} 💪${n > 1 ? ` · 🔥 racha de ${n} días` : ''}`); if (window.ARTE) ARTE.confeti(60); setTimeout(() => programarAvisos(), 500); }).catch(err => toast('No se pudo apuntar: ' + err.message))
        .finally(() => { S.guardando = false; render(); });
      return;
    }
    if (d.sdf) { const B = S.sdBorr; if (!B) return; if (B.sel.has(d.sdf)) B.sel.delete(d.sdf); else B.sel.add(d.sdf); vibrar(6); pintarSemDisp(); return; }
    if (d.ir) { const re = IR_TEXTO[d.ir]; const l = [...document.querySelectorAll('#panel .section-label')].find(x => re.test(x.textContent)); if (l) l.scrollIntoView({ behavior: 'smooth', block: 'start' }); return; }
    if (d.fondoapp) { ponerFondoApp(d.fondoapp); return; }
    if (d.iconoapp) { S.iconoApp = d.iconoapp === 'auto' || iconoValido(d.iconoapp) ? d.iconoapp : 'auto'; store.set('iconoApp', S.iconoApp); aplicarIcono(); aparienciaCambiada(); renderPanel(); toast(S.iconoApp === 'auto' ? `🦝 Icono automático (ahora: ${nombreIcono(temporadaDe())})` : `🦝 Icono: ${nombreIcono(S.iconoApp)}${isNative ? ' · cambia al salir de la app' : ''}`); return; }
    if (d.permt) { const [n, k] = d.permt.split('|'); const B = S.permBorr = S.permBorr || {}; const l = (B[n] || permisosDe(n)).slice(); const i = l.indexOf(k); if (i >= 0) l.splice(i, 1); else l.push(k); B[n] = l; renderPanel(); return; }
    if (d.permx) { delete (S.permBorr || {})[d.permx]; renderPanel(); return; }
    if (d.permg) { guardarPermisos(d.permg); return; }
    if (d.vozDel) {
      if (!confirm('¿Quitar esta nota de voz?')) return;
      enviarCol('voz', d.vozC, 'del', { k: d.vozDel }, 'Nota de voz quitada'); return;
    }
    if (d.profe) {
      const c = cancion(d.pc); if (!c || S.guardando) return;
      S.guardando = true;
      enviarRespuesta({ tipo: 'profe', ensayo: c.id, respuesta: d.profe, detalle: d.alumno })
        .then(() => toast(d.profe === 'si' ? `🧑‍🏫 ¡Gracias, profe! Cerati se lo dice a ${apodoDe(d.alumno)}` : 'Vale, quitado'))
        .catch(err => toast('No se pudo guardar: ' + err.message)).finally(() => { S.guardando = false; render(); });
      return;
    }
    if (d.peg) { compartirPegatina(+d.peg).catch(err => { if (err && err.name !== 'AbortError') toast('No se pudo compartir: ' + err.message); }); return; }
    if (d.vcara) {
      const e = evento(d.vev); if (!e) return;
      if (!S.valoraBorr || S.valoraBorr.id !== e.id) { S.valoraBorr = null; abrirDetalle('seccion', 'valorar:' + e.id); }
      const t = document.getElementById('v-texto'); if (t && S.valoraBorr) S.valoraBorr.texto = t.value;
      if (S.valoraBorr) S.valoraBorr.nota = d.vcara;
      if (window.ARTE) ARTE.sonido('nota');
      renderPanel(); return;
    }
    if (d.vchip) {
      const B = S.valoraBorr; if (!B) return;
      const t = document.getElementById('v-texto'); if (t) B.texto = t.value;
      const set = d.vchip === 'bien' ? B.bien : B.rep, otro = d.vchip === 'bien' ? B.rep : B.bien;
      if (set.has(d.vid)) set.delete(d.vid); else { set.add(d.vid); otro.delete(d.vid); }
      const y = $('#panel').scrollTop; renderPanel(); $('#panel').scrollTop = y; return;
    }
    if (d.cerati) { const e = evento(d.evc); if (e) abrirCerati(e, d.cerati); return; }
    if (d.prep) {
      const e = proximoConcierto(); if (!e || S.guardando) return;
      const it = materialDe(e).find(i => i.k === d.pk);
      if (d.prep === 'del' && !confirm(`¿Quitar «${it ? it.t : 'esto'}» de la lista?`)) return;
      S.guardando = true;
      enviarRespuesta({ tipo: 'prep', ensayo: claveEv(e), respuesta: d.prep, detalle: JSON.stringify({ k: d.pk, t: it ? it.t : '' }) })
        .then(() => toast({ listo: '✓ Listo', pendiente: 'Desmarcado', llevo: 'Apuntado: lo llevas tú 🎒', suelto: 'Ya no lo llevas', del: 'Quitado de la lista' }[d.prep] || 'Guardado'))
        .catch(err => toast('No se pudo guardar: ' + err.message)).finally(() => { S.guardando = false; render(); });
      return;
    }
    if (d.viaje) {
      const e = proximoConcierto(); if (!e || S.guardando) return;
      const plazas = (document.getElementById('viaje-plazas') || {}).value || '3';
      const det = d.viaje === 'coche' ? { plazas: +plazas } : d.viaje === 'con' ? { con: d.con } : {};
      S.guardando = true;
      enviarRespuesta({ tipo: 'viaje', ensayo: claveEv(e), respuesta: d.viaje, detalle: JSON.stringify(det) })
        .then(() => toast(d.viaje === 'coche' ? `🚗 Llevas coche con ${plazas} plaza${+plazas > 1 ? 's' : ''} libre${+plazas > 1 ? 's' : ''}` : d.viaje === 'con' ? `Vas con ${apodoDe(d.con)} 🚗` : d.viaje === 'necesito' ? 'Apuntado: necesitas que te lleven 🙋' : 'Apuntado: vas por tu cuenta'))
        .catch(err => toast('No se pudo guardar: ' + err.message)).finally(() => { S.guardando = false; render(); });
      return;
    }
    if (d.tarea) {
      const e = S.detalle && evento(S.detalle.id); if (!e || S.guardando) return;
      S.guardando = true;
      enviarRespuesta({ tipo: 'tarea', ensayo: claveEv(e), respuesta: d.tarea, detalle: d.accion })
        .then(() => toast(d.accion === 'coger' ? 'Tarea apuntada a tu nombre' : 'Tarea soltada')).catch(err => toast('No se pudo guardar: ' + err.message))
        .finally(() => { S.guardando = false; render(); });
      return;
    }
    if (d.mv) { const i = +d.mv, j = i + (+d.d), ids = S.editSet.ids; if (j >= 0 && j < ids.length) { [ids[i], ids[j]] = [ids[j], ids[i]]; refrescarEditor(); } return; }
    if (d.quitar) { S.editSet.ids.splice(+d.quitar, 1); renderPanel(); return; }
    if (d.anadir) { S.editSet.ids.push(d.anadir); renderPanel(); return; }
    if (d.dcarp) { S.drive = { ...(S.drive || {}), confirmar: '' }; driveAbrir(d.dcarp); return; }
    if (d.dborrar) {
      if ((S.drive || {}).confirmar !== d.dborrar) { S.drive.confirmar = d.dborrar; renderPanel(); return; }
      S.drive.confirmar = ''; toast('Borrando…');
      drivePost({ accion: 'borrar', id: d.dborrar }).then(() => { toast('Enviado a la papelera'); driveAbrir(S.drive.actual); }).catch(e => toast('No se pudo borrar: ' + e.message));
      return;
    }
    if (d.ytu) { const c = S.detalle && cancion(S.detalle.id); abrirPractica({ url: d.ytu, titulo: d.ytt, cancion: c ? c.id : '' }); return; }
    if (d.yvel) { Prac.vel = +d.yvel; try { Prac.player.setPlaybackRate(Prac.vel); } catch { /* nada */ } document.querySelectorAll('[data-yvel]').forEach(b => b.classList.toggle('on', b === el)); const v = document.getElementById('yt-vel'); if (v) v.textContent = Prac.vel + '×'; return; }
    if (d.taf) { Tuner.afinacion = d.taf; document.getElementById('panel').dataset.key = ''; renderPanel(); return; }
    if (d.pquitar) { leerEditorPlan(); S.editPlan.bloques.splice(+d.pquitar, 1); renderPanel(); return; }
    if (d.entr) { const b = document.getElementById('entr-mias'); if (b) b.textContent = Math.max(0, (parseInt(b.textContent, 10) || 0) + (+d.entr)); return; }
    if (d.qr) { S.qrDestino = +d.qr; renderPanel(); return; }
    if (d.sec) { abrirDetalle('seccion', d.sec); return; }
    if (d.hfil !== undefined) { S.histFiltro = d.hfil; S.histMax = 80; renderPanel(true); return; }
    if (d.anular) { anularFila(d.anular, !!d.rest); return; }
    if (d.quitarclave) { quitarClave(d.quitarclave); return; }
    if (d.caja) { if (puedeCaja()) editorCaja(d.caja); return; }
    if (d.tabed) { editorAviso(d.tabed); return; }
    if (d.tabfij) { fijarAviso(d.tabfij); return; }
    if (d.juego) { abrirDetalle('juego', d.juego); return; }
    if (d.pushchat) { S.perfil.pushChat = d.pushchat; guardarPerfil(); activarPush(false); render(); return; }
    if (d.gcan) { editorCancion(d.gcan); return; }
    if (d.carp) { editorCarpeta(d.carp); return; }
    if (d.carpadd) { document.getElementById('modal').classList.remove('open'); anadirACarpeta(d.carpadd); return; }
    if (d.cpcan) { const [f, i] = d.cpcan.split('|'); editorCancionCarpeta(f, +i); return; }
    if (d.carpcopiar) { const f = carpeta(d.carpcopiar); if (f) copiar(`${f.emoji} ${f.nombre}\n` + f.canciones.map((c, i) => `${i + 1}. ${c.t}${c.a ? ' - ' + c.a : ''}${c.tono ? ' (' + c.tono + ')' : ''}`).join('\n')); return; }
    if (d.mas) { accionAnadir(d.mas); return; }
    if (d.hoymin) { S.hoyMin = +d.hoymin; renderPanel(true); return; }
    if (d.webcal) { if (/^webcal:\/\//.test(d.webcal)) window.location.href = d.webcal; return; }
    if (d.copiarTxt) { copiar(d.copiarTxt); return; }
    if (d.recnueva) { editorRec('nueva'); return; }
    if (d.recedit) { editorRec(d.recedit); return; }
    if (d.recdel) { const x = (S.recs || []).find(y => y.id === d.recdel); if (x && confirm(`¿Borrar «${x.titulo}»?`)) { cerrarDetalle(); enviarCol('rec', x.id, 'del', null, 'Recomendación borrada'); } return; }
    if (d.recvoto) { const yo = S.perfil.nombre; if (!yo || !respuestasOK()) return; const ya = ((S.recVotos || {})[d.recvoto] || []).includes(yo); vibrar(10); enviarCol('recvoto', d.recvoto, ya ? 'del' : 'add', null, ya ? '' : '❤️'); return; }
    if (d.recfil) { S.recFiltro = d.recfil; renderPanel(true); return; }
    if (d.record) { S.recOrden = d.record; renderPanel(true); return; }
    if (d.reccopiar) { const x = (S.recs || []).find(y => y.id === d.reccopiar); if (x) copiar(`⭐ ${x.titulo} (${CLASES_REC[x.clase][1].toLowerCase()}, de ${apodoDe(x.autor)})\n` + x.canciones.map((c, i) => `${i + 1}. ${c.t}${c.a ? ' - ' + c.a : ''}${c.link ? ' ' + c.link : ''}`).join('\n')); return; }
    if (d.recrep) { recARepertorio(d.recrep); return; }
    if (d.cvista) { S.cvista = d.cvista; store.set('cvista', S.cvista); render(); return; }
    if (d.omov) { const [id, dir] = d.omov.split('|'); moverOrden(id, S.ordenBorr.indexOf(id) + +dir); return; }
    if (d.opos) {
      const l = S.ordenBorr, c = cancion(d.opos), n = prompt(`¿A qué posición mandas «${c ? c.titulo : ''}»? (1–${l.length})`, String(l.indexOf(d.opos) + 1));
      const k = parseInt(n, 10); if (k >= 1 && k <= l.length) moverOrden(d.opos, k - 1); return;
    }
    if (d.gmov) {
      const [id, dir] = d.gmov.split('|'), ids = S.data.canciones.map(c => c.id), i = ids.indexOf(id), j = i + +dir;
      if (i < 0 || j < 0 || j >= ids.length) return;
      [ids[i], ids[j]] = [ids[j], ids[i]];
      guardarCancion('orden', 'orden', { ids }); return;
    }
    if (d.mbedit) { S.mbEdit = d.mbedit; renderPanel(true); return; }
    if (d.mbdel) { if (d.mbdel !== ADMIN() && confirm(`¿Quitar a ${d.mbdel} de la banda?\n\nDejará de salir en la app. Sus asistencias, votos y demás se quedan guardados y puedes volver a añadirlo cuando quieras.`)) guardarMiembro('del', d.mbdel, {}); return; }
    if (d.jgtab) { S.jgTab = d.jgtab; renderPanel(true); return; }
    if (d.cmsg) { if (window.getSelection && String(window.getSelection()).length) return; S.chatSel = S.chatSel === d.cmsg ? null : d.cmsg; bajarChat(); return; }
    if (d.creac) { const [id, e] = d.creac.split('|'); const mia = ((S.reacciones || {})[id] || {})[S.perfil.nombre]; S.chatSel = null; if (!S.perfil.nombre || !respuestasOK()) return; enviarCol('reac', id, mia === e ? 'del' : 'add', { e }); return; }
    if (d.cresp) { S.chatResp = d.cresp; S.chatSel = null; bajarChat(); const ta = document.getElementById('chat-txt'); if (ta) ta.focus(); return; }
    if (d.ccopiar) { const m = (S.chat || []).find(x => x.id === d.ccopiar); S.chatSel = null; bajarChat(); if (m && navigator.clipboard) navigator.clipboard.writeText(m.texto).then(() => toast('Copiado'), () => {}); return; }
    if (d.cdel) { if (confirm('¿Borrar este mensaje para todos?')) { S.chatSel = null; enviarCol('chat', d.cdel, 'del'); } return; }
    if (d.mezcla) { abrirDetalle('mezcla', d.mezcla); return; }
    if (d.pistasEd) { editorPistas(d.pistasEd); return; }
    if (d.mz) { accionMezcla(d.mz); return; }
    if (d.mzM) { const st = Mez.st[d.mzM]; st.m = !st.m; aplicarVolumenes(); return; }
    if (d.mzS) { const st = Mez.st[d.mzS]; st.s = !st.s; aplicarVolumenes(); return; }
    if (d.mzV) { Mez.vel = parseFloat(d.mzV); Mez.els.forEach(el => { el.playbackRate = Mez.vel; }); document.querySelectorAll('[data-mz-v]').forEach(b => b.classList.toggle('on', b.dataset.mzV === d.mzV)); document.getElementById('mz-vel').textContent = Math.round(Mez.vel * 100) + '%'; return; }
    if (d.coment) { enviarComentario(d.coment); return; }
    if (d.comentDel) { if (confirm('¿Borrar este comentario?')) enviarCol('coment', d.comentDel, 'del', null, 'Comentario borrado'); return; }
    if (d.mapa) { editorMapa(d.mapa); return; }
    if (d.compraEd) { editorCompra(d.compraEd); return; }
    if (d.comprar) { if (puedeCaja()) marcarComprado(d.comprar); return; }
    if (d.descomprar) { if (puedeCaja()) deshacerCompra(d.descomprar); return; }
    if (d.propCerrar) { const p = (S.propuestasApp || []).find(x => x.id === d.propCerrar); if (p) enviarCol('propuesta', p.id, p.cerrada ? 'abrir' : 'cerrar', null, p.cerrada ? 'Votación reabierta' : 'Votación cerrada'); return; }
    if (d.propBorrar) { if (confirm('¿Borrar esta propuesta?')) enviarCol('propuesta', d.propBorrar, 'del', null, 'Propuesta borrada'); return; }
    if (d.post) { editorPost(d.post); return; }
    if (d.postEstado) { const p = S.posts.find(x => x.id === d.postEstado); if (p) enviarCol('post', p.id, p.estado === 'hecho' ? 'pendiente' : 'hecho', null, p.estado === 'hecho' ? 'Marcada como pendiente' : '¡Publicado! ✓'); return; }
    if (d.copiar) { copiar(d.copiar); return; }
    if (d.planRedes) { añadirPlanRedes(d.planRedes); return; }
    if (d.contacto) { editorContacto(d.contacto); return; }
    if (d.idea) { editorIdea(d.idea); return; }
    if (d.ideaver) { S.ideaAbierta = S.ideaAbierta === d.ideaver ? null : d.ideaver; renderPanel(true); return; }
    if (d.ideaap !== undefined) { S.ideaApartado = d.ideaap || null; S.ideaAbierta = null; renderPanel(true); $('#panel').scrollTop = 0; return; }
    if (d.ideaord) { S.ideaOrden = d.ideaord; renderPanel(true); return; }
    if (d.ideavoto) { const yo = S.perfil.nombre; if (!yo || !respuestasOK()) return; const ya = ((S.ideaVotos || {})[d.ideavoto] || []).includes(yo); vibrar(10); enviarCol('ideavoto', d.ideavoto, ya ? 'del' : 'add', null); return; }
    if (d.prestamo) { editorPrestamo(); return; }
    if (d.prestDev) { const p = S.prestamos.find(x => x.id === d.prestDev); if (p) enviarCol('prestamo', p.id, p.estado === 'devuelto' ? 'activo' : 'devuelto', null, p.estado === 'devuelto' ? 'Vuelve a estar prestado' : 'Marcado como devuelto ✓'); return; }
    if (d.cuota) { const [m, n] = d.cuota.split('|'); marcarCuota(m, n); return; }
    if (d.cuotaYo) { const ya = cuotaDice(d.cuotaYo, S.perfil.nombre); enviarCol('cuota', d.cuotaYo, ya ? 'no' : 'si', null, ya ? 'Aviso quitado' : `Avisado: ${ADMIN()} lo confirmará`); return; }
    if (d.prog) {
      vibrar();
      const c = S.detalle && cancion(S.detalle.id);
      if (!c || S.guardando) return;
      S.guardando = true;
      enviarRespuesta({ tipo: 'progreso', ensayo: c.id, respuesta: d.prog })
        .then(() => { toast('Apuntado: ' + PROG[d.prog].label); if (d.prog === 'sabe' && window.ARTE) { ARTE.confeti(110); ARTE.sonido('acorde'); } })
        .catch(err => toast('No se pudo enviar: ' + err.message))
        .finally(() => { S.guardando = false; render(); });
      return;
    }
    if (d.voto) {
      if (S.guardando) return;
      S.guardando = true;
      enviarRespuesta({ tipo: 'voto', ensayo: d.voto, respuesta: d.v })
        .then(() => toast('Voto enviado'))
        .catch(err => toast('No se pudo votar: ' + err.message))
        .finally(() => { S.guardando = false; render(); });
      return;
    }
    if (d.acinst) { batParar(); S.acInst = d.acinst; renderPanel(true); return; }
    if (d.batrit) { const sonaba = Bat.on; batParar(); Bat.ritmo = +d.batrit; renderPanel(true); if (sonaba) batTocar(Bat.ritmo); return; }
    if (d.rud) { rudTocar(+d.rud); return; }
    if (d.instraiz) { S.instRaiz = +d.instraiz; renderPanel(true); return; }
    if (d.insttipo !== undefined) { S.instTipo = d.insttipo; renderPanel(true); return; }
    if (d.instprog) { S.instProg = +d.instprog; renderPanel(true); return; }
    if (d.patb) { d.patb.split(',').map(Number).forEach((m, k) => pulsar(m, k * 60 / 100, 0.9, 0.5)); return; }
    if (d.tecprog) { (leerJSON(d.tecprog) || []).forEach(([r, v], k) => { const t = k * 1.3; tecla(36 + r, t, 1.4, 0.14); v.forEach(m => tecla(m, t, 1.3)); }); return; }
    if (d.vozarp) { const [r, q] = d.vozarp.split('|'); const ints = (INTERVALOS[q] || INTERVALOS['']).filter(i => i < 12); ints.forEach(i => tecla(60 + +r + i, 0, 1.6, 0.1)); ints.forEach((i, k) => tecla(60 + +r + i, 1.8 + k * 0.5, 0.45)); return; }
    if (d.vozarm) { const [r, mel, ter] = leerJSON(d.vozarm) || []; mel.forEach((i, k) => { tecla(60 + r + i, k * 0.5, 0.45); tecla(60 + r + ter[k], k * 0.5, 0.45, 0.1); }); return; }
    if (d.vozcal) { const r = +d.vozcal, sc = [0, 2, 4, 5, 7, 5, 4, 2, 0]; for (let v = 0; v < 4; v++) sc.forEach((i, k) => tecla(57 + r + v + i, v * 5 + k * 0.45, 0.42, 0.13)); return; }
    if (d.actab) { batParar(); S.acTab = d.actab; if (d.actab === 'oido') S.oido = null; renderPanel(true); return; }
    if (d.acraiz) { S.acRaiz = +d.acraiz; renderPanel(true); sonarAcorde({ raiz: S.acRaiz, q: S.acTipo ?? '', bajo: -1 }); return; }
    if (d.actipo !== undefined) { S.acTipo = d.actipo; renderPanel(true); sonarAcorde({ raiz: S.acRaiz ?? 0, q: S.acTipo, bajo: -1 }); return; }
    if (d.actono) { S.acTono = +d.actono; renderPanel(true); return; }
    if (d.acmenor) { S.acMenor = d.acmenor === '1'; renderPanel(true); return; }
    if (d.acsonar) { const [n, como] = d.acsonar.split('|'); sonarAcorde(n, como); return; }
    if (d.acprog) { tocarProgresion(+d.acprog); return; }
    if (d.acenmi) { const [r, q] = d.acenmi.split('|'); S.instRaiz = +r; S.instTipo = ['', 'm', '7', 'm7', 'maj7', 'sus4', '5'].includes(q) ? q : (q.startsWith('m') ? 'm' : ''); S.acTab = 'inst'; if (!S.acInst) S.acInst = ['bajo', 'teclado', 'voz'].includes(S.perfil.inst) ? S.perfil.inst : 'bajo'; renderPanel(true); $('#panel').scrollTop = 0; return; }
    if (d.acinv) { d.acinv.split(',').map(Number).forEach((n, k) => tecla(48 + n, k * 0.05, 1.8)); return; }
    if (d.actema) { S.acTema = S.acTema === d.actema ? null : d.actema; renderPanel(true); return; }
    if (d.acdic) { const [r, q] = d.acdic.split('|'); S.acRaiz = +r; S.acTipo = q; S.acTab = 'dic'; document.getElementById('modal').classList.remove('open'); if (!(S.detalle && S.detalle.tipo === 'seccion' && S.detalle.id === 'acordes')) { S.view = 'banda'; abrirDetalle('seccion', 'acordes'); } else renderPanel(true); return; }
    if (d.oidonv) { S.oidoNivel = +d.oidonv; S.oido = null; renderPanel(true); return; }
    if (d.oido !== undefined) {
      const o = S.oido; if (!o || o.resp != null) return; o.resp = d.oido;
      if (o.resp === o.q) { S.oidoRacha = (S.oidoRacha || 0) + 1; if (S.oidoRacha > store.get('oidoRecord', 0)) store.set('oidoRecord', S.oidoRacha); vibrar(10); if (S.oidoRacha % 10 === 0 && window.ARTE) ARTE.confeti(60); }
      else { S.oidoRacha = 0; vibrar([20, 40, 20]); }
      renderPanel(true); return;
    }
    if (d.leccion) { S.leccion = d.leccion; if (!(S.detalle && S.detalle.tipo === 'seccion' && S.detalle.id === 'escuela')) { S.view = 'banda'; abrirDetalle('seccion', 'escuela'); } else renderPanel(true); $('#panel').scrollTop = 0; return; }
    if (d.lq) { const [id, i, k] = d.lq.split('|'); responderLeccion(id, +i, +k); return; }
    if (d.jgpreset) { const [id, js] = [d.jgpreset.slice(0, d.jgpreset.indexOf('|')), d.jgpreset.slice(d.jgpreset.indexOf('|') + 1)]; S.juegoPreset = leerJSON(js) || {}; abrirDetalle('juego', id); return; }
    if (d.trs) { S.trSemis = Math.max(-11, Math.min(11, (S.trSemis || 0) + +d.trs)); S.trA = null; renderPanel(true); return; }
    if (d.trnota) { S.trNota = d.trnota; renderPanel(true); return; }
    if (d.mprog) {
      const [k, dir] = d.mprog.split('|'), P = Metro.prog, paso = (k === 'desde' || k === 'hasta') ? 5 : 1;
      const lim = { desde: [30, 250], hasta: [35, 260], paso: [1, 20], cada: [1, 16] }[k];
      P[k] = Math.max(lim[0], Math.min(lim[1], P[k] + paso * +dir));
      if (P.hasta <= P.desde) { if (k === 'desde') P.hasta = P.desde + 5; else P.desde = P.hasta - 5; }
      guardarProg(); return;
    }
    if (d.metro) { Metro.bpm = Math.max(30, Math.min(260, Metro.bpm + parseInt(d.metro, 10))); refrescarMetro(); return; }
    if (d.compas) {
      Metro.beats = parseInt(d.compas, 10); Metro.beat = 0;
      document.querySelectorAll('[data-compas]').forEach(b => b.classList.toggle('on', b === el));
      const dots = document.querySelector('.metro-dots'); if (dots) dots.innerHTML = Array.from({ length: Metro.beats }, (_, i) => `<i class="${i === 0 ? 'acc' : ''}"></i>`).join('');
      return;
    }
    if (d.tmodo) {
      Tuner.modo = d.tmodo; Tuner.modoElegido = true;
      document.querySelectorAll('[data-tmodo]').forEach(b => b.classList.toggle('on', b === el));
      Tuner.afinacion = 'Estándar'; document.getElementById('panel').dataset.key = ''; renderPanel();
      const c = document.querySelector('.cuerdas'); if (c) c.innerHTML = cuerdasActuales().map(([n]) => `<span data-c="${n}">${n.replace(/\d/, '')}<small>${n.match(/\d/)[0]}</small></span>`).join('');
      return;
    }
    if (d.rsvp) {
      vibrar();
      const e = d.rsvpEv ? evento(d.rsvpEv) : S.detalle && evento(S.detalle.id);
      if (!e || S.guardando) return;
      const nota = d.rsvpEv ? ((((S.asis || {})[claveEv(e)] || {})[S.perfil.nombre] || {}).detalle || '') : (document.getElementById('rsvp-nota')?.value || '').trim();
      S.guardando = true;
      enviarRespuesta({ tipo: 'asistencia', ensayo: claveEv(e), respuesta: d.rsvp, detalle: nota })
        .then(() => { S.rsvpBorrador = null; S.asisUlt = { t: Date.now(), dia: fmt(toDate(e.fecha), { weekday: 'long', day: 'numeric', month: 'short' }), txt: (ESTADOS[d.rsvp] || {}).label || '' }; toast(d.rsvp === 'nose' ? '🤔 Apuntado: aún no lo sabes. Cerati te lo recuerda cuando falte poco' : d.rsvp === 'no' ? 'Apuntado: no puedes ir' : d.rsvp === 'tarde' ? 'Apuntado: llegas tarde' : '¡Apuntado! Vas al ensayo'); if (d.rsvp !== 'no' && window.ARTE) ARTE.sonido(d.rsvp === 'si' ? 'acorde' : 'nota'); })
        .catch(err => toast('No se pudo enviar: ' + err.message))
        .finally(() => { S.guardando = false; render(); });
      return;
    }
    if (d.day) { S.diaSel = S.diaSel === d.day ? null : d.day; render(); return; }
    if (d.dinst) { S.instDetalle = d.dinst; renderPanel(); return; }
    if (d.inst) { S.perfil.inst = d.inst; guardarPerfil(); render(); return; }
    if (d.tema) { S.tema = d.tema; store.set('tema', S.tema); aplicarTema(); aparienciaCambiada(); render(); return; }
    if (d.colorm) { const dd = (S.dueñoColor || {})[d.colorm.toLowerCase()]; if (dd && dd !== S.perfil.nombre) { toast('Ese color ya es de ' + apodoDe(dd)); return; } (S.coloresMiembro = S.coloresMiembro || {})[S.perfil.nombre] = d.colorm.toLowerCase(); enviarRespuesta({ tipo: 'color', respuesta: d.colorm }).then(() => toast('Tu color está guardado')).catch(e => toast('No se pudo: ' + e.message)).finally(render); render(); return; }
    if (d.estilo && ESTILOS[d.estilo]) {
      const e = ESTILOS[d.estilo];
      S.estilo = d.estilo; S.letraTipo = e.letra; S.patron = e.patron; S.estiloIco = e.iconos; S.color = e.color;
      if (e.tema) S.tema = e.tema;
      ['estilo', 'letraTipo', 'patron', 'estiloIco', 'color', 'tema'].forEach(k => store.set(k, S[k]));
      aplicarTema(); aparienciaCambiada(); render(); toast('Estilo: ' + e.n + ' ' + e.e); return;
    }
    if (d.letratipo) { S.letraTipo = d.letratipo; store.set('letraTipo', S.letraTipo); aplicarTema(); aparienciaCambiada(); render(); return; }
    if (d.patron) { S.patron = d.patron; store.set('patron', S.patron); aplicarTema(); aparienciaCambiada(); render(); return; }
    if (d.estiloico) { S.estiloIco = d.estiloico; store.set('estiloIco', S.estiloIco); aplicarTema(); aparienciaCambiada(); render(); toast('Iconos: ' + ESTILOS_ICO[d.estiloico]); return; }
    if (d.tamletra) { S.tamLetra = d.tamletra; store.set('tamLetra', S.tamLetra); aplicarTema(); aparienciaCambiada(); render(); return; }
    if (d.color) { S.color = d.color; store.set('color', S.color); aplicarTema(); aparienciaCambiada(); render(); toast('Color: ' + COLORES[d.color].n); return; }
    if (d.member) {
      const mb = (CFG.miembros || []).find(x => x.nombre === d.member);
      if (mb && respuestasOK() && S.origen !== 'ejemplo') {
        if (mb.nombre === S.perfil.nombre) return;
        S.candado = mb.nombre; render(); window.scrollTo(0, 0);
        setTimeout(() => { const i = document.getElementById('cand-pw'); if (i) i.focus(); }, 80);
        return;
      }
      const primera = !S.perfil.nombre && !S.perfil.inst;
      S.perfil.nombre = mb.nombre; S.perfil.inst = mb.inst; guardarPerfil();
      const saludo = mb.apodo || mb.nombre;
      if (primera) { S.view = 'setlist'; programarAvisos(true); }
      render(); toast(`Hola, ${saludo}`);
      return;
    }
    switch (d.act) {
      case 'refresh': if (!S.cargando) cargar(true); comprobarVersion(true); break;
      case 'close': cerrarDetalle(); break;
      case 'pend-todo': S.pendTodo = true; render(); break;
      case 'idea-mias': S.ideaMias = !S.ideaMias; renderPanel(true); break;
      case 'idea-aparcadas': S.ideaVerAparcadas = !S.ideaVerAparcadas; renderPanel(true); break;
      case 'rsvp-nota': guardarNotaAsis(); break;
      case 'diag-copiar': copiar(textoDiagnostico()); break;
      case 'reparar-firmas': repararFirmas(); break;
      case 'reparar': store.set('cache', null); toast('Copia local borrada: descargando de nuevo…'); S.view = 'setlist'; cargar(true); break;
      case 'mes-1': S.mes = new Date(S.mes.getFullYear(), S.mes.getMonth() - 1, 1); S.diaSel = null; render(); break;
      case 'mes+1': S.mes = new Date(S.mes.getFullYear(), S.mes.getMonth() + 1, 1); S.diaSel = null; render(); break;
      case 'clear-day': S.diaSel = null; render(); break;
      case 'fondo': document.getElementById('pick-fondo').click(); break;
      case 'cand-volver': S.candado = null; render(); break;
      case 'cand-otro': S.candado = null; S.perfil.nombre = ''; S.perfil.inst = ''; guardarPerfil(); store.set('sesion', {}); render(); break;
      case 'cambiar-clave': cambiarMiClave(); break;
      case 'cuota-cfg': configCuotas(); break;
      case 'cerrar-todos': cerrarSesionTodos(); break;
      case 'copia-json': descargarCopia('todo'); break;
      case 'copia-caja': descargarCopia('caja'); break;
      case 'compra-nueva': editorCompra(null); break;
      case 'preparar-offline': prepararSinConexion(); break;
      case 'semana-ok': store.set('semanaVista', isoDay(new Date(inicioSemana()))); render(); break;
      case 'proponer': formModal('Proponer canción', [
          { k: 'titulo', label: 'Canción', req: true, ph: 'Ej.: Seven Nation Army' },
          { k: 'artista', label: 'Artista', req: true, ph: 'Ej.: The White Stripes' },
          { k: 'enlace', label: 'Enlace para escucharla (opcional)', ph: 'YouTube, Spotify…' }
        ], {}, (v) => enviarCol('propuesta', 'v:' + nuevoId(), 'add', v, '¡Propuesta! Ya podéis votar 🗳️')); break;
      case 't-vibrar': S.vibrar = S.vibrar === false; store.set('vibrar', S.vibrar); vibrar(); render(); break;
      case 't-sonidos': S.sonidos = S.sonidos === false; store.set('sonidos', S.sonidos); if (S.sonidos && window.ARTE) ARTE.sonido('acorde'); render(); break;
      case 't-deco': S.decoracion = S.decoracion === false; store.set('decoracion', S.decoracion); aplicarTema(); aparienciaCambiada(); render(); break;
      case 'solo-mio': S.soloMio = !S.soloMio; store.set('soloMio', S.soloMio); render(); toast(S.soloMio ? 'Solo lo de tu instrumento' : 'Todo el material'); break;
      case 'hist-mas': S.histMax = (S.histMax || 80) + 100; renderPanel(true); break;
      case 'reenviar': {
        const antes = enCola();
        vaciarCola().catch(() => 0).then(n => { const quedan = enCola(); if (antes && quedan) { const l = store.get('misRespuestas', []).find(x => x.cola); toast('No se pudo enviar' + (l && l.err ? ': ' + l.err : '') + '. Prueba con wifi o datos y vuelve a intentarlo'); } return reenviarPendientes(true); }).finally(() => render());
        break;
      }
      case 'editar-equipo': abrirDetalle('equipo', 'mio'); break;
      case 'armar-setlist': { const e = S.detalle && evento(S.detalle.id); if (e) abrirEditorSetlist(e); break; }
      case 'guardar-setlist': {
        if (S.guardando) break;
        const e = evento(S.editSet.ev); if (!e) break;
        const titulos = S.editSet.ids.map(id => cancion(id)?.titulo).filter(Boolean).join('; ');
        S.guardando = true; renderPanel();
        enviarRespuesta({ tipo: 'setlist', ensayo: claveEv(e), detalle: titulos })
          .then(() => { aplicarSetlists(); toast('Setlist guardado'); cerrarDetalle(); })
          .catch(err => toast('No se pudo guardar: ' + err.message))
          .finally(() => { S.guardando = false; render(); });
        break;
      }
      case 'compartir-setlist': {
        const e = evento(S.editSet.ev); if (!e) break;
        const txt = textoSetlist(e, S.editSet.ids);
        const Sh = plugin('Share');
        (Sh ? Sh.share({ title: 'Setlist Resakon', text: txt }) : navigator.share ? navigator.share({ title: 'Setlist Resakon', text: txt }) : Promise.reject(new Error('x')))
          .catch((er) => { if (er && /cancel|abort/i.test(er.message || er.name || '')) return; (navigator.clipboard ? navigator.clipboard.writeText(txt) : Promise.reject()).then(() => toast('Copiado: pégalo donde quieras'), () => prompt('Copia esto:', txt)); });
        break;
      }
      case 'imprimir-setlist': { const e = evento(S.editSet.ev); if (e) { if (isNative) toast('Desde la app no se puede imprimir: usa «Compartir» o ábrela en la web'); else imprimirSetlist(e, S.editSet.ids); } break; }
      case 'reto-hecho': {
        const sem = semanaISO();
        enviarRespuesta({ tipo: 'reto', ensayo: sem, respuesta: 'hecho', detalle: retoDe(sem).t })
          .then(() => { toast('🏁 ¡Reto cumplido!'); if (window.ARTE) { ARTE.confeti(80); ARTE.sonido('acorde'); } procesarRespuestas(); renderPanel(true); render(); })
          .catch(er => toast('No se pudo: ' + er.message));
        break;
      }
      case 'leccion-lista': S.leccion = null; renderPanel(true); $('#panel').scrollTop = 0; break;
      case 'bat-play': if (Bat.on) batParar(); else batTocar(Bat.ritmo); { const b = document.querySelector('[data-act="bat-play"]'); if (b) b.textContent = Bat.on ? '■' : '▶'; } break;
      case 'acid-borrar': S.acSel = []; renderPanel(true); break;
      case 'acid-oir': (S.acSel || []).slice().sort((a, b) => a - b).forEach((n, k) => tecla(48 + n, k * 0.03)); break;
      case 'oido-oir': if (S.oido) sonarAcorde({ raiz: S.oido.raiz, q: S.oido.q, bajo: -1 }, 'piano'); break;
      case 'oido-sig': nuevoOido(); renderPanel(true); break;
      case 'tr-bemoles': S.trBemoles = !S.trBemoles; renderPanel(true); break;
      case 'tr-copiar': { const o = document.getElementById('tr-out'); if (o && navigator.clipboard) navigator.clipboard.writeText(o.innerText).then(() => toast('Copiado'), () => {}); break; }
      case 'copiar-setlist': {
        const txt = S.editSet.ids.map(id => cancion(id)?.titulo).filter(Boolean).join('; ');
        (navigator.clipboard ? navigator.clipboard.writeText(txt) : Promise.reject()).then(() => toast('Copiado: pégalo en la columna «canciones»'))
          .catch(() => { prompt('Copia esto:', txt); });
        break;
      }
      case 'ver-letra': { const c = S.detalle && cancion(S.detalle.id); if (c) { pararLetra(); abrirDetalle('letra', c.id); } break; }
      case 'letra-play': { const c = S.detalle && cancion(S.detalle.id); if (c) { letraPlay(c); el.textContent = Letra.on ? '⏸' : '▶'; } break; }
      case 'letra-lento': Letra.vel = Math.max(2, (Letra.vel || 20) * 0.8); toast('Más lento'); break;
      case 'letra-rapido': Letra.vel = (Letra.vel || 20) * 1.25; toast('Más rápido'); break;
      case 'letra-menos': case 'letra-mas': case 'semi-menos': case 'semi-mas': {
        if (d.act === 'letra-menos') S.tamLetra = Math.max(12, (S.tamLetra || 18) - 2);
        if (d.act === 'letra-mas') S.tamLetra = Math.min(40, (S.tamLetra || 18) + 2);
        if (d.act === 'semi-menos') S.semis = (S.semis || 0) - 1;
        if (d.act === 'semi-mas') S.semis = (S.semis || 0) + 1;
        const pn = document.getElementById('panel'); S.scrollLetra = pn.scrollTop; pn.dataset.key = ''; const sigue = Letra.on; Letra.on = false; Letra.vel = 0; renderPanel();
        const c = S.detalle && cancion(S.detalle.id); if (sigue && c) { letraPlay(c); const b = document.querySelector('[data-act="letra-play"]'); if (b) b.textContent = '⏸'; }
        break;
      }
      case 'rec':
        if (grabando()) { grabarParar(); }
        else grabarEmpezar().then(() => { const pn = document.getElementById('panel'); pn.dataset.key = ''; renderPanel(); })
          .catch(err => toast(err.name === 'NotAllowedError' ? 'Necesito permiso para usar el micro' : 'No se pudo grabar: ' + err.message));
        break;
      case 'rec-compartir': compartirGrabacion().catch(err => { if (err && err.name !== 'AbortError') toast('No se pudo compartir: ' + (err.message || err)); }); break;
      case 'yt-a': Prac.a = ytT(); if (Prac.b != null && Prac.b <= Prac.a) Prac.b = null; document.getElementById('yt-ab').textContent = abTexto(); break;
      case 'yt-b': Prac.b = ytT(); if (Prac.a == null) Prac.a = 0; if (Prac.b > Prac.a) { Prac.loop = true; try { Prac.player.seekTo(Prac.a, true); } catch { /* nada */ } } document.getElementById('yt-ab').textContent = abTexto(); { const lb = document.querySelector('[data-act="yt-loop"]'); if (lb) { lb.textContent = Prac.loop ? '🔁 Activo' : '🔁 Bucle'; lb.classList.toggle('on', Prac.loop); lb.classList.toggle('ok', Prac.loop); } } break;
      case 'yt-loop': Prac.loop = !Prac.loop; el.textContent = Prac.loop ? '🔁 Activo' : '🔁 Bucle'; el.classList.toggle('on', Prac.loop); el.classList.toggle('ok', Prac.loop); break;
      case 'yt-borrar': Prac.a = Prac.b = null; Prac.loop = false; document.getElementById('yt-ab').textContent = abTexto(); break;
      case 'yt-atras': try { Prac.player.seekTo(Math.max(0, ytT() - 5), true); } catch { /* nada */ } break;
      case 'yt-adelante': try { Prac.player.seekTo(ytT() + 5, true); } catch { /* nada */ } break;
      case 'yt-ira': try { Prac.player.seekTo(Prac.a || 0, true); Prac.player.playVideo(); } catch { /* nada */ } break;
      case 'yt-play': try { Prac.player.getPlayerState() === 1 ? Prac.player.pauseVideo() : Prac.player.playVideo(); } catch { /* nada */ } break;
      case 'cerrar-modal': document.getElementById('modal').classList.remove('open'); break;
      case 'chat-enviar': enviarChat(); break;
      case 'mb-nuevo': S.mbEdit = ''; renderPanel(true); setTimeout(() => { const i = document.getElementById('mb-nombre'); if (i) i.focus(); }, 50); break;
      case 'mb-cancelar': S.mbEdit = null; renderPanel(true); break;
      case 'mb-guardar': {
        const ed = S.mbEdit ? (CFG.miembros || []).find(m => m.nombre === S.mbEdit) : null;
        const val = (id) => (document.getElementById(id) || {}).value || '';
        const nombre = ed ? ed.nombre : val('mb-nombre').trim().replace(/\s+/g, ' ');
        if (!nombre) { toast('Escribe el nombre'); break; }
        if (!ed && nombre.length < 2) { toast('El nombre es muy corto'); break; }
        if (!ed && (CFG.miembros || []).some(m => norm(m.nombre) === norm(nombre) || norm(m.apodo || '') === norm(nombre))) { toast('Ya hay alguien con ese nombre'); break; }
        if (/[<>"|]/.test(nombre)) { toast('El nombre no puede llevar < > " |'); break; }
        guardarMiembro(ed ? 'edit' : 'add', nombre, { apodo: val('mb-apodo').trim(), inst: val('mb-inst'), rol: val('mb-rol').trim() });
        break;
      }
      case 'chat-resp-x': S.chatResp = null; bajarChat(); break;
      case 'plan-editar': { const e = S.detalle && evento(S.detalle.id); if (!e) break; S.editPlan = { ev: e.id, bloques: (planDe(e) || planPropuesto(e)).map(b => ({ ...b })) }; abrirDetalle('plan', e.id); break; }
      case 'plan-mas': leerEditorPlan(); S.editPlan.bloques.push({ t: '', m: 10 }); renderPanel(); break;
      case 'plan-propuesta': { const e = evento(S.editPlan.ev); if (e) { S.editPlan.bloques = planPropuesto(e); renderPanel(); } break; }
      case 'plan-guardar': {
        if (S.guardando) break; leerEditorPlan();
        const e = evento(S.editPlan.ev); const bl = S.editPlan.bloques.filter(b => b.t.trim()).map(b => ({ t: b.t.trim(), m: +b.m || 10 }));
        if (!e || !bl.length) { toast('Añade al menos un paso'); break; }
        S.guardando = true; renderPanel();
        enviarRespuesta({ tipo: 'plan', ensayo: claveEv(e), detalle: JSON.stringify(bl) })
          .then(() => { toast('Plan guardado'); cerrarDetalle(); }).catch(err => toast('No se pudo guardar: ' + err.message)).finally(() => { S.guardando = false; render(); });
        break;
      }
      case 'plan-empezar': {
        const e = S.detalle && evento(S.detalle.id); if (!e) break;
        Plan.ev = e.id; Plan.bloques = null; clearInterval(Plan.timer); Plan.timer = setInterval(planTick, 500);
        try { navigator.wakeLock && navigator.wakeLock.request('screen').then(l => { Plan.lock = l; }).catch(() => {}); } catch { /* nada */ }
        abrirDetalle('planrun', e.id); planIr(0); break;
      }
      case 'hoy-empezar': {
        const r = planHoy(); if (!r.bloques.length) break;
        Plan.ev = r.e ? r.e.id : null; Plan.bloques = r.bloques.map(b => ({ t: b.t, m: b.m })); clearInterval(Plan.timer); Plan.timer = setInterval(planTick, 500);
        try { navigator.wakeLock && navigator.wakeLock.request('screen').then(l => { Plan.lock = l; }).catch(() => {}); } catch { /* nada */ }
        abrirDetalle('planrun', 'hoy'); planIr(0); break;
      }
      case 'hoy-guardar': {
        const r = planHoy(); if (!r.e || !esAdmin() || S.guardando) break;
        S.guardando = true; renderPanel(true);
        enviarRespuesta({ tipo: 'plan', ensayo: claveEv(r.e), detalle: JSON.stringify(r.bloques.map(b => ({ t: b.t, m: b.m }))) })
          .then(() => toast('Plan guardado: lo verá toda la banda en el ensayo 📋')).catch(e => toast('No se pudo: ' + e.message))
          .finally(() => { S.guardando = false; renderPanel(true); });
        break;
      }
      case 'ig-guardar': guardarIG((document.getElementById('ig-in') || {}).value || ''); break;
      case 'ig-quitar': guardarIG(''); break;
      case 'plan-pausa': if (Plan.pausa) { Plan.fin = Date.now() + Plan.pausa; Plan.pausa = 0; } else { Plan.pausa = Math.max(0, Plan.fin - Date.now()); } pintarPlan(); break;
      case 'plan-sig': planIr(Plan.i + 1); break;
      case 'plan-ant': planIr(Plan.i - 1); break;
      case 'acta-editar': { const e = S.detalle && evento(S.detalle.id); if (e) { S.editActa = e.id; abrirDetalle('acta', e.id); } break; }
      case 'acta-guardar': {
        if (S.guardando) break;
        const e = evento(S.editActa); if (!e) break;
        const v = (id) => (document.getElementById(id)?.value || '').trim();
        const acta = { bien: v('acta-bien'), repasar: v('acta-repasar'), deberes: v('acta-deberes'), canciones: [...document.querySelectorAll('#acta-canc input:checked')].map(i => i.value) };
        S.guardando = true; el.textContent = 'Guardando…';
        enviarRespuesta({ tipo: 'acta', ensayo: claveEv(e), detalle: JSON.stringify(acta) })
          .then(() => { toast('Acta guardada'); cerrarDetalle(); }).catch(err => toast('No se pudo guardar: ' + err.message)).finally(() => { S.guardando = false; render(); });
        break;
      }
      case 'entr-guardar': {
        const e = S.detalle && evento(S.detalle.id); if (!e) break;
        const n = parseInt(document.getElementById('entr-mias')?.textContent, 10) || 0;
        enviarRespuesta({ tipo: 'entradas', ensayo: claveEv(e), respuesta: String(n) }).then(() => { toast(`Apuntadas ${n} entradas 🎟️`); renderPanel(); }).catch(err => toast('No se pudo guardar: ' + err.message));
        break;
      }
      case 'obj-guardar': {
        const e = S.detalle && evento(S.detalle.id); if (!e) break;
        const n = parseInt(document.getElementById('entr-obj')?.value, 10) || 0;
        enviarRespuesta({ tipo: 'objetivo', ensayo: claveEv(e), respuesta: String(n) }).then(() => { toast('Objetivo fijado'); renderPanel(); }).catch(err => toast('No se pudo guardar: ' + err.message));
        break;
      }
      case 'escenario': { const e = S.detalle && evento(S.detalle.id); if (e) abrirEscenario(e); break; }
      case 'esc-sig': { const e = evento(Esc.ev); const n = e ? (e.canciones.length || S.data.canciones.length) : 0; if (Esc.i < n) { Esc.i++; pintarEscenario(); } break; }
      case 'esc-ant': if (Esc.i > 0) { Esc.i--; pintarEscenario(); } break;
      case 'esc-reloj':
        if (Esc.t0) { Esc.t0 = 0; clearInterval(Esc.timer); }
        else { Esc.t0 = Date.now(); clearInterval(Esc.timer); Esc.timer = setInterval(() => { const r = document.getElementById('esc-reloj'); if (r) r.textContent = fmtDur((Date.now() - Esc.t0) / 1000); }, 1000); }
        pintarEscenario(); break;
      case 'pdf-setlist': { const e = S.detalle && evento(S.detalle.id); if (e) compartirArchivo(pdfSetlist(e), `Setlist-Resakon-${e.fecha}.pdf`, 'Setlist').catch(err => { if (err && err.name !== 'AbortError') toast('No se pudo crear el PDF: ' + (err.message || err)); }); break; }
      case 'enc-nueva': S.nuevaEnc = { titulo: '', opciones: [{ fecha: '', inicio: '17:00' }, { fecha: '', inicio: '17:00' }] }; renderPanel(); break;
      case 'enc-mas': leerNuevaEnc(); S.nuevaEnc.opciones.push({ fecha: '', inicio: '17:00' }); renderPanel(); break;
      case 'enc-crear': {
        leerNuevaEnc(); const n = S.nuevaEnc; const ops = n.opciones.filter(o => o.fecha);
        if (ops.length < 2) { toast('Pon al menos dos fechas'); break; }
        const id = 'enc-' + Date.now().toString(36);
        enviarRespuesta({ tipo: 'encuesta', ensayo: id, detalle: JSON.stringify({ titulo: n.titulo || 'Ensayo', opciones: ops }) })
          .then(() => { S.nuevaEnc = null; toast('Votación publicada'); renderPanel(); }).catch(err => toast('No se pudo publicar: ' + err.message));
        break;
      }
      case 'guardar-disp': {
        const id = el.dataset.enc;
        const sel = [...document.querySelectorAll(`[data-disp="${id}"]`)].filter(i => i.checked).map(i => i.dataset.op).join(',');
        enviarRespuesta({ tipo: 'disp', ensayo: id, detalle: sel }).then(() => { toast('Tus días guardados'); renderPanel(); }).catch(err => toast('No se pudo guardar: ' + err.message));
        break;
      }
      case 'cerrar-enc': {
        const enc = encuestas().find(x => x.id === el.dataset.enc); if (!enc) break;
        enviarRespuesta({ tipo: 'encuesta', ensayo: enc.id, detalle: JSON.stringify({ titulo: enc.titulo, opciones: enc.opciones, cerrada: true }) })
          .then(() => { toast('Votación cerrada'); renderPanel(); }).catch(err => toast('No se pudo cerrar: ' + err.message));
        break;
      }
      case 'copiar-enc': {
        const enc = encuestas().find(x => x.id === el.dataset.enc); if (!enc) break;
        const disp = (S.disp || {})[enc.id] || {};
        const votos = enc.opciones.map((_, i) => Object.values(disp).filter(r => String(r.detalle).split(',').includes(String(i))).length);
        const o = enc.opciones[votos.indexOf(Math.max(...votos))];
        const fila = [aDMY(o.fecha), o.inicio || '', o.fin || '', 'Ensayo', ''].join('\t');
        (navigator.clipboard ? navigator.clipboard.writeText(fila) : Promise.reject()).then(() => toast('Copiado: pégalo en una fila nueva de Ensayos')).catch(() => prompt('Copia esto:', fila));
        break;
      }
      case 'guardar-cumple': {
        const dd = document.getElementById('cum-d')?.value || S.cumTmp?.d, mm = document.getElementById('cum-m')?.value || S.cumTmp?.m;
        const val = dd && mm ? `${dd}/${mm}` : '';
        enviarRespuesta({ tipo: 'cumple', detalle: val }).then(() => { S.cumTmp = null; toast(val ? 'Cumpleaños guardado 🎂' : 'Cumpleaños quitado'); render(); programarAvisos(); }).catch(err => toast('No se pudo guardar: ' + err.message));
        break;
      }
      case 'drive-subir': document.getElementById('pick-drive').click(); break;
      case 'drive-recargar': driveAbrir((S.drive || {}).actual || ''); break;
      case 'drive-nueva': S.drive = { ...(S.drive || {}), nueva: !(S.drive || {}).nueva }; renderPanel(); break;
      case 'drive-crear': {
        const n = (document.getElementById('drive-nombre')?.value || '').trim(); if (!n) { toast('Pon un nombre'); break; }
        S.drive.nueva = false; toast('Creando carpeta…');
        drivePost({ accion: 'carpeta', carpeta: S.drive.actual || '', nombreCarpeta: n }).then(() => driveAbrir(S.drive.actual)).catch(e => toast('No se pudo crear: ' + e.message));
        break;
      }
      case 'rec-drive': {
        if (!Rec.blob) break;
        const f = new File([Rec.blob], nombreGrabacion(), { type: Rec.blob.type });
        driveSubir([f], 'Grabaciones').catch(e => toast('No se pudo subir: ' + e.message));
        break;
      }
      case 'drive-vista': S.vistaDrive = (S.vistaDrive || 'list') === 'list' ? 'grid' : 'list'; renderPanel(); break;
      case 'av-foto': document.getElementById('pick-avatar').click(); break;
      case 'av-iconos': S.verIconos = !S.verIconos; render(); break;
      case 'av-quitar': guardarFoto('', 'Foto quitada'); break;
      case 'metro-play': if (Metro.on) Metro.stop(); else Metro.start(); refrescarMetro(); break;
      case 'metro-tap': Metro.tap(); refrescarMetro(); break;
      case 'metro-prog': Metro.prog.on = !Metro.prog.on; if (Metro.prog.on && Metro.prog.hasta <= Metro.prog.desde) Metro.prog.hasta = Metro.prog.desde + 20; guardarProg(); break;
      case 'mp-cancion': { const c = document.getElementById('metro-prog'); const b = parseInt(c && c.dataset.base, 10); if (b) { Metro.prog.hasta = b; Metro.prog.desde = Math.max(30, Math.round(b * 0.7)); guardarProg(); toast(`De ${Metro.prog.desde} a ${b} bpm`); } break; }
      case 'tuner':
        if (Tuner.on) { Tuner.stop(); el.textContent = '🎤 Empezar a afinar'; document.getElementById('tu-hz').textContent = 'Parado'; }
        else Tuner.start().then(() => { el.textContent = '■ Parar'; document.getElementById('tu-hz').textContent = 'Toca una cuerda…'; })
          .catch(err => toast(err.name === 'NotAllowedError' ? 'Necesito permiso para usar el micro' : 'No se pudo abrir el micro: ' + err.message));
        break;
      case 'check-add': {
        const v = (document.getElementById('check-nuevo')?.value || '').trim();
        if (v) { store.set('checkExtra', [...store.get('checkExtra', []), v]); renderPanel(); }
        break;
      }
      case 'compartir-ficha': {
        const url = urlFicha();
        if (navigator.share) navigator.share({ title: 'Resakon', text: 'Ficha de la banda Resakon', url }).catch(() => {});
        else if (navigator.clipboard) navigator.clipboard.writeText(url).then(() => toast('Enlace copiado'));
        else abrir(url);
        break;
      }
      case 'guardar-equipo': {
        if (S.guardando) break;
        const eq = Object.fromEntries(CAMPOS_EQUIPO.map(([k]) => [k, (document.getElementById('eq-' + k)?.value || '').trim()]));
        S.guardando = true; renderPanel();
        enviarRespuesta({ tipo: 'equipo', detalle: JSON.stringify(eq) })
          .then(() => { S.detalle = null; S.pila = []; S.view = 'equipo'; toast('Equipo guardado'); })
          .catch(err => toast('No se pudo guardar: ' + err.message))
          .finally(() => { S.guardando = false; render(); });
        break;
      }
      case 'mas': menuAnadir(); break;
      case 'nuevo': S.confirmarBorrar = false; abrirDetalle('form', { fecha: S.diaSel }); break;
      case 'editar-ev': S.confirmarBorrar = false; if (S.detalle) abrirDetalle('form', { id: S.detalle.id }); break;
      case 'borrar-ev': {
        if (!S.confirmarBorrar) { S.confirmarBorrar = true; renderPanel(); break; }
        const e = S.detalle && evento(S.detalle.id);
        if (e) guardarEvento('borrar', { fecha: e.fecha, inicio: e.inicio }, { fecha: e.fecha, inicio: e.inicio, rid: e.rid });
        break;
      }
      case 'guardar-ev': {
        const ev = leerFormulario();
        if (!/^\d{4}-\d{2}-\d{2}$/.test(ev.fecha)) { toast('Pon una fecha'); break; }
        const det = S.detalle; const e = det && det.id ? evento(det.id) : null;
        guardarEvento(e ? 'editar' : 'crear', ev, e ? { fecha: e.fecha, inicio: e.inicio, rid: e.rid } : null);
        break;
      }
      case 'todas': document.querySelectorAll('#f-canciones input').forEach(i => { i.checked = true; }); break;
      case 'ninguna': document.querySelectorAll('#f-canciones input').forEach(i => { i.checked = false; }); break;
      case 'pin-activar': {
        const v = (document.getElementById('pin-input')?.value || '').trim();
        if (!v) { toast('Escribe el PIN'); break; }
        toast('Comprobando…');
        llamarScript({ accion: 'comprobar', pin: v })
          .then(() => { S.pin = v; store.set('pin', v); render(); toast('Edición activada'); })
          .catch(err => toast(err.message === 'PIN incorrecto' ? 'PIN incorrecto' : 'No se pudo comprobar: ' + err.message));
        break;
      }
      case 'asis-luego': { const e = evento(d.vev); if (e) { const hoy = isoDay(new Date()), l = Object.fromEntries(Object.entries(store.get('asisLuego', {})).filter(x => x[1] === hoy)); l[claveEv(e)] = hoy; store.set('asisLuego', l); S.asisUlt = null; toast('Vale, mañana te pregunto 🦝'); render(); } break; }
      case 'valora-saltar': { const e = evento(d.vev); if (e) { const l = store.get('valoraSaltada', []); l.push(claveEv(e)); store.set('valoraSaltada', l.slice(-30)); toast('Vale, ya me lo contarás 🦝'); render(); } break; }
      case 'valora-enviar': {
        const B = S.valoraBorr, e = evento(d.vev); if (!B || !e || S.guardando) break;
        const t = document.getElementById('v-texto'); if (t) B.texto = t.value.trim().slice(0, 300);
        if (!B.nota) { toast('Pon una carita primero 🙂'); break; }
        S.guardando = true;
        enviarRespuesta({ tipo: 'valora', ensayo: claveEv(e), respuesta: B.nota, detalle: JSON.stringify({ bien: [...B.bien], repasar: [...B.rep], nota: B.texto || '' }) })
          .then(() => { toast(+B.nota >= 4 ? '🦝 ¡Me lo apunto! Qué buen ensayo 🤘' : '🦝 Apuntado. Lo tengo en cuenta para el próximo'); S.valoraBorr = null; abrirDetalle('seccion', 'resumen:' + e.id); if (window.ARTE) ARTE.sonido('acorde'); })
          .catch(err => toast('No se pudo guardar: ' + err.message)).finally(() => { S.guardando = false; render(); });
        break;
      }
      case 'voz-grabar': {
        if (grabando()) { toast('Ya estás grabando'); break; }
        VozRec.para = d.vozC;
        grabarEmpezar().then(() => { const pn = document.getElementById('panel'); pn.dataset.key = ''; renderPanel(); })
          .catch(err => { VozRec.para = ''; toast(err.name === 'NotAllowedError' ? 'Necesito permiso para usar el micro' : 'No se pudo grabar: ' + err.message); });
        break;
      }
      case 'voz-parar': grabarParar(); break;
      case 'voz-descartar': VozRec.para = ''; if (Rec.url) URL.revokeObjectURL(Rec.url); Rec.url = ''; Rec.blob = null; { const pn = document.getElementById('panel'); pn.dataset.key = ''; } renderPanel(); break;
      case 'voz-compartir': compartirGrabacion().catch(err => { if (err && err.name !== 'AbortError') toast('No se pudo compartir: ' + err.message); }); break;
      case 'voz-enlace': {
        const u = ((document.getElementById('voz-url') || {}).value || '').trim(), t = ((document.getElementById('voz-tit') || {}).value || '').trim();
        if (!/^https?:\/\//i.test(u)) { toast('Pega un enlace que empiece por https://'); break; }
        enviarCol('voz', d.vozC, 'add', { k: 'v' + Date.now().toString(36), url: u.slice(0, 400), t }, '🎙️ Nota de voz guardada para la banda');
        VozRec.para = ''; Rec.url = ''; Rec.blob = null; break;
      }
      case 'voz-subir': {
        if (!Rec.blob) break;
        const t = ((document.getElementById('voz-tit') || {}).value || '').trim(), clave = d.vozC;
        const f = new File([Rec.blob], nombreGrabacion().replace('ensayo', 'nota'), { type: Rec.blob.type });
        driveSubir([f], 'Notas de voz').then(r => {
          const u = r && (r.url || (r.id ? 'https://drive.google.com/file/d/' + r.id + '/view' : '')) || ('https://drive.google.com/drive/folders/' + idDrive());
          enviarCol('voz', clave, 'add', { k: 'v' + Date.now().toString(36), url: u, t }, '🎙️ Nota de voz guardada para la banda'); VozRec.para = ''; Rec.url = ''; Rec.blob = null;
        }).catch(e => toast('No se pudo subir: ' + e.message));
        break;
      }
      case 'enc-ensayo': {
        const enc = encuestas().find(x => x.id === d.enc), g = enc && ganadoraEncuesta(enc);
        if (g) { const l = store.get('encVista', []); l.push(enc.id); store.set('encVista', l.slice(-30)); S.view = 'calendario'; store.set('view', S.view); S.detalle = null; S.pila = []; render(); abrirDetalle('form', { fecha: g.o.fecha, inicio: g.o.inicio, fin: g.o.fin }); }
        break;
      }
      case 'enc-visto': { const l = store.get('encVista', []); l.push(d.enc); store.set('encVista', l.slice(-30)); render(); break; }
      case 'fiesta-vista': store.set('fiestaVista', isoDay(new Date())); render(); break;
      case 'profe-visto': { const l = store.get('profeVisto', []); l.push(d.pv); store.set('profeVisto', l.slice(-60)); render(); break; }
      case 'wr-img': imagenWrapped().catch(err => { if (err && err.name !== 'AbortError') toast('No se pudo crear la imagen: ' + err.message); }); break;
      case 'can-prev': irCancion(-1); break;
      case 'can-next': irCancion(1); break;
      case 'sd-abrir': abrirSemDisp(); break;
      case 'sd-guardar': guardarSemDisp(false); break;
      case 'sd-nada': guardarSemDisp(true); break;
      case 'sd-luego': document.getElementById('modal').classList.remove('open'); S.sdBorr = null; toast('Vale, te lo dejo en Canciones para luego 🦝'); render(); break;
      case 'sd-admin-visto': store.set('sdAdminVisto', claveSemana()); render(); break;
      case 'sd-crear': {
        const [dia, fr] = String(d.sdk || '').split('|'), f = FRANJAS.find(x => x[0] === fr);
        if (!dia || !f) break;
        document.getElementById('modal').classList.remove('open');
        S.view = 'calendario'; store.set('view', S.view); S.detalle = null; S.pila = []; render();
        abrirDetalle('form', { fecha: dia, inicio: f[2], fin: f[3] }); break;
      }
      case 'orden-empezar': S.ordenBorr = S.data.canciones.map(c => c.id); renderPanel(); break;
      case 'orden-cancelar': if (!ordenCambiado() || confirm('¿Descartar el nuevo orden?')) { S.ordenBorr = null; renderPanel(); } break;
      case 'orden-guardar': if (ordenCambiado()) { const ids = S.ordenBorr.slice(); guardarCancion('orden', 'orden', { ids }).then(() => { if (!ordenCambiadoTras(ids)) S.ordenBorr = null; renderPanel(); }); } break;
      case 'nov-sig': if (S.nov && S.nov.i < S.nov.pasos.length - 1) { S.nov.i++; pintarNovedad(); } break;
      case 'nov-atras': if (S.nov && S.nov.i > 0) { S.nov.i--; pintarNovedad(); } break;
      case 'nov-cerrar': cerrarNovedades(); sdRevisado = false; setTimeout(revisarSemDisp, 400); if (window.ARTE) ARTE.sonido('acorde'); break;
      case 'nov-probar': { const sec = d.nsec; cerrarNovedades(); if (sec) abrirDetalle('seccion', sec); break; }
      case 'nov-ver': mostrarNovedades(true); break;
      case 'prep-add': {
        const e = proximoConcierto(), i = document.getElementById('prep-nuevo'), t = i ? i.value.trim().slice(0, 60) : '';
        if (!e || !t) { toast('Escribe qué hay que llevar'); break; }
        enviarCol('prep', claveEv(e), 'add', { k: 'x' + Date.now().toString(36), t }, `Añadido «${t}» 🎒`); break;
      }
      case 'cerati-wa': { const t = (document.getElementById('cer-txt') || {}).value || ''; if (t) abrir('https://wa.me/?text=' + encodeURIComponent(t)); break; }
      case 'cerati-copiar': copiar((document.getElementById('cer-txt') || {}).value || ''); break;
      case 't-calnativo': alternarCalNativo(); break;
      case 'pin-quitar': S.pin = ''; try { localStorage.removeItem('resakon:pin'); } catch { /* nada */ } render(); toast('Edición desactivada'); break;
      case 'quitar-fondo':
        try { localStorage.removeItem('resakon:fondo'); } catch { /* nada */ }
        BD.del('fondo').catch(() => {}); if (fondoURL && fondoURL.startsWith('blob:')) URL.revokeObjectURL(fondoURL); fondoURL = null; store.set('hayFondo', false); subirFondo('');
        aplicarFondo(); render(); toast('Fondo quitado'); break;
      case 'push':
        if (estadoPush() === 'activo' && S.perfil.push !== false) desactivarPush();
        else { S.perfil.push = true; guardarPerfil(); activarPush(true); }
        break;
      case 'avisos':
        S.perfil.avisos = !S.perfil.avisos; guardarPerfil(); render();
        programarAvisos(true);
        toast(S.perfil.avisos ? 'Recordatorios activados' : 'Recordatorios desactivados');
        break;
    }
  });

  document.addEventListener('change', (ev) => {
    const t = ev.target;
    if (t.id === 'cum-d' || t.id === 'cum-m') { S.cumTmp = { ...(S.cumTmp || {}), [t.id.slice(-1)]: t.value }; return; }
    if (!t.dataset || !t.dataset.check) return;
    const e = S.detalle && evento(S.detalle.id); if (!e) return;
    const k = 'check:' + claveEv(e);
    const set = new Set(store.get(k, []));
    if (t.checked) set.add(t.dataset.check); else set.delete(t.dataset.check);
    store.set(k, [...set]);
    const lbl = t.closest('.checks')?.previousElementSibling?.querySelector('small');
    if (lbl) lbl.textContent = `${set.size}/${itemsChecklist().length}`;
  });

  // Botón «atrás» de Android
  const App = plugin('App');
  if (App) {
    App.addListener('backButton', () => {
      if (S.detalle) cerrarDetalle();
      else if (S.view !== 'setlist') { S.view = 'setlist'; store.set('view', S.view); render(); }
      else App.exitApp();
    });
    // Al volver a la app, refresca los datos
    App.addListener('appStateChange', ({ isActive }) => { if (isActive) { vaciarCola().catch(() => {}); if (urlsOK()) cargar(false); comprobarVersion(); aplicarIcono(); } });
  }
  document.addEventListener('input', (e) => {
    const id = e.target.dataset && e.target.dataset.fuerza; if (!id) return;
    const box = document.getElementById(id); if (!box) return;
    const nombre = (document.querySelector('.cand-form') || {}).dataset?.cand || S.perfil.nombre;
    const fz = e.target.value ? fuerzaClave(e.target.value, nombre) : null;
    box.dataset.nivel = fz ? (fz.ok ? fz.nivel : 0) : '';
    box.querySelector('span').textContent = fz ? fz.msg : 'Usa al menos 6 caracteres.';
  });
  document.addEventListener('submit', (e) => {
    const f = e.target.closest && e.target.closest('.cand-form');
    if (!f) return;
    e.preventDefault();
    if (!S.guardando) enviarCandado(f);
  });
  document.addEventListener('toggle', (e) => {
    const g = e.target && e.target.dataset && e.target.dataset.grupo; if (!g) return;
    const l = new Set(store.get('gruposBanda', []));
    e.target.open ? l.add(g) : l.delete(g); store.set('gruposBanda', [...l]);
  }, true);
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && S.detalle) cerrarDetalle(); });

  /* ---------------- Arranque ---------------- */
  aplicarTema();
  aplicarFondo(); cargarFondo();
  const cache = store.get('cache', null);
  if (urlsOK() && cache) { S.raw = cache.raw; S.data = normalizar(cache.raw); S.actualizado = cache.t; S.origen = 'cache'; }
  else { S.raw = DEF; S.data = normalizar(DEF); }
  procesarRespuestas();
  render();
  cargar(false);
  setTimeout(comprobarVersion, 3000);
  setTimeout(() => { if (S.perfil.push) activarPush(false); else if (isNative && pushListo()) oyentesPush(); }, 4000);
  { const m = location.hash.match(/sec=(\w+)/); if (m) { history.replaceState(null, '', location.pathname + location.search); setTimeout(() => abrirDesdeAviso({ sec: m[1] }), 800); } }

  // Ganchos para pruebas
  if (!isNative && 'serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
  window.addEventListener('online', () => { render(); vaciarCola().catch(() => {}).finally(() => { if (urlsOK()) cargar(false); }); });
  setInterval(() => { if (enCola()) vaciarCola().catch(() => {}).finally(() => render()); }, 60000);
  window.addEventListener('offline', () => render());
  if (isNative) setTimeout(prepararAccionesAvisos, 300);   // pronto, para recoger el botón pulsado si la app estaba cerrada
  window.__resakon = { temporadaDe, S, parseCSV, normalizar, parseFecha, Tuner, Metro, durSeg, duracionSet, abrirDetalle, planHoy, programarAvisos };
})();
