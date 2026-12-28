# Lit les règles, garde une copie, ajoute « push_foyer » et montre la différence. Avec « publier » : met en ligne.
set -e
P=cooperation-familiale; mkdir -p ~/regles-foyer; cd ~/regles-foyer
curl -fsS https://raw.githubusercontent.com/anaisfittraining-afk/cooperation-familiale/claude/project-thread-e3fohr/_serveur/regles.js -o regles.js
if [ "$1" != publier ]; then
  curl -fsS -H "Authorization: Bearer $(gcloud auth print-access-token)" "https://cooperation-familiale-default-rtdb.europe-west1.firebasedatabase.app/.settings/rules.json" -o avant.json
  cp avant.json avant_$(date +%d-%m_%Hh%M).json
  node regles.js avant.json apres.json; diff avant.json apres.json || true
  echo FIN_LECTURE
else
  echo '{ "database": [ { "instance": "cooperation-familiale-default-rtdb", "rules": "apres.json" } ] }' > firebase.json
  firebase deploy --only database --project $P --non-interactive 2>&1 | tail -8
  echo FIN_PUBLICATION
fi
