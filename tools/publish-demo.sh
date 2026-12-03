#!/bin/sh
# Run inside the server checkout after a fast-forward pull (see docs/tools-and-workflow.md).
set -eu
cd "$(dirname "$0")/.."
base=${RPG_DEMO_SITE:-/srv/rpg-demo-preview}
revision=$(git rev-parse HEAD)
pnpm install --frozen-lockfile
pnpm build:demo
test -s dist-demo/index.html
mkdir -p "$base/releases"
stage=$(mktemp -d "$base/releases/.publish.XXXXXX")
trap 'rm -rf "$stage"' EXIT
if [ ! -d "$base/releases/$revision" ]; then
  cp -R dist-demo "$stage/site"
  chmod -R a+rX "$stage/site"
  mv -T "$stage/site" "$base/releases/$revision"
fi
ln -s "$base/releases/$revision" "$stage/current"
mv -Tf "$stage/current" "$base/current"
printf 'Published %s\n' "$revision"
