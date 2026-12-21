package com.resakon.app;

import android.content.Intent;
import android.os.Bundle;

import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    // true mientras hay abierta otra pantalla que devuelve algo (elegir una foto, la cámara…)
    private boolean esperando = false;

    @Override
    public void onCreate(Bundle savedInstanceState) {
        // Plugin propio: ensayos en el calendario del móvil
        registerPlugin(CalendarioPlugin.class);
        // Plugin propio: icono de temporada (Navidad, Fallas…)
        registerPlugin(IconoPlugin.class);
        super.onCreate(savedInstanceState);
    }

    @Override
    public void startActivityForResult(Intent intent, int requestCode, Bundle options) {
        esperando = true;
        super.startActivityForResult(intent, requestCode, options);
    }

    @Override
    public void onResume() {
        super.onResume();
        esperando = false;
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
        // (pero no mientras se elige una foto: algunos móviles cierran la app al cambiarlo)
        if (!isChangingConfigurations() && !esperando) IconoPlugin.aplicar(this);
    }
}
