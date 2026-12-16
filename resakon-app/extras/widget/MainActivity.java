package com.resakon.app;

import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onPause() {
        super.onPause();
        // Al salir de la app, el widget de la pantalla de inicio se pone al día
        ProximoEnsayoWidget.actualizarTodos(this);
    }
}
