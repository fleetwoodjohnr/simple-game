#!/usr/bin/env bash
set -eu
mkdir -p resources/icons
magick -size 1024x1024 xc:none -fill '#103b34' -draw 'roundrectangle 20,20 1004,1004 208,208' \( -background none -size 800x800 public/mark.svg \) -gravity center -composite -depth 8 resources/icon.png
for n in 16 24 32 48 64 128 256 512; do magick resources/icon.png -resize "${n}x${n}" "resources/icons/${n}x${n}.png"; done
