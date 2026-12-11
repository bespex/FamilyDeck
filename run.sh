#!/usr/bin/env bash
# Start FamilyDeck as it is in the working tree.
#
#   ./run.sh [PATH]           with hot reload: frontend changes appear at once, Rust changes rebuild
#                             and restart. PATH: a project folder, a folder with a GEDCOM file or a file
#   ./run.sh --release [PATH] optimized build without packaging, then start it
#   ./run.sh --link           make this script available everywhere as `familydeck-dev`

set -euo pipefail

repo="$(dirname "$(readlink -f "${BASH_SOURCE[0]}")")"

case "${1:-}" in
  -h | --help)
    sed -n '2,9s/^# \{0,1\}//p' "$0"
    exit 0
    ;;
  --link)
    mkdir -p "$HOME/.local/bin"
    ln -sfn "$repo/run.sh" "$HOME/.local/bin/familydeck-dev"
    echo "Linked: $HOME/.local/bin/familydeck-dev -> $repo/run.sh"
    case ":$PATH:" in *":$HOME/.local/bin:"*) ;; *) echo "Note: $HOME/.local/bin is not in your PATH." ;; esac
    exit 0
    ;;
esac

release=false
if [[ "${1:-}" == --release ]]; then
  release=true
  shift
fi
# The path is meant relative to where the script was called, not to the repository
path=()
if [[ -n "${1:-}" ]]; then path=("$(readlink -f "$1")"); fi

cd "$repo"

for tool in npm cargo; do
  command -v "$tool" >/dev/null || { echo "run.sh: $tool not found" >&2; exit 1; }
done

# Install or refresh dependencies only when package-lock.json is newer than the last install
if [[ ! -d node_modules || package-lock.json -nt node_modules/.package-lock.json ]]; then
  npm install --no-audit --no-fund
fi

if $release; then
  npm run --silent tauri -- build --no-bundle
  # Where cargo builds to: target/, unless configured otherwise (CARGO_TARGET_DIR, build.target-dir)
  target="$(cargo metadata --format-version 1 --no-deps | sed -n 's/.*"target_directory":"\([^"]*\)".*/\1/p')"
  echo "FamilyDeck (release)"
  exec "${target:-$repo/target}/release/familydeck" "${path[@]}"
fi

# The dev server needs its fixed port; a second instance would fail with an unclear error
if (exec 3<>/dev/tcp/127.0.0.1/1450) 2>/dev/null; then
  echo "run.sh: port 1450 is in use - is another ./run.sh still running?" >&2
  exit 1
fi

echo "FamilyDeck (dev)"
exec npx tauri dev -- -- "${path[@]}"
