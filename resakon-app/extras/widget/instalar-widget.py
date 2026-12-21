"""Mete el widget «Próximo ensayo» y el plugin del calendario en el proyecto Android que crea Capacitor (lo usa compilar-apk.yml)."""
import glob, os, shutil, sys
app = sys.argv[1]                                   # carpeta de la app (donde está package.json)
w = os.path.join(app, 'extras', 'widget')
main = os.path.join(app, 'android', 'app', 'src', 'main')
for sub, f in [('layout', 'widget_ensayo.xml'), ('xml', 'widget_ensayo_info.xml'), ('drawable', 'widget_fondo.xml'), ('drawable', 'cerati.png')]:   # cerati.png: la cara de Cerati Jr. en los avisos
    os.makedirs(os.path.join(main, 'res', sub), exist_ok=True)
    shutil.copy(os.path.join(w, f), os.path.join(main, 'res', sub, f))
act = glob.glob(os.path.join(main, 'java', '**', 'MainActivity.java'), recursive=True)
if not act: sys.exit('No encuentro MainActivity.java')
carpeta = os.path.dirname(act[0])
for j in ('ProximoEnsayoWidget.java', 'CalendarioPlugin.java', 'IconoPlugin.java'):
    shutil.copy(os.path.join(w, j), os.path.join(carpeta, j))
shutil.copy(os.path.join(w, 'MainActivity.java'), act[0])
man = os.path.join(main, 'AndroidManifest.xml')
s = open(man, encoding='utf-8').read()
if 'ProximoEnsayoWidget' not in s:
    s = s.replace('</application>', '''    <receiver android:name=".ProximoEnsayoWidget" android:exported="false" android:label="Resakon · Próximo ensayo">
            <intent-filter><action android:name="android.appwidget.action.APPWIDGET_UPDATE" /></intent-filter>
            <meta-data android:name="android.appwidget.provider" android:resource="@xml/widget_ensayo_info" />
        </receiver>
    </application>''', 1)
# Permisos para el calendario del móvil (los pide la app solo si activas la opción)
for perm in ('READ_CALENDAR', 'WRITE_CALENDAR'):
    if 'android.permission.' + perm not in s:
        s = s.replace('<application', '<uses-permission android:name="android.permission.%s" />\n    <application' % perm, 1)
# Iconos de temporada: las imágenes van a res/ y cada icono es un <activity-alias> (solo uno activo)
import json, re
ico = os.path.join(app, 'extras', 'iconos')
if os.path.isdir(ico) and 'Icono_normal' not in s:
    for raiz, _, fs in os.walk(os.path.join(ico, 'res')):
        destino = os.path.join(main, 'res', os.path.relpath(raiz, os.path.join(ico, 'res')))
        os.makedirs(destino, exist_ok=True)
        for f in fs: shutil.copy(os.path.join(raiz, f), os.path.join(destino, f))
    temps = json.load(open(os.path.join(ico, 'temporadas.json'), encoding='utf-8'))
    # El acceso del cajón de apps pasa de MainActivity a los alias
    m = re.search(r'<activity\b[^>]*android:name="\.MainActivity"[^>]*>.*?</activity>', s, re.S)
    if not m: sys.exit('No encuentro MainActivity en el manifiesto')
    act_xml = re.sub(r'\s*<intent-filter>(?:(?!</intent-filter>).)*?android\.intent\.category\.LAUNCHER.*?</intent-filter>', '', m.group(0), count=1, flags=re.S)
    def alias(k, icon, rnd, on):
        return f'''
        <activity-alias android:name=".Icono_{k}" android:targetActivity=".MainActivity" android:exported="true" android:enabled="{'true' if on else 'false'}"
            android:label="@string/app_name" android:icon="{icon}" android:roundIcon="{rnd}">
            <intent-filter>
                <action android:name="android.intent.action.MAIN" />
                <category android:name="android.intent.category.LAUNCHER" />
            </intent-filter>
        </activity-alias>'''
    als = alias('normal', '@mipmap/ic_launcher', '@mipmap/ic_launcher_round', True)
    for k in temps:
        n = 'ic_t_' + k.replace('-', '_')
        als += alias(k, '@mipmap/' + n, '@mipmap/' + n + '_round', False)
    s = s.replace(m.group(0), act_xml + als, 1)
    print('Iconos de temporada:', ', '.join(temps))
open(man, 'w', encoding='utf-8').write(s)
print('Widget instalado en', carpeta)
