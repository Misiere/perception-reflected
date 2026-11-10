#!/bin/sh
# Rebuilds models/blackbox-classic.sb3 and .html. Not part of the website: don't upload _build/.
# Needs: python3 with numpy + nibabel, node + npm. Run from this folder: sh build.sh
set -e
mkdir -p data pkg
M=https://cdn.jsdelivr.net/gh/niivue/niivue@ee9aefce6ce0/packages/niivue/demos/images/
X=https://cdn.jsdelivr.net/gh/niivue/niivue-demo-images@f6f98294c1fa/
R=https://raw.githubusercontent.com/niivue/niivue-demo-images/f6f98294c1fa89a3a32e8a44eab92368374150a0/
for u in ${M}mni152.nii.gz ${M}aal.nii.gz ${M}aal.json ${M}yeh2022.trx ${X}Juelich31/JulichBrainAtlas31_LH.nii.gz ${X}Juelich31/JulichBrainAtlas31_RH.nii.gz \
         ${X}Juelich31/Julich.json ${X}CIT168/CIT168.nii.gz ${X}CIT168/CIT168.json ${X}Cerebellum/atl-Anatom.nii.gz ${R}Cerebellum/atl-Anatom.json \
         ${X}PD25/PD25-subcortical-1mm.nii.gz ${X}PD25/PD25-subcortical.json; do
  [ -f "data/$(basename $u)" ] || curl -sfL -o "data/$(basename $u)" "$u"
done
[ -d adb ] || (mkdir adb && cd adb && unzip -q ../../../adaptive_digital_brain.zip -x '__MACOSX/*')
python3 -I prep.py data adb/adaptive_digital_brain bb.json
python3 classic.py bb.json ../../models/blackbox-classic.sb3
[ -d pkg/node_modules ] || (cd pkg && npm init -y >/dev/null && npm install @turbowarp/packager)
cp pack.js pkg/ && node pkg/pack.js ../../models/blackbox-classic.sb3 ../../models/blackbox-classic.html
