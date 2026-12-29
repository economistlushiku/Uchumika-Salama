package tz.uchumika.salama;

import android.Manifest;
import android.content.Intent;
import android.os.Build;
import android.provider.Settings;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;

/** Small bridges to the phone: the closed-app service, the bus location during a trip, battery settings and sharing. */
@CapacitorPlugin(name = "SalamaDevice", permissions = {
    @Permission(alias = "location", strings = { Manifest.permission.ACCESS_FINE_LOCATION, Manifest.permission.ACCESS_COARSE_LOCATION }),
    @Permission(alias = "notify", strings = { "android.permission.POST_NOTIFICATIONS" })
})
public class SalamaDevicePlugin extends Plugin {
    @PluginMethod
    public void askNotify(PluginCall call) {
        if (Build.VERSION.SDK_INT >= 33 && getPermissionState("notify") != PermissionState.GRANTED) requestPermissionForAlias("notify", call, "done");
        else call.resolve();
    }

    @PermissionCallback
    private void done(PluginCall call) { call.resolve(); }

    @PluginMethod
    public void background(PluginCall call) {
        SalamaService.set(getContext(), Boolean.TRUE.equals(call.getBoolean("on", false)), call.getString("title", "Uchumika Salama"), call.getString("text", ""));
        call.resolve();
    }

    /** Asked only when a matron or driver starts a trip. */
    @PluginMethod
    public void trip(PluginCall call) {
        if (!Boolean.TRUE.equals(call.getBoolean("on", false))) { SalamaService.trip(getContext(), false, ""); ok(call, true); return; }
        if (getPermissionState("location") != PermissionState.GRANTED) requestPermissionForAlias("location", call, "located");
        else located(call);
    }

    @PermissionCallback
    private void located(PluginCall call) {
        boolean yes = getPermissionState("location") == PermissionState.GRANTED;
        if (yes) SalamaService.trip(getContext(), true, call.getString("text", ""));
        ok(call, yes);
    }

    private void ok(PluginCall call, boolean v) { JSObject r = new JSObject(); r.put("ok", v); call.resolve(r); }

    @PluginMethod
    public void battery(PluginCall call) {
        try { getActivity().startActivity(new Intent(Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS)); }
        catch (Exception e) { getActivity().startActivity(new Intent(Settings.ACTION_SETTINGS)); }
        call.resolve();
    }

    @PluginMethod
    public void share(PluginCall call) {
        Intent i = new Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, call.getString("text", ""));
        getActivity().startActivity(Intent.createChooser(i, null));
        call.resolve();
    }
}
