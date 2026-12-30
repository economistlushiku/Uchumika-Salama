# Uchumika Salama

Web version (iPhone and computers): <https://economistlushiku.github.io/Uchumika-Salama/>

Know where every child is, from home to school and back. Android app, Windows program, and a web version for iPhones. English and Kiswahili.

Main administrator › registers schools and assistants. School leaders › classes, buses, routes, staff. Class teachers › students and the register. Matron, patron or driver › the bus. Parents › their own children.

## Part A: Firebase (done on 29 December 2026; kept here in case the project is ever rebuilt)

1. <https://console.firebase.google.com> › your Uchumika Salama project (use a project of its own, not one from another app).
2. **Authentication › Sign-in method › Email/Password**: switch on, save.
3. **Firestore Database › Create database**: production mode, a location near you (it cannot be changed later). Open **Rules**, delete what is there, paste all of `firestore.rules`, press **Publish**.
4. Gear icon › **Project settings › Your apps**: press **`</>`**, name it `Uchumika Salama`, register, and copy the values into `src/firebase-config.js`. They are not secret; the rules protect the data.

## Part B: signing key (once)

6. GitHub › **Settings › Secrets and variables › Actions › New repository secret**: `SIGN_KEY` and `SIGN_PASS`. Keep a private copy of both. If they are lost, the installed app can never be updated. Never put them in this repository.
7. **Actions › Build Uchumika Salama › Run workflow**. When it is green, **Releases** holds `UchumikaSalama.apk`, `Uchumika-Salama-Setup.exe` and `Uchumika-Salama-Portable.exe`.

## Part C: first use

8. Open the app, type the administrator email and a strong new password, press **Sign in**, then **Create the main administrator account**. Open the link in the email.
9. **Register school**, and send the starting password to the owner or head teacher.
10. They add classes, buses by plate number, and routes. Class teachers add students and say who comes by school bus. The matron, patron or driver then chooses the children of their own route, and sets each child's home on the map when they are there.

## Good to know

- **Every push** tests the security rules and a whole school day before anything is released.
- **Without internet** a signed-in phone keeps ticking children and sends the ticks later. Alerts to other people go out only when that phone is back online. Adding people and new passwords need a connection.
- **When the app is closed**, Android keeps a small permanent "on" message and notifies. Phones that stop background apps (Tecno, Infinix, itel, Xiaomi, Oppo, Vivo) need *Notification settings › Open battery settings* and Auto-start. *Force stop* ends it until the app is opened again. iPhones cannot be notified while closed.
- **On Windows** (10 or 11, with Edge or Chrome) the tray icon near the clock has Open and Quit. After closing the window it keeps notifying until Quit. The Windows files are not signed by a paid certificate, so SmartScreen may warn the first time.
- **Time**: every phone uses East Africa Time, corrected from the server, so a phone with a wrong date still records on the right day.
- **When `firestore.rules` changes**, publish it in Firebase first (Part A, step 3). The build stops until that is done; `rules/v2` in the rules is the version it looks for.
- **Homes on the map** are visible to the child's bus staff, class teacher and the school office only.
- **Location** is read only on the matron's or driver's phone, only during a trip, and deleted when the trip ends.
- **Free plan limits**: 50,000 reads and 20,000 writes a day for all schools together. Watch **Usage** in Firebase and move to the paid plan before it fills up: when it is full, the app stops working until the next day.
- **Backups**: the free plan has none. The paid Blaze plan adds daily backups; switch it on before several schools depend on the app.
- The map uses OpenFreeMap (OpenStreetMap data).
- This app helps people; it does not replace counting children and walking through the bus.
