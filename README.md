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

## Licence

[PolyForm Noncommercial 1.0.0](LICENSE.md) : usage, modification et partage autorisés à des fins non commerciales.
