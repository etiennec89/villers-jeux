/* Tests automatisés de Boussole 2027
 * Lancer :  node boussole/tests/run.js        (nécessite Playwright + Chromium)
 * Couvre : intégrité des données, neutralité des textes, calcul des scores et des
 * deux classements (dont le total = 100 %), carte politique, tirage des modes,
 * parcours complet sur téléphone (boutons, carte, glisser, pause, reprise, résultats),
 * mise en page sur plusieurs largeurs, résilience (stockage bloqué, mouvement réduit),
 * parties aléatoires (fuzz) et absence de requête réseau / d'erreur console.
 */
const { chromium } = require('playwright');
const path = require('path');
const URL = 'file://' + path.resolve(__dirname, '../index.html');

let passed = 0, failed = 0; const failures = [];
async function T(name, fn) {
  const t0 = Date.now();
  try { await fn(); passed++; console.log('  ✓ ' + name + ' (' + (Date.now() - t0) + ' ms)'); }
  catch (e) { failed++; failures.push(name + ' → ' + (e && e.message || e)); console.log('  ✗ ' + name + '\n      ' + (e && e.message || e)); }
}
function ok(c, m) { if (!c) throw new Error(m || 'assertion fausse'); }
function eq(a, b, m) { if (a !== b) throw new Error((m || 'différent') + ' : obtenu ' + JSON.stringify(a) + ', attendu ' + JSON.stringify(b)); }
function near(a, b, tol, m) { if (Math.abs(a - b) > tol) throw new Error((m || 'écart') + ' : ' + a + ' vs ' + b); }
function group(t) { console.log('\n' + t); }

(async () => {
  const browser = await chromium.launch();
  async function page0Q() { const c = await browser.newContext(); const q = await c.newPage(); await q.goto(URL); const n = await q.evaluate(() => Q.length); await c.close(); return n; }
  const issues = []; // erreurs console / réseau, toutes pages confondues

  async function newPage({ w = 390, h = 844, reduced = false, brokenStorage = false } = {}) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, reducedMotion: reduced ? 'reduce' : 'no-preference', hasTouch: false });
    const page = await ctx.newPage();
    page._issues = [];
    page.on('pageerror', e => { page._issues.push('pageerror: ' + e.message); issues.push('pageerror: ' + e.message); });
    page.on('console', m => { if (m.type() === 'error') { page._issues.push('console: ' + m.text()); issues.push('console: ' + m.text()); } });
    page.on('request', r => { if (!r.url().startsWith('file:') && !r.url().startsWith('data:') && !r.url().startsWith('blob:')) { page._issues.push('réseau: ' + r.url()); issues.push('réseau: ' + r.url()); } });
    if (brokenStorage) await page.addInitScript(() => { const bad = () => { throw new Error('storage bloqué'); }; Storage.prototype.setItem = bad; Storage.prototype.getItem = bad; Storage.prototype.removeItem = bad; });
    await page.goto(URL);
    page._ctx = ctx; return page;
  }
  const noIssues = p => eq(p._issues.length, 0, 'erreurs détectées: ' + p._issues.join(' | '));
  async function answer(p, v) { await p.click('.ab[data-v="' + v + '"]'); if (await p.$('#go')) await p.click('#go'); }
  async function ignore(p, k) { await p.click('.ig[data-k="' + k + '"]'); if (await p.$('#go')) await p.click('#go'); }
  async function start(p, mode) { await p.click('#start'); if (mode === 'quick') { await p.click('.mode[data-m="theme"]'); for (const th of ['sa', 'de', 'in']) await p.click('.chip[data-t="' + th + '"]'); await p.click('#go'); } else await p.click('.mode[data-m="' + mode + '"]'); await p.waitForSelector('.card3d'); }
  async function toResults(p) { await p.waitForSelector('.podium', { timeout: 9000 }); }

  /* ============ 1. DONNÉES ============ */
  group('1. Données');
  const page0 = await newPage();
  await T('Les 4 tableaux de données ont la même longueur', async () => {
    const r = await page0.evaluate(() => [Q.length, INFO.length, EXPL.length, TAGS.length]);
    ok(r.every(x => x === r[0]), 'longueurs: ' + r); ok(r[0] >= 106, 'au moins 106 propositions');
  });
  await T('Chaque proposition a un thème valide, des textes complets et des identifiants cohérents', async () => {
    const bad = await page0.evaluate(() => {
      const out = [];
      Q.forEach((q, i) => {
        if (q.id !== i) out.push(i + ': id');
        if (!THEMES[q.t]) out.push(i + ': thème');
        ['q', 'i', 'a', 'b', 'e'].forEach(f => { if (typeof q[f] !== 'string' || q[f].trim().length < 15 || /undefined|null|NaN/.test(q[f])) out.push(i + ': champ ' + f); });
        q.P.concat(q.C).forEach(c => { if (!CANDS[c]) out.push(i + ': candidat inconnu ' + c); });
        q.P.forEach(c => { if (q.C.indexOf(c) >= 0) out.push(i + ': ' + c + ' à la fois pour et contre'); });
        if (!q.P.length && !q.C.length) out.push(i + ': aucune position');
        if (typeof q.tx !== 'number' || typeof q.ty !== 'number' || Math.abs(q.tx) > 1 || Math.abs(q.ty) > 1) out.push(i + ': axes');
        if (new Set(q.P).size !== q.P.length || new Set(q.C).size !== q.C.length) out.push(i + ': doublons');
      }); return out; });
    eq(bad.length, 0, bad.join('; '));
  });
  await T('Chaque thème contient au moins une proposition et aucune proposition n\'est en double', async () => {
    const r = await page0.evaluate(() => ({ counts: Object.keys(THEMES).map(t => Q.filter(q => q.t === t).length), dup: Q.length - new Set(Q.map(q => q.q)).size }));
    ok(r.counts.every(c => c >= 5), 'thème avec moins de 5 propositions: ' + r.counts); eq(r.dup, 0, 'doublons de texte');
  });
  await T('Neutralité : aucun nom de candidat ni de parti dans les cartes', async () => {
    const leaks = await page0.evaluate(() => {
      const re = /(Le Pen|Zemmour|Retailleau|Lisnard|Philippe|Attal|Glucksmann|Tondelier|Roussel|Mélenchon|Arthaud|Macron|Bardella|Reconquête|Renaissance|Horizons|Place publique|Les Républicains|Les Écologistes|Lutte ouvrière|\bRN\b|\bLFI\b|\bPCF\b|\bLR\b|\bPS\b|\bEELV\b)/;
      const out = []; Q.forEach((q, i) => ['q', 'i', 'a', 'b', 'e'].forEach(f => { const m = q[f].match(re); if (m) out.push(i + '/' + f + ': ' + m[0]); })); return out; });
    eq(leaks.length, 0, 'fuites: ' + leaks.join('; '));
  });
  await T('Chaque candidat a assez de positions documentées (≥ 8) et les axes sont calculables pour la plupart', async () => {
    const r = await page0.evaluate(() => {
      const cnt = {}; Object.keys(CANDS).forEach(c => cnt[c] = Q.filter(q => q.P.indexOf(c) >= 0 || q.C.indexOf(c) >= 0).length);
      const pos = Object.keys(CANDS).map(c => candPos(c));
      return { cnt, withBoth: pos.filter(p => p.x != null && p.y != null).length, total: pos.length }; });
    Object.keys(r.cnt).forEach(c => ok(r.cnt[c] >= 8, c + ' n\'a que ' + r.cnt[c] + ' positions'));
    ok(r.withBoth >= r.total - 1, 'position sur la carte manquante pour trop de candidats: ' + r.withBoth + '/' + r.total);
  });
  await T('Le fichier ne charge aucune ressource externe', async () => { noIssues(page0); });
  await page0._ctx.close();

  /* ============ 2. CALCULS ============ */
  group('2. Calculs');
  const pc = await newPage();
  await T('Accord avec toutes les positions d\'un candidat → 100 %, désaccord → 0 %', async () => {
    const r = await pc.evaluate(() => {
      const out = {};
      Object.keys(CANDS).forEach(c => {
        const agree = {}, dis = {};
        Q.forEach(q => { const s = q.P.indexOf(c) >= 0 ? 1 : (q.C.indexOf(c) >= 0 ? -1 : 0); if (!s) return; agree[q.id] = { a: s === 1 ? 5 : 1 }; dis[q.id] = { a: s === 1 ? 1 : 5 }; });
        S = { ids: Q.map(q => q.id), i: 0, ans: agree }; const A = compute().list.find(x => x.id === c).pct;
        S = { ids: Q.map(q => q.id), i: 0, ans: dis }; const D = compute().list.find(x => x.id === c).pct;
        out[c] = [A, D]; });
      return out; });
    Object.keys(r).forEach(c => { eq(r[c][0], 100, c + ' accord'); eq(r[c][1], 0, c + ' désaccord'); });
  });
  await T('Réponses graduées : 4 = 75 %, 2 = 25 % pour un candidat qui porte la proposition', async () => {
    const r = await pc.evaluate(() => { const q = Q.find(x => x.P.indexOf('ME') >= 0); S = { ids: [q.id], i: 0, ans: {} }; S.ans[q.id] = { a: 4 }; const a = compute().list.find(x => x.id === 'ME').pct; S.ans[q.id] = { a: 2 }; const b = compute().list.find(x => x.id === 'ME').pct; return [a, b]; });
    eq(r[0], 75); eq(r[1], 25);
  });
  await T('Pour un candidat opposé à la proposition, l\'échelle est inversée', async () => {
    const r = await pc.evaluate(() => { const q = Q.find(x => x.C.indexOf('RE') >= 0); S = { ids: [q.id], i: 0, ans: {} }; S.ans[q.id] = { a: 5 }; const a = compute().list.find(x => x.id === 'RE').pct; S.ans[q.id] = { a: 1 }; const b = compute().list.find(x => x.id === 'RE').pct; return [a, b]; });
    eq(r[0], 0); eq(r[1], 100);
  });
  await T('« Neutre » compte pour 50 % pour tout candidat qui a une position', async () => {
    const r = await pc.evaluate(() => { const ans = {}; Q.forEach(q => ans[q.id] = { a: 3 }); S = { ids: Q.map(q => q.id), i: 0, ans }; const R = compute(); return R.list.map(x => x.pct).concat([R.strong]); });
    const strong = r.pop(); eq(strong, 0); r.forEach(p => eq(p, 50));
  });
  await T('« Je m\'en fiche », « Ne me concerne pas » et « Je ne sais pas » sont ignorés du calcul', async () => {
    const r = await pc.evaluate(() => {
      const base = {}; Q.slice(0, 20).forEach((q, i) => base[q.id] = { a: [1, 2, 4, 5][i % 4] });
      S = { ids: Q.map(q => q.id), i: 0, ans: JSON.parse(JSON.stringify(base)) }; const A = compute().list.map(x => x.id + ':' + x.pct).sort().join();
      ['fiche', 'nc', 'dk'].forEach((k, j) => Q.slice(20 + j * 10, 30 + j * 10).forEach(q => S.ans[q.id] = { a: null, k }));
      const R = compute(); const B = R.list.map(x => x.id + ':' + x.pct).sort().join();
      return { same: A === B, c: [R.ign.fiche.length, R.ign.nc.length, R.ign.dk.length], answered: R.answered }; });
    ok(r.same, 'le résultat a changé'); eq(r.c.join(), '10,10,10'); eq(r.answered, 20);
  });
  await T('Ancien format de sauvegarde ({dk:true}) toujours compris', async () => {
    const r = await pc.evaluate(() => { S = { ids: [0, 1], i: 0, ans: { 0: { a: null, dk: true }, 1: { a: 5 } } }; const R = compute(); return [R.ign.dk.length, R.answered]; });
    eq(r.join(), '1,1');
  });
  await T('« Important » double le poids de la question', async () => {
    const r = await pc.evaluate(() => {
      const qs = Q.filter(x => x.P.indexOf('ME') >= 0 && x.C.indexOf('ME') < 0).slice(0, 2);
      S = { ids: qs.map(q => q.id), i: 0, ans: {} }; S.ans[qs[0].id] = { a: 5 }; S.ans[qs[1].id] = { a: 1 };
      const a = compute().list.find(x => x.id === 'ME').pct; S.ans[qs[0].id] = { a: 5, imp: true }; const b = compute().list.find(x => x.id === 'ME').pct; return [a, b]; });
    eq(r[0], 50); eq(r[1], 67);
  });
  await T('Une position inconnue n\'est jamais comptée comme un désaccord', async () => {
    const r = await pc.evaluate(() => { const q = Q.find(x => x.P.indexOf('AR') < 0 && x.C.indexOf('AR') < 0); S = { ids: [q.id], i: 0, ans: {} }; S.ans[q.id] = { a: 1 }; const x = compute().list.find(x => x.id === 'AR'); return [x.pct, x.n]; });
    eq(r[0], null); eq(r[1], 0);
  });
  await T('Éligibilité au top 3 : trop peu de positions comparées = non éligible', async () => {
    const r = await pc.evaluate(() => { const ans = {}; Q.slice(0, 40).forEach(q => ans[q.id] = { a: 5 }); S = { ids: Q.slice(0, 40).map(q => q.id), i: 0, ans }; const R = compute(); return R.list.map(x => ({ id: x.id, ok: x.ok, n: x.n, minN: R.minN })); });
    r.forEach(x => eq(x.ok, x.n >= x.minN, x.id));
  });
  await T('Répartition : total exactement 100 sur 400 parties aléatoires', async () => {
    const r = await pc.evaluate(() => {
      let bad = [], n = 0;
      for (let t = 0; t < 400; t++) {
        const cnt = 3 + Math.floor(Math.random() * 77), ids = Q.map(q => q.id).sort(() => Math.random() - .5).slice(0, cnt), ans = {};
        ids.forEach(id => { const v = [1, 2, 3, 4, 5, 'fiche', 'nc', 'dk'][Math.floor(Math.random() * 8)]; ans[id] = typeof v === 'number' ? { a: v, imp: Math.random() < .2 } : { a: null, k: v }; });
        S = { ids, i: 0, ans }; const R = compute(), sh = computeShares(R.list);
        const tot = R.list.filter(x => x.raw != null).reduce((a, x) => a + x.raw, 0); if (tot <= 0) continue; n++;
        const sum = sh.reduce((a, x) => a + x.share, 0);
        if (sum !== 100) bad.push('somme ' + sum);
        sh.forEach(x => { if (!Number.isInteger(x.share) || x.share < 0) bad.push('entier'); if (Math.abs(x.share - 100 * x.raw / tot) >= 1) bad.push('écart ' + x.share + ' vs ' + (100 * x.raw / tot)); });
        for (let k = 1; k < sh.length; k++) if (sh[k - 1].share < sh[k].share) bad.push('ordre');
      } return { bad: bad.slice(0, 5), n }; });
    eq(r.bad.length, 0, r.bad.join('; ')); ok(r.n > 300, 'trop peu de cas testés: ' + r.n);
  });
  await T('Répartition : cas limites (aucune réponse, tous à 0 %, un seul candidat)', async () => {
    const r = await pc.evaluate(() => [
      computeShares([]).length,
      computeShares([{ id: 'ME', raw: 0, n: 3, ok: true }, { id: 'RE', raw: 0, n: 3, ok: true }]).reduce((a, x) => a + x.share, 0),
      computeShares([{ id: 'ME', raw: 37.5, n: 3, ok: true }])[0].share,
      computeShares([{ id: 'ME', raw: 50, n: 3, ok: true }, { id: 'RE', raw: 50, n: 3, ok: true }, { id: 'LP', raw: 50, n: 3, ok: true }]).reduce((a, x) => a + x.share, 0)]);
    eq(r[0], 0); eq(r[1], 0, 'tous à 0'); eq(r[2], 100, 'un seul candidat'); eq(r[3], 100, '3 ex æquo');
  });
  await T('Carte politique : positions entre -1 et 1, signe cohérent, null si trop peu de données', async () => {
    const r = await pc.evaluate(() => {
      const mkAns = f => { const ans = {}; Q.forEach(q => ans[q.id] = { a: f(q) }); return ans; };
      S = { ids: Q.map(q => q.id), i: 0, ans: mkAns(q => q.tx < 0 ? 5 : 1) }; const L = userPos();
      S = { ids: Q.map(q => q.id), i: 0, ans: mkAns(q => q.tx < 0 ? 1 : 5) }; const Rr = userPos();
      S = { ids: Q.map(q => q.id), i: 0, ans: mkAns(q => q.ty > 0 ? 5 : 1) }; const U = userPos();
      S = { ids: Q.map(q => q.id), i: 0, ans: mkAns(() => 3) }; const N = userPos();
      S = { ids: [Q.find(q => q.tx).id], i: 0, ans: { [Q.find(q => q.tx).id]: { a: 5 } } }; const few = userPos();
      let range = true; for (let t = 0; t < 200; t++) { const ans = {}; Q.forEach(q => ans[q.id] = { a: 1 + Math.floor(Math.random() * 5) }); S = { ids: Q.map(q => q.id), i: 0, ans }; const p = userPos(); if (Math.abs(p.x) > 1 || Math.abs(p.y) > 1) range = false; }
      return { L: L.x, R: Rr.x, U: U.y, N, few, range }; });
    eq(r.L, -1); eq(r.R, 1); eq(r.U, 1); eq(r.N.x, 0); eq(r.N.y, 0); eq(r.few.y, null); eq(r.few.x, null, 'une seule question ne suffit pas'); ok(r.range, 'hors [-1,1]');
  });
  await T('Étiquettes de profil : chaque intervalle produit un texte', async () => {
    const r = await pc.evaluate(() => [-1, -.6, -.3, 0, .3, .6, 1].map(v => [xLab(v), yLab(v)]).concat([[xLab(null), yLab(null)]]));
    r.slice(0, 7).forEach(p => ok(p[0] && p[1], 'étiquette vide')); eq(r[7][0], null);
  });
  await T('Aucune erreur pendant les calculs', async () => { noIssues(pc); });
  await pc._ctx.close();

  /* ============ 3. TIRAGE DES MODES ============ */
  group('3. Tirage des modes');
  const pm = await newPage();
  await T('pick(20/40/60) : nombre exact, identifiants uniques et valides', async () => {
    const r = await pm.evaluate(() => [20, 40, 60].map(n => { const a = pick(n); return [a.length, new Set(a).size, a.every(i => i >= 0 && i < Q.length)]; }));
    r.forEach((x, i) => { eq(x[0], [20, 40, 60][i]); eq(x[1], x[0], 'doublons'); ok(x[2], 'id invalide'); });
  });
  await T('pick(60) : exactement 5 par thème ; pick(toutes) : toutes les propositions', async () => {
    const r = await pm.evaluate(() => { const a = pick(60), c = {}; a.forEach(i => c[Q[i].t] = (c[Q[i].t] || 0) + 1); return { per: Object.keys(THEMES).map(k => c[k]), all: new Set(pick(Q.length)).size, n: Q.length }; });
    ok(r.per.every(x => x === 5), 'répartition ' + r.per); eq(r.all, r.n);
  });
  await T('pick : tous les thèmes sont représentés dès 20 propositions, répartition équilibrée', async () => {
    const r = await pm.evaluate(() => { let minT = 99, spread = 0; for (let k = 0; k < 40; k++) { const a = pick(20), c = {}; a.forEach(i => c[Q[i].t] = (c[Q[i].t] || 0) + 1); minT = Math.min(minT, Object.keys(c).length); spread = Math.max(spread, Math.max.apply(null, Object.values(c)) - Math.min.apply(null, Object.values(c))); } return { minT, spread }; });
    eq(r.minT, 12, 'thèmes manquants'); ok(r.spread <= 1, 'écart de répartition ' + r.spread);
  });
  await T('pick : peu de thèmes identiques à la suite (≤ 1 en moyenne)', async () => {
    const avg = await pm.evaluate(() => { let tot = 0; for (let k = 0; k < 100; k++) { const a = pick(40); for (let j = 1; j < a.length; j++) if (Q[a[j]].t === Q[a[j - 1]].t) tot++; } return tot / 100; });
    ok(avg <= 1, 'moyenne ' + avg);
  });
  await T('pick : l\'ordre change d\'une partie à l\'autre', async () => {
    const r = await pm.evaluate(() => { const s = new Set(); for (let k = 0; k < 10; k++) s.add(pick(40).join()); return s.size; });
    ok(r >= 9, 'ordre trop répétitif: ' + r);
  });
  await T('pick(1000) ne dépasse pas le nombre de propositions', async () => { eq(await pm.evaluate(() => pick(1000).length), await pm.evaluate(() => Q.length)); });
  await T('pickThemes : uniquement les thèmes choisis, toutes leurs propositions', async () => {
    const r = await pm.evaluate(() => { const th = ['sa', 'de', 'in']; const a = pickThemes(th); return { only: a.every(i => th.indexOf(Q[i].t) >= 0), n: a.length, exp: Q.filter(q => th.indexOf(q.t) >= 0).length, uniq: new Set(a).size }; });
    ok(r.only, 'autre thème'); eq(r.n, r.exp); eq(r.uniq, r.n);
  });
  await T('Aucune erreur', async () => { noIssues(pm); });
  await pm._ctx.close();

  /* ============ 4. PARCOURS TÉLÉPHONE ============ */
  group('4. Parcours dans l\'appli (390×844)');
  await T('Accueil : titre, contenu, bouton Commencer visible, pas d\'erreur', async () => {
    const p = await newPage();
    eq(await p.title(), 'Boussole 2027 – le jeu des propositions'); eq(await p.getAttribute('html', 'lang'), 'fr');
    ok(await p.isVisible('#start'), 'Commencer'); ok((await p.textContent('.hero')).includes('Découvre quel programme'));
    ok((await p.$$('.step')).length === 3, '3 étapes'); noIssues(p); await p._ctx.close();
  });
  await T('« Commencer » (haut ET bas de page) ouvre bien le choix du mode', async () => {
    for (const id of ['#start', '#start2']) {
      const p = await newPage(); await p.click(id);
      await p.waitForSelector('.mode'); eq((await p.$$('.mode')).length, 3); ok((await p.textContent('h1')).includes('Choisis ton mode'));
      await p.click('#back'); ok(await p.isVisible('#start'), 'retour accueil'); noIssues(p); await p._ctx.close();
    }
  });
  await T('Chaque mode lance le bon nombre de questions', async () => {
    for (const [m, n] of [['classique', 60], ['complet', await page0Q()]]) {
      const p = await newPage(); await start(p, m); ok((await p.textContent('.qhead')).includes('/' + n), m + ' ≠ ' + n); eq(await p.evaluate(() => S.ids.length), n);
      const per = await p.evaluate(() => { const c = {}; S.ids.forEach(i => c[Q[i].t] = (c[Q[i].t] || 0) + 1); return Object.keys(THEMES).map(k => c[k] || 0); });
      ok(per.every(x => x >= 5), m + ' : moins de 5 questions pour un thème → ' + per); if (m === 'classique') ok(per.every(x => x === 5), 'classique : 5 par thème → ' + per);
      noIssues(p); await p._ctx.close();
    }
  });
  await T('Plus de modes 20 / 40 questions : seulement Classique (60), Complet (toutes) et Thématique', async () => {
    const p = await newPage(); await p.click('#start'); const ms = await p.$$eval('.mode', e => e.map(x => x.getAttribute('data-m'))); eq(ms.join(), 'classique,complet,theme');
    const txt = await p.textContent('body'); ok(!/\b20 propositions|\b40 propositions/.test(txt), 'mention de 20/40'); await p._ctx.close();
  });
  await T('Mode thématique : 12 thèmes, max 3 sélectionnés, bouton désactivé sans choix, bonnes propositions', async () => {
    const p = await newPage(); await p.click('#start'); await p.click('.mode[data-m="theme"]');
    eq((await p.$$('.chip')).length, 12); ok(await p.isDisabled('#go'), 'go doit être désactivé');
    const chips = await p.$$('.chip'); for (let i = 0; i < 4; i++) await chips[i].click();
    eq((await p.$$('.chip.on')).length, 3, 'max 3'); await chips[0].click(); eq((await p.$$('.chip.on')).length, 2, 'désélection');
    await chips[3].click(); ok(!(await p.isDisabled('#go')));
    const sel = await p.$$eval('.chip.on', e => e.map(x => x.getAttribute('data-t')));
    await p.click('#go'); await p.waitForSelector('.card3d');
    const r = await p.evaluate(sel => ({ n: S.ids.length, exp: Q.filter(q => sel.indexOf(q.t) >= 0).length, ok: S.ids.every(i => sel.indexOf(Q[i].t) >= 0) }), sel);
    eq(r.n, r.exp); ok(r.ok); await p.click('#quit'); await p.click('#start'); await p.click('.mode[data-m="theme"]'); await p.click('#back'); ok(await p.isVisible('.mode'), 'retour vers les modes'); noIssues(p); await p._ctx.close();
  });
  await T('Carte : thème affiché, proposition, info 💡, retournement avec explication, partisans et opposants', async () => {
    const p = await newPage(); await start(p, 'quick');
    const id = await p.evaluate(() => S.ids[0]); const q = await p.evaluate(i => Q[i], id);
    ok((await p.textContent('.face.front')).includes(q.q.slice(0, 30)), 'proposition'); ok(await p.isVisible('.face.front .info'), 'info');
    ok(!(await p.$eval('#card', e => e.classList.contains('flip'))));
    await p.click('#card'); ok(await p.$eval('#card', e => e.classList.contains('flip')), 'flip');
    const back = await p.textContent('.face.back');
    ['C\'est quoi, en clair', 'Où on en est', 'partisans', 'opposants'].forEach(t => ok(back.includes(t), 'verso sans ' + t));
    ok(back.includes(q.e.slice(0, 30)) && back.includes(q.a.slice(0, 30)) && back.includes(q.b.slice(0, 30)));
    await p.click('#card'); ok(!(await p.$eval('#card', e => e.classList.contains('flip'))), 'retour recto'); noIssues(p); await p._ctx.close();
  });
  await T('Les 5 réponses de l\'échelle enregistrent la bonne valeur et passent à la question suivante', async () => {
    for (const v of [1, 2, 3, 4, 5]) {
      const p = await newPage(); await start(p, 'quick'); const id = await p.evaluate(() => S.ids[0]);
      await p.click('.ab[data-v="' + v + '"]'); const r = await p.evaluate(i => [S.i, S.ans[i].a, !!S.ans[i].k], id);
      eq(r[0], 1); eq(r[1], v); eq(r[2], false); ok((await p.textContent('.qhead')).includes('2'), 'question 2'); await p._ctx.close();
    }
  });
  await T('Libellés des 5 boutons : Fort désaccord, Désaccord, Neutre, Accord, Fort accord', async () => {
    const p = await newPage(); await start(p, 'quick'); const t = await p.$$eval('.ab', e => e.map(x => x.textContent.trim()));
    ok(t[0].includes('Fort désaccord') && t[1].includes('Désaccord') && t[2].includes('Neutre') && t[3].includes('Accord') && t[4].includes('Fort accord'), t.join('|')); await p._ctx.close();
  });
  await T('Les 3 options « Je m\'en fiche », « Ne me concerne pas », « Je ne sais pas » existent et sont enregistrées', async () => {
    const labels = {};
    for (const k of ['fiche', 'nc', 'dk']) {
      const p = await newPage(); await start(p, 'quick'); const id = await p.evaluate(() => S.ids[0]);
      labels[k] = await p.textContent('.ig[data-k="' + k + '"]'); await p.click('.ig[data-k="' + k + '"]');
      const r = await p.evaluate(i => [S.i, S.ans[i].k, S.ans[i].a], id); eq(r[0], 1); eq(r[1], k); eq(r[2], null); await p._ctx.close();
    }
    ok(labels.fiche.includes('m\'en fiche') && labels.nc.includes('concerne pas') && labels.dk.includes('sais pas'), JSON.stringify(labels));
  });
  await T('Important : enregistré avec la réponse', async () => {
    const p = await newPage(); await start(p, 'quick'); const id = await p.evaluate(() => S.ids[0]);
    await p.click('#imp'); ok(await p.$eval('#imp', e => e.classList.contains('on'))); await p.click('.ab[data-v="5"]');
    eq(await p.evaluate(i => S.ans[i].imp, id), true); await p._ctx.close();
  });
  await T('Retour : revient à la question précédente avec la réponse surlignée, et la réponse peut être changée', async () => {
    const p = await newPage(); await start(p, 'quick'); const id = await p.evaluate(() => S.ids[0]);
    ok(await p.isDisabled('#prev'), 'Retour désactivé en question 1'); await p.click('.ab[data-v="4"]'); await p.click('#prev');
    eq(await p.evaluate(() => S.i), 0); ok(await p.$eval('.ab[data-v="4"]', e => e.classList.contains('sel')), 'surlignage'); await p.click('.ab[data-v="1"]');
    eq(await p.evaluate(i => S.ans[i].a, id), 1);
    await p.click('.ig[data-k="dk"]'); await p.click('#prev'); ok(await p.$eval('.ig[data-k="dk"]', e => e.classList.contains('on')), 'surlignage de l\'option ignorée');
    ok(!(await p.$eval('.ab[data-v="1"]', e => e.classList.contains('sel'))), 'pas de double sélection'); await p._ctx.close();
  });
  await T('Glisser : à droite = Accord, à gauche = Désaccord, trop court = rien, désactivé quand la carte est retournée', async () => {
    const drag = async (p, dx) => { const b = await p.locator('#card').boundingBox(); const y = b.y + 200, x = b.x + b.width / 2; await p.mouse.move(x, y); await p.mouse.down(); await p.mouse.move(x + dx, y, { steps: 8 }); await p.mouse.up(); await p.waitForTimeout(80); };
    let p = await newPage(); await start(p, 'quick'); let id = await p.evaluate(() => S.ids[0]);
    await drag(p, 170); eq(await p.evaluate(i => S.ans[i] && S.ans[i].a, id), 4, 'droite'); await p._ctx.close();
    p = await newPage(); await start(p, 'quick'); id = await p.evaluate(() => S.ids[0]);
    await drag(p, -170); eq(await p.evaluate(i => S.ans[i] && S.ans[i].a, id), 2, 'gauche'); await p._ctx.close();
    p = await newPage(); await start(p, 'quick'); id = await p.evaluate(() => S.ids[0]);
    await drag(p, 50); eq(await p.evaluate(() => S.i), 0, 'trop court'); eq(await p.$eval('#card', e => e.style.transform), '', 'carte revenue'); await p._ctx.close();
    p = await newPage(); await start(p, 'quick'); await p.click('#card'); await p.waitForTimeout(700); id = await p.evaluate(() => S.ids[0]);
    await drag(p, 170); eq(await p.evaluate(() => S.i), 0, 'verso'); noIssues(p); await p._ctx.close();
  });
  await T('Pause après la 10e question avec les compteurs, puis on continue', async () => {
    const p = await newPage(); await start(p, 'quick'); const seq = [1, 2, 3, 4, 5, 'fiche', 'nc', 'dk', 4, 5];
    for (let i = 0; i < 10; i++) { const v = seq[i]; if (typeof v === 'number') await p.click('.ab[data-v="' + v + '"]'); else await p.click('.ig[data-k="' + v + '"]'); }
    await p.waitForSelector('#go'); const t = await p.textContent('body'); ok(t.includes('Petite pause') && t.includes('10 propositions sur 21'));
    ok(t.includes('Désaccords : 2') && t.includes('Neutres : 1') && t.includes('Accords : 4') && /m'en fiche : 1/.test(t) && /concernent pas : 1/.test(t) && /sais pas : 1/.test(t), t.slice(0, 400));
    await p.click('#go'); ok((await p.textContent('.qhead')).includes('11')); noIssues(p); await p._ctx.close();
  });
  await T('Pas de pause après la dernière question : on arrive directement aux résultats', async () => {
    const p = await newPage(); await start(p, 'quick'); for (let i = 0; i < 21; i++) await answer(p, [1, 2, 4, 5][i % 4]); await toResults(p); noIssues(p); await p._ctx.close();
  });
  await T('« Résultats » avec moins de 3 réponses : message explicatif, puis on peut continuer', async () => {
    const p = await newPage(); await start(p, 'quick'); await ignore(p, 'dk'); await p.click('#stop'); await p.waitForSelector('#b');
    ok((await p.textContent('h1')).includes('Pas assez')); await p.click('#b'); await p.waitForSelector('.card3d'); await p._ctx.close();
  });
  await T('Reprise : on quitte, on recharge la page, la partie est proposée et reprend à la même question', async () => {
    const p = await newPage(); await start(p, 'classique'); for (let i = 0; i < 4; i++) await answer(p, 4);
    const before = await p.evaluate(() => ({ i: S.i, ids: S.ids.slice(0, 6) })); await p.click('#quit'); await p.reload(); await p.waitForSelector('#start');
    ok(await p.isVisible('#resume'), 'bouton reprendre'); ok((await p.textContent('#resume')).includes('4/60'));
    await p.click('#resume'); await p.waitForSelector('.card3d'); const after = await p.evaluate(() => ({ i: S.i, ids: S.ids.slice(0, 6) }));
    eq(after.i, before.i); eq(after.ids.join(), before.ids.join()); noIssues(p); await p._ctx.close();
  });
  await T('Reprise aussi proposée depuis l\'écran des modes', async () => {
    const p = await newPage(); await start(p, 'quick'); await answer(p, 4); await p.click('#quit'); await p.click('#start'); ok(await p.isVisible('#resume')); await p._ctx.close();
  });

  group('5. Résultats');
  async function playFull(p, mode, f) { await start(p, mode); const n = await p.evaluate(() => S.ids.length); for (let i = 0; i < n; i++) { const v = f(i); if (typeof v === 'number') await answer(p, v); else await ignore(p, v); } await toResults(p); }
  await T('Écran d\'analyse puis podium de 3 candidats avec avatars, pourcentages animés et carte', async () => {
    const p = await newPage(); await start(p, 'quick'); for (let i = 0; i < 21; i++) await answer(p, [1, 2, 4, 5, 4][i % 5]);
    await p.waitForSelector('.spin'); ok((await p.textContent('body')).includes('Analyse de tes réponses')); await toResults(p);
    eq((await p.$$('.pod')).length, 3); eq((await p.$$('.pod svg.av')).length, 3, 'avatars'); await p.waitForFunction(() => [...document.querySelectorAll('.pc')].every(e => e.textContent === e.getAttribute('data-v') + '%'), null, { timeout: 5000 });
    ok(await p.$('.mapwrap'), 'carte'); ok(await p.$('.me'), 'point Toi'); const dots = (await p.$$('.mapwrap .dot')).length; ok(dots >= 10, 'candidats sur la carte: ' + dots);
    const pcts = await p.$$eval('.pc', e => e.map(x => +x.getAttribute('data-v'))); ok(pcts[0] >= pcts[1] && pcts[1] >= pcts[2], 'ordre du podium'); noIssues(p); await p._ctx.close();
  });
  await T('Deux classements : onglet « Affinité » (chacun sur 100) et onglet « Répartition » (total 100 %)', async () => {
    const p = await newPage(); await playFull(p, 'classique', i => [1, 2, 4, 5, 4, 'fiche', 3][i % 7]);
    await p.waitForSelector('.tab'); eq((await p.$$('.tab')).length, 2);
    const ty = await p.$eval('.tabs', e => e.getBoundingClientRect().top), py = await p.$eval('.podium', e => e.getBoundingClientRect().top); ok(ty < py, 'les onglets doivent être au-dessus du podium'); ok(await p.$eval('.tabs', e => getComputedStyle(e).position === 'sticky'), 'onglets collants');
    ok(await p.$eval('#pa .podium', e => !!e), 'podium dans l\'onglet 1'); ok(!(await p.$('#pb .podium')), 'pas de podium dans l\'onglet 2'); ok(!(await p.$eval('#pa', e => e.classList.contains('hide'))), 'A visible'); ok(await p.$eval('#pb', e => e.classList.contains('hide')), 'B caché');
    await p.click('#skipanim'); const a = await p.$$eval('#pa .bar .v', e => e.map(x => x.textContent)); ok(a.length === 11, 'barres A'); a.forEach(x => ok(/^(\d+%|–)$/.test(x), 'format ' + x));
    await p.click('.tab[data-p="b"]'); await p.waitForTimeout(300); ok(!(await p.$eval('#pb', e => e.classList.contains('hide'))), 'B visible'); ok(await p.$eval('#pa', e => e.classList.contains('hide')), 'A caché');
    const vals = (await p.$$eval('#pb .shv', e => e.map(x => parseInt(x.textContent)))); eq(vals.reduce((x, y) => x + y, 0), 100, 'somme des parts'); eq(parseInt(await p.textContent('#shtot')), 100, 'total affiché');
    ok(vals.every((v, i) => i === 0 || vals[i - 1] >= v), 'tri décroissant'); ok((await p.$$('#pb .seg')).length >= 1, 'donut'); ok((await p.textContent('#pb')).includes('100 %'));
    const segSum = await p.$$eval('#pb .seg', e => e.reduce((a, x) => a + parseFloat(x.style.strokeDasharray), 0)); near(segSum, 100, 6, 'anneau complet');
    await p.click('.tab[data-p="a"]'); ok(!(await p.$eval('#pa', e => e.classList.contains('hide')))); noIssues(p); await p._ctx.close();
  });
  await T('Les parts de la répartition correspondent bien aux pourcentages d\'affinité', async () => {
    const p = await newPage(); await playFull(p, 'quick', i => [5, 4, 1, 2][i % 4]); await p.click('#skipanim'); await p.click('.tab[data-p="b"]');
    const r = await p.evaluate(() => { const R = compute(), sh = computeShares(R.list), tot = R.list.filter(x => x.raw != null).reduce((a, x) => a + x.raw, 0); return sh.every(x => Math.abs(x.share - 100 * x.raw / tot) < 1) && sh.reduce((a, x) => a + x.share, 0) === 100; });
    ok(r); await p._ctx.close();
  });
  await T('« Passer l\'animation » affiche tout de suite les valeurs finales', async () => {
    const p = await newPage(); await start(p, 'quick'); for (let i = 0; i < 21; i++) await answer(p, [1, 4, 5, 2][i % 4]); await p.waitForSelector('#skipanim'); await p.click('#skipanim');
    const r = await p.$$eval('.pc', e => e.every(x => x.textContent === x.getAttribute('data-v') + '%')); ok(r); const w = await p.$$eval('#pa .bar .t i', e => e.every(x => x.style.width.endsWith('%'))); ok(w); ok(!(await p.$('#skipanim'))); await p._ctx.close();
  });
  await T('Sections de fin : profil par thème, avec le n°1, « Ce qui compte pour toi », « À creuser », révélation, méthode', async () => {
    const p = await newPage(); await playFull(p, 'classique', i => [5, 'fiche', 2, 'nc', 4, 'dk', 3, 1][i % 8]); await p.click('#skipanim'); const t = await p.textContent('body');
    ['Profil par thème', 'Avec ', 'Ce qui compte', 'À creuser', 'La révélation', 'Méthode', 'Où tu te situes', 'Ton profil'].forEach(s => ok(t.includes(s), 'manque ' + s));
    ok(/« je m'en fiche »/.test(t) && /« ne me concerne pas »/.test(t) && /« je ne sais pas »/.test(t));
    const d = await p.$$eval('details', e => e.length); ok(d >= 2);
    const nrev = await p.evaluate(() => S.ids.filter(i => S.ans[i]).length); ok((await p.textContent('details')).includes('(' + nrev + ' propositions)'));
    const dk = await p.evaluate(() => compute().ign.dk.length); ok(t.includes('À creuser (' + dk + ')')); noIssues(p); await p._ctx.close();
  });
  await T('Tout « neutre » : avertissement d\'égalité, aucun plantage', async () => {
    const p = await newPage(); await playFull(p, 'quick', () => 3); ok((await p.textContent('body')).includes('Toutes tes réponses sont « neutre »')); noIssues(p); await p._ctx.close();
  });
  await T('Résultat sur peu de réponses : avertissement de fiabilité', async () => {
    const p = await newPage(); await start(p, 'classique'); for (let i = 0; i < 5; i++) await answer(p, 5); await p.click('#stop'); await toResults(p); ok((await p.textContent('body')).includes('seulement')); await p._ctx.close();
  });
  await T('Copier le résultat : message affiché (texte copié ou texte de secours)', async () => {
    const p = await newPage(); await playFull(p, 'quick', i => [5, 1, 4][i % 3]); await p.click('#skipanim'); await p.click('#copy'); await p.waitForTimeout(300);
    ok((await p.textContent('#cmsg')).length > 3, 'message vide'); await p._ctx.close();
  });
  await T('Continuer à répondre depuis les résultats anticipés, puis Rejouer revient à l\'accueil et efface la sauvegarde', async () => {
    const p = await newPage(); await start(p, 'quick'); for (let i = 0; i < 5; i++) await answer(p, 4); await p.click('#stop'); await toResults(p); await p.click('#skipanim');
    await p.click('#cont'); await p.waitForSelector('.card3d'); eq(await p.evaluate(() => S.i), 5, 'reprise au même endroit');
    await p.click('#stop'); await toResults(p); await p.click('#skipanim'); await p.click('#again'); await p.waitForSelector('#start'); ok(!(await p.$('#resume')), 'plus de sauvegarde'); noIssues(p); await p._ctx.close();
  });

  await T('Flèche de retour : question → précédente, question 1 → modes, modes → accueil, thèmes → modes', async () => {
    const p = await newPage(); await p.click('#start'); await p.waitForSelector('#nback'); await p.click('#nback'); await p.waitForSelector('#start');
    await p.click('#start'); await p.click('.mode[data-m="theme"]'); await p.waitForSelector('#chips'); await p.click('#nback'); await p.waitForSelector('.mode');
    await p.click('.mode[data-m="classique"]'); await p.waitForSelector('#qback'); await p.click('#qback'); await p.waitForSelector('.mode');
    await p.click('.mode[data-m="classique"]'); await p.click('.ab[data-v="4"]'); await p.click('.ab[data-v="2"]'); eq(await p.evaluate(() => S.i), 2);
    await p.click('#qback'); eq(await p.evaluate(() => S.i), 1); await p.click('#qback'); eq(await p.evaluate(() => S.i), 0); noIssues(p); await p._ctx.close();
  });
  await T('Flèche de retour sur la pause (10e question) et depuis les résultats', async () => {
    const p = await newPage(); await start(p, 'quick'); for (let i = 0; i < 9; i++) await answer(p, 4);
    await p.click('.ab[data-v="4"]'); await p.waitForSelector('#pback'); await p.click('#pback'); await p.waitForSelector('.card3d'); eq(await p.evaluate(() => S.i), 9);
    await p.click('#stop'); await toResults(p); const pos = await p.evaluate(() => getComputedStyle(document.querySelector('.nav')).position); eq(pos, 'sticky');
    await p.click('#nback'); await p.waitForSelector('.card3d'); eq(await p.evaluate(() => S.i), 9, 'retour à la question en cours'); noIssues(p); await p._ctx.close();
  });
  await T('Résultats : bouton « Continuer » en haut, puis +20 propositions quand la série est finie, puis message final', async () => {
    const p = await newPage(); await start(p, 'quick'); const n = await p.evaluate(() => S.ids.length);
    for (let i = 0; i < n; i++) await answer(p, [5, 1, 4][i % 3]);
    await toResults(p); ok(await p.$('#cont'), 'bouton continuer en haut'); const t = await p.textContent('#cont'); ok(/20 de plus/.test(t), t);
    const y = await p.evaluate(() => document.getElementById('cont').getBoundingClientRect().top); ok(y < 700, 'bouton visible sans défiler: ' + y);
    await p.click('#cont'); await p.waitForSelector('.card3d'); eq(await p.evaluate(() => S.ids.length), n + 20); eq(await p.evaluate(() => new Set(S.ids).size), n + 20, 'pas de doublon');
    eq(await p.evaluate(() => S.i), n);
    await p.evaluate(() => { S.ids = Q.map(q => q.id); S.i = S.ids.length; S.ans = {}; S.ids.forEach((id, k) => { S.ans[id] = { a: 1 + k % 5, imp: false }; }); screenResults(false); });
    await p.waitForSelector('#cont-done', { timeout: 9000 }); ok(/toutes les propositions/.test(await p.textContent('#cont-done')));
    ok(!(await p.$('#cont')), 'plus de bouton'); noIssues(p); await p._ctx.close();
  });
  await T('extendPool : 15 nouvelles propositions, jamais de doublon, équilibré par thème', async () => {
    const p = await newPage(); await start(p, 'quick');
    const r = await p.evaluate(() => { const before = S.ids.length; const a = extendPool(24); const add = S.ids.slice(before); const th = {}; add.forEach(i => th[Q[i].t] = (th[Q[i].t] || 0) + 1); return { a, u: new Set(S.ids).size, l: S.ids.length, th }; });
    eq(r.a, 24); eq(r.u, r.l); ok(Math.max(...Object.values(r.th)) <= 3, JSON.stringify(r.th)); await p._ctx.close();
  });

  group('6. Robustesse');
  await T('Stockage navigateur bloqué : la partie va jusqu\'aux résultats sans erreur', async () => {
    const p = await newPage({ brokenStorage: true }); await playFull(p, 'quick', i => [1, 4, 2, 5][i % 4]); noIssues(p); await p._ctx.close();
  });
  await T('Mouvement réduit : animation raccourcie, valeurs finales affichées', async () => {
    const p = await newPage({ reduced: true }); await start(p, 'quick'); for (let i = 0; i < 21; i++) await answer(p, [5, 1, 4][i % 3]); await toResults(p); await p.waitForTimeout(600);
    ok(await p.$eval('body', e => e.classList.contains('rm'))); ok(await p.$$eval('.pc', e => e.every(x => x.textContent === x.getAttribute('data-v') + '%'))); ok(!(await p.$('#cf')), 'pas de confettis'); noIssues(p); await p._ctx.close();
  });
  await T('Sauvegarde ancienne ou corrompue : l\'accueil se charge quand même', async () => {
    const p = await newPage(); await p.evaluate(() => localStorage.setItem('boussole2027_v2', '{oups')); await p.reload(); await p.waitForSelector('#start'); ok(!(await p.$('#resume')));
    await p.evaluate(() => localStorage.setItem('boussole2027_v2', JSON.stringify({ ids: [999], i: 0, ans: {} }))); await p.reload(); await p.waitForSelector('#start'); ok(!(await p.$('#resume')), 'sauvegarde invalide ignorée'); noIssues(p); await p._ctx.close();
  });
  await T('Textes : aucun HTML injecté (caractères < et & échappés dans les cartes)', async () => {
    const p = await newPage(); const r = await p.evaluate(() => esc('<b>x</b> & y')); eq(r, '&lt;b>x&lt;/b> &amp; y'); await p._ctx.close();
  });
  await T('Parties aléatoires (fuzz) : 18 parties complètes, tous modes et toutes réponses, sans erreur, répartition = 100', async () => {
    for (let g = 0; g < 18; g++) {
      const p = await newPage(); const mode = ['quick', 'classique', 'complet'][g % 3]; await start(p, mode);
      await p.evaluate(() => { const opts = ['.ab[data-v="1"]', '.ab[data-v="2"]', '.ab[data-v="3"]', '.ab[data-v="4"]', '.ab[data-v="5"]', '.ig[data-k="fiche"]', '.ig[data-k="nc"]', '.ig[data-k="dk"]'];
        let guard = 0; while (guard++ < 300) { const go = document.getElementById('go'); if (go) { go.click(); continue; } if (!document.getElementById('card')) break; if (Math.random() < .15) document.getElementById('imp').click(); document.querySelector(opts[Math.floor(Math.random() * opts.length)]).click(); } });
      await p.waitForSelector('.podium,#b', { timeout: 9000 });
      if (await p.$('.podium')) { const r = await p.evaluate(() => { const R = compute(), sh = computeShares(R.list); const tot = R.list.filter(x => x.raw != null).reduce((a, x) => a + x.raw, 0); return { sum: sh.reduce((a, x) => a + x.share, 0), tot }; }); if (r.tot > 0) eq(r.sum, 100, 'partie ' + g); }
      noIssues(p); await p._ctx.close();
    }
  });

  group('7. Mise en page (aucun débordement horizontal, boutons tactiles)');
  for (const [w, h] of [[320, 568], [360, 740], [390, 844], [430, 932], [768, 1024]]) {
    await T('Largeur ' + w + ' : accueil, modes, carte (recto/verso), pause, résultats (2 onglets)', async () => {
      const p = await newPage({ w, h }); const overflow = async (label) => { const o = await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth); ok(o <= 1, label + ' : débordement de ' + o + ' px'); };
      await overflow('accueil'); await p.click('#start'); await overflow('modes'); await p.click('.mode[data-m="classique"]'); await p.waitForSelector('.card3d'); await overflow('carte');
      const small = await p.$$eval('.ab,.ig,#imp,#prev', e => e.map(x => { const r = x.getBoundingClientRect(); return [r.width, r.height]; })); small.forEach(s => ok(s[0] >= 40 && s[1] >= 36, 'bouton trop petit ' + s));
      const clipped = await p.$$eval('.ab,.ig', e => e.filter(x => x.scrollWidth > x.clientWidth + 2).length); eq(clipped, 0, 'texte de bouton coupé');
      const frontOverflow = await p.$eval('.face.front', e => e.scrollHeight - e.clientHeight); ok(frontOverflow <= 2, 'le recto de la carte déborde de ' + frontOverflow + ' px');
      await p.click('#card'); await p.waitForTimeout(700); await overflow('verso'); for (let i = 0; i < 10; i++) { if (await p.$('#go')) break; if (i === 0) await p.click('#card'); await answer(p, 4); if (await p.$('#go')) break; }
      for (let i = 0; i < 12; i++) { if (await p.$('#go')) await p.click('#go'); else await p.click('.ab[data-v="' + [1, 4, 5, 2][i % 4] + '"]'); } await p.click('#stop');
      await toResults(p); await p.click('#skipanim'); await overflow('résultats A'); await p.click('.tab[data-p="b"]'); await p.waitForTimeout(300); await overflow('résultats B'); noIssues(p); await p._ctx.close();
    });
  }

  group('8. Réseau et erreurs');
  await T('Aucune requête réseau ni erreur console sur toute la session de tests', async () => { eq(issues.length, 0, issues.slice(0, 5).join(' | ')); });

  await browser.close();
  console.log('\n==== ' + passed + ' tests réussis, ' + failed + ' échoués ====');
  if (failed) { console.log('\nÉchecs :\n - ' + failures.join('\n - ')); process.exit(1); }
})();
