package tz.uchumika.salama;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

/** Starts notifications again after the phone restarts or the app is updated, if the person left them on. */
public class BootReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context c, Intent i) { SalamaService.resume(c); }
}
