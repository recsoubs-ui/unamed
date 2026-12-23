#!/bin/zsh -i
# Double-clique pour lancer le jeu. L'adresse pour le téléphone s'affiche dans cette fenêtre.
cd "$(dirname "$0")" || exit 1
# Première fois : reprend les voix et la musique de l'ancienne version
OLD="$HOME/demande-argent-3d/public"
if [ ! -f public/voice/g1-1.mp3 ] && [ -d "$OLD/voice" ] && [ "$OLD" != "$PWD/public" ]; then
  mkdir -p public/voice public/audio
  cp -n "$OLD"/voice/*.mp3 public/voice/
  cp -n "$OLD"/audio/*.mp3 public/audio/
fi
[ -d node_modules ] || npm install
(sleep 6; open http://localhost:5181) &
npm start
