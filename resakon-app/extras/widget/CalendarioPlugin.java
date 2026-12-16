package com.resakon.app;

import android.Manifest;
import android.content.ContentResolver;
import android.content.ContentValues;
import android.database.Cursor;
import android.graphics.Color;
import android.net.Uri;
import android.provider.CalendarContract;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;

import org.json.JSONObject;

import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.Locale;
import java.util.TimeZone;

/**
 * Calendario «Resakon» en el propio móvil (sin pasar por Google).
 * Crea un calendario local de solo lectura y, cada vez que la app tiene datos nuevos,
 * borra sus eventos y vuelve a meter los ensayos y conciertos. Solo toca su propio calendario.
 */
@CapacitorPlugin(name = "CalendarioResakon", permissions = {
    @Permission(alias = "calendario", strings = { Manifest.permission.READ_CALENDAR, Manifest.permission.WRITE_CALENDAR })
})
public class CalendarioPlugin extends Plugin {
    static final String CUENTA = "Resakon";

    @PluginMethod
    public void sincronizar(PluginCall call) {
        if (getPermissionState("calendario") != PermissionState.GRANTED) {
            if (Boolean.TRUE.equals(call.getBoolean("pedir", false))) requestPermissionForAlias("calendario", call, "trasPermiso");
            else call.reject("Sin permiso de calendario", "PERMISO");
            return;
        }
        enSegundoPlano(call);
    }

    @PermissionCallback
    private void trasPermiso(PluginCall call) {
        if (getPermissionState("calendario") == PermissionState.GRANTED) enSegundoPlano(call);
        else call.reject("Permiso de calendario denegado", "PERMISO");
    }

    @PluginMethod
    public void quitar(PluginCall call) {
        if (getPermissionState("calendario") != PermissionState.GRANTED) { call.resolve(); return; }
        new Thread(() -> {
            try {
                getContext().getContentResolver().delete(comoCuenta(CalendarContract.Calendars.CONTENT_URI),
                    CalendarContract.Calendars.ACCOUNT_NAME + "=? AND " + CalendarContract.Calendars.ACCOUNT_TYPE + "=?",
                    new String[] { CUENTA, CalendarContract.ACCOUNT_TYPE_LOCAL });
                call.resolve();
            } catch (Exception e) {
                call.reject("No se pudo quitar: " + e.getMessage());
            }
        }).start();
    }

    @PluginMethod
    public void estado(PluginCall call) {
        JSObject r = new JSObject();
        r.put("permiso", getPermissionState("calendario") == PermissionState.GRANTED);
        call.resolve(r);
    }

    private void enSegundoPlano(PluginCall call) {
        new Thread(() -> {
            try {
                call.resolve(volcar(call.getArray("eventos", new JSArray())));
            } catch (Exception e) {
                call.reject("No se pudo escribir en el calendario: " + e.getMessage());
            }
        }).start();
    }

    private JSObject volcar(JSArray eventos) throws Exception {
        ContentResolver cr = getContext().getContentResolver();
        long cal = calendario(cr);
        Uri evUri = comoCuenta(CalendarContract.Events.CONTENT_URI);
        cr.delete(evUri, CalendarContract.Events.CALENDAR_ID + "=?", new String[] { String.valueOf(cal) });
        String zona = TimeZone.getDefault().getID();
        SimpleDateFormat dia = new SimpleDateFormat("yyyy-MM-dd", Locale.US);
        dia.setTimeZone(TimeZone.getTimeZone("UTC"));
        int n = 0;
        for (int i = 0; i < eventos.length(); i++) {
            JSONObject e = eventos.getJSONObject(i);
            ContentValues v = new ContentValues();
            v.put(CalendarContract.Events.CALENDAR_ID, cal);
            v.put(CalendarContract.Events.TITLE, e.optString("titulo", "Resakon"));
            v.put(CalendarContract.Events.EVENT_LOCATION, e.optString("lugar", ""));
            v.put(CalendarContract.Events.DESCRIPTION, e.optString("notas", ""));
            if (e.optBoolean("todoDia", false)) {
                Date d = dia.parse(e.optString("fecha", ""));
                if (d == null) continue;
                v.put(CalendarContract.Events.ALL_DAY, 1);
                v.put(CalendarContract.Events.DTSTART, d.getTime());
                v.put(CalendarContract.Events.DTEND, d.getTime() + 86400000L);
                v.put(CalendarContract.Events.EVENT_TIMEZONE, "UTC");
            } else {
                long ini = e.optLong("inicio", 0), fin = e.optLong("fin", 0);
                if (ini <= 0) continue;
                v.put(CalendarContract.Events.DTSTART, ini);
                v.put(CalendarContract.Events.DTEND, fin > ini ? fin : ini + 7200000L);
                v.put(CalendarContract.Events.EVENT_TIMEZONE, zona);
            }
            if (cr.insert(evUri, v) != null) n++;
        }
        JSObject r = new JSObject();
        r.put("n", n);
        return r;
    }

    /** Busca el calendario «Resakon» del móvil y, si no existe, lo crea. */
    private long calendario(ContentResolver cr) throws Exception {
        String[] col = { CalendarContract.Calendars._ID };
        try (Cursor c = cr.query(CalendarContract.Calendars.CONTENT_URI, col,
                CalendarContract.Calendars.ACCOUNT_NAME + "=? AND " + CalendarContract.Calendars.ACCOUNT_TYPE + "=?",
                new String[] { CUENTA, CalendarContract.ACCOUNT_TYPE_LOCAL }, null)) {
            if (c != null && c.moveToFirst()) return c.getLong(0);
        }
        ContentValues v = new ContentValues();
        v.put(CalendarContract.Calendars.ACCOUNT_NAME, CUENTA);
        v.put(CalendarContract.Calendars.ACCOUNT_TYPE, CalendarContract.ACCOUNT_TYPE_LOCAL);
        v.put(CalendarContract.Calendars.NAME, "resakon");
        v.put(CalendarContract.Calendars.CALENDAR_DISPLAY_NAME, "Resakon");
        v.put(CalendarContract.Calendars.CALENDAR_COLOR, Color.parseColor("#1F4FFF"));
        v.put(CalendarContract.Calendars.CALENDAR_ACCESS_LEVEL, CalendarContract.Calendars.CAL_ACCESS_READ);
        v.put(CalendarContract.Calendars.OWNER_ACCOUNT, CUENTA);
        v.put(CalendarContract.Calendars.VISIBLE, 1);
        v.put(CalendarContract.Calendars.SYNC_EVENTS, 1);
        v.put(CalendarContract.Calendars.CALENDAR_TIME_ZONE, TimeZone.getDefault().getID());
        Uri u = cr.insert(comoCuenta(CalendarContract.Calendars.CONTENT_URI), v);
        if (u == null) throw new Exception("el móvil no deja crear el calendario");
        return Long.parseLong(u.getLastPathSegment());
    }

    private static Uri comoCuenta(Uri uri) {
        return uri.buildUpon()
            .appendQueryParameter(CalendarContract.CALLER_IS_SYNCADAPTER, "true")
            .appendQueryParameter(CalendarContract.Calendars.ACCOUNT_NAME, CUENTA)
            .appendQueryParameter(CalendarContract.Calendars.ACCOUNT_TYPE, CalendarContract.ACCOUNT_TYPE_LOCAL)
            .build();
    }
}
