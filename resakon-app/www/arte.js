/* Resakon · arte: iconos, ilustraciones, medallas y celebraciones.
   Estilo moderno y limpio, en azul eléctrico y blanco. Se adapta al modo noche. */
(function () {
  'use strict';

  /* ---------- Iconos de línea (24×24) ---------- */
  const ICO = {
    equipo: '<path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12"/><circle cx="16" cy="6" r="2"/><circle cx="10" cy="12" r="2"/><circle cx="18" cy="18" r="2"/>',
    progreso: '<circle cx="12" cy="12" r="9"/><path d="M8 12.5l2.7 2.7L16.5 9"/>',
    votos: '<path d="M4 13h16v7H4z"/><path d="M8 13V5h8v8"/><path d="M10 9l1.5 1.5L14 8"/>',
    caja: '<ellipse cx="9" cy="7" rx="6" ry="2.5"/><path d="M3 7v4c0 1.4 2.7 2.5 6 2.5s6-1.1 6-2.5V7"/><path d="M15 11.3c3.3 0 6 1.1 6 2.5s-2.7 2.5-6 2.5-6-1.1-6-2.5"/><path d="M9 14v3.5c0 1.4 2.7 2.5 6 2.5s6-1.1 6-2.5V14"/>',
    fechas: '<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4M9 15l2 2 4-4"/>',
    salas: '<path d="M3 21V9l9-5 9 5v12"/><path d="M9 21v-6h6v6M3 21h18"/>',
    practica: '<path d="M12 21c-4 0-6.5-2.6-6.5-6 0-3.4 2.6-5.4 3.6-8.5 1.8 1.4 2.6 3.2 2.6 4.8 1.2-.5 2-1.8 2.2-3.1 2.4 1.9 4.6 4.3 4.6 7 0 3.2-2.5 5.8-6.5 5.8z"/>',
    estadisticas: '<path d="M4 20h16"/><rect x="6" y="11" width="3" height="7" rx="1"/><rect x="11" y="6" width="3" height="12" rx="1"/><rect x="16" y="13" width="3" height="5" rx="1"/>',
    ensayadas: '<path d="M17 2l3 3-3 3"/><path d="M4 11V9a4 4 0 0 1 4-4h12"/><path d="M7 22l-3-3 3-3"/><path d="M20 13v2a4 4 0 0 1-4 4H4"/>',
    logros: '<circle cx="12" cy="15" r="6"/><path d="M8.5 10.2L6 3h4l2 5 2-5h4l-2.5 7.2"/>',
    galeria: '<rect x="3" y="4" width="18" height="16" rx="3"/><circle cx="9" cy="10" r="2"/><path d="M21 16l-5-5-9 9"/>',
    drive: '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
    ficha: '<rect x="3" y="5" width="18" height="14" rx="3"/><circle cx="9" cy="11" r="2.2"/><path d="M5.8 16.5c.6-1.6 1.8-2.4 3.2-2.4s2.6.8 3.2 2.4M14.5 10h4M14.5 13.5h3"/>',
    chat: '<path d="M4 5h16v11H9l-5 4z"/><path d="M8 9.5h8M8 12.5h5"/>',
    avisos: '<path d="M3 10v4h3l7 4V6l-7 4z"/><path d="M16 9a3.5 3.5 0 0 1 0 6M18.5 6.5a7 7 0 0 1 0 11"/>',
    afinador: '<path d="M3.5 17a8.5 8.5 0 1 1 17 0"/><path d="M12 17l4-5"/><circle cx="12" cy="17" r="1.4"/><path d="M12 8.5V10M6 11l1 1M18 11l-1 1"/>',
    grabadora: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21M8.5 21h7"/>',
    historial: '<path d="M3.5 12a8.5 8.5 0 1 0 2.5-6"/><path d="M3 4v4h4"/><path d="M12 8v4l3 2"/>',
    maestro: '<path d="M12 3l7 3v5c0 4.5-3 8.3-7 10-4-1.7-7-5.5-7-10V6z"/><path d="M9 12l2 2 4-4"/>',
    cuotas: '<rect x="3" y="6" width="18" height="13" rx="3"/><path d="M3 10h18"/><path d="M7 15h4"/><circle cx="16.5" cy="15" r="1.3"/>',
    prestamos: '<path d="M7 7h11l-3-3M17 17H6l3 3"/>',
    redes: '<rect x="6" y="2.5" width="12" height="19" rx="3"/><path d="M12 15.5s-3.5-2-3.5-4.3a1.8 1.8 0 0 1 3.5-.6 1.8 1.8 0 0 1 3.5.6c0 2.3-3.5 4.3-3.5 4.3z"/>',
    contactos: '<rect x="4" y="3" width="15" height="18" rx="3"/><circle cx="11.5" cy="10" r="2.6"/><path d="M7.5 17c.7-2 2.2-3 4-3s3.3 1 4 3M21 7v3M21 13v3"/>',
    semana: '<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4M7 14h4M7 17h7"/>',
    wrapped: '<rect x="3" y="8" width="18" height="13" rx="2"/><path d="M12 8v13M3 12h18M12 8c-2-4-6-4-6-1.5S10 8 12 8zM12 8c2-4 6-4 6-1.5S14 8 12 8z"/>',
    acordes: '<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M9 3v18M13 3v18M5 8h14M5 13h14"/><circle cx="9" cy="10.5" r="1.4" fill="currentColor"/><circle cx="13" cy="15.5" r="1.4" fill="currentColor"/>',
    hoy: '<rect x="5" y="4" width="14" height="17" rx="2.5"/><path d="M9 4V2.8h6V4"/><path d="M10 10.5v5l4-2.5z"/>',
    pegatinas: '<path d="M5 4h10l4 4v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z"/><path d="M15 4v4h4"/><circle cx="9" cy="11" r="1"/><circle cx="14" cy="11" r="1"/><path d="M8.5 15c1.8 1.4 4.2 1.4 6 0"/>',
    conc: '<rect x="9" y="2.5" width="6" height="11" rx="3"/><path d="M6 11a6 6 0 0 0 12 0"/><path d="M12 17v4M8.5 21h7"/>',
    recs: '<path d="M12 3l2.4 4.9 5.4.8-3.9 3.8.9 5.4L12 15.4 7.2 17.9l.9-5.4-3.9-3.8 5.4-.8z"/><path d="M17 21v-4.5l3-.8V20"/><circle cx="16" cy="21" r="1"/>',
    ideas: '<path d="M9 18h6M10 21h4"/><path d="M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z"/>',
    reto: '<path d="M5 21V4"/><path d="M5 4h11l-2 3.5L16 11H5"/>',
    escuela: '<path d="M2 9l10-5 10 5-10 5z"/><path d="M6 11v5c3 2.5 9 2.5 12 0v-5M22 9v6"/>',
    transporte: '<path d="M7 4v14M3 14l4 4 4-4M17 20V6M13 10l4-4 4 4"/>',
    juegos: '<rect x="2.5" y="7" width="19" height="11" rx="5"/><path d="M7 10.5v4M5 12.5h4"/><circle cx="15.5" cy="11.5" r="1"/><circle cx="18" cy="13.5" r="1"/>',
    pistas: '<path d="M4 6v12M8 9v6M12 4v16M16 8v8M20 11v2"/>',
    metronomo: '<path d="M9 3h6l4 18H5z"/><path d="M12 16l4.5-9M6 17h12"/>',
    // glifos de medallas
    pua: '<path d="M12 20.5c-2.5-2-7-7.3-7-11.5 0-3 3-5 7-5s7 2 7 5c0 4.2-4.5 9.5-7 11.5z"/>',
    reloj: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
    mitad: '<circle cx="12" cy="12" r="8.5"/><path d="M12 3.5a8.5 8.5 0 0 1 0 17z" style="fill:currentColor"/>',
    trofeo: '<path d="M7 4h10v5a5 5 0 0 1-10 0z"/><path d="M7 6H4.5A2.5 2.5 0 0 0 7 10M17 6h2.5A2.5 2.5 0 0 1 17 10M12 14v3M8.5 20h7M9.5 17h5"/>',
    persona: '<circle cx="12" cy="8" r="3.5"/><path d="M5.5 20c.9-3.8 3.4-5.8 6.5-5.8s5.6 2 6.5 5.8"/>',
    entrada: '<path d="M4 7h16v3a2 2 0 0 0 0 4v3H4v-3a2 2 0 0 0 0-4z"/><path d="M14 7v10" stroke-dasharray="1.5 2"/>',
    camara: '<path d="M4 8h3l1.5-2h7L17 8h3v11H4z"/><circle cx="12" cy="13" r="3.2"/>'
  };
  const EMOJI = { pegatinas: '🦝', conc: '🎤', hoy: '📋', recs: '⭐', ideas: '💡', acordes: '🎸', reto: '🏁', escuela: '🎓', transporte: '🔁', chat: '💬', equipo: '🎛️', progreso: '✅', votos: '🗳️', caja: '💰', fechas: '🗓️', salas: '🏟️', practica: '🔥', estadisticas: '📊', ensayadas: '🔁', logros: '🏅', galeria: '🖼️', drive: '📁', ficha: '🪪', avisos: '📢', afinador: '🎚️', grabadora: '🎙️', metronomo: '⏱️', historial: '🕓', maestro: '🛡️', cuotas: '💶', prestamos: '🤝', redes: '📱', contactos: '📇', semana: '📋', wrapped: '🎁', juegos: '🎮', pistas: '🎚️' };
  // sinEmoji: para las muestras del selector, que siempre dibujan el icono de línea
  const ico = (n, sinEmoji) => (!sinEmoji && document.documentElement.dataset.iconos === 'emoji')
    ? `<span class="ico-e" aria-hidden="true">${EMOJI[n] || '🎵'}</span>`
    : `<svg class="ico-l" viewBox="0 0 24 24" aria-hidden="true"><g class="ico-sombra">${ICO[n] || ICO.logros}</g><g class="ico-trazo">${ICO[n] || ICO.logros}</g></svg>`;

  /* ---------- Ilustraciones (160×120) ---------- */
  const BLOB = '<path class="b" d="M84 8c34 2 64 22 62 54s-30 52-66 50S12 92 14 60 46 6 84 8z"/>';
  const BRILLO = (x, y, s = 1) => `<path class="a" transform="translate(${x} ${y}) scale(${s})" d="M0-7l2 5 5 2-5 2-2 5-2-5-5-2 5-2z"/>`;
  const PUNTO = (x, y, r, c = 's') => `<circle class="${c}" cx="${x}" cy="${y}" r="${r}"/>`;
  const NOTA = (x, y, c = 'a') => `<path class="lk" d="M${x + 6} ${y}v-24"/><path class="${c}" d="M${x + 6} ${y - 24}c6 2 10 6 10 12-3-3-6-4-10-4z"/><ellipse class="${c}" cx="${x}" cy="${y}" rx="7" ry="5.5" transform="rotate(-20 ${x} ${y})"/>`;

  const ESC = {
    canciones: `${BLOB}
      <circle class="d" cx="70" cy="62" r="40"/>
      <circle class="g" cx="70" cy="62" r="33"/><circle class="g" cx="70" cy="62" r="26"/><circle class="g" cx="70" cy="62" r="19"/>
      <path class="sh" d="M44 40a36 36 0 0 1 20-14"/>
      <circle class="a" cx="70" cy="62" r="12"/><circle class="c" cx="70" cy="62" r="3"/>
      <path class="lk" d="M122 38l20-6v34M122 38v38M122 46l20-6"/>
      <ellipse class="a" cx="116" cy="77" rx="7" ry="5.5" transform="rotate(-20 116 77)"/>
      <ellipse class="s" cx="136" cy="67" rx="7" ry="5.5" transform="rotate(-20 136 67)"/>
      ${BRILLO(26, 22)}${PUNTO(140, 100, 3)}${PUNTO(18, 84, 2.5, 'a')}`,

    calendario: `${BLOB}
      <rect class="c st" x="36" y="24" width="84" height="80" rx="12"/>
      <path class="a" d="M36 36a12 12 0 0 1 12-12h60a12 12 0 0 1 12 12v8H36z"/>
      <rect class="d" x="54" y="15" width="7" height="17" rx="3.5"/><rect class="d" x="95" y="15" width="7" height="17" rx="3.5"/>
      ${[54, 70, 86].map((y, f) => [46, 64, 82, 100].map((x, c) => (f === 1 && c === 2)
        ? `<rect class="a" x="${x}" y="${y}" width="12" height="10" rx="3"/><path class="lc" d="M${x + 3} ${y + 5}l2.5 2.5 4-5"/>`
        : (f === 2 && c === 3) ? `<rect class="s" x="${x}" y="${y}" width="12" height="10" rx="3"/>`
        : `<rect class="b2" x="${x}" y="${y}" width="12" height="10" rx="3"/>`).join('')).join('')}
      <path class="palo" d="M114 110l30-38M126 112l22-42"/>
      ${BRILLO(140, 22)}${PUNTO(22, 40, 3)}`,

    banda: `${BLOB}
      <rect class="d" x="24" y="44" width="70" height="62" rx="10"/>
      <path class="a" d="M24 54a10 10 0 0 1 10-10h50a10 10 0 0 1 10 10v4H24z"/>
      <circle class="c" cx="36" cy="51" r="2.4"/><circle class="c" cx="45" cy="51" r="2.4"/><circle class="c" cx="54" cy="51" r="2.4"/><circle class="s" cx="84" cy="51" r="2.4"/>
      <circle class="spk" cx="59" cy="84" r="17"/><circle class="g" cx="59" cy="84" r="12"/><circle class="a" cx="59" cy="84" r="6"/>
      <path class="lk" d="M124 106V60M110 106h28M124 66l-16-14"/>
      <rect class="a" x="96" y="26" width="14" height="26" rx="7" transform="rotate(-48 103 39)"/>
      <path class="lc2" d="M98 34l7 7M101 30l7 7" />
      ${NOTA(138, 40, 's')}${BRILLO(20, 28)}${PUNTO(146, 92, 3, 'a')}`,

    perfil: `${BLOB}
      <path class="arco" d="M48 82V68a32 32 0 0 1 64 0v14"/>
      <rect class="a" x="36" y="68" width="22" height="38" rx="10"/><rect class="a" x="102" y="68" width="22" height="38" rx="10"/>
      <rect class="s" x="52" y="74" width="8" height="26" rx="4"/><rect class="s" x="100" y="74" width="8" height="26" rx="4"/>
      <path class="d" transform="rotate(16 132 34)" d="M132 18c8 0 14 4 14 9 0 7-8 15-14 19-6-4-14-12-14-19 0-5 6-9 14-9z"/>
      <path class="sh2" transform="rotate(16 132 34)" d="M126 24c2-1.5 5-2 8-1.5"/>
      ${BRILLO(26, 30)}${PUNTO(80, 18, 3)}${PUNTO(18, 96, 2.5, 'a')}`,

    vacio: `${BLOB}
      <path class="c st" d="M40 60l40 14 40-14v36l-40 14-40-14z"/>
      <path class="a" d="M40 60l40 14v36l-40-14z"/>
      <path class="b2 st" d="M40 60l40-14 40 14-40 14z"/>
      <path class="c st" d="M40 60l-14-12 40-14 14 12z"/><path class="c st" d="M120 60l14-12-40-14-14 12z"/>
      ${NOTA(84, 30, 's')}${BRILLO(116, 18, .8)}${PUNTO(30, 26, 3)}${PUNTO(140, 92, 3, 'a')}`,

    caja: `${BLOB}
      <path class="c st" d="M54 42h52v6c7 4 10 10 10 18v30a12 12 0 0 1-12 12H56a12 12 0 0 1-12-12V66c0-8 3-14 10-18z"/>
      <circle class="a" cx="66" cy="94" r="9"/><circle class="s" cx="86" cy="96" r="9"/><circle class="a" cx="100" cy="88" r="7"/><circle class="s" cx="76" cy="80" r="8"/>
      <path class="sh3" d="M54 70v18"/>
      <rect class="a" x="48" y="30" width="64" height="13" rx="5"/><rect class="d" x="68" y="34" width="24" height="4" rx="2"/>
      <circle class="s" cx="80" cy="14" r="8"/><path class="lc" d="M80 10v8"/>
      <path class="la" d="M62 12l-6-4M98 12l6-4"/>
      ${BRILLO(136, 40)}${PUNTO(24, 56, 3)}`,

    fotos: `${BLOB}
      <g transform="rotate(-10 64 62)"><rect class="c st" x="34" y="26" width="60" height="72" rx="4"/><rect class="b2" x="40" y="32" width="48" height="46" rx="2"/><path class="d op" d="M40 78l14-16 10 10 8-8 16 14z"/></g>
      <g transform="rotate(8 98 62)"><rect class="c st" x="66" y="24" width="62" height="76" rx="4"/><rect class="s" x="72" y="30" width="50" height="50" rx="2"/><path class="a" d="M72 80l16-20 12 12 8-8 14 16z"/><circle class="c" cx="110" cy="42" r="5"/></g>
      ${BRILLO(142, 18)}${PUNTO(22, 30, 3, 'a')}`,

    avisos: `${BLOB}
      <path class="a" d="M46 52l50-24v68L46 72z"/>
      <rect class="d" x="30" y="50" width="18" height="24" rx="5"/>
      <ellipse class="c st" cx="96" cy="62" rx="8" ry="34"/>
      <path class="d" d="M54 72l6 24h11l-4-20z"/>
      <path class="la" d="M116 50c5 4 5 20 0 24M126 40c9 8 9 36 0 44"/>
      ${BRILLO(26, 28)}${PUNTO(140, 100, 3)}`,

    votos: `${BLOB}
      <g transform="rotate(-8 80 38)"><rect class="c st" x="62" y="12" width="36" height="46" rx="4"/><path class="la" d="M71 34l6 6 12-12"/></g>
      <rect class="a" x="36" y="54" width="88" height="54" rx="10"/>
      <rect class="d" x="30" y="48" width="100" height="12" rx="6"/><rect class="c" x="58" y="52" width="44" height="4" rx="2"/>
      <rect class="c op2" x="64" y="74" width="32" height="18" rx="4"/>
      ${BRILLO(138, 26)}${PUNTO(22, 36, 3)}${PUNTO(146, 96, 2.5, 'a')}`,

    salas: `${BLOB}
      <path class="haz" d="M40 18L22 98h40z"/><path class="haz" d="M120 18L98 98h40z"/>
      <rect class="d" x="31" y="8" width="18" height="13" rx="3"/><rect class="d" x="111" y="8" width="18" height="13" rx="3"/>
      <rect class="c st" x="24" y="66" width="22" height="30" rx="4"/><circle class="d" cx="35" cy="84" r="6"/>
      <rect class="c st" x="114" y="66" width="22" height="30" rx="4"/><circle class="d" cx="125" cy="84" r="6"/>
      <path class="lk" d="M80 96V60"/><rect class="a" x="74" y="44" width="12" height="20" rx="6"/>
      <rect class="d" x="14" y="96" width="132" height="14" rx="5"/><rect class="a" x="14" y="94" width="132" height="6" rx="3"/>`,

    practica: `${BLOB}
      <path class="a" d="M64 20h32l16 84H48z"/>
      <path class="c" d="M70 32h20l9 54H61z"/>
      <path class="tk" d="M75 42h10M73 52h14M71 62h18M69 72h22"/>
      <path class="arco2" d="M80 90L106 38"/>
      <rect class="s" x="92" y="54" width="13" height="9" rx="2" transform="rotate(27 98 58)"/>
      <rect class="d" x="42" y="100" width="76" height="10" rx="5"/>
      <path class="la" d="M114 30a40 40 0 0 1 10 16M46 30a40 40 0 0 0-10 16"/>
      ${BRILLO(138, 90, .8)}${PUNTO(24, 84, 3)}`,

    estadisticas: `${BLOB}
      <rect class="c st" x="28" y="22" width="104" height="84" rx="12"/>
      <rect class="b2" x="44" y="66" width="14" height="28" rx="4"/><rect class="a" x="64" y="52" width="14" height="42" rx="4"/>
      <rect class="s" x="84" y="40" width="14" height="54" rx="4"/><rect class="a" x="104" y="58" width="14" height="36" rx="4"/>
      <path class="lk" d="M44 50l20-12 20 4 26-16"/>
      <circle class="c st" cx="64" cy="38" r="3.5"/><circle class="c st" cx="84" cy="42" r="3.5"/><circle class="c st" cx="110" cy="26" r="3.5"/>
      ${BRILLO(144, 18)}${PUNTO(18, 92, 3)}`,

    drive: `${BLOB}
      <path class="d" d="M28 34a8 8 0 0 1 8-8h24l8 8h56a8 8 0 0 1 8 8v56a8 8 0 0 1-8 8H36a8 8 0 0 1-8-8z"/>
      <rect class="c st" x="42" y="30" width="52" height="40" rx="4" transform="rotate(-6 68 50)"/>
      <rect class="s" x="66" y="28" width="52" height="40" rx="4" transform="rotate(5 92 48)"/>
      <path class="a" d="M26 54a8 8 0 0 1 8-8h92a8 8 0 0 1 8 8l-4 44a8 8 0 0 1-8 8H38a8 8 0 0 1-8-8z"/>
      <path class="sh" d="M40 62h30"/>
      ${BRILLO(146, 24)}${PUNTO(20, 30, 3)}`,

    grabadora: `${BLOB}
      <path class="la" d="M118 36c6 6 6 22 0 28M128 28c11 10 11 34 0 44M42 36c-6 6-6 22 0 28M32 28c-11 10-11 34 0 44"/>
      <rect class="d" x="62" y="12" width="36" height="58" rx="18"/>
      <path class="gr" d="M67 28h26M64 38h32M64 48h32M67 58h26"/>
      <path class="arco3" d="M52 54a28 28 0 0 0 56 0"/>
      <path class="lk" d="M80 82v16"/><rect class="a" x="62" y="98" width="36" height="9" rx="4.5"/>
      <circle class="rec" cx="114" cy="16" r="5"/>`,

    afinador: `${BLOB}
      <path class="c st" d="M24 92a56 56 0 0 1 112 0z"/>
      <path class="zona" d="M66 44a50 50 0 0 1 28 0"/>
      <path class="tk2" d="M42 70l-7-4M58 54l-4-7M80 48v-8M102 54l4-7M118 70l7-4"/>
      <path class="aguja" d="M80 92l12-46"/><circle class="d" cx="80" cy="92" r="7"/>
      <rect class="a" x="20" y="92" width="120" height="12" rx="6"/>
      <text class="txt" x="80" y="80" text-anchor="middle">E</text>
      ${BRILLO(146, 24)}${PUNTO(18, 40, 3)}`,

    logros: `${BLOB}
      <path class="arco4" d="M56 30H44a12 12 0 0 0 14 18M104 30h12a12 12 0 0 1-14 18"/>
      <path class="a" d="M54 20h52v26a26 26 0 0 1-52 0z"/>
      <rect class="a" x="74" y="70" width="12" height="14"/>
      <rect class="d" x="56" y="84" width="48" height="10" rx="3"/><rect class="d" x="50" y="94" width="60" height="12" rx="4"/>
      <path class="c" d="M80 28l4 8 9 1.3-6.5 6.3 1.5 9L80 48.4l-8 4.2 1.5-9-6.5-6.3 9-1.3z"/>
      <path class="sh" d="M62 26v16"/>
      <rect class="s" x="26" y="30" width="7" height="12" rx="2" transform="rotate(-25 29 36)"/>
      <rect class="a" x="128" y="22" width="7" height="12" rx="2" transform="rotate(30 131 28)"/>
      <rect class="s" x="134" y="70" width="6" height="10" rx="2" transform="rotate(-40 137 75)"/>
      ${BRILLO(30, 82)}${PUNTO(118, 104, 3)}`,

    equipo: `${BLOB}
      <rect class="d" x="24" y="36" width="112" height="64" rx="12"/>
      <rect class="trk" x="44" y="48" width="4" height="40" rx="2"/><rect class="trk" x="62" y="48" width="4" height="40" rx="2"/><rect class="trk" x="80" y="48" width="4" height="40" rx="2"/>
      <rect class="a" x="38" y="58" width="16" height="8" rx="3"/><rect class="s" x="56" y="72" width="16" height="8" rx="3"/><rect class="c" x="74" y="52" width="16" height="8" rx="3"/>
      <circle class="c" cx="112" cy="56" r="8"/><path class="lk" d="M112 56l3-5"/><circle class="a" cx="112" cy="82" r="8"/>
      <path class="la" d="M136 72c16 0 16 30-2 34"/>
      ${BRILLO(26, 22)}${PUNTO(146, 24, 3)}`,

    progreso: `${BLOB}
      <rect class="c st" x="44" y="20" width="72" height="90" rx="10"/>
      <rect class="d" x="62" y="13" width="36" height="14" rx="5"/>
      ${[44, 62, 80].map((y, i) => `${i < 2
        ? `<rect class="a" x="54" y="${y - 6}" width="12" height="12" rx="3"/><path class="lc" d="M57 ${y}l2.5 2.5 4.5-5.5"/>`
        : `<rect class="b2" x="54" y="${y - 6}" width="12" height="12" rx="3"/>`}<rect class="${i === 1 ? 's' : 'b2'}" x="72" y="${y - 3}" width="34" height="6" rx="3"/>`).join('')}
      ${BRILLO(134, 28)}${PUNTO(24, 90, 3)}${PUNTO(138, 98, 2.5, 'a')}`,

    ensayadas: `${BLOB}
      <path class="arco4" d="M48 60a32 32 0 0 1 54-24"/><path class="a" d="M108 26l2 20-18-6z"/>
      <path class="arco4" d="M112 64a32 32 0 0 1-54 24"/><path class="a" d="M52 98l-2-20 18 6z"/>
      ${NOTA(76, 74, 'd')}
      ${BRILLO(140, 92, .8)}${PUNTO(22, 30, 3)}`,

    historial: `${BLOB}
      <circle class="c st" cx="78" cy="62" r="40"/>
      <path class="la" d="M78 34v28l18 12"/>
      <circle class="a" cx="78" cy="62" r="5"/>
      <path class="arco4" d="M30 50a50 50 0 0 1 22-30"/><path class="a" d="M44 12l14 6-12 10z"/>
      ${[0, 1, 2, 3].map(i => `<rect class="${i === 1 ? 's' : 'b2'}" x="${126}" y="${30 + i * 16}" width="24" height="8" rx="4"/>`).join('')}
      ${BRILLO(22, 96)}`,

    redes: `${BLOB}
      <rect class="d" x="56" y="10" width="50" height="100" rx="10"/>
      <rect class="c" x="61" y="20" width="40" height="76" rx="4"/>
      <rect class="s" x="65" y="25" width="32" height="30" rx="3"/>
      <path class="a" d="M81 70s-9-5-9-11a4.5 4.5 0 0 1 9-1.5 4.5 4.5 0 0 1 9 1.5c0 6-9 11-9 11z"/>
      <rect class="b2" x="65" y="80" width="24" height="4" rx="2"/><rect class="b2" x="65" y="87" width="16" height="4" rx="2"/>
      <circle class="a" cx="122" cy="34" r="11"/><path class="lc" d="M117 34h10M122 29v10"/>
      <circle class="s" cx="38" cy="74" r="9"/><path class="lc" d="M34 74l3 3 5-6"/>
      ${BRILLO(132, 86)}${PUNTO(30, 30, 3)}`,

    prestamos: `${BLOB}
      <path class="cable" d="M34 84c0-30 30-40 46-22s46 8 46-22"/>
      <rect class="d" x="22" y="84" width="24" height="12" rx="3"/><rect class="a" x="28" y="96" width="12" height="14" rx="2"/>
      <rect class="d" x="114" y="28" width="24" height="12" rx="3" transform="rotate(180 126 34)"/><rect class="a" x="120" y="14" width="12" height="14" rx="2"/>
      <path class="la" d="M62 104h36l-8-7M98 16H62l8 7"/>
      ${BRILLO(140, 96)}${PUNTO(20, 30, 3)}`,

    maestro: `${BLOB}
      <path class="a" d="M80 14l36 14v26c0 24-16 42-36 52-20-10-36-28-36-52V28z"/>
      <path class="c op2" d="M80 26l26 10v18c0 18-11 31-26 39z"/>
      <rect class="d" x="66" y="56" width="28" height="24" rx="5"/>
      <path class="arco2" d="M71 56v-6a9 9 0 0 1 18 0v6"/>
      <circle class="c" cx="80" cy="66" r="3.5"/><path class="lc" d="M80 68v5"/>
      ${BRILLO(130, 22)}${PUNTO(26, 92, 3)}${PUNTO(138, 96, 2.5, 'a')}`,

    ficha: `${BLOB}
      <rect class="c st" x="26" y="30" width="108" height="70" rx="12"/>
      <path class="a" d="M26 42a12 12 0 0 1 12-12h84a12 12 0 0 1 12 12v4H26z"/>
      <circle class="b2" cx="56" cy="72" r="15"/><circle class="a" cx="56" cy="68" r="6"/><path class="a" d="M45 84c2-6 6-8 11-8s9 2 11 8z"/>
      <rect class="b2" x="80" y="60" width="40" height="6" rx="3"/><rect class="b2" x="80" y="72" width="30" height="6" rx="3"/><rect class="s" x="80" y="84" width="20" height="6" rx="3"/>
      ${BRILLO(140, 20)}${PUNTO(18, 96, 3)}`
  };
  const escena = (n, cls = '') => `<svg class="ilu ${cls}" viewBox="0 0 160 120" aria-hidden="true">${ESC[n] || ESC.vacio}</svg>`;

  /* ---------- Medallas ---------- */
  function medalla(glifo, ok, oro, mini) {
    const t = ok ? (oro ? 'oro' : 'azul') : 'gris';
    return `<svg class="medalla ${t} ${mini ? 'mini' : ''}" viewBox="0 0 64 72" aria-hidden="true">
      <path class="cinta1" d="M18 2h12l8 26H26z"/><path class="cinta2" d="M46 2H34l-8 26h12z"/>
      <circle class="disco" cx="32" cy="44" r="24"/><circle class="disco2" cx="32" cy="44" r="18.5"/>
      <path class="brillo" d="M17 34a17 17 0 0 1 10-8"/>
      <g transform="translate(18.2 30.2) scale(1.15)" class="glifo">${ICO[glifo] || ICO.logros}</g>
    </svg>`;
  }

  /* ---------- Confeti y celebraciones ---------- */
  const sinMov = () => window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  function confeti(cuanto = 140, origen) {
    if (sinMov()) return;
    const cv = document.createElement('canvas');
    cv.className = 'confeti';
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const W = innerWidth, H = innerHeight;
    cv.width = W * dpr; cv.height = H * dpr;
    document.body.appendChild(cv);
    const ctx = cv.getContext('2d'); ctx.scale(dpr, dpr);
    const cols = ['#1f4fff', '#00a8ff', '#7f9bff', '#ffc933', '#ffffff', '#0a2fd6'];
    const ox = origen ? origen.x : W / 2, oy = origen ? origen.y : H * 0.35;
    const P = Array.from({ length: cuanto }, () => {
      const ang = Math.random() * Math.PI * 2, v = 4 + Math.random() * 9;
      return { x: ox, y: oy, vx: Math.cos(ang) * v, vy: Math.sin(ang) * v - 6, w: 5 + Math.random() * 6, h: 8 + Math.random() * 8,
        r: Math.random() * 6, vr: (Math.random() - .5) * .4, c: cols[(Math.random() * cols.length) | 0], f: Math.random() < .3 };
    });
    const t0 = performance.now();
    (function paso(t) {
      const dt = t - t0;
      ctx.clearRect(0, 0, W, H);
      P.forEach(p => {
        p.vy += 0.32; p.vx *= 0.985; p.vy *= 0.985; p.x += p.vx; p.y += p.vy; p.r += p.vr;
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.r);
        ctx.globalAlpha = Math.max(0, 1 - Math.max(0, dt - 1600) / 600);
        ctx.fillStyle = p.c;
        if (p.c === '#ffffff') { ctx.strokeStyle = 'rgba(31,79,255,.35)'; ctx.lineWidth = 1; }
        if (p.f) { ctx.beginPath(); ctx.arc(0, 0, p.w / 2, 0, 7); ctx.fill(); }
        else { ctx.fillRect(-p.w / 2, -p.h / 4, p.w, p.h / 2); if (p.c === '#ffffff') ctx.strokeRect(-p.w / 2, -p.h / 4, p.w, p.h / 2); }
        ctx.restore();
      });
      if (dt < 2200) requestAnimationFrame(paso); else cv.remove();
    })(t0);
  }
  function celebrar(l) {
    if (document.querySelector('.celebra')) return;
    const ov = document.createElement('div');
    ov.className = 'celebra';
    ov.innerHTML = `<div class="celebra-in">
      ${medalla(l.k, true, l.oro)}
      <div class="celebra-k">¡Logro conseguido!</div>
      <b>${String(l.t).replace(/[<>&]/g, '')}</b>
      <small>${String(l.d || '').replace(/[<>&]/g, '')}</small>
      <button class="btn">¡Vamos!</button></div>`;
    document.body.appendChild(ov);
    requestAnimationFrame(() => ov.classList.add('on'));
    const cerrar = () => { ov.classList.remove('on'); setTimeout(() => ov.remove(), 250); };
    ov.addEventListener('click', cerrar);
    setTimeout(() => confeti(160), 120);
    sonido('acorde');
    if (navigator.vibrate) try { navigator.vibrate([30, 40, 60]); } catch (e) {}
  }

  /* ---------- Sonidos (cuerda pulsada sintetizada, muy cortos) ---------- */
  let actx = null;
  const sonidosOn = () => { try { return JSON.parse(localStorage.getItem('resakon:sonidos') ?? 'true') !== false; } catch { return true; } };
  function pulsar(ctx, f, t0, dur, vol) {
    // Karplus-Strong: ruido filtrado en bucle → suena como una cuerda
    const sr = ctx.sampleRate, n = Math.round(sr * dur), buf = ctx.createBuffer(1, n, sr), d = buf.getChannelData(0);
    const p = Math.round(sr / f), lin = new Float32Array(p);
    for (let i = 0; i < p; i++) lin[i] = Math.random() * 2 - 1;
    for (let i = 0; i < n; i++) { const j = i % p; const v = lin[j]; lin[j] = 0.996 * 0.5 * (v + lin[(j + 1) % p]); d[i] = v; }
    const src = ctx.createBufferSource(), g = ctx.createGain();
    src.buffer = buf; g.gain.setValueAtTime(vol, t0); g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    src.connect(g).connect(ctx.destination); src.start(t0);
  }
  function sonido(tipo) {
    if (!sonidosOn() || sinMov()) return;
    try {
      actx = actx || new (window.AudioContext || window.webkitAudioContext)();
      if (actx.state === 'suspended') actx.resume();
      const t = actx.currentTime + 0.02;
      if (tipo === 'nota') { pulsar(actx, 329.63, t, 0.7, 0.18); return; }
      // Acorde de Mi mayor rasgueado hacia abajo
      [82.41, 123.47, 164.81, 207.65, 246.94, 329.63].forEach((f, i) => pulsar(actx, f, t + i * 0.025, 1.4, 0.12));
    } catch { /* sin audio */ }
  }

  /* ---------- Decoración automática ---------- */
  const SEC = {
    equipo: ['equipo', 'El material de cada uno'], progreso: ['progreso', 'Lo que domina cada uno'],
    votos: ['votos', 'Proponed y decidid juntos'], caja: ['caja', 'Lo que entra y lo que sale'],
    galeria: ['fotos', 'Fotos y vídeos de la banda'], ficha: ['ficha', 'Para salas y redes'],
    avisos: ['avisos', 'Lo importante, a la vista'], drive: ['drive', 'La carpeta compartida'],
    ensayadas: ['ensayadas', 'Qué se toca y qué se olvida'], logros: ['logros', 'Medallas por currar'],
    fechas: ['calendario', 'Elegid el mejor día'], salas: ['salas', 'Sitios donde tocar'],
    practica: ['practica', 'Lo que practica cada uno'], estadisticas: ['estadisticas', 'Quién viene a los ensayos'],
    grabadora: ['grabadora', 'Graba y comparte'], afinador: ['afinador', 'Toca una cuerda'],
    conc: ['salas', 'La cuenta atrás y lo que falta'], novedades: ['logros', 'Lo nuevo, contado por Cerati Jr.'], pegatinas: ['logros', 'Para mandar al grupo'], hoy: ['practica', 'El plan del próximo ensayo'], suscribir: ['calendario', 'Ensayos y conciertos en tu móvil'],
    historial: ['historial', 'Quién ha cambiado qué y cuándo'], semana: ['calendario', 'Lo que viene y lo pendiente'], juegos: ['logros', 'Practicar jugando'], wrapped: ['logros', 'Vuestro año en números'],
    cuotas: ['caja', 'Quién está al día'], prestamos: ['prestamos', 'Quién tiene qué'],
    redes: ['redes', 'Qué se sube, cuándo y quién'], contactos: ['ficha', 'Gente útil para la banda'], maestro: ['maestro', 'Solo para Samuel'], metronomo: ['practica', 'Marca el ritmo']
  };
  const VISTA = { calendario: ['calendario', 'Ensayos y conciertos'], banda: ['banda', 'Todo lo de Resakon'], perfil: ['perfil', 'Tu instrumento, tu foto y tus ajustes'] };

  function heroizar(h1, ilu, sub) {
    h1.dataset.dec = '1';
    let host = h1.parentElement && h1.parentElement.matches('header.top') ? h1.parentElement : null;
    if (!host) { host = document.createElement('header'); host.className = 'top'; h1.replaceWith(host); host.appendChild(h1); }
    host.classList.add('hero');
    const izq = document.createElement('div'); izq.className = 'hero-t';
    [...host.childNodes].forEach(n => izq.appendChild(n));
    host.appendChild(izq);
    h1.removeAttribute('style');
    if (sub) { const p = document.createElement('p'); p.className = 'hero-sub'; p.textContent = sub; h1.after(p); }
    host.insertAdjacentHTML('beforeend', `<span class="hero-ilu">${escena(ilu)}</span>`);
  }
  const norm = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  function escenaVacio(txt, sec) {
    const t = norm(txt);
    if (/cancion|setlist/.test(t)) return 'canciones';
    if (/movimiento/.test(t)) return 'caja';
    if (/galeria|fotos/.test(t)) return 'fotos';
    if (/aviso/.test(t)) return 'avisos';
    if (/votaciones de fechas/.test(t)) return 'calendario';
    if (/votacion/.test(t)) return 'votos';
    if (/sala/.test(t)) return 'salas';
    if (/practica/.test(t)) return 'practica';
    if (/ensayos pasados/.test(t)) return 'estadisticas';
    if (/carpeta/.test(t)) return 'drive';
    if (/fecha|dia\b|este dia/.test(t)) return 'calendario';
    return (SEC[sec] && SEC[sec][0]) || 'vacio';
  }
  function decorar(root, sec) {
    root.querySelectorAll('.empty-state:not([data-dec])').forEach(el => {
      el.dataset.dec = '1';
      const t = el.textContent || '';
      if (/cargando/i.test(t)) { el.classList.add('skel-caja'); el.innerHTML = '<span class="skel l1"></span><span class="skel l2"></span><span class="skel l3"></span><span class="sr">' + t + '</span>'; return; }
      if (el.getAttribute('style')) return;
      el.classList.add('con-ilu');
      el.insertAdjacentHTML('afterbegin', `<span class="empty-ilu">${escena(escenaVacio(t, sec))}</span>`);
    });
  }
  function decorarTodo() {
    const main = document.getElementById('main'), panel = document.getElementById('panel');
    if (main) {
      const vista = (document.querySelector('.tab.on') || {}).dataset?.view;
      const h1 = main.querySelector(':scope > header.top > h1.h-title:not([data-dec])');
      if (h1 && VISTA[vista]) heroizar(h1, VISTA[vista][0], VISTA[vista][1]);
      main.querySelectorAll('.next:not([data-dec])').forEach(n => {
        n.dataset.dec = '1';
        n.insertAdjacentHTML('beforeend', `<span class="next-ilu">${escena(n.classList.contains('gig') ? 'salas' : 'canciones')}</span>`);
      });
      decorar(main);
    }
    if (panel && panel.classList.contains('open')) {
      const key = panel.dataset.key || '';
      const sec = key.startsWith('sec') ? key.slice(3) : '';
      if (SEC[sec]) {
        const h1 = panel.querySelector('h1.h-title:not([data-dec])');
        if (h1) heroizar(h1, SEC[sec][0], SEC[sec][1]);
      }
      decorar(panel, sec);
    }
  }
  let pend = false;
  const programar = () => { if (pend) return; pend = true; queueMicrotask(() => { pend = false; try { decorarTodo(); } catch (e) { console.warn('arte', e); } }); };

  function quitarSplash() {
    const sp = document.getElementById('splash'); if (!sp) return;
    setTimeout(() => { sp.classList.add('fuera'); setTimeout(() => sp.remove(), 450); }, sinMov() ? 0 : 950);
  }
  function fiestaConcierto() {
    if (document.documentElement.dataset.evento !== 'concierto') return;
    const k = 'resakon:fiesta', hoy = new Date().toDateString();
    if (localStorage.getItem(k) === hoy) return;
    localStorage.setItem(k, hoy); setTimeout(() => { confeti(200); sonido('acorde'); }, 1400);
  }
  function defsSvg() {
    if (document.getElementById('rsk-defs')) return;
    document.body.insertAdjacentHTML('beforeend', `<svg id="rsk-defs" width="0" height="0" style="position:absolute" aria-hidden="true"><defs>
      <filter id="rsk-boceto" x="-10%" y="-10%" width="120%" height="120%"><feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="1" seed="3" result="r"/><feDisplacementMap in="SourceGraphic" in2="r" scale="1.6" xChannelSelector="R" yChannelSelector="G"/></filter>
    </defs></svg>`);
  }
  function iniciar() {
    defsSvg();
    quitarSplash();
    setTimeout(fiestaConcierto, 3000);
    const mo = new MutationObserver(programar);
    ['main', 'panel'].forEach(id => { const el = document.getElementById(id); if (el) mo.observe(el, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] }); });
    // animación suave al cambiar de pestaña
    document.addEventListener('click', (e) => {
      const tab = e.target.closest && e.target.closest('.tab');
      if (!tab) return;
      const main = document.getElementById('main');
      main.classList.remove('anim'); void main.offsetWidth; main.classList.add('anim');
      setTimeout(() => main.classList.remove('anim'), 600);
    }, true);
    programar();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar); else iniciar();

  window.ARTE = { ico, escena, medalla, confeti, celebrar, sonido, ICO, ESC };
})();
