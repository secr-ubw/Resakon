# App de Resakon — guía paso a paso

App para la banda: setlist con explicaciones, tutoriales y pistas aisladas por instrumento, calendario de ensayos con recordatorios, y modo «¿quién eres?» para que cada uno vea primero lo de su instrumento.

Las canciones, los enlaces y las fechas **no van dentro de la APK**: la app los lee de una hoja de Google Sheets que solo tú puedes editar. Compilas la APK una vez y, a partir de ahí, cualquier cambio en la hoja les llega a todos al abrir la app.

```
resakon-app/
├── www/                      ← la app (HTML, CSS, JS)
│   ├── config.js             ← AQUÍ pegas los enlaces de tu hoja de Google
│   ├── app.js / styles.css / index.html
│   └── data/default.js       ← datos de ejemplo (si no hay hoja configurada)
├── assets/                   ← icono y pantalla de carga
├── plantillas-google-sheets/ ← Canciones.csv, Recursos.csv, Ensayos.csv
├── capacitor.config.json
└── package.json
```

---

## 1. Crear la hoja de Google (5 min)

1. Crea una hoja nueva en Google Sheets llamada «Resakon».
2. Crea **3 pestañas** con estos nombres: `Canciones`, `Recursos`, `Ensayos`.
3. En cada pestaña: *Archivo > Importar > Subir* el CSV con el mismo nombre de la carpeta `plantillas-google-sheets` y elige **«Reemplazar hoja actual»**.
4. *Archivo > Compartir > Publicar en la web*. Elige la pestaña `Canciones`, el formato **Valores separados por comas (.csv)** y pulsa *Publicar*. Copia el enlace.
5. Repite el paso 4 con `Recursos` y con `Ensayos` (cada pestaña tiene su propio enlace).
6. Abre `www/config.js` y pega los 3 enlaces:

```js
urls: {
  canciones: 'https://docs.google.com/spreadsheets/d/e/.../pub?gid=0&single=true&output=csv',
  recursos:  'https://docs.google.com/spreadsheets/d/e/.../pub?gid=123&single=true&output=csv',
  eventos:   'https://docs.google.com/spreadsheets/d/e/.../pub?gid=456&single=true&output=csv'
},
```

> Que la hoja esté «publicada» quiere decir que cualquiera que tenga el enlace puede **leerla**, pero solo tú puedes **editarla**. No pongas datos privados en ella.

### Qué va en cada pestaña

**Canciones**: una fila por canción.

| columna | ejemplo | notas |
|---|---|---|
| orden | 8 | posición en el setlist |
| titulo | By the Way | |
| artista | Red Hot Chili Peppers | |
| tono | Dm | opcional |
| bpm | 122 | opcional |
| duracion | 3:37 | opcional |
| estado | Imprescindible | sale como etiqueta azul (Nueva, Por pulir…) |
| explicacion | Intro: bajo solo 4 compases… | tu explicación de cómo la tocáis; admite varias líneas (Alt+Intro en la celda) |

**Recursos**: una fila por enlace; puedes poner todas las que quieras por canción.

| columna | valores |
|---|---|
| cancion | el título exacto (o el número de orden) |
| instrumento | `voz`, `guitarra`, `bajo`, `bateria`, `teclado` (piano) o `todos` |
| tipo | `tutorial`, `aislada` (pista solo de ese instrumento), `sin` (canción sin ese instrumento, para tocar encima), `acordes`, `original`, `otro` |
| titulo | el texto que verá la banda en el botón |
| enlace | la URL (YouTube, Moises, Drive, Songsterr…) |

Si una canción no tiene enlaces para un instrumento, la app muestra botones de búsqueda en YouTube («Buscar tutorial de bajo», «Buscar pista de bajo aislada»…) y accesos a Moises y LALAL.AI para separar pistas.

**Ensayos**: una fila por ensayo o concierto.

| columna | ejemplo |
|---|---|
| fecha | 10/12/2026 |
| inicio | 18:00 |
| fin | 20:30 |
| tipo | Ensayo / Concierto |
| lugar | Local de ensayo (se abre en Google Maps) |
| canciones | A fuego; By the Way; 3 (títulos o números separados por **punto y coma**) |
| notas | Traed afinadores |

**Consejo para las pistas aisladas:** sube la canción a Moises una vez, exporta el bajo solo y la versión sin bajo, súbelas a una carpeta de Google Drive compartida con «cualquiera con el enlace» y pega esos enlaces en `Recursos` con tipo `aislada` y `sin`.

---

## 2. Compilar la APK para Android

### Necesitas (todo gratis)
- **Node.js 20 o superior**: https://nodejs.org (versión LTS).
- **Android Studio**: https://developer.android.com/studio (instala también el SDK que te propone el asistente la primera vez).

### Pasos
Abre una terminal en la carpeta `resakon-app` y ejecuta:

```bash
npm install
npx cap add android
npm run iconos
npx cap sync android
npx cap open android
```

Se abrirá Android Studio con el proyecto. Espera a que termine de sincronizar Gradle (barra de abajo) y luego:

- **Probar en tu móvil:** activa en el móvil *Opciones de desarrollador > Depuración USB*, conéctalo por cable y pulsa ▶ (Run).
- **Generar la APK para la banda:** *Build > Generate Signed App Bundle / APK > APK*. Crea una «key store» nueva (guarda el archivo y la contraseña: **los necesitarás para todas las actualizaciones**), elige `release` y pulsa *Create*. La APK queda en `android/app/release/app-release.apk`.

### Repartirla
Mándala por WhatsApp o súbela a Drive. Al instalarla, Android pedirá permitir «instalar apps de origen desconocido» para WhatsApp/Drive/Archivos: es normal.

### Cuándo hay que recompilar
- Cambiar canciones, enlaces o ensayos → **no**, solo editas la hoja.
- Cambiar `config.js`, el diseño o el código → sí: `npx cap sync android` y vuelves a generar la APK con **la misma key store** (si no, Android no deja actualizar y habría que desinstalar).

---

## 3. iPhone

Para generar la app de iPhone hace falta un **Mac con Xcode**. Para instalarla en móviles que no son el tuyo, además, una **cuenta de Apple Developer (99 $/año)** con TestFlight. El proyecto ya está preparado:

```bash
npx cap add ios
npx cap sync ios
npx cap open ios     # abre Xcode (solo en Mac)
```

**Alternativa sin Mac para los que tengan iPhone:** la carpeta `www` también funciona como web. Arrástrala a https://app.netlify.com/drop (gratis) y te dará un enlace. Desde Safari: *Compartir > Añadir a pantalla de inicio* y queda como una app más, con las mismas canciones y ensayos. Lo único que no tendrá son los recordatorios.

---

## 4. Funciones de la app

- **Canciones**: el próximo ensayo con cuenta atrás y el setlist en orden; cada canción muestra cuántos recursos hay para tu instrumento.
- **Detalle de canción**: tu explicación, cuándo se ensaya, y material por instrumento (tutoriales, pista aislada, versión sin ese instrumento, acordes). Aparece primero el instrumento de cada uno, marcado con ★.
- **Calendario**: vista mensual (ensayos en azul claro, conciertos en azul eléctrico), lista de próximas fechas y detalle con horario, lugar en Maps, notas y canciones a preparar.
- **Yo**: apariencia (modo claro, modo noche o automático según el móvil) y fondo de pantalla personalizado con una foto de la galería, con un control para elegir cuánto se ve; quién eres (Laura, Álvaro, Juan, Nekane, Artau o Samuel) e instrumento, recordatorios (la víspera a las 20:00 y 2 h antes; la hora se cambia en `config.js`) y botón para actualizar.
- Funciona **sin conexión** con la última copia descargada, y el botón atrás de Android funciona como se espera.

## Problemas típicos

- **Sale «Datos de ejemplo»**: los enlaces de `config.js` están vacíos o no recompilaste después de pegarlos.
- **«Sin conexión: mostrando la última copia»** aunque tienes internet: comprueba que cada enlace termina en `output=csv` y que la hoja sigue publicada.
- **Un enlace de Recursos no aparece**: el título de la canción no coincide exactamente (prueba con el número de orden) o el enlace no empieza por `https://`.
- **Una fecha no aparece**: usa el formato `DD/MM/AAAA`.
