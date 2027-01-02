#!/bin/bash
# Builds the Windows app and its installer into desktop/out/, on Linux. Needs: apt install nsis unzip curl, and Node with npm
set -euo pipefail
cd "$(dirname "$0")"; E=45.8.3; V=${VERSION:-1.1.$(git rev-list --count HEAD)}; cache=${CACHE:-$HOME/.cache/bridges-electron}; mkdir -p "$cache"
rm -rf ./out; mkdir -p out/app/game out/win
../tools/gamefiles.sh | while read -r f; do mkdir -p "out/app/game/$(dirname "$f")"; cp "../$f" "out/app/game/$f"; echo "$(git hash-object --no-filters "../$f") $f"; done > out/files.txt
mv out/files.txt out/app/game/; cp -r ../android/fonts out/app/game/; cp main.cjs preload.cjs game.cjs saves.cjs icon.png out/app/; sed "s/\"1.1.0\"/\"$V\"/" package.json > out/app/package.json
zip=electron-v$E-win32-x64.zip; base=https://github.com/electron/electron/releases/download/v$E
[ -f "$cache/$zip" ] || { curl -fsSL "$base/$zip" -o "$cache/$zip.part"; mv "$cache/$zip.part" "$cache/$zip"; }
curl -fsSL "$base/SHASUMS256.txt" | grep " \*$zip\$" | (cd "$cache" && sha256sum -c -)
unzip -q "$cache/$zip" -d out/win; find out/win/locales -name '*.pak' ! -name 'en-US.pak' -delete; rm out/win/resources/default_app.asar
cp -r out/app out/win/resources/app; mv out/win/electron.exe "out/win/Bridges of the Ages.exe"
[ -d "$cache/node_modules/resedit" ] || npm install --silent --no-audit --no-fund --prefix "$cache" resedit@2
CACHE="$cache" V="$V" node brand.mjs
makensis -V2 "-DVERSION=$V" -DFILES=out/win "-DOUT=out/Bridges-of-the-Ages-Setup.exe" -NOCD installer.nsi
ls -l out/*.exe
