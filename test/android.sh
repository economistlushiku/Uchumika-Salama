#!/bin/bash
# Installs the app, opens it, runs the closed-app service with a trip, removes the app from the screen, and checks the service lives on.
P=tz.uchumika.salama; bad=0
ok() { if eval "$2"; then echo "PASS $1"; else echo "FAIL $1"; bad=1; fi; }
adb install -r UchumikaSalama.apk; for x in POST_NOTIFICATIONS ACCESS_FINE_LOCATION ACCESS_COARSE_LOCATION; do adb shell pm grant $P android.permission.$x; done; adb logcat -c
adb shell am start -W -n $P/.MainActivity; sleep 25
adb exec-out screencap -p > phone.png; for i in 1 2 3; do adb shell uiautomator dump /sdcard/w.xml; adb shell cat /sdcard/w.xml > w.xml; grep -q 'Salama' w.xml && break; sleep 5; done; grep -oE '(text|content-desc)="[^"]{3,}"' w.xml | head -14; adb logcat -d | grep -E 'chromium.*CONSOLE|Capacitor' | tail -5
ok "first screen shows" "grep -q 'Uchumika Salama' w.xml && grep -qE 'Sign in|Not connected yet' w.xml"
ok "no sample people" "! grep -qiE 'sample|demo|Mfano' w.xml"
ok "closed to debugging tools" "! adb shell run-as $P id 2>/dev/null | grep -q uid="
adb shell am force-stop $P; adb root; sleep 4; adb wait-for-device
adb shell "D=/data/data/$P; mkdir -p \$D/shared_prefs; cat > \$D/shared_prefs/salama-service.xml; chown -R \$(stat -c %u:%g \$D) \$D/shared_prefs; restorecon -R \$D/shared_prefs" <<'X'
<?xml version='1.0' encoding='utf-8' standalone='yes' ?>
<map><boolean name="on" value="true" /><boolean name="trip" value="true" /><boolean name="hold" value="true" /><string name="title">Test</string><string name="text">On</string><string name="tripText">Trip</string></map>
X
adb shell am start -W -n $P/.MainActivity; sleep 10; adb shell am start-foreground-service -n $P/.SalamaService; sleep 8; adb emu geo fix 39.22 -6.73; sleep 7
adb logcat -d | grep -E "SalamaService|chromium.*CONSOLE" | tail -12
ok "location is read during a trip" "adb shell dumpsys location | grep -A4 -i 'gps provider' -m1 >/dev/null && adb shell dumpsys location | grep -q $P"
if ! adb logcat -d | grep -q 'Background page ready'; then echo "background page did not finish"; fi
ok "background page loaded" "adb logcat -d | grep -q 'Background page ready'"
T=$(adb shell dumpsys activity activities | grep -oE "Task\{[^}]*$P[^}]*\}|Task\{[^ ]+ #[0-9]+ [^}]*$P" | grep -oE '#[0-9]+' | head -1 | tr -d '#')
adb shell am stack remove "$T" 2>&1 | head -2; adb shell cmd activity task remove "$T" 2>&1 | head -2; sleep 6
ok "service still runs after the app is removed" "adb shell dumpsys activity services $P | grep -q 'isForeground=true'"
ok "no crash" "! adb logcat -d | grep -A12 'FATAL EXCEPTION' | grep $P"
adb logcat -d | grep -E "Killing [0-9]+:$P|has died|Force stopping|FATAL|Fatal signal|AndroidRuntime|lowmemory|libc *: |DEBUG  *: " | grep -vE 'app_process|VM exiting|com.android.internal.os' | tail -30
exit $bad
