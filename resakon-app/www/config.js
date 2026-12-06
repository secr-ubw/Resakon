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
    canciones: '',  // pestaña "Canciones"
    recursos: '',   // pestaña "Recursos"
    eventos: ''     // pestaña "Ensayos"
  },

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
