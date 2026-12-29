#!/bin/sh
# Builds dist/Uchumika-Salama-Setup.exe and dist/Uchumika-Salama-Portable.exe (needs makensis). Run "npm run build" first.
# A bundled node.exe serves the app on this computer, and Edge or Chrome shows it in its own window.
set -e
cd "$(dirname "$0")"
VERSION=$(node -p "require('../package.json').version")
rm -rf stage && mkdir -p stage/node stage/app ../dist
if [ ! -f node.exe ]; then npm pack node-win-x64@22.23.5 >/dev/null && tar xzf node-win-x64-22.23.5.tgz && mv package/bin/node.exe node.exe && rm -rf package node-win-x64-22.23.5.tgz; fi
cp node.exe stage/node/node.exe
cp salama.ico stage/salama.ico
cp -r ../www stage/app/www && rm -f stage/app/www/sw.js
cp launcher.js desk.ps1 salama.ico stage/app/
node -e "require('fs').writeFileSync('stage/app/package.json', JSON.stringify({name:'uchumika-salama-windows',version:'$VERSION',private:true}))"
for f in starter installer portable; do makensis -V2 -DVERSION=$VERSION $f.nsi; done
