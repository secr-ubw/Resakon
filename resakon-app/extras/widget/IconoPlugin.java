package com.resakon.app;

import android.content.ComponentName;
import android.content.Context;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/**
 * Icono de temporada (Navidad, Fallas…). Cada icono es un <activity-alias> del AndroidManifest:
 * solo uno está activo a la vez. La app pide el cambio y se aplica al salir de ella (onStop),
 * porque algunos móviles cierran la app al cambiar el icono.
 */
@CapacitorPlugin(name = "IconoResakon")
public class IconoPlugin extends Plugin {
    static final String[] ICONOS = { "normal", "navidad", "anonuevo", "reyes", "sanvalentin", "fallas", "pascua", "santjoan", "verano", "halloween", "aniversario" };
    static final String PREF = "resakon_icono";

    static String alias(String k) { return "com.resakon.app.Icono_" + k; }
    static boolean valido(String k) { for (String i : ICONOS) if (i.equals(k)) return true; return false; }

    static String actual(Context c) {
        PackageManager pm = c.getPackageManager();
        for (String k : ICONOS) {
            int st = pm.getComponentEnabledSetting(new ComponentName(c, alias(k)));
            if (st == PackageManager.COMPONENT_ENABLED_STATE_ENABLED) return k;
        }
        return "normal";   // el alias normal viene activado por defecto
    }

    /** Aplica el icono pendiente (si lo hay). Primero activa el nuevo y luego apaga el resto, para que nunca falte el icono. */
    static void aplicar(Context c) {
        try {
            SharedPreferences p = c.getSharedPreferences(PREF, Context.MODE_PRIVATE);
            String k = p.getString("pendiente", null);
            if (k == null || !valido(k)) return;
            p.edit().remove("pendiente").apply();
            if (k.equals(actual(c))) return;
            PackageManager pm = c.getPackageManager();
            pm.setComponentEnabledSetting(new ComponentName(c, alias(k)), PackageManager.COMPONENT_ENABLED_STATE_ENABLED, PackageManager.DONT_KILL_APP);
            for (String o : ICONOS) {
                if (o.equals(k)) continue;
                pm.setComponentEnabledSetting(new ComponentName(c, alias(o)), PackageManager.COMPONENT_ENABLED_STATE_DISABLED, PackageManager.DONT_KILL_APP);
            }
        } catch (Exception e) { /* si el móvil no deja, se queda el icono que había */ }
    }

    @PluginMethod
    public void poner(PluginCall call) {
        String k = call.getString("nombre", "normal");
        if (!valido(k)) k = "normal";
        String act = actual(getContext());
        SharedPreferences.Editor ed = getContext().getSharedPreferences(PREF, Context.MODE_PRIVATE).edit();
        if (k.equals(act)) ed.remove("pendiente"); else ed.putString("pendiente", k);
        ed.apply();
        JSObject r = new JSObject();
        r.put("actual", act);
        r.put("pendiente", k.equals(act) ? null : k);
        call.resolve(r);
    }

    @PluginMethod
    public void estado(PluginCall call) {
        JSObject r = new JSObject();
        r.put("actual", actual(getContext()));
        r.put("pendiente", getContext().getSharedPreferences(PREF, Context.MODE_PRIVATE).getString("pendiente", null));
        call.resolve(r);
    }
}
