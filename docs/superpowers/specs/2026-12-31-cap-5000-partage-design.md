# Cap 5000 — mode partagé (V2)

Complète `2026-12-28-cap-5000-design.md`. Les règles du jeu (section 3) restent inchangées.
Maquettes : section « Mode partagé » du canevas, écrans 17 à 24.
*(choix Claude)* = décision prise par Claude, à corriger à la relecture.

## 1. Intention

Chaque joueur qui a un téléphone suit ses propres chiffres sans les demander à l'hôte : son score, ce
qu'il lui reste, qui il peut mettre à 0 et avec combien, qui peut le mettre à 0 et avec combien. Il
saisit lui-même ses tours. Des joueurs avec et sans téléphone jouent dans la même partie.

**Réussite :** une partie entière se joue sans que les joueurs équipés interrogent l'hôte.

**Non-objectifs :** comptes utilisateurs, serveur maison, jeu à distance (messagerie, chrono),
notifications, vérification anti-triche, saisie hors ligne en mode partagé.

**Ne pas casser :** le mode sur un seul téléphone reste identique et fonctionne hors ligne.

## 2. Parcours

1. Accueil : « Nouvelle partie » (un téléphone, comme aujourd'hui), « Partie partagée »,
   « Rejoindre une partie », « Parties passées ».
2. **Hôte :** « Partie partagée » demande son pseudo, puis ouvre la salle d'attente *(choix Claude)*.
   L'hôte est un joueur de la liste ; il peut s'en retirer s'il ne joue pas *(choix Claude)*.
3. **Salle d'attente (hôte) :** QR code, code, adresse de l'application, réglages (objectif,
   ouverture, comme en V1) *(choix Claude : absents de la maquette 18)*, liste des joueurs
   réordonnable, ajout de joueurs sans téléphone, retrait d'un joueur, « Lancer la partie » avec
   confirmation. Entre 2 et 20 joueurs.
4. **Joueur :** « Rejoindre une partie » → scanner le QR code dans l'application ou saisir le code,
   puis son pseudo. Pseudo unique dans la partie, sinon refus avec message.
5. **Salle d'attente (joueur) :** liste en direct, réglages, « Quitter » *(choix Claude)*.
6. Après le lancement, plus personne ne rejoint avec le code. L'hôte peut toujours ajouter un joueur
   sans téléphone et saisir pour n'importe qui.

7. **Enchaîner les parties dans le même salon :** après une partie, « Nouvelle partie » (hôte) ramène
   tout le monde dans la salle d'attente, avec le même code et les mêmes joueurs, sans rescanner.
   L'hôte peut ajouter, retirer, réordonner et changer les réglages ; de nouveaux joueurs peuvent
   rejoindre tant qu'il n'a pas relancé.
8. **Fin du salon :** l'hôte le ferme en démarrant une autre partie (locale ou partagée) ou avec
   « Quitter », après confirmation. Les autres voient « La partie est terminée » et reviennent à
   l'accueil. Un joueur peut « Quitter » à tout moment ; en cours de partie, sa place reste et l'hôte
   saisit pour lui *(choix Claude)*.

**QR code :** il contient `CAP5000:<code>`, jamais une adresse web : l'appareil photo du téléphone
n'ouvre rien, on passe toujours par l'application.
**Code :** 4 caractères parmi les lettres et chiffres non ambigus (sans 0, O, 1, I) *(choix Claude)*.

## 3. Droits

| Action | Hôte | Joueur, pendant son tour | Joueur, hors de son tour |
|---|---|---|---|
| Noter ses points, « Tour perdu » | oui (pour tous) | oui | non |
| « Mettre à 0 » | oui | oui | non |
| Annuler | oui (comme en V1) | voir ci-dessous | voir ci-dessous |
| Corriger un ancien tour | oui | non | non |
| Ajouter, retirer un joueur | oui | non | non |
| Classement, tableau détaillé | oui | oui | oui |

**Droit à l'erreur d'un joueur :** il peut annuler **sa dernière action**, **une fois par tour**, tant
que c'est encore **la toute dernière action de la partie** : dès que le joueur suivant note, ou que
l'hôte fait quoi que ce soit, seul l'hôte peut revenir dessus. S'il a mis quelqu'un à 0 puis noté ses
points, il n'annule que ses points ; la remise à 0 revient à l'hôte. Une fois la partie gagnée, seul
l'hôte annule *(choix Claude)*.

## 4. Écrans pendant la partie

- **Hôte :** les écrans de la V1. Décidé à l'essai (31/12) : les boutons de saisie n'apparaissent qu'à son
  propre tour et à celui d'un joueur sans téléphone ; « Annuler » seulement sur sa saisie ou sa
  correction. Le reste se corrige par le tableau.
- **Joueur :** l'écran de jeu de la V1 centré sur **lui** (et non sur le joueur en cours), avec un
  bandeau « Au tour de X » ou « C'est à toi de jouer ! ». Les boutons interdits n'apparaissent pas.
  Après sa saisie : « Annuler mon tour (+N) » tant que c'est permis.
- Classement et tableau détaillé : ceux de la V1, en lecture seule pour le joueur.
- La manche zombie et le panneau de victoire s'affichent chez tous ; « Nouvelle partie » et
  « Annuler » du panneau restent à l'hôte.
- Joueur retiré par l'hôte : message « L'hôte t'a retiré de la partie », lecture seule
  *(choix Claude)*.

## 5. Retour, reprise et réseau

- Un joueur qui ferme l'application ou verrouille son téléphone retrouve sa place : son identité
  (connexion anonyme Firebase) reste sur l'appareil. Le navigateur et l'application installée sont
  deux identités différentes.
- Changement de téléphone ou données effacées : pas de reprise ; un joueur qui a quitté pendant une partie n'est plus dans le salon à la suivante ; l'hôte ne saisit pour ce joueur que s'il a quitté la partie. Pour
  l'hôte lui-même, la partie ne peut plus être pilotée *(choix Claude, limite acceptée)*.
- La partie continue si le téléphone de l'hôte est éteint : les joueurs équipés saisissent leurs
  tours ; les tours des joueurs sans téléphone attendent l'hôte.
- Sans réseau : dernier état connu affiché, saisie désactivée avec un message. Créer et rejoindre
  demandent le réseau.
- Une seule partie en cours par téléphone, locale ou partagée, reprise par « Reprendre la partie »
  *(choix Claude)*.
- Une partie partagée est copiée dans « Parties passées » de chaque téléphone qui l'a vue dès qu'elle
  est remplacée par la suivante ou que le salon ferme, avec la durée de conservation réglée *(choix Claude)*.

## 6. Données en ligne

Seuls les pseudos, les réglages et les actions sont envoyés. L'application de l'hôte supprime à son
lancement ses parties en ligne de plus de 30 jours *(choix Claude : la suppression automatique côté
serveur demande un forfait payant, à vérifier)*.

## 7. Architecture

### Approches envisagées
- **A. Un document Firestore par partie, écrit par transaction (retenue) :** réutilise le type `Game`,
  `replay` et les corrections de la V1. Limite de 1 Mo par document.
- **B. Un document par action :** pas de limite, règles plus fines, mais ordre des actions et
  corrections à revoir : plus de code et de risques.
- **C. Serveur maison qui vérifie les règles :** anti-triche, mais hébergement à écrire et à payer
  (les Cloud Functions sont sur le forfait payant).

### Document `rooms/{code}`
- `hostId`, `status` (`lobby` | `playing` | `closed`), `createdAt`,
- `members` : identité anonyme → identifiant de joueur,
- `game` : le type `Game` de la V1. En mode partagé, seules les **3 dernières corrections** restent
  annulables, pour tenir sous 1 Mo *(choix Claude)*.

Firestore refuse les tableaux de tableaux : `corrections` est converti en `{ actions }[]` en ligne,
et les règles de sécurité portent sur cette forme. L'application, elle, garde le type `Game`.

Chaque saisie est une transaction : relire, vérifier que l'action est encore permise (c'est toujours
mon tour, etc.), écrire. Si l'action n'est plus permise, rien n'est écrit et un message l'explique.

### Règles de sécurité
- Connexion anonyme obligatoire. Lecture d'une partie par son code seulement : aucune liste.
- Hôte : écriture libre sur sa partie, suppression.
- Non membre, en salle d'attente : s'ajoute lui-même (lui et personne d'autre).
- Membre, en salle d'attente : peut se retirer.
- Membre, en partie : ajoute **une** action dont il est l'auteur, ou retire la dernière si elle est de
  lui. Il met aussi à jour la date et **vide les corrections annulables**, comme toute nouvelle action
  en V1 : sans cela, « Annuler » chez l'hôte effacerait les tours saisis depuis. Rien d'autre.
- **Non vérifié par le serveur :** l'ordre des tours et les règles du jeu. Un joueur qui modifie son
  navigateur peut les contourner ; accepté pour une partie entre proches.

### Code
- Le domaine et `replay` ne changent pas. Nouveau module de données pour Firebase ; les écrans
  reçoivent la même interface `GameApi`, avec les droits du téléphone.
- Firebase est chargé seulement pour le mode partagé, pour que la V1 reste légère et hors ligne.
- Configuration Firebase dans des variables d'environnement `VITE_FIREBASE_*` (identifiants publics
  par nature ; la protection vient des règles).
- Un seul projet Firebase pour le test et la production *(choix Claude)*.
- Développement sur une branche `partage` créée depuis `dev` *(choix Claude)*.

## 8. Tests
- Droits (qui peut faire quoi, annulation) : fonctions pures testées avec Vitest.
- Règles de sécurité : émulateur Firebase (demande Java sur la machine de développement).
- Sur vrais téléphones : scan dans l'application installée sur iPhone et Android, reprise après
  verrouillage, coupure réseau.

## 9. À préparer par l'auteur, au moment de coder
Compte Google personnel (pas celui de l'employeur), projet Firebase au forfait gratuit sans Google
Analytics, base Firestore en Europe (région définitive), connexion anonyme activée, application web
déclarée.

## 10. Laissé à l'implémentation
Bibliothèques de génération et de lecture du QR code (à vérifier dans leur documentation, en
particulier la caméra dans une application installée sur iPhone), texte exact des messages, découpage
des modules.
