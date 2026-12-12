#!/bin/bash
set -euo pipefail

MODE="${1:-run}"
case "$MODE" in run|--build-only|--verify|--debug|--logs|--telemetry) ;; *) echo "usage: $0 [--build-only|--verify|--debug|--logs|--telemetry]" >&2; exit 2 ;; esac
PROJECT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
BUILD_DIR="$PROJECT_DIR/build/studio-app"
APP_BUNDLE="$PROJECT_DIR/build/JAN STUDIO 管理.app"
EXECUTABLE="JanStudioManager"
BUNDLE_ID="app.janstudio.manager"

# Never kill the editor while it may contain unsaved changes. A normal app quit
# asks about changes; a build can be retried after that window has closed.
if pgrep -x "$EXECUTABLE" >/dev/null; then
  if [[ "$MODE" == "run" ]]; then /usr/bin/open "$APP_BUNDLE"; exit 0; fi
  echo "起動中の「JAN STUDIO 管理」を終了してから作り直してください。未保存の変更は先に保存してください。" >&2
  exit 1
fi
mkdir -p "$BUILD_DIR/module-cache" "$APP_BUNDLE/Contents/MacOS" "$APP_BUNDLE/Contents/Resources/runtime"

if [[ -n "${STUDIO_NODE_RUNTIME:-}" ]]; then
  NODE_RUNTIME="$STUDIO_NODE_RUNTIME"
elif [[ -x "$HOME/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/bin/node" ]]; then
  NODE_RUNTIME="$HOME/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/bin/node"
else
  NODE_RUNTIME="$(command -v node)"
fi
"$NODE_RUNTIME" -e 'if(Number(process.versions.node.split(".")[0])<20)throw new Error("Node.js 20以降が必要です")'
PLATFORM="$(uname -m)"
xcrun swiftc -swift-version 5 -O -target "$PLATFORM-apple-macos14.0" -module-cache-path "$BUILD_DIR/module-cache" -framework AppKit -framework WebKit -framework UniformTypeIdentifiers "$PROJECT_DIR/tools/studio-app/main.swift" -o "$BUILD_DIR/$EXECUTABLE"
cp "$BUILD_DIR/$EXECUTABLE" "$APP_BUNDLE/Contents/MacOS/$EXECUTABLE"
if [[ ! -f "$APP_BUNDLE/Contents/Resources/runtime/node" ]] || ! cmp -s "$NODE_RUNTIME" "$APP_BUNDLE/Contents/Resources/runtime/node"; then
  cp "$NODE_RUNTIME" "$APP_BUNDLE/Contents/Resources/runtime/node"
fi
chmod +x "$APP_BUNDLE/Contents/MacOS/$EXECUTABLE" "$APP_BUNDLE/Contents/Resources/runtime/node"
cp "$PROJECT_DIR/tools/studio-app/Node-LICENSE.txt" "$APP_BUNDLE/Contents/Resources/runtime/LICENSE.txt"
"$NODE_RUNTIME" -e 'require("node:fs").writeFileSync(process.argv[1],JSON.stringify({root:process.argv[2]},null,2)+"\n")' "$APP_BUNDLE/Contents/Resources/project.json" "$PROJECT_DIR"

if [[ ! -f "$APP_BUNDLE/Contents/Resources/Studio.icns" ]] || [[ "$PROJECT_DIR/tools/studio-app/icon.swift" -nt "$APP_BUNDLE/Contents/Resources/Studio.icns" ]]; then
  xcrun swift -module-cache-path "$BUILD_DIR/module-cache" "$PROJECT_DIR/tools/studio-app/icon.swift" "$BUILD_DIR/Studio.iconset"
  /usr/bin/iconutil -c icns "$BUILD_DIR/Studio.iconset" -o "$APP_BUNDLE/Contents/Resources/Studio.icns"
fi
cat > "$APP_BUNDLE/Contents/Info.plist" <<'PLIST'
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
<key>CFBundleExecutable</key><string>JanStudioManager</string>
<key>CFBundleIdentifier</key><string>app.janstudio.manager</string>
<key>CFBundleName</key><string>JAN STUDIO 管理</string>
<key>CFBundleDisplayName</key><string>JAN STUDIO 管理</string>
<key>CFBundlePackageType</key><string>APPL</string>
<key>CFBundleShortVersionString</key><string>1.0.0</string>
<key>CFBundleVersion</key><string>1</string>
<key>CFBundleIconFile</key><string>Studio</string>
<key>LSMinimumSystemVersion</key><string>14.0</string>
<key>LSApplicationCategoryType</key><string>public.app-category.photography</string>
<key>LSMultipleInstancesProhibited</key><true/>
<key>NSPrincipalClass</key><string>NSApplication</string>
<key>NSHighResolutionCapable</key><true/>
<key>NSAppTransportSecurity</key><dict><key>NSAllowsLocalNetworking</key><true/></dict>
</dict></plist>
PLIST
/usr/bin/codesign --force --deep --sign - "$APP_BUNDLE"
echo "作成しました: $APP_BUNDLE"
case "$MODE" in
  --build-only) ;;
  --debug) /usr/bin/lldb -- "$APP_BUNDLE/Contents/MacOS/$EXECUTABLE" ;;
  --logs|--telemetry)
    /usr/bin/open "$APP_BUNDLE"
    /usr/bin/log stream --info --style compact --predicate 'process == "JanStudioManager"'
    ;;
  --verify)
    /usr/bin/open "$APP_BUNDLE"
    for attempt in {1..20}; do if pgrep -x "$EXECUTABLE" >/dev/null; then echo "アプリの起動を確認しました。"; exit 0; fi; sleep 0.25; done
    echo "アプリを起動できませんでした。" >&2; exit 1
    ;;
  run) /usr/bin/open "$APP_BUNDLE" ;;
esac
