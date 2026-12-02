# Chips !

Jeu de soirée en ligne, en français. Une consigne, un chrono, et les réponses rares rapportent le plus. Même réponse qu'un autre joueur : « Chips ! », on partage les points.

## Lancer

```
npm install
npm run dev
npm test
```

## Comment ça marche

Le site est statique (GitHub Pages). Les joueurs d'un salon se parlent par deux relais MQTT publics. L'hôte arbitre ; s'il part, un autre joueur reprend. Le détail est dans `src/salon.ts` et `src/mqtt.ts`.

## La base de questions

`outils/recolte.mjs` interroge Wikidata et mesure la notoriété avec les consultations de Wikipédia en français. `outils/listes*.txt` contient les listes écrites à la main : une ligne par niveau de rareté, `=` sépare les autres noms acceptés. `outils/descriptions.mjs` vérifie le métier de chaque personne. `outils/complements.txt` ajoute les réponses évidentes absentes de Wikidata. `outils/corrections.json` retire ou ajoute des réponses. `outils/construire.mjs` assemble `public/data` (il lui faut les variables `LEXIQUE` et `PRENOMS`, chemins de Lexique383.tsv et du fichier national des prénoms de l'INSEE).

## Sources

Wikidata (CC0), Wikipédia (consultations), Lexique 3.83 (CC BY-SA 4.0), prénoms INSEE. Photos : voir le bas de la page d'accueil.
