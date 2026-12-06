/*
 * Datos de ejemplo. Se usan solo si no has configurado Google Sheets en config.js
 * (o la primera vez que se abre la app sin conexión).
 */
window.RESAKON_DEFAULT = {
  canciones: [
    { orden: 1,  titulo: 'A fuego',                           artista: 'Extremoduro',     estado: 'Imprescindible' },
    { orden: 2,  titulo: 'Dancing Shoes',                     artista: 'Arctic Monkeys' },
    { orden: 3,  titulo: 'Sin documentos',                    artista: 'Los Rodríguez',   estado: 'Imprescindible' },
    { orden: 4,  titulo: 'The Less I Know the Better',        artista: 'Tame Impala' },
    { orden: 5,  titulo: 'Rock n Roll Will Break Your Heart', artista: 'The Fratellis' },
    { orden: 6,  titulo: 'Maldito duende',                    artista: 'Héroes del Silencio' },
    { orden: 7,  titulo: 'En la ciudad de la furia',          artista: 'Soda Stereo',     estado: 'Imprescindible' },
    { orden: 8,  titulo: 'By the Way',                        artista: 'Red Hot Chili Peppers', estado: 'Imprescindible' },
    { orden: 9,  titulo: 'Matanza en el hotel',               artista: 'Ultraligera' },
    { orden: 10, titulo: 'Time Is Running Out',               artista: 'Muse' },
    { orden: 11, titulo: 'De música ligera',                  artista: 'Soda Stereo',     estado: 'Imprescindible' },
    { orden: 12, titulo: 'Jesucristo García',                 artista: 'Extremoduro' }
  ],
  recursos: [],
  // Equipo de partida (se sustituye en cuanto cada uno guarda el suyo desde la app)
  equipo: {
    Samuel: {
      instrumento: 'Bajo',
      ampli: 'Ampeg BA-115 (versión 1)',
      efectos: 'Compresor DigiTech Bass Squeeze → ecualizador ENO EQ7 (bajo → compresor → EQ → ampli)'
    }
  },
  eventos: [
    {
      fecha: '27/02/2027', inicio: '20:00', fin: '22:30', tipo: 'Concierto',
      lugar: 'El Asesino',
      canciones: 'A fuego; Dancing Shoes; Sin documentos; The Less I Know the Better; Rock n Roll Will Break Your Heart; Maldito duende; En la ciudad de la furia; By the Way; Matanza en el hotel; Time Is Running Out; De música ligera; Jesucristo García',
      notas: 'Abre Caro Pardiaco (aprox. 1 h 30) y tocamos después, hasta las 22:30. El equipo ya estará montado: solo hay que conectarse y encender los amplis.'
    }
  ]
};
