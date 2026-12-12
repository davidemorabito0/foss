#!/bin/sh
# FOSS mini per Android (Rabbit R1 e schermi piccolissimi): costruisce foss-mini.apk da questa cartella.
# L'app è solo un «guscio»: apre https://foss.team in una WebView con «FOSSmini» nel nome del browser;
# le schermate piccole le disegna il sito (index.html, renderMini; chat.html si rimpicciolisce da sola).
# Serve solo Java. Scarica (una volta) Apktool e uber-apk-signer dalle loro pagine ufficiali su GitHub.
# Per cambiare versione: versionCode/versionName in fossmini/apktool.yml.
set -e
cd "$(dirname "$0")"
mkdir -p .attrezzi
[ -f .attrezzi/apktool.jar ] || curl -sL -o .attrezzi/apktool.jar https://github.com/iBotPeaches/Apktool/releases/download/v2.10.0/apktool_2.10.0.jar
[ -f .attrezzi/uas.jar ] || curl -sL -o .attrezzi/uas.jar https://github.com/patrickfav/uber-apk-signer/releases/download/v1.3.0/uber-apk-signer-1.3.0.jar
echo "c0350abbab5314248dfe2ee0c907def4edd14f6faef1f5d372d3d4abd28f0431  .attrezzi/apktool.jar" | sha256sum -c -
echo "e1299fd6fcf4da527dd53735b56127e8ea922a321128123b9c32d619bba1d835  .attrezzi/uas.jar" | sha256sum -c -
rm -rf .fuori && mkdir .fuori
java -jar .attrezzi/apktool.jar b fossmini -o .fuori/da-firmare.apk
# firma di prova (sempre la stessa chiave): basta per installarla a mano; per un negozio serve una chiave vera
java -jar .attrezzi/uas.jar -a .fuori/da-firmare.apk -o .fuori
mv .fuori/da-firmare-aligned-debugSigned.apk ./foss-mini.apk
rm -rf .fuori
echo "Fatto: $(pwd)/foss-mini.apk"
