package tz.uchumika.salama;

import android.Manifest;
import android.annotation.SuppressLint;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.content.pm.ServiceInfo;
import android.location.Location;
import android.location.LocationListener;
import android.location.LocationManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.util.Log;
import android.webkit.JavascriptInterface;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import androidx.core.app.NotificationCompat;
import androidx.core.content.ContextCompat;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.util.Locale;

/**
 * Keeps Uchumika Salama working when the app is closed. It opens background.html in a WebView that nobody sees, at the
 * same address as the app, so it shares the sign-in and the offline store. During a trip on the matron's or driver's
 * phone it also passes the phone's location to that page. Location is never read outside a trip.
 */
public class SalamaService extends Service implements LocationListener {
    private static final String TAG = "SalamaService", ON = "salama-on", LOUD = "alerts", NORMAL = "updates", QUIET = "quiet";
    private static final int ID = 7001;
    private static int next = 7100;
    private final Handler ui = new Handler(Looper.getMainLooper());
    private WebView web;
    private boolean ready, listening;

    private static SharedPreferences prefs(Context c) { return c.getSharedPreferences("salama-service", Context.MODE_PRIVATE); }
    private static boolean wanted(Context c) { return prefs(c).getBoolean("on", false) || prefs(c).getBoolean("trip", false); }

    static void set(Context c, boolean on, String title, String text) {
        prefs(c).edit().putBoolean("on", on).putString("title", title).putString("text", text).apply();
        if (wanted(c)) resume(c); else c.stopService(new Intent(c, SalamaService.class));
    }

    static void trip(Context c, boolean on, String text) {
        prefs(c).edit().putBoolean("trip", on).putString("tripText", text).apply();
        if (wanted(c)) resume(c); else c.stopService(new Intent(c, SalamaService.class));
    }

    static void resume(Context c) {
        if (!wanted(c)) return;
        try { ContextCompat.startForegroundService(c, new Intent(c, SalamaService.class)); }
        catch (Exception e) { Log.w(TAG, "The phone did not allow the background service to start", e); }
    }

    @Override
    public IBinder onBind(Intent i) { return null; }

    private PendingIntent open() {
        Intent i = new Intent(this, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        return PendingIntent.getActivity(this, 0, i, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
    }

    @Override
    public void onCreate() {
        super.onCreate();
        if (Build.VERSION.SDK_INT < 26) return;
        NotificationManager nm = getSystemService(NotificationManager.class);
        NotificationChannel on = new NotificationChannel(ON, "Working in the background", NotificationManager.IMPORTANCE_LOW);
        on.setShowBadge(false);
        nm.createNotificationChannel(on);
        NotificationChannel loud = new NotificationChannel(LOUD, "Alerts and questions", NotificationManager.IMPORTANCE_HIGH);
        loud.enableVibration(true);
        loud.setVibrationPattern(new long[] { 0, 500, 250, 500, 250, 500 });
        nm.createNotificationChannel(loud);
        nm.createNotificationChannel(new NotificationChannel(NORMAL, "Bus, class and messages", NotificationManager.IMPORTANCE_HIGH));
        nm.createNotificationChannel(new NotificationChannel(QUIET, "Silent", NotificationManager.IMPORTANCE_LOW));
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        SharedPreferences p = prefs(this);
        boolean trip = p.getBoolean("trip", false) && ContextCompat.checkSelfPermission(this, Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED;
        Notification n = new NotificationCompat.Builder(this, ON).setSmallIcon(R.drawable.ic_salama_stat).setContentTitle(p.getString("title", "Uchumika Salama"))
            .setContentText(trip ? p.getString("tripText", "") : p.getString("text", "")).setOngoing(true).setSilent(true).setContentIntent(open()).build();
        if (!front(n, trip) && !(trip && front(n, trip = false))) { stopSelf(); return START_NOT_STICKY; }
        if (!wanted(this)) { stopSelf(); return START_NOT_STICKY; }
        if (web == null) load();
        listen(trip);
        return START_STICKY;
    }

    private boolean front(Notification n, boolean trip) {
        try {
            int type = trip ? ServiceInfo.FOREGROUND_SERVICE_TYPE_LOCATION : 0;
            if (Build.VERSION.SDK_INT >= 34) startForeground(ID, n, type | ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE);
            else if (Build.VERSION.SDK_INT >= 29 && trip) startForeground(ID, n, type);
            else startForeground(ID, n);
            return true;
        } catch (Exception e) { Log.w(TAG, "Could not stay in the background", e); return false; }
    }

    @SuppressLint("MissingPermission")
    private void listen(boolean on) {
        LocationManager lm = getSystemService(LocationManager.class);
        if (on == listening || lm == null) return;
        listening = on;
        if (!on) { lm.removeUpdates(this); return; }
        for (String p : new String[] { LocationManager.GPS_PROVIDER, LocationManager.NETWORK_PROVIDER })
            try { if (lm.getAllProviders().contains(p)) lm.requestLocationUpdates(p, 10000, 0, this, Looper.getMainLooper()); }
            catch (Exception e) { Log.w(TAG, "No location from " + p, e); }
    }

    @Override
    public void onLocationChanged(Location l) {
        if (web != null && ready) web.evaluateJavascript(String.format(Locale.US, "window.salamaGps&&salamaGps(%f,%f,%f,%f)", l.getLatitude(), l.getLongitude(), l.hasSpeed() ? l.getSpeed() : 0f, l.getAccuracy()), null);
    }

    @Override public void onStatusChanged(String p, int s, Bundle b) { }
    @Override public void onProviderEnabled(String p) { }
    @Override public void onProviderDisabled(String p) { }

    @SuppressLint("SetJavaScriptEnabled")
    private void load() {
        ready = false;
        try { web = new WebView(this); }
        catch (Exception e) { // the WebView is being updated
            Log.w(TAG, "WebView not ready", e);
            ui.postDelayed(() -> { if (web == null && wanted(this)) load(); }, 60000);
            return;
        }
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        web.addJavascriptInterface(new Js(), "SalamaBg");
        web.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) { return local(r.getUrl()); }

            @Override
            public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) { return !"localhost".equals(r.getUrl().getHost()); }

            @Override
            public void onPageFinished(WebView v, String url) { ready = true; Log.i(TAG, "Background page ready"); }

            @Override
            public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) {
                v.destroy();
                web = null;
                ui.postDelayed(() -> { if (web == null && wanted(SalamaService.this)) load(); }, 5000);
                return true;
            }
        });
        web.loadUrl("https://localhost/background.html");
    }

    /** The app's own files, at the address the app itself uses. Everything else goes to the internet as usual. */
    private WebResourceResponse local(Uri u) {
        if (!"localhost".equals(u.getHost())) return null;
        String path = u.getPath() == null ? "" : u.getPath();
        String mime = path.endsWith(".html") ? "text/html" : path.endsWith(".js") ? "text/javascript" : path.endsWith(".css") ? "text/css" : "application/octet-stream";
        try { return new WebResourceResponse(mime, mime.startsWith("text/") ? "utf-8" : null, getAssets().open("public" + path)); }
        catch (IOException e) { return new WebResourceResponse("text/plain", "utf-8", 404, "Not found", null, new ByteArrayInputStream(new byte[0])); }
    }

    private class Js {
        @JavascriptInterface
        public void notify(String title, String body, String mode, boolean urgent) {
            String ch = "quiet".equals(mode) ? QUIET : urgent ? LOUD : NORMAL;
            NotificationCompat.Builder b = new NotificationCompat.Builder(SalamaService.this, ch).setSmallIcon(R.drawable.ic_salama_stat).setContentTitle(title).setContentText(body)
                .setStyle(new NotificationCompat.BigTextStyle().bigText(body)).setAutoCancel(true).setContentIntent(open());
            if (ch.equals(QUIET)) b.setSilent(true); else b.setPriority(NotificationCompat.PRIORITY_HIGH).setDefaults(NotificationCompat.DEFAULT_ALL);
            if (urgent) b.setCategory(NotificationCompat.CATEGORY_ALARM).setVisibility(NotificationCompat.VISIBILITY_PRIVATE);
            getSystemService(NotificationManager.class).notify(next++, b.build());
        }

        /** Nobody is signed in: nothing to listen for. */
        @JavascriptInterface
        public void idle() { Log.i(TAG, "Nobody is signed in"); if (!prefs(SalamaService.this).getBoolean("hold", false)) ui.post(() -> { prefs(SalamaService.this).edit().putBoolean("on", false).putBoolean("trip", false).apply(); stopSelf(); }); }
    }

    @Override
    public void onDestroy() {
        listen(false);
        if (web != null) { web.destroy(); web = null; }
        super.onDestroy();
    }
}
