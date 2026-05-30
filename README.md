# QCM d'entraînement

Application web locale pour s'entraîner à des QCM associés à différents cours.

## Lancer l'application

Depuis ce dossier:

```bash
python3 -m http.server 8000
```

Puis ouvrir:

```text
http://localhost:8000
```

Il vaut mieux éviter d'ouvrir directement `index.html` en `file://`, surtout si l'IA est activée, car certains navigateurs ou serveurs locaux bloquent les appels API depuis cette origine.

## Utilisation

1. Choisir une banque de questions. Le cours associé est affiché sous le nom du QCM.
2. Indiquer le nombre de questions.
3. Répondre aux questions une par une.
4. Utiliser `Passer la question` pour une abstention si nécessaire.
5. Consulter la note, les questions à revoir, les abstentions, les réponses correctes et la correction.

Les réponses sont mélangées à chaque session.

## Ajouter un QCM depuis l'application

Dans l'écran de démarrage, ouvrir `Ajouter un QCM`, donner un nom au QCM, indiquer le cours associé, puis sélectionner un fichier `.csv`, `.xlsx` ou `.xls`.

Le QCM importé est enregistré dans le navigateur de cette machine et apparaît ensuite dans la liste des banques de questions. Il n'est pas écrit dans `data/questions.js`.

Le nom du cours est utilisé par le Coach IA et par les explications générées afin d'adapter le vocabulaire au contexte du QCM.

### Format attendu

La première ligne du fichier doit être l'en-tête. Pour un CSV, utilise des guillemets droits autour de chaque cellule:

```csv
"Question","Index Réponse","Explication Réponse","Choix 1","Choix 2","Choix 3","Choix 4"
"Quelle situation n'existe pas dans une ACV ?","4","Cradle to consumer n'est pas un périmètre ACV standard.","cradle to cradle","cradle to grave","cradle to gate","cradle to consumer"
```

Colonnes obligatoires:

- `Question`: énoncé
- `Index Réponse`: numéro de la bonne proposition, en commençant à `1`
- `Explication Réponse`: correction affichée directement à l'étudiant quand il demande l'explication
- `Choix 1`, `Choix 2`, etc.: autant de propositions que nécessaire

Le nombre de choix est variable: il peut y avoir `Choix 5`, `Choix 6`, etc. `Index Réponse` pointe vers le bon choix dans cet ordre. Si une ligne utilise `Choix 5`, l'en-tête doit contenir `Choix 5` et les autres lignes doivent garder la colonne, même si la cellule est vide.

Pour un CSV, le séparateur peut être `,` ou `;`, mais reste cohérent dans tout le fichier. Les QCM du dossier `QCM/` utilisent `,`.

Les cellules CSV doivent être entourées de guillemets droits `"..."`. Si le texte d'une cellule contient lui-même un guillemet droit, double-le: `Il a dit ""oui""`. N'utilise pas de guillemets typographiques comme `“...”` ou `« ... »` pour délimiter les cellules: le parseur CSV ne reconnaît que `"..."`.

Le contenu peut utiliser du markdown classique:

- gras: `**mot important**`
- italique: `*terme*`
- code court: `` `notation` ``
- formules inline: `$x[n]$`
- formules plus longues: `$$X(z)=\sum_n x[n]z^{-n}$$`

## Barème

La note suit la pondération de l'examen:

- bonne réponse: `+1`
- mauvaise réponse: `-0.33`
- abstention: `0`

La note finale est ramenée sur 20.

## IA optionnelle

L'application peut appeler une API compatible OpenAI pour:

- générer un court commentaire de fin de session;
- expliquer une question avec le bouton `Explain`.

Réglages:

- `URL compatible OpenAI`: par exemple `https://api.openai.com/v1` ou `http://localhost:1234/v1`;
- `Clé API`: optionnelle pour les serveurs locaux qui n'en demandent pas;
- `Modèle`: chargé automatiquement depuis `{URL}/models` si disponible.

Si la liste des modèles ne peut pas être chargée, il est possible d'écrire un nom de modèle manuellement.

## CORS avec une IA locale

Si l'IA locale est sur un autre port, par exemple:

```text
http://localhost:1234/v1
```

et l'app sur:

```text
http://localhost:8000
```

le serveur IA doit autoriser CORS pour `http://localhost:8000`.

Headers typiques:

```http
Access-Control-Allow-Origin: http://localhost:8000
Access-Control-Allow-Headers: Content-Type, Authorization
Access-Control-Allow-Methods: GET, POST, OPTIONS
```

## Régénérer les questions

Les questions viennent de:

- `petitqcm.xlsx`
- `grandqcm.xlsx`

Pour régénérer les données utilisées par le navigateur:

```bash
python3 scripts/export_questions.py
```

Cela crée/met à jour:

```text
data/questions.js
```

## Format attendu des Excel

La première feuille doit contenir les colonnes:

```text
Question, Index Réponse, Explication Réponse, Choix 1, Choix 2, Choix 3, ...
```

`Index Réponse` indique la bonne réponse parmi les colonnes `Choix`, en commençant à `1`. Le nombre de choix est variable.

## Fichiers principaux

- `index.html`: structure de l'application
- `styles.css`: interface
- `app.js`: logique du quiz et appels IA
- `scripts/export_questions.py`: export Excel vers données navigateur
- `scripts/migrate_qcm_format.py`: migration des anciens fichiers vers le format à choix variable
- `data/questions.js`: données générées
