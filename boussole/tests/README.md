# Tests de Boussole 2027

    node boussole/tests/run.js

Nécessite Playwright et Chromium. 69 tests : données (cohérence, neutralité des textes), calculs
(scores, « neutre », options ignorées, importance, répartition = 100 %, carte politique), tirage des modes,
parcours complet sur téléphone (boutons, carte, glisser, pause, reprise, résultats, deux classements),
robustesse (stockage bloqué, mouvement réduit, sauvegarde corrompue, 18 parties aléatoires) et mise en page
sur 5 largeurs d'écran. Le script s'arrête avec le code 1 si un test échoue.
