package tz.uchumika.salama;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(SalamaDevicePlugin.class);
        super.onCreate(savedInstanceState);
    }
}
