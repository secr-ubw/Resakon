/*
 * CONFIGURACIÓN DE RESAKON
 * ------------------------
 * Pega aquí los 3 enlaces CSV de tu hoja de Google Sheets
 * (Archivo > Compartir > Publicar en la web > elige la pestaña > "Valores separados por comas (.csv)").
 * Mientras estén vacíos, la app usa los datos de ejemplo de www/data/default.js.
 *
 * Después de cambiar este archivo hay que volver a compilar la APK UNA vez.
 * A partir de ahí, todo lo que cambies en la hoja de Google les llega a todos
 * sin recompilar (al abrir la app o al pulsar "Actualizar").
 */
window.RESAKON_CONFIG = {
  urls: {
    canciones: 'https://docs.google.com/spreadsheets/d/e/2PACX-1vQDetebgOJBzSOMitjqp0ZHA3TP6ICL5mg7kxdp-V9hZKBEFp8LHJIG2mRcyVDfPyylVnZNf_xQLfQy/pub?gid=247991176&single=true&output=csv',  // pestaña "Canciones"
    recursos: 'https://docs.google.com/spreadsheets/d/e/2PACX-1vQDetebgOJBzSOMitjqp0ZHA3TP6ICL5mg7kxdp-V9hZKBEFp8LHJIG2mRcyVDfPyylVnZNf_xQLfQy/pub?gid=1367873240&single=true&output=csv',   // pestaña "Recursos"
    eventos: 'https://docs.google.com/spreadsheets/d/e/2PACX-1vQDetebgOJBzSOMitjqp0ZHA3TP6ICL5mg7kxdp-V9hZKBEFp8LHJIG2mRcyVDfPyylVnZNf_xQLfQy/pub?gid=1654411282&single=true&output=csv',    // pestaña "Ensayos"
    respuestas: 'https://docs.google.com/spreadsheets/d/e/2PACX-1vQDetebgOJBzSOMitjqp0ZHA3TP6ICL5mg7kxdp-V9hZKBEFp8LHJIG2mRcyVDfPyylVnZNf_xQLfQy/pub?gid=463351694&single=true&output=csv',  // respuestas del formulario (asistencia, equipo, «me la sé» y votos)

    // Pestañas opcionales (publicadas como .csv). Si están vacías, esa sección sale vacía.
    avisos: 'https://docs.google.com/spreadsheets/d/e/2PACX-1vQDetebgOJBzSOMitjqp0ZHA3TP6ICL5mg7kxdp-V9hZKBEFp8LHJIG2mRcyVDfPyylVnZNf_xQLfQy/pub?gid=352726125&single=true&output=csv',
    caja: 'https://docs.google.com/spreadsheets/d/e/2PACX-1vQDetebgOJBzSOMitjqp0ZHA3TP6ICL5mg7kxdp-V9hZKBEFp8LHJIG2mRcyVDfPyylVnZNf_xQLfQy/pub?gid=889207908&single=true&output=csv',
    galeria: 'https://docs.google.com/spreadsheets/d/e/2PACX-1vQDetebgOJBzSOMitjqp0ZHA3TP6ICL5mg7kxdp-V9hZKBEFp8LHJIG2mRcyVDfPyylVnZNf_xQLfQy/pub?gid=1211398181&single=true&output=csv',
    ficha: 'https://docs.google.com/spreadsheets/d/e/2PACX-1vQDetebgOJBzSOMitjqp0ZHA3TP6ICL5mg7kxdp-V9hZKBEFp8LHJIG2mRcyVDfPyylVnZNf_xQLfQy/pub?gid=736767113&single=true&output=csv',
    propuestas: 'https://docs.google.com/spreadsheets/d/e/2PACX-1vQDetebgOJBzSOMitjqp0ZHA3TP6ICL5mg7kxdp-V9hZKBEFp8LHJIG2mRcyVDfPyylVnZNf_xQLfQy/pub?gid=792598173&single=true&output=csv'
  },

  // Web pública (GitHub Pages). La ficha de la banda queda en <webPublica>ficha.html
  webPublica: 'https://secr-ubw.github.io/Resakon/',

  // Segundos entre canción y canción para calcular la duración del set
  pausaEntreCanciones: 30,

  // Enlace PRERRELLENADO del formulario de Google de la banda (ver LEEME).
  // Cada campo se rellena con su propio nombre: nombre, tipo, ensayo, respuesta, detalle.
  formulario: 'https://docs.google.com/forms/d/e/1FAIpQLSfQb2hrIK2k_hlkDxAliUlNgXVfwG9FKpPfF8oAfe_ienGLgA/viewform?usp=pp_url&entry.1102245374=nombre&entry.1260357567=Tipo&entry.759587551=ensayo&entry.408559203=Respuesta&entry.744854088=detalle',

  // Miembros de la banda: al abrir la app por primera vez cada uno elige quién es
  // y la app le muestra primero el material de su instrumento.
  miembros: [
    { nombre: 'Laura',  apodo: 'Lars', inst: 'voz',      rol: 'Cantante' },
    { nombre: 'Álvaro', inst: 'guitarra', rol: 'Guitarra solista' },
    { nombre: 'Juan',   inst: 'guitarra', rol: 'Guitarra rítmica' },
    { nombre: 'Nekane', inst: 'bateria',  rol: 'Batería' },
    { nombre: 'Artau',  inst: 'teclado',  rol: 'Piano' },
    { nombre: 'Samuel', inst: 'bajo',     rol: 'Bajo' }
  ],

  // Hora del aviso la víspera de cada ensayo/concierto (formato 24 h)
  horaAvisoVispera: '20:00'
};
