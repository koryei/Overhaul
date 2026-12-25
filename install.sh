#!/usr/bin/env bash
# Builds the Overhaul interface from its source and tells you how to load it in T3 Code.
#
#   ./install.sh                install, or update what is installed
#   ./install.sh --rollback     go back to the build before the last update
#   ./install.sh --uninstall    remove everything this script made
#   ./install.sh --branch NAME  build another branch
#   ./install.sh --no-theme     leave the Moonlight theme out
#
# Everything goes in one folder, ~/.local/share/overhaul (or $OVERHAUL_DIR). The one file outside
# it is the Moonlight theme, in ~/.t3/userdata/themes. No telemetry and no background updates.
set -euo pipefail

name="Overhaul"
repo="${OVERHAUL_REPO:-https://github.com/koryei/Overhaul.git}"
branch="main"
home="${OVERHAUL_DIR:-$HOME/.local/share/overhaul}"

stamp="$home/.made-by-overhaul"
source_dir="$home/source"
dist="$home/dist"
previous="$home/previous"
tools="$home/tools"
themes="$HOME/.t3/userdata/themes"

say() { printf '\n%s\n' "$*"; }
die() { printf '\n%s\n' "$*" >&2; exit 1; }

usage() { sed -n '2,11p' "$0" 2>/dev/null | sed 's/^# \{0,1\}//' || true; }

# Only ever work in a folder this script made.
check_home() {
  case "$home" in
    /*) ;;
    *) die "OVERHAUL_DIR must be a full path that starts with /." ;;
  esac
  if [ "$home" = "/" ] || [ "$home" = "$HOME" ]; then die "OVERHAUL_DIR needs a folder of its own."; fi
  if [ -e "$home" ] && [ ! -f "$stamp" ] && [ -n "$(ls -A "$home" 2>/dev/null)" ]; then
    die "$home already has something else in it. Move it, or choose another folder with OVERHAUL_DIR."
  fi
}

# Vite+ builds the interface. Uses yours, or keeps a copy that nothing else sees.
find_vp() {
  if command -v vp >/dev/null 2>&1; then return; fi
  export VP_HOME="$tools/vite-plus"
  export PATH="$VP_HOME/bin:$PATH"
  if [ -x "$VP_HOME/bin/vp" ]; then return; fi
  say "Getting Vite+, the build tool, into $tools"
  mkdir -p "$tools/home"
  curl -fsSL https://vite.plus -o "$tools/vite-plus.sh" || die "Could not download Vite+. Check your connection and try again."
  # Its own HOME, so your shell profile stays as it is.
  HOME="$tools/home" VP_NODE_MANAGER=no CI=1 bash "$tools/vite-plus.sh" >"$tools/vite-plus.log" 2>&1 </dev/null ||
    die "Vite+ did not install. The log is in $tools/vite-plus.log"
  [ -x "$VP_HOME/bin/vp" ] || die "Vite+ did not install. The log is in $tools/vite-plus.log"
}

get_source() {
  if [ -d "$source_dir/.git" ]; then
    [ -z "$(git -C "$source_dir" status --porcelain)" ] ||
      die "You changed files in $source_dir. Save them somewhere else first, so this update does not overwrite them."
    say "Updating the source"
  else
    say "Getting the source into $source_dir"
    git init --quiet "$source_dir"
    git -C "$source_dir" remote add origin "$repo"
  fi
  git -C "$source_dir" fetch --quiet --depth 1 origin "$branch" || die "Could not get the branch \"$branch\" from $repo."
  git -C "$source_dir" -c advice.detachedHead=false checkout --quiet --detach FETCH_HEAD
}

build() {
  local staged="$home/staged"
  rm -rf "${staged:?}"
  say "Getting packages. The first time is a large download"
  # Only what the interface needs, not the server or the mobile apps. The hooks are for developers.
  (cd "$source_dir" && VITE_GIT_HOOKS=0 HUSKY=0 CI=1 vp i --frozen-lockfile --filter '@t3tools/web...' </dev/null) ||
    die "Could not get the packages. The interface you had still works."
  say "Building"
  (cd "$source_dir/apps/web" && T3CODE_WEB_SOURCEMAP=0 vp build --outDir "$staged" --emptyOutDir </dev/null) ||
    die "The build failed. The interface you had still works."
  [ -f "$staged/index.html" ] || die "The build has no index.html. The interface you had still works."
  swap_in "$staged"
}

# Replaces what the app loads, and keeps the old build. T3 Code watches the folder for index.html,
# so that file moves in last, when everything it needs is there.
swap_in() {
  local next="$1" page="$home/index.next"
  mv "$next/index.html" "$page"
  if [ -d "$dist" ]; then
    rm -rf "${previous:?}"
    mv "$dist" "$previous"
  fi
  mv "$next" "$dist"
  mv "$page" "$dist/index.html"
}

add_theme() {
  if [ -e "$themes/moonlight.json" ] || [ -e "$themes/moonlight.png" ]; then
    say "You already have the Moonlight theme, so it stays as it is."
    return
  fi
  mkdir -p "$themes"
  cp "$source_dir/theme/moonlight.png" "$source_dir/theme/moonlight.json" "$themes/"
  say "Added the Moonlight theme to $themes"
}

rollback() {
  [ -f "$stamp" ] && [ -f "$previous/index.html" ] || die "There is no earlier build to go back to."
  local swap="$home/staged"
  rm -rf "${swap:?}"
  mv "$previous" "$swap"
  swap_in "$swap"
  say "Went back to the build before. Run this again to undo."
}

uninstall() {
  [ -f "$stamp" ] || die "$name is not installed in $home."
  if [ -d "$source_dir/.git" ] && [ -n "$(git -C "$source_dir" status --porcelain)" ]; then
    die "You changed files in $source_dir. Save them somewhere else first."
  fi
  rm -rf "${home:?}"
  say "Removed $home.
The Moonlight theme stays in $themes, in case you use it.
In T3 Code, choose View > Restore Bundled Frontend if you have not yet."
}

main() {
  local action="install" theme="yes"
  while [ $# -gt 0 ]; do
    case "$1" in
      --rollback) action="rollback" ;;
      --uninstall) action="uninstall" ;;
      --no-theme) theme="no" ;;
      --branch)
        [ $# -gt 1 ] || die "--branch needs a name."
        branch="$2"
        shift
        ;;
      -h | --help) usage; return ;;
      *) die "Unknown option: $1. Try --help." ;;
    esac
    shift
  done

  check_home
  case "$action" in
    rollback) rollback; return ;;
    uninstall) uninstall; return ;;
  esac

  # On a new Mac, git is a stub that only offers to install itself.
  git --version >/dev/null 2>&1 || die "Install git first. On a Mac, run: xcode-select --install"
  command -v curl >/dev/null 2>&1 || die "Install curl first."

  say "$name goes in $home"
  mkdir -p "$home"
  touch "$stamp"
  get_source
  find_vp
  build
  if [ "$theme" = "yes" ]; then add_theme; fi

  say "Done. In T3 Code:

  1. Open View > Use Custom Frontend…  (on Linux and Windows, Alt shows the menu)
  2. Paste this folder:
     $dist
  3. Choose Trust and Use.

For the picture behind the chat, pick Moonlight in Settings > Appearance.
View > Restore Bundled Frontend takes you back at any time."
}

# Last, so a download that stops halfway runs nothing.
main "$@"
