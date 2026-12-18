#!/usr/bin/env bash
# Regenerate launcher artwork using ImageMagick; source is the square AI-generated image.
set -euo pipefail
cd "$(dirname "$0")/.."
source_image=assets/app-icon-source.png
res=android/app/src/main/res
# Foreground 72/108 dp safe area is padded for Android's adaptive masks.
for spec in mdpi:48:108:72 hdpi:72:162:108 xhdpi:96:216:144 xxhdpi:144:324:216 xxxhdpi:192:432:288; do
  IFS=: read -r density legacy foreground safe <<< "$spec"
  dest="$res/mipmap-$density"; mkdir -p "$dest"
  convert "$source_image" -resize "${legacy}x${legacy}^" -gravity center -extent "${legacy}x${legacy}" -strip "$dest/ic_launcher.png"
  convert "$dest/ic_launcher.png" \( +clone -alpha extract -fill black -colorize 100 -fill white -draw "circle $((legacy/2)),$((legacy/2)) $((legacy/2)),0" \) -alpha off -compose CopyOpacity -composite "$dest/ic_launcher_round.png"
  convert "$source_image" -resize "${safe}x${safe}^" -gravity center -extent "${safe}x${safe}" -background '#17130f' -gravity center -extent "${foreground}x${foreground}" -strip "$dest/ic_launcher_foreground.png"
done
