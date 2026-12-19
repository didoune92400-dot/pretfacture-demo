# Démo publique PrêtFacture

URL : https://didoune92400-dot.github.io/pretfacture-demo/

C’est une démo statique et gratuite du prototype PrêtFacture, hébergée sur GitHub Pages. Elle utilise les données fictives de démonstration, sans Supabase, sans compte et sans persistance : les modifications sont volontairement perdues au rechargement.

Ce n’est pas la version authentifiée avec base de données. La démo publique sert à montrer l’interface et les parcours : client, dossier bloqué, prérequis, facture envoyée, payée, et montants avec centimes.

## Source et déploiement

La source est dans ce dépôt. Le workflow `.github/workflows/deploy.yml` se déclenche à chaque push sur `main` : il installe les dépendances, construit l’application et déploie le site sur GitHub Pages.

Pour mettre à jour la démo en ligne, modifiez les fichiers de ce dépôt et poussez sur `main`. Pas besoin de build ou de déploiement manuel.

Le chemin d’accès est `/pretfacture-demo/` (le `base` Vite est configuré en conséquence).

## Reconstruire localement

```bash
npm ci
npm run build
npm run preview
```

Le résultat est dans `dist`.

## Limites

- Aucune authentification, aucune base, aucune RLS.
- Données fictives uniquement.
- Pas de persistance entre les visites.
- C’est une démo statique : elle ne remplace pas la version authentifiée avec Supabase, qui reste à configurer.