# Cap 5000

Compteur de points pour le jeu de dés du 5000. Application web installable (PWA), utilisable hors ligne.

**Application :** https://cap-5000.vercel.app

## Ce qu'elle fait

- Ouverture, objectif exact, remise à 0 à égalité et manche zombie appliqués automatiquement.
- Écarts avec chaque joueur : qui l'on peut remettre à 0, et qui peut nous remettre à 0.
- Tableau des scores tour par tour, thème clair ou sombre.

## Développement

```bash
npm install
npm run dev      # serveur local
npm test         # tests
npm run build    # types, tests puis build de production
```

Les règles sont des fonctions pures dans `src/domain`, la sauvegarde dans `src/data`, les écrans dans `src/ui`.

## Mode partagé (plusieurs téléphones)

L'hôte crée un salon, les autres le rejoignent par QR code ou code à 4 caractères. Il s'appuie sur
Firebase (offre gratuite) et reste masqué tant qu'il n'est pas configuré.

1. Créer un projet Firebase, activer la connexion **anonyme**, créer une base **Firestore** et une
   application Web.
2. Publier les règles de [`firestore.rules`](firestore.rules) dans la console (onglet « Règles »).
   Sans elles, rien ne fonctionne. À refaire après chaque changement de ce fichier.
3. Copier [`.env.example`](.env.example) en `.env.local` et le remplir, puis ajouter les mêmes
   variables dans Vercel. Elles identifient le projet, ce ne sont pas des secrets.

`npm run test:rules` teste les règles sur l'émulateur, dans Docker (ports 8088 et 9099).

## Licence

[PolyForm Noncommercial 1.0.0](LICENSE.md) : usage, modification et partage autorisés à des fins non commerciales.
