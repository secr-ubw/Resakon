/* Resakon app — JavaScript sin dependencias ni compilación.
 * Funciona igual dentro de la APK (Capacitor) que en un navegador. */
(() => {
  'use strict';

  const CFG = window.RESAKON_CONFIG || { urls: {}, miembros: [] };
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

  const store = {
    get(k, fb) { try { const v = localStorage.getItem('resakon:' + k); return v == null ? fb : JSON.parse(v); } catch { return fb; } },
    set(k, v) { try { localStorage.setItem('resakon:' + k, JSON.stringify(v)); } catch { /* sin almacenamiento */ } }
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
  function toast(msg) {
    const t = $('#toast');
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
    if (!rows.length) return [];
    const head = rows.shift().map(h => norm(h).replace(/\s+/g, '_'));
    return rows
      .filter(r => r.some(x => String(x).trim() !== ''))
      .map(r => Object.fromEntries(head.map((h, i) => [h, (r[i] ?? '').trim()])));
  }

  /* ---------------- Fechas ---------------- */
  function parseFecha(s) {
    s = String(s || '').trim();
    let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
    if (m) return `${m[1]}-${pad(m[2])}-${pad(m[3])}`;
    m = s.match(/^(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{2,4})/);
    if (m) { let y = +m[3]; if (y < 100) y += 2000; return `${y}-${pad(m[2])}-${pad(m[1])}`; }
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
        explicacion: String(c.explicacion || c.notas || '').trim()
      }))
      .filter(c => c.titulo)
      .sort((a, b) => a.orden - b.orden)
      .map(c => ({ ...c, id: slug(c.titulo) }));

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

    const eventos = (raw.eventos || []).map((e, i) => {
      const fecha = parseFecha(e.fecha);
      if (!fecha) return null;
      const tipo = norm(e.tipo).startsWith('concier') || norm(e.tipo) === 'bolo' ? 'concierto' : (norm(e.tipo) || 'ensayo');
      const refs = String(e.canciones || '').split(/[;\n]/).map(s => s.trim()).filter(Boolean);
      return {
        id: `${fecha}-${i}`,
        fecha,
        inicio: parseHora(e.inicio || e.hora || e.hora_inicio),
        fin: parseHora(e.fin || e.hora_fin),
        tipo,
        tipoLabel: String(e.tipo || 'Ensayo').trim() || 'Ensayo',
        lugar: String(e.lugar || '').trim(),
        canciones: refs.map(buscarCancion).filter(Boolean).map(c => c.id),
        cancionesTexto: refs,
        notas: String(e.notas || '').trim()
      };
    }).filter(Boolean).sort((a, b) => (a.fecha + a.inicio).localeCompare(b.fecha + b.inicio));

    return { canciones, recursos, eventos };
  }

  const urlsOK = () => !!(CFG.urls && CFG.urls.canciones && CFG.urls.eventos);

  async function bajarCSV(url) {
    if (!url) return [];
    const sep = url.includes('?') ? '&' : '?';
    const res = await fetch(url + sep + '_t=' + Date.now(), { cache: 'no-store' });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const txt = await res.text();
    if (/^\s*<!doctype|<html/i.test(txt)) throw new Error('La hoja no está publicada como CSV');
    return parseCSV(txt);
  }

  async function cargar(manual) {
    if (!urlsOK()) {
      S.raw = DEF; S.data = normalizar(DEF);
      S.origen = 'ejemplo';
      if (manual) toast('Usando datos de ejemplo (falta configurar Google Sheets)');
      render(); programarAvisos();
      return;
    }
    S.cargando = true; render();
    try {
      const [canciones, recursos, eventos, respuestas] = await Promise.all([
        bajarCSV(CFG.urls.canciones), bajarCSV(CFG.urls.recursos), bajarCSV(CFG.urls.eventos),
        CFG.urls.respuestas ? bajarCSV(CFG.urls.respuestas).catch(() => null) : Promise.resolve([])
      ]);
      const raw = { canciones, recursos, eventos, respuestas: respuestas || (store.get('cache', null)?.raw?.respuestas) || [] };
      // Google tarda unos minutos en publicar los cambios: justo después de editar
      // desde la app se mantiene la copia local del calendario.
      const previa = store.get('cache', null);
      if (previa && Date.now() < store.get('bloqueoEventos', 0)) raw.eventos = previa.raw.eventos;
      S.raw = raw;
      S.data = normalizar(raw);
      S.origen = 'sheets';
      procesarRespuestas();
      S.actualizado = Date.now();
      store.set('cache', { raw, t: S.actualizado });
      if (manual) toast('Actualizado');
    } catch (err) {
      const c = store.get('cache', null);
      if (c) { S.raw = c.raw; S.data = normalizar(c.raw); S.actualizado = c.t; S.origen = 'cache'; }
      else { S.raw = DEF; S.data = normalizar(DEF); S.origen = 'ejemplo'; }
      procesarRespuestas();
      toast('Sin conexión: mostrando la última copia guardada');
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
    const locales = store.get('misRespuestas', []).map(r => ({ ...r, tipo: norm(r.tipo), respuesta: norm(r.respuesta) }));
    const asis = {}, equipo = {};
    for (const r of [...filas, ...locales].sort((a, b) => a.t - b.t)) {
      if (!r.nombre) continue;
      if (r.tipo === 'asistencia' && r.ensayo) (asis[r.ensayo] = asis[r.ensayo] || {})[r.nombre] = r;
      if (r.tipo === 'equipo') { try { equipo[r.nombre] = { ...JSON.parse(r.detalle), t: r.t }; } catch { /* fila rara */ } }
    }
    S.asis = asis;
    S.equipo = { ...(DEF.equipo || {}), ...equipo };
  }

  async function enviarRespuesta(datos) {
    const f = formCfg();
    if (!f) throw new Error('Falta configurar el formulario');
    if (!S.perfil.nombre) throw new Error('Elige quién eres en la pestaña Yo');
    const todo = { nombre: S.perfil.nombre, ensayo: '', respuesta: '', detalle: '', ...datos };
    const body = new URLSearchParams();
    for (const [k, v] of Object.entries(todo)) if (f.campos[k]) body.append(f.campos[k], v);
    const opts = { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: body.toString() };
    if (!isNative) opts.mode = 'no-cors';
    const res = await fetch(f.accion, opts);
    if (isNative && res.status >= 400) throw new Error('Google respondió ' + res.status);
    const loc = store.get('misRespuestas', []);
    loc.push({ ...todo, t: Date.now() });
    store.set('misRespuestas', loc.slice(-150));
    procesarRespuestas();
  }

  const ESTADOS = {
    si:    { label: 'Voy',        chip: 'ok',   icon: '✓' },
    tarde: { label: 'Llego tarde', chip: 'warn', icon: '⏱' },
    no:    { label: 'No puedo',   chip: 'bad',  icon: '✕' }
  };
  const resumenAsis = (e) => {
    const r = (S.asis || {})[claveEv(e)] || {};
    const total = (CFG.miembros || []).length;
    const van = (CFG.miembros || []).filter(m => r[m.nombre] && r[m.nombre].respuesta !== 'no').length;
    return { van, total, respondido: Object.keys(r).length };
  };

  function bloqueAsistencia(e) {
    if (!respuestasOK()) return '';
    const r = (S.asis || {})[claveEv(e)] || {};
    const mia = r[S.perfil.nombre];
    const pasado = e.fecha < isoDay(new Date());
    const { van, total } = resumenAsis(e);
    const filas = (CFG.miembros || []).map(m => {
      const x = r[m.nombre]; const st = x && ESTADOS[x.respuesta];
      return `<div class="att"><span><b>${esc(m.apodo || m.nombre)}</b><small>${esc(m.rol || '')}</small></span>
        <span class="att-r">${st ? `<span class="chip ${st.chip}">${st.icon} ${st.label}</span>` : '<span class="chip">Sin responder</span>'}
        ${x && x.detalle ? `<small>${esc(x.detalle)}</small>` : ''}</span></div>`;
    }).join('');
    return `
      ${!pasado && S.perfil.nombre ? `<div class="section-label"><span>¿Vienes, ${esc(apodoDe(S.perfil.nombre))}?</span></div>
      <div class="rsvp">${Object.entries(ESTADOS).map(([k, v]) => `<button class="${mia && mia.respuesta === k ? 'on ' + v.chip : ''}" data-rsvp="${k}">${v.icon} ${v.label}</button>`).join('')}</div>
      <input id="rsvp-nota" class="inp" style="margin-top:8px" placeholder="Comentario opcional (p. ej. llego a las 19:00)" value="${esc(mia ? mia.detalle : '')}">` : ''}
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
        <div class="eq-head"><b>${esc(m.apodo || m.nombre)}</b><small>${esc(m.rol || '')}</small></div>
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

  /* ---------------- Edición del calendario ---------------- */
  const puedeEditar = () => !!(CFG.urls && CFG.urls.editar);
  const editor = () => puedeEditar() && !!S.pin;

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

  // Aplica el cambio en la copia local para verlo al momento
  function aplicarLocal(accion, ev, orig) {
    const raw = { ...(S.raw || DEF) };
    let evs = [...(raw.eventos || [])];
    const idx = orig ? evs.findIndex(r => parseFecha(r.fecha) === orig.fecha && parseHora(r.inicio || r.hora || r.hora_inicio) === (orig.inicio || '')) : -1;
    if (accion === 'crear') evs.push(filaRaw(ev));
    else if (accion === 'editar' && idx >= 0) evs[idx] = filaRaw(ev);
    else if (accion === 'borrar' && idx >= 0) evs.splice(idx, 1);
    raw.eventos = evs;
    S.raw = raw; S.data = normalizar(raw);
    store.set('cache', { raw, t: Date.now() });
    store.set('bloqueoEventos', Date.now() + 6 * 60000);
  }

  async function guardarEvento(accion, ev, orig) {
    if (S.guardando) return;
    S.guardando = true; renderPanel();
    try {
      await llamarScript({ accion, evento: ev, original: orig });
      aplicarLocal(accion, ev, orig);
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
      toast('No se pudo guardar: ' + err.message);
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
    const base = e || { fecha: det.fecha || isoDay(new Date()), inicio: '18:00', fin: '20:00', tipoLabel: 'Ensayo', lugar: (S.data.eventos.filter(x => x.tipo !== 'concierto').slice(-1)[0] || {}).lugar || '', canciones: [], notas: '' };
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
        <div id="f-canciones" class="checks">${S.data.canciones.map(c => `<label class="chk"><input type="checkbox" value="${esc(c.titulo)}" ${sel.has(c.id) ? 'checked' : ''}><span>${c.orden}. ${esc(c.titulo)}</span></label>`).join('')}</div>
        <label>Notas<textarea id="f-notas" rows="3" placeholder="Traed afinadores…">${esc(base.notas)}</textarea></label>
        <button class="btn" data-act="guardar-ev">${S.guardando ? 'Guardando…' : 'Guardar'}</button>
      </form>
    </div>`;
  }

  /* ---------------- Avisos (notificaciones locales) ---------------- */
  function hashId(s) { let h = 0; for (const ch of s) h = (h * 31 + ch.charCodeAt(0)) | 0; return Math.abs(h) % 2000000000 + 1; }

  async function programarAvisos(pedirPermiso) {
    const LN = plugin('LocalNotifications');
    if (!LN) return;
    try {
      const pend = await LN.getPending();
      if (pend && pend.notifications && pend.notifications.length) {
        await LN.cancel({ notifications: pend.notifications.map(n => ({ id: n.id })) });
      }
      if (!S.perfil.avisos) return;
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
        const que = ev.tipo === 'concierto' ? 'Concierto' : cap1(ev.tipoLabel.toLowerCase());
        const donde = ev.lugar ? ` en ${ev.lugar}` : '';
        if (vispera > ahora) {
          lista.push({ id: hashId(ev.id + 'v'), title: `Mañana: ${que}`, body: `${ev.inicio ? 'A las ' + ev.inicio : 'Mañana'}${donde}. ¡Repasa tus canciones!`, schedule: { at: vispera, allowWhileIdle: true } });
        }
        if (ev.inicio) {
          const antes = new Date(inicio.getTime() - 2 * 3600000);
          if (antes > ahora) lista.push({ id: hashId(ev.id + 'h'), title: `${que} en 2 horas`, body: `A las ${ev.inicio}${donde}.`, schedule: { at: antes, allowWhileIdle: true } });
        }
      }
      if (lista.length) await LN.schedule({ notifications: lista.slice(0, 60) });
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
    tema: store.get('tema', 'auto'),          // 'claro' | 'noche' | 'auto'
    velo: store.get('velo', 0.75),            // cuánto se tapa el fondo (0 = foto entera, 1 = nada)
    hayFondo: !!store.get('fondo', null),
    pin: store.get('pin', ''),                // PIN de edición (solo en el móvil de quien edita)
    raw: null, guardando: false, confirmarBorrar: false,
    origen: 'ejemplo', actualizado: null, cargando: false
  };
  const guardarPerfil = () => store.set('perfil', S.perfil);
  const apodoDe = (n) => { const mb = (CFG.miembros || []).find(x => x.nombre === n); return (mb && mb.apodo) || n; };

  const cancion = (id) => S.data.canciones.find(c => c.id === id);
  const evento = (id) => S.data.eventos.find(e => e.id === id);
  const futuros = () => { const hoy = isoDay(new Date()); return S.data.eventos.filter(e => e.fecha >= hoy); };
  const recursosDe = (id, inst) => S.data.recursos.filter(r => r.cancion === id && (inst ? r.instrumento === inst : true));

  /* ---------------- Vistas ---------------- */
  function vistaSetlist() {
    const prox = futuros()[0];
    const inst = S.perfil.inst;
    const sync = S.origen === 'ejemplo' ? 'Datos de ejemplo'
      : S.actualizado ? `Actualizado ${new Date(S.actualizado).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })}` : '';
    let html = `
      <header class="top">
        <h1 style="margin:0"><img class="logo" src="img/logo.png" alt="Resakon"></h1>
        <div class="sync"><span>${esc(sync)}</span>
          <button class="icon-btn ${S.cargando ? 'spin' : ''}" data-act="refresh" aria-label="Actualizar">${svg('refresh')}</button>
        </div>
      </header>`;

    if (prox) {
      const d = toDate(prox.fecha, prox.inicio);
      const gig = prox.tipo === 'concierto';
      html += `
        <button class="next ${gig ? 'gig' : ''}" data-ev="${esc(prox.id)}">
          <span class="count">${esc(cuentaAtras(prox))}</span>
          <div class="kicker">Próximo ${gig ? 'concierto' : esc(prox.tipoLabel.toLowerCase())}</div>
          <div class="when">${esc(cap1(fmt(d, { weekday: 'long', day: 'numeric', month: 'long' })))}</div>
          <div class="meta">${prox.inicio ? esc(prox.inicio) + (prox.fin ? '–' + esc(prox.fin) : '') : ''}${prox.lugar ? ' · ' + esc(prox.lugar) : ''}${prox.canciones.length ? ` · ${prox.canciones.length} canciones` : ''}${respuestasOK() ? ` · ✓ ${resumenAsis(prox).van}/${resumenAsis(prox).total} van` : ''}</div>
        </button>`;
    } else {
      html += `<div class="next"><div class="kicker">Calendario</div><div class="when">Sin ensayos a la vista</div><div class="meta">Cuando Samuel añada uno aparecerá aquí.</div></div>`;
    }

    html += `<div class="section-label"><span>Setlist · ${S.data.canciones.length} canciones</span>${inst ? `<small>Tu instrumento: ${esc(INSTR_BY_ID[inst]?.label || '')}</small>` : ''}</div>`;
    if (!S.data.canciones.length) return html + `<p class="empty-state">Todavía no hay canciones.</p>`;

    html += '<ul class="songs">' + S.data.canciones.map(c => {
      const mios = inst ? recursosDe(c.id, inst).length : 0;
      const chips = [
        c.estado ? `<span class="chip hot">${esc(c.estado)}</span>` : '',
        c.tono ? `<span class="chip">${esc(c.tono)}</span>` : '',
        c.bpm ? `<span class="chip">${esc(c.bpm)} bpm</span>` : '',
        mios ? `<span class="chip mine">${mios} de ${esc(INSTR_BY_ID[inst].label.toLowerCase())}</span>` : ''
      ].join('');
      return `<li><button class="song" data-song="${esc(c.id)}">
        <span class="num">${c.orden}</span>
        <span><div class="t">${esc(c.titulo)}</div><div class="a">${esc(c.artista)}</div>${chips ? `<div class="chips" style="margin-top:6px">${chips}</div>` : ''}</span>
        <span class="chev">${svg('right').replace('<svg', '<svg width="18" height="18" style="fill:none;stroke:currentColor;stroke-width:2"')}</span>
      </button></li>`;
    }).join('') + '</ul>';
    return html;
  }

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
      cells += `<button class="${cls}" data-day="${k}">${d.getDate()}${dots}</button>`;
      if (i >= 34 && d.getMonth() !== mo && (i + 1) % 7 === 0) break;
    }

    const lista = S.diaSel ? (porDia[S.diaSel] || []) : futuros();
    const titulo = S.diaSel ? cap1(fmt(toDate(S.diaSel), { weekday: 'long', day: 'numeric', month: 'long' })) : 'Próximas fechas';

    return `
      <header class="top"><h1 class="h-title">Calendario</h1>${editor() ? '<button class="btn add" data-act="nuevo">+ Nuevo</button>' : ''}</header>
      <div class="cal-head">
        <button class="icon-btn" data-act="mes-1" aria-label="Mes anterior">${svg('left')}</button>
        <div class="m">${esc(fmt(m, { month: 'long', year: 'numeric' }))}</div>
        <button class="icon-btn" data-act="mes+1" aria-label="Mes siguiente">${svg('right')}</button>
      </div>
      <div class="grid">${cells}</div>
      <div class="legend"><span>Ensayo</span><span class="g">Concierto</span></div>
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

  const miembroInner = (mb) => `<b>${esc(mb.apodo || mb.nombre)}</b>${mb.apodo ? `<small>${esc(mb.nombre)}</small>` : ''}<small class="rol">${esc(mb.rol || INSTR_BY_ID[mb.inst]?.label || '')}</small>`;

  function vistaPerfil() {
    const miembros = (CFG.miembros || []).map(mb => `
      <button class="member ${S.perfil.nombre === mb.nombre ? 'on' : ''}" data-member="${esc(mb.nombre)}">
        ${miembroInner(mb)}
      </button>`).join('');
    const origen = { sheets: 'Google Sheets', cache: 'Copia guardada (sin conexión)', ejemplo: 'Datos de ejemplo' }[S.origen];
    return `
      <header class="top"><h1 class="h-title">${S.perfil.nombre ? 'Hola, ' + esc(apodoDe(S.perfil.nombre)) : 'Tu perfil'}</h1></header>
      <div class="section-label"><span>¿Quién eres?</span></div>
      <div class="members">${miembros}</div>
      <div class="section-label"><span>Tu instrumento</span></div>
      <div class="seg">${INSTR.map(i => `<button class="${S.perfil.inst === i.id ? 'on' : ''}" data-inst="${i.id}">${i.label}</button>`).join('')}</div>
      <p class="hint">En cada canción verás primero los tutoriales y pistas de tu instrumento.</p>
      <div class="section-label"><span>Avisos</span></div>
      <div class="row"><div class="rt">Recordatorios de ensayos<small>La víspera a las ${esc(CFG.horaAvisoVispera || '20:00')} y 2 horas antes</small></div>
        <button class="switch ${S.perfil.avisos ? 'on' : ''}" data-act="avisos" aria-label="Recordatorios"></button></div>
      ${isNative ? '' : '<p class="hint">Los recordatorios solo funcionan en la app instalada (APK).</p>'}
      <div class="section-label"><span>Apariencia</span></div>
      <div class="seg">
        ${[['claro', 'Modo claro'], ['noche', 'Modo noche'], ['auto', 'Automático']].map(([k, l]) => `<button class="${S.tema === k ? 'on' : ''}" data-tema="${k}">${l}</button>`).join('')}
      </div>
      <p class="hint">«Automático» sigue el modo claro u oscuro de tu móvil.</p>
      <div class="section-label"><span>Fondo de pantalla</span></div>
      ${S.hayFondo ? `
        <div class="fondo-prev" style="background-image:url('${store.get('fondo', '')}');--velo:${S.velo}"><span>Tu fondo</span></div>
        <div class="row" style="display:block"><div class="rt">Cuánto se ve la foto<small>Más a la izquierda = más foto; más a la derecha = más legible</small></div>
          <input class="slider" type="range" min="0.35" max="0.92" step="0.01" value="${1.27 - S.velo}" data-act="velo-range" aria-label="Visibilidad del fondo"></div>
        <div class="btns2"><button class="btn sec" data-act="fondo">Cambiar foto</button><button class="btn sec" data-act="quitar-fondo">Quitar fondo</button></div>`
      : `<button class="btn sec" data-act="fondo">Elegir una foto de la galería</button>
         <p class="hint">Por ejemplo, una foto de la banda o del local. Solo se guarda en tu móvil.</p>`}

      ${puedeEditar() ? `<div class="section-label"><span>Editar calendario</span></div>
        ${S.pin ? `<div class="row"><div class="rt">Edición activada<small>Puedes crear, cambiar y borrar ensayos desde el calendario</small></div><button class="btn sec" style="width:auto;padding:10px 14px" data-act="pin-quitar">Desactivar</button></div>`
        : `<div class="row" style="display:block"><div class="rt">Solo para quien organiza<small>Escribe el PIN para poder editar el calendario desde este móvil</small></div>
           <div class="two" style="margin-top:10px"><input id="pin-input" class="inp" type="password" inputmode="numeric" autocomplete="off" placeholder="PIN"><button class="btn" data-act="pin-activar">Activar</button></div></div>`}` : ''}
      <div class="section-label"><span>Datos</span></div>
      <div class="row"><div class="rt">Origen<small>${esc(origen)}${S.actualizado ? ' · ' + esc(new Date(S.actualizado).toLocaleString('es-ES', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })) : ''}</small></div></div>
      <button class="btn" data-act="refresh">${S.cargando ? 'Actualizando…' : 'Actualizar canciones y ensayos'}</button>
      <p class="hint">Las canciones, los enlaces y las fechas los gestiona Samuel desde la hoja de Google de la banda. Los cambios llegan solos al abrir la app.</p>`;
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
    const inst = S.instDetalle || S.perfil.inst || 'bajo';
    const I = INSTR_BY_ID[inst];
    const propios = recursosDe(c.id, inst);
    const generales = recursosDe(c.id, 'todos');
    const q = `${c.titulo} ${c.artista}`.trim();

    const grupo = (tipo, lista, fallback) => {
      if (!lista.length && !fallback) return '';
      return `<div class="res-group"><h3>${esc(TIPOS[tipo].label)}</h3>
        ${lista.map(r => linkBtn(r.url, r.titulo || TIPOS[tipo].label.split(' (')[0], dominio(r.url), TIPOS[tipo].icon)).join('')}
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
        <div class="num">Canción ${c.orden} del setlist</div>
        <h1>${esc(c.titulo)}</h1>
        <div class="a">${esc(c.artista)}</div>
        ${chips ? `<div class="chips">${chips}</div>` : ''}
      </div>
      ${proxEns ? `<button class="fact" data-ev="${esc(proxEns.id)}">${svg('clock')}<span class="ft">Se ensaya ${esc(cuentaAtras(proxEns).toLowerCase())}<small>${esc(cap1(fmt(toDate(proxEns.fecha), { weekday: 'long', day: 'numeric', month: 'long' })))}${proxEns.inicio ? ' · ' + esc(proxEns.inicio) : ''}</small></span></button>` : ''}

      <div class="section-label"><span>Cómo la tocamos</span></div>
      <div class="notes ${c.explicacion ? '' : 'empty'}">${c.explicacion ? esc(c.explicacion) : 'Samuel todavía no ha escrito la explicación de esta canción.'}</div>

      <div class="section-label"><span>Material por instrumento</span></div>
      <div class="seg">${INSTR.map(i => `<button class="${i.id === inst ? 'on' : ''}" data-dinst="${i.id}">${i.label}${i.id === S.perfil.inst ? ' ★' : ''}</button>`).join('')}</div>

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
    </div>`;
  }

  /* ---------- Detalle de evento ---------- */
  function detalleEvento(e) {
    const d = toDate(e.fecha, e.inicio);
    const gig = e.tipo === 'concierto';
    const lista = e.cancionesTexto.map(t => {
      const c = S.data.canciones.find(x => x.id === slug(t)) || S.data.canciones.find(x => String(x.orden) === t) || S.data.canciones.find(x => x.id.startsWith(slug(t)));
      return c ? `<li><button class="song" data-song="${esc(c.id)}"><span class="num">${c.orden}</span><span><div class="t">${esc(c.titulo)}</div><div class="a">${esc(c.artista)}</div></span><span class="chev">›</span></button></li>`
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
      ${editor() ? `<div class="btns2" style="margin-top:12px"><button class="btn sec" data-act="editar-ev">Editar</button><button class="btn sec danger" data-act="borrar-ev">${S.guardando ? 'Borrando…' : S.confirmarBorrar ? '¿Seguro? Toca otra vez' : 'Borrar'}</button></div>` : ''}
      ${e.notas ? `<div class="section-label"><span>Notas</span></div><div class="notes">${esc(e.notas)}</div>` : ''}
      ${bloqueAsistencia(e)}
      <div class="section-label"><span>${gig ? 'Setlist' : 'Canciones a preparar'}</span><small>${e.cancionesTexto.length || ''}</small></div>
      ${lista ? `<ul class="songs">${lista}</ul>` : '<p class="empty-state">Sin canciones asignadas: repasad todo el setlist.</p>'}
    </div>`;
  }

  /* ---------------- Tema y fondo ---------------- */
  const mqOscuro = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;
  function aplicarTema() {
    const oscuro = S.tema === 'noche' || (S.tema === 'auto' && mqOscuro && mqOscuro.matches);
    document.documentElement.dataset.theme = oscuro ? 'dark' : 'light';
    const m = document.getElementById('meta-theme'); if (m) m.content = oscuro ? '#070a1a' : '#ffffff';
    const SB = plugin('StatusBar');
    if (SB) { try { SB.setStyle({ style: oscuro ? 'DARK' : 'LIGHT' }); SB.setBackgroundColor && SB.setBackgroundColor({ color: oscuro ? '#070a1a' : '#ffffff' }); } catch { /* opcional */ } }
  }
  if (mqOscuro) {
    const f = () => { if (S.tema === 'auto') aplicarTema(); };
    mqOscuro.addEventListener ? mqOscuro.addEventListener('change', f) : mqOscuro.addListener(f);
  }

  function aplicarFondo() {
    const url = store.get('fondo', null);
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

  document.getElementById('pick-fondo').addEventListener('change', async (e) => {
    const file = e.target.files && e.target.files[0];
    e.target.value = '';
    if (!file) return;
    try {
      const data = await leerFoto(file);
      store.set('fondo', data);
      if (store.get('fondo', null) !== data) { toast('La foto es demasiado grande, prueba con otra'); return; }
      aplicarFondo(); render(); toast('Fondo cambiado');
    } catch { toast('No se pudo abrir la foto'); }
  });

  document.addEventListener('input', (e) => {
    if (e.target.dataset.act !== 'velo-range') return;
    S.velo = Math.round((1.27 - parseFloat(e.target.value)) * 100) / 100;
    store.set('velo', S.velo);
    document.documentElement.style.setProperty('--velo', S.velo);
    const p = document.querySelector('.fondo-prev'); if (p) p.style.setProperty('--velo', S.velo);
  });

  /* ---------------- Render ---------------- */
  function render() {
    const main = $('#main');
    if (!S.perfil.nombre && !S.perfil.inst) {
      main.innerHTML = vistaBienvenida();
      document.querySelector('.tabs').style.display = 'none';
      return;
    }
    document.querySelector('.tabs').style.display = '';
    main.innerHTML = S.view === 'calendario' ? vistaCalendario() : S.view === 'perfil' ? vistaPerfil() : S.view === 'equipo' ? vistaEquipo() : vistaSetlist();
    document.querySelectorAll('.tab').forEach(t => t.classList.toggle('on', t.dataset.view === S.view));
    renderPanel();
  }

  function renderPanel() {
    const p = $('#panel');
    const det = S.detalle;
    let html = '';
    if (det && det.tipo === 'cancion') { const c = cancion(det.id); if (c) html = detalleCancion(c); }
    if (det && det.tipo === 'evento') { const e = evento(det.id); if (e) html = detalleEvento(e); }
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
    renderPanel();
  }
  function cerrarDetalle() {
    S.pila = S.pila || []; S.confirmarBorrar = false;
    S.detalle = S.pila.pop() || null;
    renderPanel();
  }

  /* ---------------- Eventos de interfaz ---------------- */
  document.addEventListener('click', (ev) => {
    const el = ev.target.closest('button, [data-url]');
    if (!el) return;
    const d = el.dataset;

    if (d.view) { S.view = d.view; store.set('view', S.view); S.detalle = null; S.pila = []; render(); window.scrollTo(0, 0); return; }
    if (d.url) { abrir(d.url); return; }
    if (d.song) { abrirDetalle('cancion', d.song); return; }
    if (d.ev) { abrirDetalle('evento', d.ev); return; }
    if (d.rsvp) {
      const e = S.detalle && evento(S.detalle.id);
      if (!e || S.guardando) return;
      const nota = (document.getElementById('rsvp-nota')?.value || '').trim();
      S.guardando = true;
      enviarRespuesta({ tipo: 'asistencia', ensayo: claveEv(e), respuesta: d.rsvp, detalle: nota })
        .then(() => toast(d.rsvp === 'no' ? 'Apuntado: no puedes ir' : d.rsvp === 'tarde' ? 'Apuntado: llegas tarde' : '¡Apuntado! Vas al ensayo'))
        .catch(err => toast('No se pudo enviar: ' + err.message))
        .finally(() => { S.guardando = false; render(); });
      return;
    }
    if (d.day) { S.diaSel = S.diaSel === d.day ? null : d.day; render(); return; }
    if (d.dinst) { S.instDetalle = d.dinst; renderPanel(); return; }
    if (d.inst) { S.perfil.inst = d.inst; guardarPerfil(); render(); return; }
    if (d.tema) { S.tema = d.tema; store.set('tema', S.tema); aplicarTema(); render(); return; }
    if (d.member) {
      const mb = (CFG.miembros || []).find(x => x.nombre === d.member);
      const primera = !S.perfil.nombre && !S.perfil.inst;
      S.perfil.nombre = mb.nombre; S.perfil.inst = mb.inst; guardarPerfil();
      const saludo = mb.apodo || mb.nombre;
      if (primera) { S.view = 'setlist'; programarAvisos(true); }
      render(); toast(`Hola, ${saludo}`);
      return;
    }
    switch (d.act) {
      case 'refresh': if (!S.cargando) cargar(true); break;
      case 'close': cerrarDetalle(); break;
      case 'mes-1': S.mes = new Date(S.mes.getFullYear(), S.mes.getMonth() - 1, 1); S.diaSel = null; render(); break;
      case 'mes+1': S.mes = new Date(S.mes.getFullYear(), S.mes.getMonth() + 1, 1); S.diaSel = null; render(); break;
      case 'clear-day': S.diaSel = null; render(); break;
      case 'fondo': document.getElementById('pick-fondo').click(); break;
      case 'editar-equipo': abrirDetalle('equipo', 'mio'); break;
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
      case 'nuevo': S.confirmarBorrar = false; abrirDetalle('form', { fecha: S.diaSel }); break;
      case 'editar-ev': S.confirmarBorrar = false; if (S.detalle) abrirDetalle('form', { id: S.detalle.id }); break;
      case 'borrar-ev': {
        if (!S.confirmarBorrar) { S.confirmarBorrar = true; renderPanel(); break; }
        const e = S.detalle && evento(S.detalle.id);
        if (e) guardarEvento('borrar', { fecha: e.fecha, inicio: e.inicio }, { fecha: e.fecha, inicio: e.inicio });
        break;
      }
      case 'guardar-ev': {
        const ev = leerFormulario();
        if (!/^\d{4}-\d{2}-\d{2}$/.test(ev.fecha)) { toast('Pon una fecha'); break; }
        const det = S.detalle; const e = det && det.id ? evento(det.id) : null;
        guardarEvento(e ? 'editar' : 'crear', ev, e ? { fecha: e.fecha, inicio: e.inicio } : null);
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
      case 'pin-quitar': S.pin = ''; try { localStorage.removeItem('resakon:pin'); } catch { /* nada */ } render(); toast('Edición desactivada'); break;
      case 'quitar-fondo':
        try { localStorage.removeItem('resakon:fondo'); } catch { /* nada */ }
        aplicarFondo(); render(); toast('Fondo quitado'); break;
      case 'avisos':
        S.perfil.avisos = !S.perfil.avisos; guardarPerfil(); render();
        programarAvisos(true);
        toast(S.perfil.avisos ? 'Recordatorios activados' : 'Recordatorios desactivados');
        break;
    }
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
    App.addListener('appStateChange', ({ isActive }) => { if (isActive && urlsOK()) cargar(false); });
  }
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && S.detalle) cerrarDetalle(); });

  /* ---------------- Arranque ---------------- */
  aplicarTema();
  aplicarFondo();
  const cache = store.get('cache', null);
  if (urlsOK() && cache) { S.raw = cache.raw; S.data = normalizar(cache.raw); S.actualizado = cache.t; S.origen = 'cache'; }
  else { S.raw = DEF; S.data = normalizar(DEF); }
  procesarRespuestas();
  render();
  cargar(false);

  // Ganchos para pruebas
  window.__resakon = { S, parseCSV, normalizar, parseFecha };
})();
