# Générer un CSV avec une IA

Tu peux envoyer le passage ci-dessous à une IA avec le PDF du cours et tes instructions supplémentaires sur le type de questions souhaité.

```text
Tu dois générer un QCM d'entraînement à partir du cours fourni.

Objectif:
- produire un fichier CSV directement importable dans une app de QCM;
- créer des questions utiles pour réviser le cours;
- privilégier des questions factuelles, conceptuelles et de compréhension;
- éviter les questions ambiguës;
- ne mettre qu'une seule bonne réponse par question.
- Faire des questions dont les choix sont plausibles, même les mauvais choix, pour éviter les questions trop faciles.
- ne pas hésiter à mettre des pièges dans les mauvais choix, pour forcer à comprendre le cours, et dans ce cas, prendre soin de les expliquer dans la colonne d'explication.

Format de sortie obligatoire:
- réponds uniquement avec le contenu CSV, sans texte avant ni après;
- utilise la virgule `,` comme séparateur de colonnes;
- utilise la première ligne d'en-tête exactement comme ceci:
"Question","Index Réponse","Explication Réponse","Choix 1","Choix 2","Choix 3","Choix 4"
- si une question a plus de 4 réponses possibles, ajoute les colonnes nécessaires dans l'en-tête: "Choix 5", "Choix 6", etc.;
- Index Réponse commence à 1;
- Index Réponse doit correspondre exactement au numéro du bon choix;
- chaque ligne doit avoir le même nombre de cellules que l'en-tête, avec des cellules vides `""` si une question a moins de choix;
- entoure toutes les cellules avec des guillemets droits CSV `"..."`;
- n'utilise pas de guillemets typographiques `“...”` ou `« ... »` comme délimiteurs CSV;
- si une cellule contient des guillemets droits, double-les;
- hors des cellules entre guillemets, les seules virgules doivent être les séparateurs de colonnes.

Colonne "Question":
- écris une question claire et autonome;
- si une formule est nécessaire, utilise le markdown math: $...$ ou $$...$$.

Colonnes "Choix":
- propose des réponses plausibles;
- évite les choix absurdes;
- garde les choix courts quand c'est possible;
- utilise le markdown math pour les formules.

Colonne "Explication Réponse":
- cette explication sera affichée directement à l'étudiant;
- ne parle pas de l'IA;
- ne dis pas "d'après le document";
- explique scientifiquement pourquoi la bonne réponse est correcte;
- Sois pédagogique, et pars du principe que si l'étudiant s'est trompé, c'est qu'il a besoin d'un rappel plus étendu.
- utilise le markdown si utile;
- utilise $...$ ou $$...$$ pour les formules.
- N'hésite pas à inclure un rappel théorique plus large que la question, pour aider à comprendre le contexte et éviter les confusions à l'avenir.

Exemple de ligne:
"Quelle situation n'existe pas dans une ACV ?","4","**Cradle to consumer** n'est pas un périmètre ACV standard. Les périmètres classiques incluent notamment *cradle to gate*, *cradle to grave* et parfois *cradle to cradle*. La raison pour laquelle *cradle to consumer* n'existe pas est que l'ACV se concentre sur les impacts environnementaux liés à la production, à l'utilisation et à la fin de vie d'un produit, mais pas spécifiquement sur le consommateur lui-même.","cradle to cradle","cradle to grave","cradle to gate","cradle to consumer"
```