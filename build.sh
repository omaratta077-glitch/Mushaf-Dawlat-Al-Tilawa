#!/usr/bin/env bash
set -eu
cd "$(dirname "$0")"
if [ ! -f assets/madani/page604.png ] || [ ! -f assets/zones.js ]; then
  # prepare_pages.py يحتاج Pillow وpoppler-utils؛ بيئة GitHub لا تضمنهما،
  # فنثبّت الناقص تلقائيًا هنا (لا نملك تعديل ملف workflow).
  if ! python3 -c 'import PIL' 2>/dev/null; then
    python3 -m pip install --user --quiet Pillow 2>/dev/null \
      || python3 -m pip install --user --break-system-packages --quiet Pillow \
      || python3 -m pip install --break-system-packages --quiet Pillow
  fi
  python3 -c 'import PIL' || { echo "Pillow install failed" >&2; exit 1; }
  if ! command -v pdftoppm >/dev/null 2>&1 || ! command -v pdfinfo >/dev/null 2>&1; then
    if command -v apt-get >/dev/null 2>&1; then
      SUDO=""; [ "$(id -u)" -ne 0 ] && command -v sudo >/dev/null 2>&1 && SUDO=sudo
      $SUDO apt-get update -qq && $SUDO apt-get install -y -qq poppler-utils
    fi
  fi
  command -v pdftoppm >/dev/null 2>&1 && command -v pdfinfo >/dev/null 2>&1 \
    || { echo "poppler-utils (pdftoppm/pdfinfo) missing" >&2; exit 1; }
  python3 prepare_pages.py
fi
B=${BUILD_TOOLS:-$ANDROID_HOME/build-tools/35.0.0}
A=${PLATFORM:-$ANDROID_HOME/platforms/android-35/android.jar}
mkdir -p out/classes
if [ -n "${ECJ:-}" ];then java -jar "$ECJ" -8 -proc:none -nowarn -classpath "$A" -d out/classes src/*.java
else javac -source 8 -target 8 -classpath "$A" -d out/classes src/*.java; fi

# محرك التسميع Golden-Quran/tasmee-engine: مكتبة أندرويد على Maven Central
# (الكود Unlicense، النموذج CC BY-SA 4.0 — انظر assets/SOURCES-TASMEE.md).
# البناء اليدوي هنا بلا Gradle، فنجلب AAR واعتمادياته المتعدية (Kotlin stdlib
# وCoroutines) ونفكّها: classes.jar إلى d8، وassets/tasmee (النموذج ~25MB
# وجدول المقاطع) إلى أصول APK دون ضغط tsm، وlibtasmee.so إلى lib/<abi>.
# TASMEE_ENGINE=0 يبني كما قبل تمامًا، فيعمل التطبيق بتعرف SpeechRecognizer.
TASMEE_ENGINE=${TASMEE_ENGINE:-1}
TASMEE_VERSION=${TASMEE_VERSION:-0.4.7}
KOTLIN_VERSION=${KOTLIN_VERSION:-2.5.0}
COROUTINES_VERSION=${COROUTINES_VERSION:-1.11.0}
ANNOTATIONS_VERSION=${ANNOTATIONS_VERSION:-24.1.0}
MAVEN_CENTRAL=${MAVEN_CENTRAL:-https://repo1.maven.org/maven2}
DEX_INPUTS=(out/classes/com/alatta/dawlattilawa/*.class)
ASSETS_DIR=assets
if [ "$TASMEE_ENGINE" = 1 ]; then
  mkdir -p out/deps
  fetch(){ # fetch <مسار Maven> <ملف محلي> — تخزين مؤقت في out/deps
    [ -s "out/deps/$2" ] && return 0
    echo "fetch $1"
    curl -fL --retry 8 --retry-delay 20 --retry-all-errors -o "out/deps/$2.part" "$MAVEN_CENTRAL/$1"
    mv "out/deps/$2.part" "out/deps/$2"
  }
  fetch "org/goldenquran/tasmee-engine/$TASMEE_VERSION/tasmee-engine-$TASMEE_VERSION.aar" "tasmee-engine-$TASMEE_VERSION.aar"
  fetch "org/jetbrains/kotlin/kotlin-stdlib/$KOTLIN_VERSION/kotlin-stdlib-$KOTLIN_VERSION.jar" "kotlin-stdlib-$KOTLIN_VERSION.jar"
  fetch "org/jetbrains/kotlinx/kotlinx-coroutines-android/$COROUTINES_VERSION/kotlinx-coroutines-android-$COROUTINES_VERSION.jar" "coroutines-android-$COROUTINES_VERSION.jar"
  fetch "org/jetbrains/kotlinx/kotlinx-coroutines-core-jvm/$COROUTINES_VERSION/kotlinx-coroutines-core-jvm-$COROUTINES_VERSION.jar" "coroutines-core-jvm-$COROUTINES_VERSION.jar"
  fetch "org/jetbrains/annotations/$ANNOTATIONS_VERSION/annotations-$ANNOTATIONS_VERSION.jar" "annotations-$ANNOTATIONS_VERSION.jar"
  rm -rf out/tasmee-aar out/coroutines-android out/apk-lib out/apk-extra out/assets-merged
  mkdir -p out/tasmee-aar out/coroutines-android out/apk-lib/lib out/apk-extra out/assets-merged
  unzip -q -o "out/deps/tasmee-engine-$TASMEE_VERSION.aar" -d out/tasmee-aar
  unzip -q -o "out/deps/coroutines-android-$COROUTINES_VERSION.jar" -d out/coroutines-android
  for f in out/tasmee-aar/classes.jar out/tasmee-aar/assets/tasmee/model.tsm \
           out/tasmee-aar/assets/tasmee/word_spans.json out/coroutines-android/kotlinx/coroutines/android/AndroidDispatcherFactory.class; do
    [ -f "$f" ] || { echo "tasmee: missing $f in fetched AAR" >&2; exit 1; }
  done
  ls out/tasmee-aar/jni/*/libtasmee.so >/dev/null
  DEX_INPUTS+=(out/tasmee-aar/classes.jar "out/deps/coroutines-android-$COROUTINES_VERSION.jar"
               "out/deps/coroutines-core-jvm-$COROUTINES_VERSION.jar"
               "out/deps/kotlin-stdlib-$KOTLIN_VERSION.jar"
               "out/deps/annotations-$ANNOTATIONS_VERSION.jar")
  # أصول مدمجة: أصول التطبيق + assets/tasmee من AAR (روابط صلبة إن أمكن)
  cp -al assets/. out/assets-merged/ 2>/dev/null || cp -a assets/. out/assets-merged/
  rm -rf out/assets-merged/tasmee
  mkdir -p out/assets-merged/tasmee
  cp -a out/tasmee-aar/assets/tasmee/. out/assets-merged/tasmee/
  ASSETS_DIR=out/assets-merged
  # مكتبات أصلية وملفات ServiceLoader (Dispatchers.Main) التي يسقطها d8
  cp -a out/tasmee-aar/jni/. out/apk-lib/lib/
  unzip -q -o "out/deps/coroutines-core-jvm-$COROUTINES_VERSION.jar" 'META-INF/services/*' -d out/apk-extra || true
  if [ -d out/coroutines-android/META-INF/services ]; then
    mkdir -p out/apk-extra/META-INF/services
    cp -a out/coroutines-android/META-INF/services/. out/apk-extra/META-INF/services/
  fi
fi

rm -f out/classes*.dex
"$B/d8" --min-api 26 --lib "$A" --output out "${DEX_INPUTS[@]}"
"$B/aapt2" compile --dir res -o out/resources.zip
if [ "$TASMEE_ENGINE" = 1 ]; then
  # -0 tsm: النموذج يُقرأ مباشرة من APK، فيجب أن يبقى غير مضغوط
  "$B/aapt2" link -I "$A" --manifest AndroidManifest.xml -A "$ASSETS_DIR" -0 tsm -o out/base.apk out/resources.zip
else
  "$B/aapt2" link -I "$A" --manifest AndroidManifest.xml -A "$ASSETS_DIR" -o out/base.apk out/resources.zip
fi
(cd out && zip -q base.apk classes*.dex)
if [ "$TASMEE_ENGINE" = 1 ]; then
  (cd out/apk-lib && zip -q -0 -r ../base.apk lib)
  [ -d out/apk-extra/META-INF ] && (cd out/apk-extra && zip -q -r ../base.apk META-INF)
fi
"$B/zipalign" -f -p 4 out/base.apk out/aligned.apk
"$B/apksigner" sign --ks "$KEYSTORE" --ks-pass env:STOREPASS --out out/Tilawa.apk out/aligned.apk
"$B/apksigner" verify --verbose out/Tilawa.apk
