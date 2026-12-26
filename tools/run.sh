# 用法：bash tools/run.sh <暫存資料夾> <工作...>，同時執行多個 Blender 背景工作
B="/c/Program Files/Blender Foundation/Blender 5.3/blender.exe"; SP=$1; shift; W=$(pwd -W); mkdir -p "$SP/log"
for j in "$@"; do s=${j%%:*}; w=${j#*:}; case $s in actors|foes|crew) a=("$W/build/models" "$w");; level) a=("$W/build/models" "$W/countertide/tex" "$w");; port) a=("$W/build/port" "$W/countertide/tex" "$w");; stations|night) a=("$W/build/models" "$w");; icons) a=("$W/countertide" "$w");; env) a=("$SP" "$W/countertide" "$w");; esac
"$B" --background --factory-startup --python-exit-code 3 --python tools/build_$s.py -- "${a[@]}" > "$SP/log/$s-${w//,/_}.log" 2>&1 & done; wait
for j in "$@"; do s=${j%%:*}; w=${j#*:}; f="$SP/log/$s-${w//,/_}.log"; echo "== $j"; grep -E "^(GLB|IMG|AO|SUN|HORIZON|OCEAN|slope|PROP|CRATE|   )|Error|error:|line [0-9]+, in" "$f" | grep -vE "^    " | head -${N:-14}; done
