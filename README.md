# Demande de l'argent !

Jeu 3D vertical pour live YouTube : chaque message du chat devient un personnage qui demande de l'argent au riche.

[![Mettre en ligne sur Render](https://render.com/images/deploy-to-render-button.svg)](https://render.com/deploy?repo=https://github.com/recsoubs-ui/unamed/tree/demande-argent)

Une fois en ligne : ouvre l'adresse sur ton téléphone, écris le @ de ta chaîne (gardé pour la suite), appuie sur « Lancer » : le jeu trouve ton live tout seul.

Sur un ordinateur : `npm install`, puis `npm start`.

Dans le chat, « 67 » (ou « six seven »), « allô doudou », « huss » et « tchiki brr » déclenchent une danse ; un refus fait partir le personnage rétréci, congelé, en fusée ou en toupie.

Le live se passe dans un de six lieux (banque, plage, Lune, île au trésor, disco, bureau de Noël), tiré au hasard ou choisi dans les options. Deux barres montrent de vrais compteurs : les messages du chat (barre pleine = voyage vers un autre lieu et 100 € pour toute la file) et les likes du live (palier atteint = le riche danse ; la barre reste cachée si YouTube ne donne pas le nombre).

Mini-jeux du chat (`src/plays.js`), lancés tout seuls ou depuis les options : duel HUSS contre TCHIKI, code du coffre de 1 à 50, vote OUI / NON pour un visiteur. Une personne compte pour une voix. Le duel et le vote attendent au moins trois personnes actives.

Test des mini-jeux : `SPEED=2 node tests/e2e-jeux.mjs` (même serveur que `tests/e2e.mjs`).

Plein écran sur iPhone : Partager, puis « Sur l'écran d'accueil », et ouvrir le jeu avec sa nouvelle icône.

## Passe la douane !

Deuxième jeu, à l'adresse `/douane/` du même site : chaque message devient une voiture qui doit convaincre le douanier. Raison valable : tampon vert, confettis et barrière levée. Sinon : rétréci, congelé, fusée, toupie ou tampon géant. Contrebande et insultes : prison. Surprises : alien et sa soucoupe, soirée disco, moutons, course-poursuite, frontière ouverte, tsunami. Dès 300 personnes en attente, un tsunami géant fait passer toute la file. Un Super Chat passe devant ; dès 5 € il déclenche un tsunami, dès 10 € le pseudo s'affiche sur la cabine.

En bas des réglages, le panneau « Un live unique à chaque fois » change le thème, le douanier et son humeur, la règle à respecter, le décor, les voitures, les surprises, l'objectif et la fin du live (`src/douane/episode.js`). « Classique » est le jeu habituel. Les choix sont gardés sur le téléphone. Le « Mode aléatoire » tire un autre thème à chaque nouveau live. En bas à droite du jeu, « Activer le micro » mêle la voix du streamer au son du jeu (`src/mic.js`), sans annulation d'écho sur iPhone : il faut des écouteurs.

Voix des messages : modèle Piper `fr_FR-upmc-medium` (CC BY-SA 4.0), lu par sherpa-onnx et téléchargé pendant la construction.

Sur le Mac, une voix plus humaine passe en premier : Supertonic 3 (modèle sous licence OpenRAIL-M), dossier `voix/sherpa-onnx-supertonic-3-tts-int8-2026-05-11`, non versionné (archive du même nom sur la page « tts-models » de k2-fsa/sherpa-onnx). Elle prend 350 Mo de mémoire : trop pour le serveur gratuit, qui garde Piper.
