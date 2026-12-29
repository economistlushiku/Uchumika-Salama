// Permissions, the closed-app service, version numbers and signing.
import fs from 'node:fs';
const mf = 'android/app/src/main/AndroidManifest.xml'; let m = fs.readFileSync(mf, 'utf8');
if (!m.includes('SalamaService')) {
  m = m.replace('</manifest>', ['ACCESS_FINE_LOCATION', 'ACCESS_COARSE_LOCATION', 'POST_NOTIFICATIONS', 'VIBRATE', 'FOREGROUND_SERVICE', 'FOREGROUND_SERVICE_SPECIAL_USE', 'FOREGROUND_SERVICE_LOCATION', 'RECEIVE_BOOT_COMPLETED'].map(p => `    <uses-permission android:name="android.permission.${p}" />\n`).join('') + '    <uses-feature android:name="android.hardware.location.gps" android:required="false" />\n</manifest>')
    .replace('</application>', `    <service android:name=".SalamaService" android:exported="false" android:stopWithTask="false" android:foregroundServiceType="specialUse|location">
            <property android:name="android.app.PROPERTY_SPECIAL_USE_FGS_SUBTYPE" android:value="Tells parents and school staff at once when a child boards, arrives, or cannot be found on the way between home and school" />
        </service>
        <receiver android:name=".BootReceiver" android:exported="false">
            <intent-filter>
                <action android:name="android.intent.action.BOOT_COMPLETED" />
                <action android:name="android.intent.action.MY_PACKAGE_REPLACED" />
            </intent-filter>
        </receiver>
    </application>`).replace(/android:allowBackup="true"/, 'android:allowBackup="false"');
  fs.writeFileSync(mf, m);
}
for (const f of fs.readdirSync('native/java')) fs.copyFileSync('native/java/' + f, 'android/app/src/main/java/tz/uchumika/salama/' + f);
fs.mkdirSync('android/app/src/main/res/drawable', { recursive: true }); fs.copyFileSync('native/res/drawable/ic_salama_stat.xml', 'android/app/src/main/res/drawable/ic_salama_stat.xml');
// The private signing key lives only in GitHub's secrets. Without it (a test build) Android's own test key is used.
const gf = 'android/app/build.gradle'; let g = fs.readFileSync(gf, 'utf8');
const key = process.env.SIGN_KEY; if (key) fs.writeFileSync('android/app/release.p12', Buffer.from(key, 'base64'));
if (!g.includes('signingConfigs')) g = g.replace(/buildTypes\s*\{/, (key ? `signingConfigs {
        release { storeFile file('release.p12'); storeType 'pkcs12'; storePassword System.getenv('SIGN_PASS'); keyAlias 'salama'; keyPassword System.getenv('SIGN_PASS') }
    }
    ` : '') + 'buildTypes {').replace(/release\s*\{(?!\s*storeFile)/, `release {\n            signingConfig signingConfigs.${key ? 'release' : 'debug'}`);
const v = JSON.parse(fs.readFileSync('package.json', 'utf8')).version, code = 100 + Number(process.env.GITHUB_RUN_NUMBER || 0);
g = g.replace(/versionCode\s+\d+/, 'versionCode ' + code).replace(/versionName\s+"[^"]*"/, `versionName "${v}"`);
fs.writeFileSync(gf, g); console.log('Android ready', v, code, key ? 'release key' : 'test key');
