#!/bin/bash
# Builds the Android app into android/out/. Needs, on Debian or Ubuntu:
#   apt install openjdk-21-jdk-headless zip aapt apksigner zipalign dalvik-exchange android-sdk-platform-23
# KEY is the keystore that signs the app (full path) and KEY_PASS its password. Phones only accept an update
# signed with the same key, so never lose it, and never commit it.
set -euo pipefail
cd "$(dirname "$0")"; sdk=${ANDROID_JAR:-/usr/lib/android-sdk/platforms/android-23/android.jar}
: "${KEY:?set KEY to the keystore}" "${KEY_PASS:?set KEY_PASS to its password}"; export KEY_PASS
code=$(git rev-list --count HEAD); name=${VERSION:-1.0.$code}
rm -rf ./out; mkdir -p out/work/{assets,classes,gen}
cp -r ../index.html ../js ../css ../audio ../vendor fonts out/work/assets/
# The packed files under git's name for their content, so the app can tell which ones changed
(cd out/work/assets && find index.html js css audio vendor -type f | LC_ALL=C sort | while read -r f; do echo "$(git hash-object --no-filters "$f") $f"; done > files.txt)
rm -r out/work/assets/audio      # listed, but fetched by the app: it would make the download 35 MB instead of 1
aapt2 compile --dir res -o out/work/res.zip
aapt2 link -I "$sdk" --manifest AndroidManifest.xml --min-sdk-version 26 --target-sdk-version 34 --version-code "$code" --version-name "$name" -A out/work/assets --java out/work/gen -o out/work/plain.apk out/work/res.zip
javac -nowarn -Xlint:-options --release 8 -encoding UTF-8 -cp "$sdk" -d out/work/classes $(find src stub -name '*.java')
rm -r out/work/classes/android      # the stub
dalvik-exchange --dex --min-sdk-version=26 --output=out/work/classes.dex out/work/classes
(cd out/work && zip -q plain.apk classes.dex)
zipalign -f 4 out/work/plain.apk out/work/aligned.apk
apksigner sign --ks "$KEY" --ks-pass env:KEY_PASS --v4-signing-enabled false --out out/bridges-of-the-ages.apk out/work/aligned.apk
apksigner verify --min-sdk-version 26 out/bridges-of-the-ages.apk && echo "$name: android/out/bridges-of-the-ages.apk"
