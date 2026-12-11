set -e
cd /home/claude/work
python3 -I /home/claude/scripts/build_glb.py trooper_meshy1_raw.glb
G=/home/claude/tools/node_modules/.bin/gltf-transform
rm -rf out && mkdir out
$G webp trooper_meshy1_raw.glb t_webp.glb --quality 85 >/dev/null
$G draco t_webp.glb out/trooper_meshy1.gltf --method edgebreaker >/dev/null
$G validate out/trooper_meshy1.gltf 2>&1 | grep -E "No errors|error" | head -2
D=/home/claude/whiskey-7/assets/men/meshy; mkdir -p $D; rm -f $D/*
cp out/baseColor_1.webp $D/man1_color.webp; cp out/metallicRoughness_1.webp $D/man1_rough.webp; cp out/normal_1.webp $D/man1_normal.webp; cp out/trooper_meshy1.bin $D/man1.bin
sed -e 's/baseColor_1.webp/man1_color.webp/; s/metallicRoughness_1.webp/man1_rough.webp/; s/normal_1.webp/man1_normal.webp/; s/trooper_meshy1.bin/man1.bin/' out/trooper_meshy1.gltf > $D/man1.gltf
ls -la $D | awk '{print $5, $9}'
