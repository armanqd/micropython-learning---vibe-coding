#!/usr/bin/env bash
set -euo pipefail

echo "==> Building MicroPy Lab web bundle..."
npm run build

if [ ! -d "android" ]; then
  echo "==> Initializing Capacitor Android platform..."
  npx cap add android
fi

echo "==> Syncing web assets to Android project..."
npx cap sync android

echo "==> Compiling debug APK with Gradle..."
cd android
./gradlew assembleDebug

APK_PATH="app/build/outputs/apk/debug/app-debug.apk"
if [ -f "$APK_PATH" ]; then
  echo "==> Success! Installable Android APK ready at: android/$APK_PATH"
else
  echo "APK build completed, inspect android/app/build/outputs/apk/"
fi
