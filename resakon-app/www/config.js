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
  // Enlaces .csv de TODAS las pestañas de la hoja (Archivo > Compartir > Publicar en la web).
  // El orden da igual: la app reconoce cada pestaña por sus columnas.
  // Si alguna pestaña se vuelve a crear, cambia su enlace: basta con poner aquí el nuevo.
  hojas: [
    'https://docs.google.com/spreadsheets/d/e/2PACX-1vQDetebgOJBzSOMitjqp0ZHA3TP6ICL5mg7kxdp-V9hZKBEFp8LHJIG2mRcyVDfPyylVnZNf_xQLfQy/pub?gid=1361150678&single=true&output=csv',
    'https://docs.google.com/spreadsheets/d/e/2PACX-1vQDetebgOJBzSOMitjqp0ZHA3TP6ICL5mg7kxdp-V9hZKBEFp8LHJIG2mRcyVDfPyylVnZNf_xQLfQy/pub?gid=657924897&single=true&output=csv',
    'https://docs.google.com/spreadsheets/d/e/2PACX-1vQDetebgOJBzSOMitjqp0ZHA3TP6ICL5mg7kxdp-V9hZKBEFp8LHJIG2mRcyVDfPyylVnZNf_xQLfQy/pub?gid=79933241&single=true&output=csv',
    'https://docs.google.com/spreadsheets/d/e/2PACX-1vQDetebgOJBzSOMitjqp0ZHA3TP6ICL5mg7kxdp-V9hZKBEFp8LHJIG2mRcyVDfPyylVnZNf_xQLfQy/pub?gid=1199052988&single=true&output=csv',
    'https://docs.google.com/spreadsheets/d/e/2PACX-1vQDetebgOJBzSOMitjqp0ZHA3TP6ICL5mg7kxdp-V9hZKBEFp8LHJIG2mRcyVDfPyylVnZNf_xQLfQy/pub?gid=938129868&single=true&output=csv',
    'https://docs.google.com/spreadsheets/d/e/2PACX-1vQDetebgOJBzSOMitjqp0ZHA3TP6ICL5mg7kxdp-V9hZKBEFp8LHJIG2mRcyVDfPyylVnZNf_xQLfQy/pub?gid=352726125&single=true&output=csv',
    'https://docs.google.com/spreadsheets/d/e/2PACX-1vQDetebgOJBzSOMitjqp0ZHA3TP6ICL5mg7kxdp-V9hZKBEFp8LHJIG2mRcyVDfPyylVnZNf_xQLfQy/pub?gid=889207908&single=true&output=csv',
    'https://docs.google.com/spreadsheets/d/e/2PACX-1vQDetebgOJBzSOMitjqp0ZHA3TP6ICL5mg7kxdp-V9hZKBEFp8LHJIG2mRcyVDfPyylVnZNf_xQLfQy/pub?gid=1211398181&single=true&output=csv',
    'https://docs.google.com/spreadsheets/d/e/2PACX-1vQDetebgOJBzSOMitjqp0ZHA3TP6ICL5mg7kxdp-V9hZKBEFp8LHJIG2mRcyVDfPyylVnZNf_xQLfQy/pub?gid=736767113&single=true&output=csv',
    'https://docs.google.com/spreadsheets/d/e/2PACX-1vQDetebgOJBzSOMitjqp0ZHA3TP6ICL5mg7kxdp-V9hZKBEFp8LHJIG2mRcyVDfPyylVnZNf_xQLfQy/pub?gid=792598173&single=true&output=csv',
    'https://docs.google.com/spreadsheets/d/e/2PACX-1vQDetebgOJBzSOMitjqp0ZHA3TP6ICL5mg7kxdp-V9hZKBEFp8LHJIG2mRcyVDfPyylVnZNf_xQLfQy/pub?gid=81736247&single=true&output=csv',
    'https://docs.google.com/spreadsheets/d/e/2PACX-1vQDetebgOJBzSOMitjqp0ZHA3TP6ICL5mg7kxdp-V9hZKBEFp8LHJIG2mRcyVDfPyylVnZNf_xQLfQy/pub?gid=1815204906&single=true&output=csv',
  ],

  // (Ya no hace falta: todo va en «hojas»)
  urls: {},

  // Carpeta de Google Drive de la banda (tiene que estar compartida con «Cualquier persona con el enlace»)
  drive: 'https://drive.google.com/drive/folders/1l6PqUzJRLSLORbRiYveVjLl8G8nNKBfo?usp=drive_link',

  // Drive directo desde la app: dirección del script «puente» (termina en /exec) y su clave.
  // Si driveScript está vacío, la app solo enseña la carpeta (sin subir ni borrar).
  driveScript: '',
  driveClave: 'resakon-2026',

  // Web pública (GitHub Pages). La ficha de la banda queda en <webPublica>ficha.html
  webPublica: 'https://secr-ubw.github.io/Resakon/',

  // Segundos entre canción y canción para calcular la duración del set
  pausaEntreCanciones: 30,

  // Enlace PRERRELLENADO del formulario de Google de la banda (ver LEEME).
  // Cada campo se rellena con su propio nombre: nombre, tipo, ensayo, respuesta, detalle.
  formulario: 'https://docs.google.com/forms/d/e/1FAIpQLSfQb2hrIK2k_hlkDxAliUlNgXVfwG9FKpPfF8oAfe_ienGLgA/viewform?usp=pp_url&entry.1102245374=nombre&entry.1260357567=Tipo&entry.759587551=ensayo&entry.408559203=Respuesta&entry.744854088=detalle',

  // Repositorio de GitHub (para avisar de versiones nuevas de la APK)
  repo: 'secr-ubw/Resakon',

  // Quién puede ordenar el setlist desde la app
  admin: 'Samuel',

  // Miembros de la banda: al abrir la app por primera vez cada uno elige quién es
  // y la app le muestra primero el material de su instrumento.
  miembros: [
    { nombre: 'Laura',  apodo: 'Lars', inst: 'voz',      rol: 'Cantante',         ig: 'thewildcard._' },
    { nombre: 'Álvaro', inst: 'guitarra', rol: 'Guitarra solista', ig: 'alvarosanchez_vlc' },
    { nombre: 'Juan',   inst: 'guitarra', rol: 'Guitarra rítmica', ig: 'w_yuan_t' },
    { nombre: 'Nekane', inst: 'bateria',  rol: 'Batería',          ig: 'nekane.romeroo' },
    { nombre: 'Artau',  inst: 'teclado',  rol: 'Piano',            ig: 'artauet' },
    { nombre: 'Samuel', inst: 'bajo',     rol: 'Bajo',             ig: 'sam_ubw' }
  ],

  // Instagram oficial de la banda (sale en Redes y en la ficha pública)
  instagram: 'resakon_oficial',

  // Chat de la banda (true = activado; false lo oculta)
  chat: true,

  // Notificaciones push (servidor de Apps Script + Firebase). Ver GUIA.md → «Servidor de notificaciones».
  // Estos datos NO son secretos: Firebase los hace públicos a propósito.
  push: {
    android: true,           // el Secret GOOGLE_SERVICES_JSON ya está creado en GitHub
    // Datos públicos de la app web de Firebase (no son secretos: Firebase los pone en la propia web)
    firebase: {
      apiKey: 'AIzaSyBr4Nat6uYTHWhqqInl6ge6SwLl7pWUqAA',
      authDomain: 'resakon.firebaseapp.com',
      projectId: 'resakon',
      storageBucket: 'resakon.firebasestorage.app',
      messagingSenderId: '407979304766',
      appId: '1:407979304766:web:a80e149335976754faee6f'
    },
    vapidKey: 'BEmWeeCW3MbUuHNaN2tDHiawSqyqJn8TrbQlp3Ah4cU9fibKoEMzw-IIDw6MrlFrp65Lwk_A-9VGqJGT7pUK8eU'   // Cloud Messaging → Certificados push web (clave pública)
  },

  // Hora del aviso la víspera de cada ensayo/concierto (formato 24 h)
  horaAvisoVispera: '20:00'
};
