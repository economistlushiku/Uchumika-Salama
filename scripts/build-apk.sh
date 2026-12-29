#!/bin/sh
# Makes UchumikaSalama.apk (and .aab for Google Play).
set -e
npm install
npm run build
npx cap add android
node scripts/android-native.mjs
npx @capacitor/assets generate --android --iconBackgroundColor "#173f9c" --splashBackgroundColor "#ffc51e" --iconBackgroundColorDark "#173f9c" --splashBackgroundColorDark "#ffc51e" || echo "Icon step skipped"
npx cap sync android
cd android && chmod +x gradlew
./gradlew assembleRelease bundleRelease --no-daemon || (echo "Retrying after a pause"; sleep 45; ./gradlew assembleRelease bundleRelease --no-daemon --refresh-dependencies)
cp app/build/outputs/apk/release/app-release.apk ../UchumikaSalama.apk
cp app/build/outputs/bundle/release/app-release.aab ../UchumikaSalama.aab
