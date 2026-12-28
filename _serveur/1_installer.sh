# Installe les deux envois automatiques (Foyer et co-NAÎTRE), chacun dans son codebase : les autres fonctions ne sont pas touchées.
set -e
P=cooperation-familiale
for X in "foyer cooperation-familiale claude/project-thread-e3fohr" "eclosion mon-epanouissement-personnel 99d21f9927ec3b85353bbda96559653d5124f395"; do
  set -- $X
  B=https://raw.githubusercontent.com/anaisfittraining-afk/$2/$3/_serveur
  mkdir -p ~/$1-fn/$1; cd ~/$1-fn
  curl -fsS "$B/firebase.json" -o firebase.json; curl -fsS "$B/$1/package.json" -o $1/package.json; curl -fsS "$B/$1/index.js" -o $1/index.js
  sha1sum $1/index.js
  (cd $1 && npm install --no-audit --no-fund --silent)
  firebase deploy --only functions:$1 --project $P --non-interactive 2>&1 | tail -12
done
firebase functions:list --project $P | cut -c1-110
echo FIN_INSTALLATION
