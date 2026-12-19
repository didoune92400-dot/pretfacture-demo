# Démo publique PrêtFacture

URL : https://didoune92400-dot.github.io/pretfacture-demo/

C’est une démo statique et gratuite du prototype PrêtFacture, hébergée sur GitHub Pages. Elle utilise les données fictives de démonstration, sans Supabase, sans compte et sans persistance : les modifications sont volontairement perdues au rechargement.

Ce n’est pas la version authentifiée avec base de données. La démo publique sert à montrer l’interface et les parcours : client, dossier bloqué, prérequis, facture envoyée, payée, et montants avec centimes.

## Reconstruire

```bash
cd demo
npm install
npm run build
```

Le résultat est dans `demo/dist`.

## Déployer

Le site est déployé sur le dépôt public `didoune92400-dot/pretfacture-demo`, branche `main`, racine, via GitHub Pages (build legacy).

Pour mettre à jour la démo publique :

1. `cd demo && npm run build`
2. Pousser le contenu de `demo/dist` dans le dépôt `pretfacture-demo`.
3. Attendre la construction GitHub Pages (environ une minute).

Le chemin d’accès est `/pretfacture-demo/` (le `base` Vite est configuré en conséquence).

## Limites

- Aucune authentification, aucune base, aucune RLS.
- Données fictives uniquement.
- Pas de persistance entre les visites.
- C’est un instantané : si le prototype principal évolue, il faut reconstruire et redéployer cette démo.