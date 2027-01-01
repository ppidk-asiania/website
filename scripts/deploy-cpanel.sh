#!/bin/bash
set -euo pipefail

cd "$(dirname "$0")/.."
PNPM_VERSION="$(node -p "require('./package.json').packageManager.split('@')[1]")"
pnpm() { npx --yes "pnpm@$PNPM_VERSION" "$@"; }

upload_apps() {
  : "${DEPLOY_HOST:?DEPLOY_HOST (user@host) is required}"
  local deploy_dir="${DEPLOY_DIR:-apps}"
  local ssh_opts=(-p "${DEPLOY_SSH_PORT:-22}")

  # Copies a built folder to the server; $3 is the Passenger app root inside it ("" = the folder itself).
  upload() {
    local source="$1" target="$2" app="${3:+$3/}"
    ssh "${ssh_opts[@]}" "$DEPLOY_HOST" "mkdir -p '$target/${app}tmp'"
    rsync -a --delete -e "ssh ${ssh_opts[*]}" \
      --exclude "/${app}tmp" --exclude "/${app}stderr.log" \
      "$source/" "$DEPLOY_HOST:$target/"
    ssh "${ssh_opts[@]}" "$DEPLOY_HOST" "touch '$target/${app}tmp/restart.txt'"
  }

  pnpm install --frozen-lockfile
  APP_ENV=production NEXT_OUTPUT=standalone \
    pnpm exec turbo run build --filter=web --filter=admin --filter=store --filter=gateway

  for app in web admin store; do
    standalone="apps/$app/.next/standalone"
    mkdir -p "$standalone/apps/$app/.next"
    cp -r "apps/$app/.next/static" "$standalone/apps/$app/.next/static"
    if [ -d "apps/$app/public" ]; then cp -r "apps/$app/public" "$standalone/apps/$app/public"; fi
    upload "$standalone" "$deploy_dir/$app" "apps/$app"
  done

  # The gateway is plain Node: its dist/ bundle plus production-only node_modules.
  gateway="$(mktemp -d)/gateway"
  pnpm --filter=gateway deploy --prod "$gateway"
  upload "$gateway" "$deploy_dir/gateway" ""
}

case "${1:-}" in
  apps) upload_apps ;;
  *) echo "usage: $0 apps" >&2; exit 2 ;;
esac
