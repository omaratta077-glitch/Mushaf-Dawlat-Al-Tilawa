#!/usr/bin/env bash
set -eu
cd "$(dirname "$0")"
[ -f assets/madani/page604.png ] && [ -f assets/zones.js ] || python3 prepare_pages.py
B=${BUILD_TOOLS:-$ANDROID_HOME/build-tools/35.0.0}
A=${PLATFORM:-$ANDROID_HOME/platforms/android-35/android.jar}
mkdir -p out/classes
if [ -n "${ECJ:-}" ];then java -jar "$ECJ" -8 -proc:none -nowarn -classpath "$A" -d out/classes src/*.java
else javac -source 8 -target 8 -classpath "$A" -d out/classes src/*.java; fi
"$B/d8" --min-api 26 --lib "$A" --output out out/classes/com/alatta/dawlattilawa/*.class
"$B/aapt2" compile --dir res -o out/resources.zip
"$B/aapt2" link -I "$A" --manifest AndroidManifest.xml -A assets -o out/base.apk out/resources.zip
(cd out && zip -q base.apk classes.dex)
"$B/zipalign" -f 4 out/base.apk out/aligned.apk
"$B/apksigner" sign --ks "$KEYSTORE" --ks-pass env:STOREPASS --out out/Tilawa.apk out/aligned.apk
"$B/apksigner" verify --verbose out/Tilawa.apk
