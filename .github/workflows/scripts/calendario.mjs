/* Resakon · genera calendario.ics para suscribirse desde Google Calendar o el iPhone.
   Lo ejecuta GitHub cada hora (Publicar web). Usa las MISMAS funciones que la app, sacadas
   de app.js, para leer los ensayos de la hoja y los cambios firmados por Samuel.
   Uso: node calendario.mjs <carpeta www>      (CAL_MOCK=<carpeta con <gid>.csv> para probar sin red) */
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const WWW = process.argv[2] || 'www';
const appJs = fs.readFileSync(path.join(WWW, 'app.js'), 'utf8');
const ctx = { window: {} };
vm.runInNewContext(fs.readFileSync(path.join(WWW, 'config.js'), 'utf8'), ctx);
const CFG = ctx.window.RESAKON_CONFIG || {};

function trozo(desde, hasta) {
  const i = appJs.indexOf(desde); if (i < 0) throw new Error('No encuentro en app.js: ' + desde);
  const j = appJs.indexOf(hasta, i + desde.length); if (j < 0) throw new Error('No encuentro en app.js: ' + hasta);
  return appJs.slice(i, j);
}
const sha = (() => { const i = appJs.indexOf('  const sha256 = (() => {'); const j = appJs.indexOf('\n  })();', i); return appJs.slice(i, j + 8); })();
const codigo = `
  const norm = (s) => String(s ?? '').normalize('NFD').replace(/[\\u0300-\\u036f]/g, '').toLowerCase().trim();
  const pad = (n) => String(n).padStart(2, '0');
  const ADMIN = () => CFG.admin || 'Samuel';
  const claveFila = (r) => \`\${r.t}|\${r.nombre}|\${r.tipo}\`;
  const leerJSON = (s) => { try { return JSON.parse(s); } catch { return null; } };
  ${trozo('  function parseCSV(text) {', '  /* ---------------- Fechas ---------------- */')}
  ${trozo('  const MESES_ES =', '  const toDate =')}
  ${trozo('  function parseMarca(s) {', '  function procesarRespuestas() {')}
  ${sha}
  ${trozo('  function procesarSeguridad(todas) {', '  // Lista de miembros = los de config.js')}
  ${trozo('  function tipoHoja(k) {', '  async function cargar(')}
  return { norm, pad, parseCSV, parseFecha, parseHora, parseMarca, procesarSeguridad, tipoHoja };`;
const F = new Function('CFG', codigo)(CFG);
const { norm, pad } = F;

async function bajar(url) {
  if (process.env.CAL_MOCK) {
    const gid = new URL(url).searchParams.get('gid'); const f = path.join(process.env.CAL_MOCK, gid + '.csv');
    return fs.existsSync(f) ? F.parseCSV(fs.readFileSync(f, 'utf8')) : null;
  }
  for (let n = 0; n < 3; n++) {
    try { const r = await fetch(url + (url.includes('?') ? '&' : '?') + '_t=' + Date.now()); if (r.ok) return F.parseCSV(await r.text()); } catch { /* reintenta */ }
    await new Promise(r => setTimeout(r, 1500));
  }
  return null;
}

const hojas = (CFG.hojas || []).filter(Boolean);
if (!hojas.length) throw new Error('config.js no tiene «hojas»');
let eventos = null, respuestas = null, canciones = null;
for (const u of hojas) {
  const filas = await bajar(u); if (!filas) continue;
  const tipo = F.tipoHoja(filas.cols || Object.keys(filas[0] || {}));
  // Igual que la app: si hay varias pestañas del mismo tipo, manda la última de la lista
  if (tipo === 'eventos') eventos = filas;
  if (tipo === 'respuestas') respuestas = filas;
  if (tipo === 'canciones') canciones = filas;
}
if (!eventos && !respuestas) throw new Error('No se pudo leer ninguna pestaña de la hoja');

// Ensayos de la hoja + lo que Samuel ha creado, cambiado o borrado desde la app (con firma válida)
const mapa = new Map();
(eventos || []).forEach(r => { const f = F.parseFecha(r.fecha); if (!f) return; const id = `h:${f} ${F.parseHora(r.inicio || r.hora || r.hora_inicio) || ''}`.trim(); mapa.set(id, { ...r, _id: id }); });
if (respuestas) {
  const filas = respuestas.map(r => ({ t: F.parseMarca(r.marca_temporal || r.timestamp || r.marca_de_tiempo), nombre: String(r.nombre || '').trim(), tipo: norm(r.tipo), ensayo: String(r.ensayo || '').trim(), respuesta: norm(r.respuesta), detalle: String(r.detalle || '') })).sort((a, b) => a.t - b.t);
  const seg = F.procesarSeguridad(filas);
  seg.evOps.forEach(o => { if (o.op === 'del') { mapa.delete(o.id); return; } mapa.set(o.id, { ...(mapa.get(o.id) || {}), ...o.ev, _id: o.id }); });
}
const titulos = new Map((canciones || []).map(c => [norm(c.titulo || c.cancion || ''), String(c.titulo || c.cancion || '').trim()]));
const hoy = new Date(); const desde = new Date(hoy.getTime() - 90 * 86400000).toISOString().slice(0, 10);
const evs = [...mapa.values()].map(e => {
  const fecha = F.parseFecha(e.fecha); if (!fecha) return null;
  const conc = norm(e.tipo).startsWith('concier') || norm(e.tipo) === 'bolo';
  return { id: e._id, fecha, inicio: F.parseHora(e.inicio || e.hora || e.hora_inicio), fin: F.parseHora(e.fin || e.hora_fin), conc,
    tipo: String(e.tipo || 'Ensayo').trim() || 'Ensayo', lugar: String(e.lugar || '').trim(), notas: String(e.notas || '').trim(),
    canciones: String(e.canciones || '').split(/[;\n]/).map(s => s.trim()).filter(Boolean).map(s => titulos.get(norm(s)) || s) };
}).filter(e => e && e.fecha >= desde).sort((a, b) => (a.fecha + a.inicio).localeCompare(b.fecha + b.inicio));

// ---- ICS ----
const escTxt = (s) => String(s).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
function plegar(l) {                       // líneas de máximo 75 bytes, como pide el formato
  const b = Buffer.from(l, 'utf8'); if (b.length <= 75) return l;
  const out = []; let i = 0, primero = true;
  while (i < b.length) { let n = primero ? 75 : 74; while (n > 0 && i + n < b.length && (b[i + n] & 0xc0) === 0x80) n--; out.push((primero ? '' : ' ') + b.slice(i, i + n).toString('utf8')); i += n; primero = false; }
  return out.join('\r\n');
}
const fd = (iso, h) => iso.replace(/-/g, '') + (h ? 'T' + h.replace(':', '') + '00' : '');
const sumaHoras = (iso, h, horas) => { const [y, mo, d] = iso.split('-').map(Number); const [hh, mm] = h.split(':').map(Number); const t = new Date(Date.UTC(y, mo - 1, d, hh + horas, mm)); return [t.toISOString().slice(0, 10), `${pad(t.getUTCHours())}:${pad(t.getUTCMinutes())}`]; };
const diaSig = (iso) => { const [y, mo, d] = iso.split('-').map(Number); return new Date(Date.UTC(y, mo - 1, d + 1)).toISOString().slice(0, 10); };
const ahora = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z');
const uid = (id) => id.replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '') + '@resakon';
const web = CFG.web || `https://${(CFG.repo || 'secr-ubw/Resakon').split('/')[0]}.github.io/${(CFG.repo || 'secr-ubw/Resakon').split('/')[1]}/`;

const L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Resakon//Calendario de la banda//ES', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH',
  'X-WR-CALNAME:Resakon', 'X-WR-CALDESC:Ensayos y conciertos de Resakon', 'X-WR-TIMEZONE:Europe/Madrid',
  'REFRESH-INTERVAL;VALUE=DURATION:PT1H', 'X-PUBLISHED-TTL:PT1H',
  'BEGIN:VTIMEZONE', 'TZID:Europe/Madrid',
  'BEGIN:DAYLIGHT', 'TZOFFSETFROM:+0100', 'TZOFFSETTO:+0200', 'TZNAME:CEST', 'DTSTART:19700329T020000', 'RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=-1SU', 'END:DAYLIGHT',
  'BEGIN:STANDARD', 'TZOFFSETFROM:+0200', 'TZOFFSETTO:+0100', 'TZNAME:CET', 'DTSTART:19701025T030000', 'RRULE:FREQ=YEARLY;BYMONTH=10;BYDAY=-1SU', 'END:STANDARD',
  'END:VTIMEZONE'];
for (const e of evs) {
  const titulo = e.conc ? `🎤 Concierto${e.lugar ? ': ' + e.lugar : ''} · Resakon` : `🎸 ${e.tipo} · Resakon`;
  const desc = [e.canciones.length ? 'Canciones: ' + e.canciones.join(', ') : '', e.notas, 'Confirma si vas en la app: ' + web].filter(Boolean).join('\n\n');
  L.push('BEGIN:VEVENT', 'UID:' + uid(e.id), 'DTSTAMP:' + ahora);
  if (e.inicio) {
    const [ff, hf] = e.fin && e.fin > e.inicio ? [e.fecha, e.fin] : sumaHoras(e.fecha, e.inicio, e.conc ? 3 : 2);
    L.push('DTSTART;TZID=Europe/Madrid:' + fd(e.fecha, e.inicio), 'DTEND;TZID=Europe/Madrid:' + fd(ff, hf));
  } else L.push('DTSTART;VALUE=DATE:' + fd(e.fecha), 'DTEND;VALUE=DATE:' + fd(diaSig(e.fecha)));
  L.push('SUMMARY:' + escTxt(titulo));
  if (e.lugar) L.push('LOCATION:' + escTxt(e.lugar));
  L.push('DESCRIPTION:' + escTxt(desc), 'URL:' + web, 'STATUS:CONFIRMED', 'TRANSP:OPAQUE');
  if (e.inicio) L.push('BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:' + escTxt(titulo), 'TRIGGER:-PT2H', 'END:VALARM');
  L.push('END:VEVENT');
}
L.push('END:VCALENDAR');
fs.writeFileSync(path.join(WWW, 'calendario.ics'), L.map(plegar).join('\r\n') + '\r\n');
console.log(`calendario.ics: ${evs.length} ensayos y conciertos (desde ${desde})`);
