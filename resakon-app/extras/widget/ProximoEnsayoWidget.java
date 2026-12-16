package com.resakon.app;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.widget.RemoteViews;

import org.json.JSONArray;
import org.json.JSONObject;

import java.text.SimpleDateFormat;
import java.util.Calendar;
import java.util.Date;
import java.util.Locale;

/**
 * Widget «Próximo ensayo» de Resakon para la pantalla de inicio.
 * La app guarda los próximos ensayos en las Preferencias de Capacitor (clave «widget»)
 * y este widget elige el siguiente que aún no ha terminado, así sigue siendo correcto
 * aunque no se abra la app en unos días. Se refresca cada 30 min y al salir de la app.
 */
public class ProximoEnsayoWidget extends AppWidgetProvider {

    @Override
    public void onUpdate(Context context, AppWidgetManager manager, int[] ids) {
        for (int id : ids) pintar(context, manager, id);
    }

    /** Lo llama MainActivity al salir de la app para que el widget se actualice al momento. */
    public static void actualizarTodos(Context context) {
        try {
            AppWidgetManager manager = AppWidgetManager.getInstance(context);
            int[] ids = manager.getAppWidgetIds(new ComponentName(context, ProximoEnsayoWidget.class));
            for (int id : ids) pintar(context, manager, id);
        } catch (Exception e) {
            // sin widgets puestos o algo raro: no pasa nada
        }
    }

    static void pintar(Context context, AppWidgetManager manager, int id) {
        RemoteViews v = new RemoteViews(context.getPackageName(), R.layout.widget_ensayo);
        String kicker = "RESAKON";
        String cuando = "Sin ensayos a la vista";
        String lugar = "Abre la app para ver el calendario";
        String estado = "";
        try {
            String raw = context.getSharedPreferences("CapacitorStorage", Context.MODE_PRIVATE).getString("widget", null);
            if (raw != null) {
                JSONObject datos = new JSONObject(raw);
                JSONArray eventos = datos.optJSONArray("eventos");
                long ahora = System.currentTimeMillis();
                SimpleDateFormat iso = new SimpleDateFormat("yyyy-MM-dd HH:mm", Locale.US);
                for (int i = 0; eventos != null && i < eventos.length(); i++) {
                    JSONObject e = eventos.getJSONObject(i);
                    String fecha = e.optString("fecha", "");
                    String inicio = e.optString("inicio", "");
                    String fin = e.optString("fin", "");
                    Date dIni = iso.parse(fecha + " " + (inicio.isEmpty() ? "00:00" : inicio));
                    Date dFin = iso.parse(fecha + " " + (fin.isEmpty() ? (inicio.isEmpty() ? "23:59" : inicio) : fin));
                    if (dIni == null || dFin == null) continue;
                    long finMs = fin.isEmpty() && !inicio.isEmpty() ? dFin.getTime() + 2 * 3600000L : dFin.getTime();
                    if (finMs < ahora) continue;
                    boolean concierto = e.optBoolean("concierto", false);
                    kicker = (concierto ? "PRÓXIMO CONCIERTO" : "PRÓXIMO ENSAYO") + " · " + diasHasta(dIni);
                    String dia = new SimpleDateFormat("EEEE d 'de' MMMM", new Locale("es", "ES")).format(dIni);
                    cuando = Character.toUpperCase(dia.charAt(0)) + dia.substring(1) + (inicio.isEmpty() ? "" : " · " + inicio + (fin.isEmpty() ? "" : "–" + fin));
                    lugar = e.optString("lugar", "");
                    if (lugar.isEmpty()) lugar = concierto ? "Concierto de Resakon" : "Ensayo de Resakon";
                    String mia = e.optString("mia", "");
                    int van = e.optInt("van", 0);
                    String tu = "si".equals(mia) ? "✓ Vas" : "tarde".equals(mia) ? "⏱ Llegas tarde" : "no".equals(mia) ? "✕ No puedes" : "¿Vas? Responde en la app";
                    estado = tu + (van > 0 ? "  ·  " + van + (van == 1 ? " va" : " van") : "");
                    break;
                }
            }
        } catch (Exception e) {
            // datos raros: se queda el texto por defecto
        }
        v.setTextViewText(R.id.w_kicker, kicker);
        v.setTextViewText(R.id.w_cuando, cuando);
        v.setTextViewText(R.id.w_lugar, lugar);
        v.setTextViewText(R.id.w_estado, estado);

        Intent abrir = context.getPackageManager().getLaunchIntentForPackage(context.getPackageName());
        if (abrir != null) {
            abrir.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
            PendingIntent pi = PendingIntent.getActivity(context, 0, abrir, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
            v.setOnClickPendingIntent(R.id.w_raiz, pi);
        }
        manager.updateAppWidget(id, v);
    }

    static String diasHasta(Date d) {
        Calendar hoy = Calendar.getInstance();
        hoy.set(Calendar.HOUR_OF_DAY, 0); hoy.set(Calendar.MINUTE, 0); hoy.set(Calendar.SECOND, 0); hoy.set(Calendar.MILLISECOND, 0);
        Calendar dia = Calendar.getInstance();
        dia.setTime(d);
        dia.set(Calendar.HOUR_OF_DAY, 0); dia.set(Calendar.MINUTE, 0); dia.set(Calendar.SECOND, 0); dia.set(Calendar.MILLISECOND, 0);
        long n = Math.round((dia.getTimeInMillis() - hoy.getTimeInMillis()) / 86400000.0);
        if (n <= 0) return "HOY";
        if (n == 1) return "MAÑANA";
        return "EN " + n + " DÍAS";
    }
}
