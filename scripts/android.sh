#!/usr/bin/env bash
# Offline build using the official Android SDK command-line tools and JDK.
set -euo pipefail
cd "$(dirname "$0")/.."
sdk="${ANDROID_HOME:-${ANDROID_SDK_ROOT:-}}"
: "${sdk:?Set ANDROID_HOME to your Android SDK directory}"
tools="$sdk/build-tools/${BUILD_TOOLS_VERSION:-35.0.0}"
platform="$sdk/platforms/android-35/android.jar"
out="$PWD/build/android"
if [[ ! -f "$platform" || ! -x "$tools/aapt2" || ! -f dist/index.html ]]; then
  echo 'Need Android platform 35, build-tools 35.0.0 and npm run build.' >&2
  exit 1
fi
if [[ -n "${JAVA_HOME:-}" ]]; then export PATH="$JAVA_HOME/bin:$PATH"; fi
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
mkdir -p "$out" "$tmp/classes" "$tmp/assets/game"
cp -R dist/. "$tmp/assets/game/"
rm -f "$tmp/assets/game/astro.apk"
# A previous run may already have enabled the website's download link.
sed -i '/^<meta name="apk" /d' "$tmp/assets/game/index.html"
"$tools/aapt2" compile --dir android/res -o "$tmp/res.zip"
"$tools/aapt2" link -I "$platform" --manifest android/AndroidManifest.xml -A "$tmp/assets" \
  -o "$tmp/raw.apk" "$tmp/res.zip"
javac -Xlint:-options -source 8 -target 8 -encoding UTF-8 -bootclasspath "$platform:$tools/core-lambda-stubs.jar" -d "$tmp/classes" android/src/io/github/deepshawn/astro/*.java
"$tools/d8" --min-api 26 --lib "$platform" --output "$tmp" "$tmp"/classes/io/github/deepshawn/astro/*.class
(cd "$tmp" && zip -q raw.apk classes.dex)
"$tools/zipalign" -f -p 4 "$tmp/raw.apk" "$tmp/aligned.apk"

# A personal test key is generated outside the repository on first build.
if [[ -z "${ASTRO_KEYSTORE:-}" ]]; then
  ASTRO_KEYSTORE="$HOME/.android/astro-test.keystore"
  mkdir -p "$HOME/.android"
  export ASTRO_STORE_PASSWORD=android ASTRO_KEY_PASSWORD=android ASTRO_KEY_ALIAS=astrotest
  if [[ ! -f "$ASTRO_KEYSTORE" ]]; then
    keytool -genkeypair -keystore "$ASTRO_KEYSTORE" -storepass:env ASTRO_STORE_PASSWORD \
      -keypass:env ASTRO_KEY_PASSWORD -alias "$ASTRO_KEY_ALIAS" -keyalg RSA -keysize 3072 \
      -dname "CN=Astro Local Test" -validity 10000
    chmod 600 "$ASTRO_KEYSTORE"
  fi
fi
: "${ASTRO_KEY_ALIAS:?Specify the signing alias}"
: "${ASTRO_STORE_PASSWORD:?Specify the store password}"
export ASTRO_KEY_PASSWORD="${ASTRO_KEY_PASSWORD:-$ASTRO_STORE_PASSWORD}"
"$tools/apksigner" sign --ks "$ASTRO_KEYSTORE" --ks-key-alias "$ASTRO_KEY_ALIAS" \
  --ks-pass env:ASTRO_STORE_PASSWORD --key-pass env:ASTRO_KEY_PASSWORD --v4-signing-enabled false \
  --out "$out/astro.apk" "$tmp/aligned.apk"
"$tools/apksigner" verify --verbose "$out/astro.apk"
"$tools/zipalign" -c -p 4 "$out/astro.apk"
cp "$out/astro.apk" dist/astro.apk
# Show the download link only in distributions that actually include the APK.
if ! grep -q 'name="apk"' dist/index.html; then
  sed -i 's|</head>|<meta name="apk" content="./astro.apk">\n</head>|' dist/index.html
fi
echo "APK ready: $out/astro.apk"
