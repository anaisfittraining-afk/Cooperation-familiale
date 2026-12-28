// Ajoute UNE règle « push_foyer » (écriture seule, comme push_clientes) aux règles Firebase, sans toucher au reste. usage : node regles.js avant.json apres.json
const fs = require('fs');
const txt = fs.readFileSync(process.argv[2], 'utf8');
const avant = JSON.parse(txt);
if (avant.rules.epanouissement_global.push_foyer) { console.log('DEJA LA'); process.exit(3); }
const cle = '"push_clientes": {';
if (txt.split(cle).length !== 2) { console.log('REPERE INTROUVABLE'); process.exit(2); }
const regle = { $c: { jour: { '.write': true, '.validate': "newData.hasChildren(['p', 'at'])" }, app: { $h: { '.write': true, '.validate': "newData.hasChild('t') && newData.child('t').isString() && newData.child('t').val().length < 400" } } } };
const apres = txt.replace(cle, () => '"push_foyer": ' + JSON.stringify(regle, null, 2).replace(/\n/g, '\n      ') + ',\n      ' + cle);
const o = JSON.parse(apres);
if (JSON.stringify(o.rules.epanouissement_global.push_foyer) !== JSON.stringify(regle)) throw new Error('ajout');
delete o.rules.epanouissement_global.push_foyer;
if (JSON.stringify(o) !== JSON.stringify(avant)) throw new Error('autre chose a change');
fs.writeFileSync(process.argv[3], apres);
console.log('OK : une seule regle ajoutee');
