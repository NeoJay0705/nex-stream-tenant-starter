#!/bin/sh
# Generates the demo HLS segments for the mock server (design D11): a slowly moving gradient
# in the brand colors and a quiet tone, H.264 + AAC, 2 s segments, 40 s in total (20 segments).
#
# Usage: scripts/gen-test-hls.sh [--if-missing] [output dir]
#   --if-missing  do nothing when the segments already exist
# Default output dir: mock-server/media/hls (gitignored).
set -eu

if_missing=0
if [ "${1:-}" = "--if-missing" ]; then
  if_missing=1
  shift
fi

root=$(cd "$(dirname "$0")/.." && pwd)
out=${1:-$root/mock-server/media/hls}

if [ "$if_missing" = 1 ] && [ -f "$out/seg_000.ts" ] && [ -f "$out/vod.m3u8" ]; then
  exit 0
fi

if ! command -v ffmpeg >/dev/null 2>&1; then
  echo "gen-test-hls: ffmpeg is required but was not found in PATH" >&2
  exit 1
fi

mkdir -p "$out"
rm -f "$out"/seg_*.ts "$out"/vod.m3u8

ffmpeg -hide_banner -loglevel error -y \
  -f lavfi -i "gradients=size=320x180:rate=30:speed=0.006:type=spiral:nb_colors=3:c0=0xFF3D7F:c1=0x7B5CFF:c2=0x0B0B10:seed=7,gblur=sigma=12,scale=1280:720" \
  -f lavfi -i "sine=frequency=220:sample_rate=44100,volume=0.08" \
  -t 40 \
  -c:v libx264 -preset veryfast -profile:v main -pix_fmt yuv420p -g 60 -keyint_min 60 \
  -sc_threshold 0 -force_key_frames "expr:gte(t,n_forced*2)" -b:v 800k \
  -c:a aac -b:a 64k -ac 1 \
  -f hls -hls_time 2 -hls_playlist_type vod -hls_flags independent_segments \
  -hls_segment_filename "$out/seg_%03d.ts" \
  "$out/vod.m3u8"

echo "gen-test-hls: wrote $(ls "$out"/seg_*.ts | wc -l) segments to $out"
