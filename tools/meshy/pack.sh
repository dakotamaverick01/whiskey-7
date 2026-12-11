# usage: bash pack.sh <work dir> <name, e.g. man2>   (work dir holds rig_plain.glb, fit.npz, w_near.npz, meshes, textures)
set -e
WK=$1; N=$2; HERE=$(cd "$(dirname "$0")" && pwd)
G=${W7_GT:-/home/claude/tools/node_modules/.bin/gltf-transform}
cd "$WK"
W7_WORK="$WK" python3 -I "$HERE/build_glb.py" raw.glb
rm -rf out && mkdir out
$G webp raw.glb t_webp.glb --quality 85 >/dev/null
$G draco t_webp.glb out/$N.gltf --method edgebreaker >/dev/null
$G validate out/$N.gltf 2>&1 | grep -E "No errors|error" | head -2
D=$HERE/../../assets/men/meshy; mkdir -p $D; rm -f $D/$N.* $D/${N}_*
ls out
cp out/baseColor_1.webp $D/${N}_color.webp; cp out/metallicRoughness_1.webp $D/${N}_rough.webp; cp out/normal_1.webp $D/${N}_normal.webp; cp out/$N.bin $D/$N.bin
sed -e "s/baseColor_1.webp/${N}_color.webp/; s/metallicRoughness_1.webp/${N}_rough.webp/; s/normal_1.webp/${N}_normal.webp/" out/$N.gltf > $D/$N.gltf
ls -la $D/$N* | awk '{print $5, $9}'
