"""Mete el widget «Próximo ensayo» en el proyecto Android que crea Capacitor (lo usa compilar-apk.yml)."""
import glob, os, shutil, sys
app = sys.argv[1]                                   # carpeta de la app (donde está package.json)
w = os.path.join(app, 'extras', 'widget')
main = os.path.join(app, 'android', 'app', 'src', 'main')
for sub, f in [('layout', 'widget_ensayo.xml'), ('xml', 'widget_ensayo_info.xml'), ('drawable', 'widget_fondo.xml')]:
    os.makedirs(os.path.join(main, 'res', sub), exist_ok=True)
    shutil.copy(os.path.join(w, f), os.path.join(main, 'res', sub, f))
act = glob.glob(os.path.join(main, 'java', '**', 'MainActivity.java'), recursive=True)
if not act: sys.exit('No encuentro MainActivity.java')
carpeta = os.path.dirname(act[0])
shutil.copy(os.path.join(w, 'ProximoEnsayoWidget.java'), os.path.join(carpeta, 'ProximoEnsayoWidget.java'))
shutil.copy(os.path.join(w, 'MainActivity.java'), act[0])
man = os.path.join(main, 'AndroidManifest.xml')
s = open(man, encoding='utf-8').read()
if 'ProximoEnsayoWidget' not in s:
    s = s.replace('</application>', '''    <receiver android:name=".ProximoEnsayoWidget" android:exported="false" android:label="Resakon · Próximo ensayo">
            <intent-filter><action android:name="android.appwidget.action.APPWIDGET_UPDATE" /></intent-filter>
            <meta-data android:name="android.appwidget.provider" android:resource="@xml/widget_ensayo_info" />
        </receiver>
    </application>''', 1)
    open(man, 'w', encoding='utf-8').write(s)
print('Widget instalado en', carpeta)
