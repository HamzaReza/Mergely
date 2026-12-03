#!/usr/bin/env bash
# Builds the Mergely promo video (1920x1080, 30 fps, H.264 High + AAC 48 kHz stereo).
#   1. make-layers.ts -> backgrounds, headline overlays, card masks/rims, intro/outro frames
#   2. one intermediate clip per scene: cropped phone capture as a rounded card over the background
#   3. xfade chain intro -> scenes -> end card
#   4. original synthesised music bed (make-music.mjs) + the app's own merge sounds
# Usage: scripts/promo/build-promo.sh   (run from anywhere)
#   PROMO_RAW  folder with the phone captures mergely_clip1..4.mp4 (default scripts/promo/raw)
#   PROMO_WORK scratch folder for layers and scene clips (default scripts/promo/work)
# Both folders are gitignored. The captures are `adb shell screenrecord --size 864x1920` of the
# app in light mode (a 1080x2400 screen scaled by 0.8).
set -euo pipefail

HERE="$(cd "$(dirname "$0")" && pwd)"
REPO="$(cd "$HERE/../.." && pwd)"
RAW="${PROMO_RAW:-$HERE/raw}"
WORK="${PROMO_WORK:-$HERE/work}"
LAYERS="$WORK/layers"
SOUNDS="$REPO/assets/sounds"
OUT="$REPO/store-listing/assets/mergely-promo.mp4"
FPS=30
XF=0.5           # transition length between scenes
INTRO_FRAMES=84  # 2.8 s
OUTRO_FRAMES=114 # 3.8 s

mkdir -p "$WORK/scenes" "$LAYERS"
export INTRO_FRAMES OUTRO_FRAMES
(cd "$REPO" && node_modules/.bin/tsx --require ./scripts/preview/register.cjs scripts/promo/make-layers.ts "$LAYERS")

box() { python3 -c "import json;b=json.load(open('$LAYERS/layout.json'))['$1'];print(b['x'],b['y'],b['w'],b['h'])"; }

# Status bar (y 0-88) and gesture area (y 1880-1920) are always cropped away.
CROP_FULL="crop=864:1792:0:88"

# render_scene <id> <duration> <text-slide-dir: -1 from left / 1 from right> <card-source-filter> <inputs...>
# The card-source filter must read the clip input (index 1) and output [src].
render_scene() {
  local id=$1 dur=$2 dir=$3 srcfilter=$4; shift 4
  read -r X Y CW CH < <(box "$id")
  ffmpeg -v error -y \
    -loop 1 -framerate $FPS -t "$dur" -i "$LAYERS/bg_$id.png" \
    "$@" \
    -filter_complex "
      $srcfilter;
      [src]scale=${CW}:${CH}:flags=lanczos,format=rgba[cv];
      [3:v]format=gray,scale=${CW}:${CH}[m];
      [cv][m]alphamerge[ca];
      [ca][4:v]overlay=0:0:format=auto[card];
      [0:v][card]overlay=x=${X}:y='${Y}+36*pow(1-min(t/0.8\,1)\,3)':eval=frame:shortest=0[b1];
      [2:v]format=rgba,fade=t=in:st=0.3:d=0.6:alpha=1[txt];
      [b1][txt]overlay=x='${dir}*50*pow(1-min(max((t-0.3)/0.7\,0)\,1)\,3)':y=0:eval=frame,format=yuv420p[v]" \
    -map "[v]" -t "$dur" -r $FPS -c:v libx264 -preset medium -crf 12 -pix_fmt yuv420p "$WORK/scenes/$id.mp4"
  echo "scene $id done ($dur s)"
}

img() { echo -loop 1 -framerate $FPS -t "$2" -i "$LAYERS/$1"; }

# --- Scene timings (source in/out seconds, speed factor) ---------------------------------
# s1 clip1 classic game, the jar filling up with the first merges @1.4x
S1_SS=73.5; S1_TO=84.0; S1_SP=1.4
# s2 clip1 later in the same game: a combo chain and a big merge @1.25x
S2_SS=88.0; S2_TO=97.0; S2_SP=1.25
# s3 clip2 Collection (opened from Home), last frame held
S3_SS=2.6; S3_TO=4.1; S3_HOLD=3.7
# s4 clip3 Themes, scrolled @1.0x
S4_SS=1.5; S4_TO=7.5; S4_SP=1.0
# s5 clip4 Daily challenge screen (opened from Home), last frame held
S5_SS=2.6; S5_TO=4.3; S5_HOLD=3.7

dur() { python3 -c "print(round(($2-$1)/$3,3))"; }
D1=$(dur $S1_SS $S1_TO $S1_SP); D2=$(dur $S2_SS $S2_TO $S2_SP)
D3=$(python3 -c "print(round($S3_TO-$S3_SS+$S3_HOLD,3))"); D4=$(dur $S4_SS $S4_TO $S4_SP)
D5=$(python3 -c "print(round($S5_TO-$S5_SS+$S5_HOLD,3))")

clipin() { echo -ss "$2" -to "$3" -i "$RAW/mergely_clip$1.mp4"; }
speed() { echo "[1:v]setpts=(PTS-STARTPTS)/$1,fps=$FPS,$CROP_FULL[src]"; }
hold() { echo "[1:v]setpts=PTS-STARTPTS,fps=$FPS,$CROP_FULL,tpad=stop_mode=clone:stop_duration=$1[src]"; }

render_scene s1 "$D1" -1 "$(speed $S1_SP)" \
  $(clipin 1 $S1_SS $S1_TO) $(img text_s1.png "$D1") $(img mask_s1.png "$D1") $(img rim_s1.png "$D1")
render_scene s2 "$D2" 1 "$(speed $S2_SP)" \
  $(clipin 1 $S2_SS $S2_TO) $(img text_s2.png "$D2") $(img mask_s2.png "$D2") $(img rim_s2.png "$D2")
render_scene s3 "$D3" -1 "$(hold $S3_HOLD)" \
  $(clipin 2 $S3_SS $S3_TO) $(img text_s3.png "$D3") $(img mask_s3.png "$D3") $(img rim_s3.png "$D3")
render_scene s4 "$D4" 1 "$(speed $S4_SP)" \
  $(clipin 3 $S4_SS $S4_TO) $(img text_s4.png "$D4") $(img mask_s4.png "$D4") $(img rim_s4.png "$D4")
render_scene s5 "$D5" -1 "$(hold $S5_HOLD)" \
  $(clipin 4 $S5_SS $S5_TO) $(img text_s5.png "$D5") $(img mask_s5.png "$D5") $(img rim_s5.png "$D5")

# --- Intro / outro from frame sequences -----------------------------------------------------
ffmpeg -v error -y -framerate $FPS -i "$LAYERS/intro_%03d.png" -c:v libx264 -crf 12 -pix_fmt yuv420p "$WORK/scenes/intro.mp4"
ffmpeg -v error -y -framerate $FPS -i "$LAYERS/outro_%03d.png" -c:v libx264 -crf 12 -pix_fmt yuv420p "$WORK/scenes/outro.mp4"

# --- Timeline -------------------------------------------------------------------------------
ORDER=(intro s1 s2 s3 s4 s5 outro)
TRANS=(fade slideleft slideleft slideleft slideleft fade)
DURS=()
for s in "${ORDER[@]}"; do
  DURS+=("$(ffprobe -v error -show_entries format=duration -of csv=p=0 "$WORK/scenes/$s.mp4")")
done
# Start time of each scene in the final timeline.
STARTS=($(python3 -c "
d=[float(x) for x in '${DURS[*]}'.split()]; xf=$XF; t=0; out=[]
for i,x in enumerate(d): out.append(round(t,3)); t+=x-xf
print(' '.join(map(str,out)))"))
TOTAL=$(python3 -c "d=[float(x) for x in '${DURS[*]}'.split()]; print(round(sum(d)-$XF*(len(d)-1),3))")
echo "scene starts: ${STARTS[*]}  total: $TOTAL"

inputs=(); for s in "${ORDER[@]}"; do inputs+=(-i "$WORK/scenes/$s.mp4"); done
fc=""; prev="[0:v]"
for i in $(seq 1 $((${#ORDER[@]} - 1))); do
  off=$(python3 -c "print(round(${STARTS[$i]},3))")
  fc+="${prev}[$i:v]xfade=transition=${TRANS[$((i - 1))]}:duration=$XF:offset=$off[x$i];"
  prev="[x$i]"
done
fc+="${prev}fade=t=out:st=$(python3 -c "print($TOTAL-0.6)"):d=0.6,format=yuv420p[v]"
ffmpeg -v error -y "${inputs[@]}" -filter_complex "$fc" -map "[v]" -r $FPS \
  -c:v libx264 -profile:v high -preset slow -crf 18 -pix_fmt yuv420p "$WORK/video_only.mp4"

# --- Audio ----------------------------------------------------------------------------------
node "$HERE/make-music.mjs" "$WORK/music.wav" "$TOTAL"

# Merge moments (source seconds, from the captures) mapped to the timeline; the biggest one
# gets the bigMerge sound.
SFX=$(python3 -c "
st=dict(zip('${ORDER[*]}'.split(), map(float,'${STARTS[*]}'.split())))
ev=[]
for p in [74.0, 77.4, 83.0]: ev.append(('merge2', st['s1']+(p-$S1_SS)/$S1_SP))
for p in [90.0, 95.3]: ev.append(('merge3', st['s2']+(p-$S2_SS)/$S2_SP))
ev.append(('bigMerge', st['s2']+(91.5-$S2_SS)/$S2_SP))
print(' '.join(f'{k}:{int(t*1000)}' for k,t in ev))")
echo "sfx: $SFX"

ain=(-i "$WORK/music.wav"); afc=""; mix="[m]"; n=1; k=0
afc+="[0:a]volume=0.09[m];"
for e in $SFX; do
  name=${e%%:*}; ms=${e##*:}
  ain+=(-i "$SOUNDS/$name.wav")
  vol=0.14; [ "$name" = bigMerge ] && vol=0.4
  afc+="[$n:a]aformat=sample_rates=48000:channel_layouts=stereo,volume=$vol,adelay=${ms}|${ms}[e$k];"
  mix+="[e$k]"; n=$((n + 1)); k=$((k + 1))
done
afc+="${mix}amix=inputs=$n:normalize=0:duration=first,afade=t=in:d=0.4,afade=t=out:st=$(python3 -c "print($TOTAL-1.8)"):d=1.8[pre]"
ffmpeg -v error -y "${ain[@]}" -filter_complex "$afc" -map "[pre]" -t "$TOTAL" -ar 48000 -ac 2 "$WORK/mix.wav"

# Fixed gain (no loudnorm: its dynamic mode pushes the music-only parts back up).
ffmpeg -v error -y -i "$WORK/mix.wav" -af "volume=8.5dB,aresample=48000" -ar 48000 -ac 2 "$WORK/mix_norm.wav"

# --- Final mux ------------------------------------------------------------------------------
ffmpeg -v error -y -i "$WORK/video_only.mp4" -i "$WORK/mix_norm.wav" \
  -map 0:v -map 1:a -c:v copy \
  -c:a aac -b:a 192k -ar 48000 -ac 2 -shortest -movflags +faststart "$OUT"
echo "wrote $OUT"
ffprobe -v error -show_entries format=duration,size -show_entries stream=codec_name,profile,width,height,r_frame_rate,sample_rate,channels -of compact "$OUT"
