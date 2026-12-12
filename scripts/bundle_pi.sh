#!/usr/bin/env bash
# Packs the files the Pi needs, everything in deploy/pi/, into calendar-pi-<tag>.tar.gz with the
# image name filled in. The tracked files are copied first and never edited.
#
# Usage: scripts/bundle_pi.sh <image> <tag> <output-folder>
set -euo pipefail

image="${1:?usage: bundle_pi.sh <image> <tag> <output-folder>}"
tag="${2:?usage: bundle_pi.sh <image> <tag> <output-folder>}"
out="${3:?usage: bundle_pi.sh <image> <tag> <output-folder>}"
repo="$(cd "$(dirname "$0")/.." && pwd)"

mkdir -p "$out"
out="$(cd "$out" && pwd)"
stage="$(mktemp -d "$out/stage.XXXXXX")"
trap 'rm -r "$stage"' EXIT
cp -R "$repo/deploy/pi/." "$stage/"

sed -i "s|^CALENDAR_IMAGE=.*|CALENDAR_IMAGE=$image|" "$stage/.env.example"
grep -qxF "CALENDAR_IMAGE=$image" "$stage/.env.example" ||
  { echo "bundle_pi: CALENDAR_IMAGE was not filled in" >&2; exit 1; }

# The files are named one by one, dot files included, so that unpacking never changes the
# permissions of the folder they are unpacked into.
archive="$out/calendar-pi-$tag.tar.gz"
find "$stage" -mindepth 1 -maxdepth 1 -printf '%P\n' | sort |
  tar -czf "$archive" --owner=0 --group=0 -C "$stage" -T -
echo "$archive"
