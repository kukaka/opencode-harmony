#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
PRODUCT="default"
MODULE="entry"
BUILD_MODE="debug"
INSTALL=0
LAUNCH=0
CLEAN=0
SIGNED=0
UNSIGNED=0
DEVICE_TARGET="${HDC_TARGET:-127.0.0.1:5555}"
BUNDLE_NAME=""

usage() {
  cat <<'EOF'
用法: scripts/build.sh [选项]

在 macOS/Linux 命令行构建 OpenCode Harmony HAP，无需打开 DevEco Studio。

选项:
  --release            使用 release 构建（默认 debug）
  --clean              构建前清理旧产物
  --install            构建后安装到设备或模拟器
  --launch             构建后启动应用（隐含 --install）
  --device <目标>      hdc 设备目标，默认 127.0.0.1:5555
  --signed             安装时强制使用已签名 HAP
  --unsigned           安装时强制使用未签名 HAP
  --product <名称>     产品名，默认 default
  --module <名称>      模块名，默认 entry
  --bundle <包名>      启动时使用的 bundleName，默认从 AppScope/app.json5 读取
  -h, --help           显示帮助

环境变量:
  DEVECO_STUDIO_HOME   DevEco Studio 安装目录（包含 Sdk 与 tools）
  DEVECO_SDK_HOME      SDK 目录；未设置时使用 $DEVECO_STUDIO_HOME/Sdk
  HDC_TARGET           默认设备目标

示例:
  scripts/build.sh
  scripts/build.sh --clean
  scripts/build.sh --install --launch
  scripts/build.sh --release
EOF
}

die() { echo "错误: $*" >&2; exit 1; }

while [[ $# -gt 0 ]]; do
  case "$1" in
    --release) BUILD_MODE="release"; shift ;;
    --debug) BUILD_MODE="debug"; shift ;;
    --clean) CLEAN=1; shift ;;
    --install) INSTALL=1; shift ;;
    --launch) INSTALL=1; LAUNCH=1; shift ;;
    --signed) SIGNED=1; shift ;;
    --unsigned) UNSIGNED=1; shift ;;
    --device)
      [[ $# -ge 2 ]] || die "--device 需要一个参数"
      DEVICE_TARGET="$2"; shift 2 ;;
    --product)
      [[ $# -ge 2 ]] || die "--product 需要一个参数"
      PRODUCT="$2"; shift 2 ;;
    --module)
      [[ $# -ge 2 ]] || die "--module 需要一个参数"
      MODULE="$2"; shift 2 ;;
    --bundle)
      [[ $# -ge 2 ]] || die "--bundle 需要一个参数"
      BUNDLE_NAME="$2"; shift 2 ;;
    -h|--help) usage; exit 0 ;;
    *) die "未知参数: $1（使用 --help 查看用法）" ;;
  esac
done

if (( SIGNED && UNSIGNED )); then
  die "--signed 与 --unsigned 不能同时使用"
fi

# 找到 DevEco Studio 的 Contents 目录（macOS）或安装根目录（Linux）。
IDE_HOME="${DEVECO_STUDIO_HOME:-}"
if [[ -z "$IDE_HOME" ]]; then
  for candidate in \
    "/Applications/DevEco-Studio.app/Contents" \
    "$HOME/Applications/DevEco-Studio.app/Contents" \
    "/opt/deveco-studio" \
    "$HOME/deveco-studio"; do
    if [[ -x "$candidate/tools/hvigor/bin/hvigorw" ]]; then
      IDE_HOME="$candidate"
      break
    fi
  done
fi
[[ -n "$IDE_HOME" ]] || die "未找到 DevEco Studio，请设置 DEVECO_STUDIO_HOME"
# macOS 用户可能把 DEVECO_STUDIO_HOME 指向 .app 而不是 Contents。
if [[ -x "$IDE_HOME/Contents/tools/hvigor/bin/hvigorw" ]]; then
  IDE_HOME="$IDE_HOME/Contents"
fi

HVIGOR="$IDE_HOME/tools/hvigor/bin/hvigorw"
[[ -x "$HVIGOR" ]] || die "未找到 hvigor: $HVIGOR"

if [[ -z "${DEVECO_SDK_HOME:-}" ]]; then
  if [[ -d "$IDE_HOME/Sdk" ]]; then
    DEVECO_SDK_HOME="$IDE_HOME/Sdk"
  elif [[ -d "$IDE_HOME/sdk" ]]; then
    DEVECO_SDK_HOME="$IDE_HOME/sdk"
  else
    die "未找到 SDK，请设置 DEVECO_SDK_HOME"
  fi
fi
export DEVECO_SDK_HOME

# 使用 DevEco 自带的 JDK/Node，避免系统版本不匹配。
if [[ -d "$IDE_HOME/jbr" ]]; then
  export JAVA_HOME="${JAVA_HOME:-$IDE_HOME/jbr}"
fi
if [[ -d "$IDE_HOME/tools/node" ]]; then
  export NODE_HOME="${NODE_HOME:-$IDE_HOME/tools/node}"
fi

cd "$ROOT"

if (( CLEAN )); then
  echo "清理旧产物…"
  "$HVIGOR" --mode module -p product="$PRODUCT" -p module="$MODULE@default" clean --no-daemon
fi

echo "构建 $MODULE / $PRODUCT ($BUILD_MODE)…"
"$HVIGOR" --mode module -p product="$PRODUCT" -p module="$MODULE@default" \
  -p buildMode="$BUILD_MODE" assembleHap --no-daemon

newest_hap() {
  ls -t "$ROOT/$MODULE"/build/*/outputs/*/"$MODULE"-*-"$1".hap 2>/dev/null | head -n 1 || true
}

SIGNED_HAP="$(newest_hap signed)"
UNSIGNED_HAP="$(newest_hap unsigned)"
[[ -n "$SIGNED_HAP" || -n "$UNSIGNED_HAP" ]] || die "构建成功但未找到 HAP 产物"

echo
echo "构建完成 ($BUILD_MODE)"
[[ -n "$SIGNED_HAP" ]] && echo "  已签名: $SIGNED_HAP"
[[ -n "$UNSIGNED_HAP" ]] && echo "  未签名: $UNSIGNED_HAP"

if (( INSTALL )); then
  if (( UNSIGNED )); then
    HAP="$UNSIGNED_HAP"
  elif (( SIGNED )); then
    HAP="$SIGNED_HAP"
  else
    HAP="${SIGNED_HAP:-$UNSIGNED_HAP}"
  fi
  [[ -n "$HAP" ]] || die "没有可安装的 HAP"

  if [[ -n "$SIGNED_HAP" && -n "$UNSIGNED_HAP" && "$HAP" == "$SIGNED_HAP" && "$SIGNED_HAP" -ot "$UNSIGNED_HAP" ]]; then
    die "已签名 HAP 比未签名 HAP 旧，请重新构建或使用 --unsigned"
  fi

  HDC="$DEVECO_SDK_HOME/default/openharmony/toolchains/hdc"
  if [[ ! -x "$HDC" ]]; then
    HDC="$(command -v hdc || true)"
  fi
  [[ -n "$HDC" && -x "$HDC" ]] || die "未找到 hdc，请确认 DevEco SDK 中的 toolchains"

  echo
  echo "安装到 $DEVICE_TARGET…"
  "$HDC" -t "$DEVICE_TARGET" install -r "$HAP"

  if (( LAUNCH )); then
    if [[ -z "$BUNDLE_NAME" ]]; then
      BUNDLE_NAME="$(sed -n 's/.*"bundleName"[[:space:]]*:[[:space:]]*"\([^"]*\)".*/\1/p' "$ROOT/AppScope/app.json5" | head -n 1)"
    fi
    [[ -n "$BUNDLE_NAME" ]] || die "未找到 bundleName，请使用 --bundle 指定"
    echo "启动 $BUNDLE_NAME…"
    "$HDC" -t "$DEVICE_TARGET" shell aa start -b "$BUNDLE_NAME" -m "$MODULE" -a EntryAbility
  fi
fi
