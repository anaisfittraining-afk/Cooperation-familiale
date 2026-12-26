// 🔔 Rappels du Foyer (tâches de la liste + mission de dix minutes), décembre 2026.
// Toutes les 10 minutes : lit epanouissement_global/push_foyer/<famille>/{ jour, app } préparé par l'appli Foyer et envoie, à l'heure
// choisie, UN seul message groupé par appareil. Rien si tout est fait, si la personne est absente ou en pause, ou si le Foyer
// n'a pas été ouvert depuis 14 jours. Pour tout arrêter : mettre epanouissement_global/rappels_config/foyer à false.
const { onSchedule } = require('firebase-functions/v2/scheduler');
const admin = require('firebase-admin');
const logger = require('firebase-functions/logger');
admin.initializeApp();

const G = 'epanouissement_global';
const URL_FOYER = 'https://anaisfittraining-afk.github.io/Cooperation-familiale/';
const FENETRE = 30; // minutes : un passage manqué est rattrapé au suivant, jamais plus d'une demi-heure après l'heure choisie

function maintenantParis(ms) {
  const p = {};
  new Intl.DateTimeFormat('en-US', { timeZone: 'Europe/Paris', hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' })
    .formatToParts(new Date(ms)).forEach((x) => { p[x.type] = x.value; });
  const jour = p.year + '-' + p.month + '-' + p.day;
  return { jour, min: +p.hour * 60 + +p.minute, js: String(new Date(jour + 'T12:00:00Z').getUTCDay() || 7) };
}
// Personnes d'un appareil à prévenir maintenant : [{ pid, n, me, t, m, s }]
function aPrevenir(jour, dev, now) {
  const reste = (jour && jour.d && jour.d[now.jour]) || {}, prefs = (jour && jour.p) || {}, deja = dev.s || {}, out = [];
  Object.keys(dev.w || {}).forEach((pid) => {
    const c = prefs[pid], r = reste[pid];
    if (!c || !r || deja[pid] === now.jour || String(c.j).indexOf(now.js) < 0) return;
    const h = String(c.h || '17:30').split(':').map(Number), ecart = now.min - (h[0] * 60 + h[1]);
    if (!(ecart >= 0 && ecart < FENETRE)) return;
    const t = c.t ? +r.t || 0 : 0, m = c.m && r.m ? 1 : 0;
    if (t || m) out.push({ pid, n: dev.w[pid].n || '', me: !!dev.w[pid].me, t, m, s: +r.s || 0 });
  });
  return out.sort((a, b) => (b.me ? 1 : 0) - (a.me ? 1 : 0));
}
function texte(l) {
  const quoi = (x, sa) => [x.t ? x.t + (x.t > 1 ? ' tâches' : ' tâche') : '', x.m ? sa + ' mission de dix minutes' : ''].filter(Boolean).join(' et ');
  if (l.length === 1 && l[0].me) {
    const x = l[0];
    if (!x.t) return 'Dix minutes pour ta maison ? ' + (x.s > 1 ? 'Ta série de ' + x.s + ' jours continue avec une mission aujourd’hui.' : 'Une mission t’attend.');
    return 'Il te reste ' + quoi(x, 'ta') + '.' + (x.m && x.s > 1 ? ' Ta série : ' + x.s + ' jours.' : '');
  }
  return l.map((x) => (x.me ? 'Toi' : x.n) + ' : ' + quoi(x, x.me ? 'ta' : 'sa') + '.').join(' ');
}
exports._test = { maintenantParis, aPrevenir, texte };

exports.rappelsFoyer = onSchedule({ schedule: 'every 10 minutes', timeZone: 'Europe/Paris', region: 'europe-west1' }, async () => {
  const db = admin.database();
  if ((await db.ref(G + '/rappels_config/foyer').get()).val() === false) { logger.info('Rappels du Foyer : coupés dans la configuration.'); return; }
  const now = maintenantParis(Date.now()), envois = [];
  (await db.ref(G + '/push_foyer').get()).forEach((fam) => {
    const v = fam.val() || {};
    Object.keys(v.app || {}).forEach((k) => {
      const dev = v.app[k]; if (!dev || !dev.t) return;
      const l = aPrevenir(v.jour, dev, now); if (l.length) envois.push({ ref: fam.ref.child('app').child(k), dev, l });
    });
  });
  if (!envois.length) { logger.info('Rappels du Foyer : rien à envoyer.'); return; }
  let ok = 0;
  await Promise.all(envois.map(async (e) => {
    // noté avant l'envoi : jamais deux fois le même jour, même si un passage échoue en route
    const s = {}; e.l.forEach((x) => { s['s/' + x.pid] = now.jour; }); await e.ref.update(s);
    try {
      await admin.messaging().send({ token: e.dev.t, data: { title: 'Mon foyer', body: texte(e.l), tag: 'foyer-' + now.jour, url: URL_FOYER }, webpush: { headers: { Urgency: 'high', TTL: '10800' } } });
      ok++;
    } catch (err) {
      const code = (err && err.code) || '';
      logger.error('Rappels du Foyer : échec d\'envoi : ' + (code || 'inconnu'));
      if (/registration-token-not-registered|invalid-registration-token/.test(code)) await e.ref.remove();
    }
  }));
  logger.info('Rappels du Foyer : ' + ok + '/' + envois.length + ' envoyé(s).');
});
