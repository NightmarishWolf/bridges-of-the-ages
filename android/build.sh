#!/bin/bash
# Builds the Android app into android/out/: an .apk to install by hand, with everything, and an .aab to upload to Google Play,
# which only has the ten ages (the 'ages' edition, see ONLY_AGES in js/main.js). Needs, on Debian or Ubuntu:
#   apt install openjdk-21-jdk-headless zip aapt apksigner zipalign dalvik-exchange android-sdk-platform-23
# ANDROID_JAR is Android 16's android.jar to compile with, from the SDK or https://repo1.maven.org/maven2/org/robolectric/android-all/
# BUNDLETOOL is the jar from https://github.com/google/bundletool/releases (leave it out to skip the .aab)
# KEY is the keystore that signs the app (full path) and KEY_PASS its password. Phones and Google Play only accept an
# update signed with the same key, so never lose it, and never commit it.
set -euo pipefail
cd "$(dirname "$0")"
: "${ANDROID_JAR:?set ANDROID_JAR}" "${KEY:?set KEY to the keystore}" "${KEY_PASS:?set KEY_PASS to its password}"; export KEY_PASS
code=$(git rev-list --count HEAD); name=${VERSION:-1.1.$code}; w=out/work
rm -rf ./out; mkdir -p out/work/{assets,classes,gen,base/manifest,base/dex}
../tools/gamefiles.sh | while read -r f; do echo "$(git hash-object --no-filters "../$f") $f"; mkdir -p "$w/assets/$(dirname "$f")"; cp "../$f" "$w/assets/$f"; done > out/files.txt
mv out/files.txt $w/assets/; echo all > $w/assets/edition.txt; cp -r fonts $w/assets/      # the list has git's name for each file's content, so the app can tell which ones changed
rm -r out/work/assets/audio      # listed, but fetched by the app: it would make the download 35 MB instead of 1
aapt2 compile --dir res -o $w/res.zip
link() { aapt2 link -I /usr/lib/android-sdk/platforms/android-23/android.jar --manifest AndroidManifest.xml --min-sdk-version 26 --target-sdk-version 36 --version-code "$code" --version-name "$name" "$@" $w/res.zip; }
link -A $w/assets --java $w/gen -o $w/plain.apk
javac -nowarn -Xlint:-options --release 8 -encoding UTF-8 -cp "$ANDROID_JAR" -d $w/classes $(find src -name '*.java')
dalvik-exchange --dex --min-sdk-version=26 --output=$w/classes.dex $w/classes
(cd $w && zip -q plain.apk classes.dex)
zipalign -f 4 $w/plain.apk $w/aligned.apk
apksigner sign --ks "$KEY" --ks-pass env:KEY_PASS --v4-signing-enabled false --out out/bridges-of-the-ages.apk $w/aligned.apk
apksigner verify --min-sdk-version 26 out/bridges-of-the-ages.apk && echo "$name: android/out/bridges-of-the-ages.apk"
[ -n "${BUNDLETOOL:-}" ] || exit 0
echo ages > $w/assets/edition.txt; link --proto-format -o $w/proto.apk; (cd $w/base && unzip -q ../proto.apk && mv AndroidManifest.xml manifest/ && cp ../classes.dex dex/ && cp -r ../assets . && zip -qr ../base.zip .)
java -jar "$BUNDLETOOL" build-bundle --modules=$w/base.zip --output=out/bridges-of-the-ages.aab
jarsigner -keystore "$KEY" -storepass:env KEY_PASS -sigalg SHA256withRSA -digestalg SHA-256 out/bridges-of-the-ages.aab bridges > $w/sign.log
echo "$name: android/out/bridges-of-the-ages.aab"
