# Demande de l'argent !

Jeu 3D vertical pour live YouTube : chaque message du chat devient un personnage qui demande de l'argent au riche.

[![Mettre en ligne sur Render](https://render.com/images/deploy-to-render-button.svg)](https://render.com/deploy?repo=https://github.com/recsoubs-ui/unamed/tree/demande-argent)

Une fois en ligne : ouvre l'adresse sur ton téléphone, colle le lien de ton live, appuie sur « Lancer ».

Sur un ordinateur : `npm install`, puis `npm start`.

Dans le chat, « 67 » (ou « six seven ») et « allô doudou » déclenchent une danse ; un refus fait partir le personnage rétréci, congelé, en fusée ou en toupie.

Plein écran sur iPhone : Partager, puis « Sur l'écran d'accueil », et ouvrir le jeu avec sa nouvelle icône.

## Passe la douane !

Deuxième jeu, à l'adresse `/douane/` du même site : chaque message devient une voiture qui doit convaincre le douanier. Raison valable : tampon vert, confettis et barrière levée. Sinon : rétréci, congelé, fusée, toupie ou tampon géant. Contrebande et insultes : prison. Un Super Chat passe devant ; dès 5 € il déclenche un tsunami, dès 10 € le pseudo s'affiche sur la cabine.

- **Vote du chat** : toutes les 5 à 8 voitures, dix secondes pour écrire `oui` ou `non` (une voix par personne), puis le jeu attend les votes retardés par le live.
- **Spectateur douanier** : toutes les 10 minutes, une personne de la file tient la cabine 3 minutes et décide en écrivant `oui` ou `non`.
- **Événements** : alien et sa soucoupe, soirée disco, moutons à compter, course-poursuite, frontière ouverte, Père Noël. **Tsunami géant** dès 300 personnes en attente (réglable dans Options).
- **Mot secret** : passe devant tout le monde, réglable dans Options, une fois toutes les 2 minutes par personne.
- **Classement des plus fidèles** : YouTube ne dit pas qui regarde, le temps est donc compté entre les messages d'une personne (10 minutes de silence au plus). `!moi` donne son temps et sa place. Les fidèles (10, 30, 60 min) ont un grade et plus de chances de passer.
- Le classement et les compteurs sont gardés 3 heures si la page est rechargée avec le même lien.

Voix des messages : modèle Piper `fr_FR-upmc-medium` (CC BY-SA 4.0), lu par sherpa-onnx et téléchargé pendant la construction.
