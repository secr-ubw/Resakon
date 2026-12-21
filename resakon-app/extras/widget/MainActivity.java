package com.resakon.app;

import android.os.Bundle;

import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        // Plugin propio: ensayos en el calendario del móvil
        registerPlugin(CalendarioPlugin.class);
        // Plugin propio: icono de temporada (Navidad, Fallas…)
        registerPlugin(IconoPlugin.class);
        super.onCreate(savedInstanceState);
    }

    @Override
    public void onPause() {
        super.onPause();
        // Al salir de la app, el widget de la pantalla de inicio se pone al día
        ProximoEnsayoWidget.actualizarTodos(this);
    }

    @Override
    public void onStop() {
        super.onStop();
        // Ya no se ve la app: es el momento de cambiar el icono de temporada si toca
        if (!isChangingConfigurations()) IconoPlugin.aplicar(this);
    }
}
