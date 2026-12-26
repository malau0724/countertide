# 用法：bash tools/zed.sh <暫存資料夾> z_crew z_vest ...  每隻殭屍各開一個 Blender（一次最多 3 個），各限時 100 秒
B="/c/Program Files/Blender Foundation/Blender 5.3/blender.exe"; SP=$1; shift; W=$(pwd -W)
for n in "$@"; do while [ $(jobs -rp | wc -l) -ge 3 ]; do sleep .3; done; timeout 100 "$B" --background --factory-startup --python-exit-code 3 --python tools/build_zed.py -- "$W/build/zed" $n > "$SP/log/$n.log" 2>&1 < /dev/null & done; wait
for n in "$@"; do echo "== $n"; grep -E "^GLB|Error|error:|line [0-9]+, in" "$SP/log/$n.log" | tail -5; done
