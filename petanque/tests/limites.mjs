/* node petanque/tests/limites.mjs [dossier captures] [port=8796]
   Une télé, un téléphone, des robots : cochonnet raté, pari interdit pendant la pose, messages hostiles, double lancer,
   téléphone rechargé pendant que la boule roule, téléphone parti, télé rechargée avec un joueur en moins, podium, rejouer, retour. */
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
if (!process.env.LOGICIEL) process.env.GPU = '1';
const { page, wait, fermerTout } = await import('../../boum/outils/chrome.mjs');
const dir = process.argv[2], port = +(process.argv[3] || 8796), racine = fileURLToPath(new URL('../../', import.meta.url)), base = `http://127.0.0.1:${port}/`, debut = Date.now();
if (dir) mkdirSync(dir, { recursive: true });
const V = '(window.VILLERS_MANETTE?.S.etat?.vue || {})', neutre = `(()=>{const f=window.fetch;window.fetch=(u,...a)=>/api\\/env/.test(String(u?.url||u))?Promise.resolve(new Response('{}',{headers:{'content-type':'application/json'}})):f(u,...a);window.__erreurs=[];const erreur=console.error;console.error=(...a)=>{window.__erreurs.push(a.map(String).join(' '));erreur(...a);};})()`;
const serveur = spawn(process.execPath, ['serveur/serveur.mjs', String(port), '--silencieux'], { cwd: racine, windowsHide: true, stdio: 'ignore' });
const fermer = () => { fermerTout(); serveur.kill(); };
const limite = setTimeout(() => { console.error('ÉCHEC : délai de 170 secondes dépassé.'); fermer(); process.exit(1); }, 170000);
async function attendre(p, expr, ms = 15000) { const t = Date.now(); while (Date.now() - t < ms) { if (await p.ev(expr)) return; await wait(35); } throw new Error('Délai : ' + expr); }
const capture = async (p, nom) => { if (dir) await p.shot(nom + '.png'); };
try {
  for (let i = 0; ; i++) { if (i > 100) throw new Error('Serveur indisponible'); try { if ((await fetch(base)).ok) break; } catch { /* démarrage */ } await wait(50); }
  const adresse = base + 'petanque/index.html?salle=LIMI&equipes=2';
  const tv = await page(adresse + '&bots=2', { dir, nom: 'Télé', init: neutre }), t = await page(base + 'petanque/manette.html?r=LIMI', { dir, mobile: true, nom: 'Téléphone', init: neutre });
  await tv.send('Emulation.setDeviceMetricsOverride', { width: 1366, height: 768, deviceScaleFactor: 1, mobile: false });
  await t.send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
  await attendre(t, 'document.querySelectorAll("[data-ami]:not(:disabled)").length > 3'); await t.ev('document.querySelector("[data-ami]:not(:disabled)").click()');
  await attendre(tv, 'VILLERS_SALLE.joueurs.length === 3'); await tv.ev('PETANQUE.salle.lancer()');
  const moi = await t.ev('VILLERS_MANETTE.pid'), dire = (m) => t.ev(`VILLERS_MANETTE.envoyer(${JSON.stringify(m)})`);
  await attendre(tv, 'PETANQUE.etat() && !document.querySelector("#carton").hidden');
  assert.equal(await tv.ev('PETANQUE.partie().internes.length'), 1, 'un robot complète les équipes');
  await tv.ev(`(()=>{const e=PETANQUE.etat(),i=e.equipes.findIndex(q=>q.joueurs.includes(${JSON.stringify(moi)}));e.equipe=e.droitBut=i;e.joueur=${JSON.stringify(moi)};for(const c of e.equipes[i].joueurs)e.equipes[i].restePar[c]=c===e.joueur?5:1;})()`); // il lance le cochonnet puis la première boule

  // Cochonnet hors du terrain : les adversaires le posent, sans pari gratuit.
  await attendre(t, `${V}.type === 'lancer' && ${V}.but`); await dire({ t: 'tir', tour: await t.ev(V + '.tour'), type: 'but', angle: 0.32, force: 1, effet: 0 });
  await attendre(tv, '/Raté ! Aux adversaires/.test(document.querySelector(".v-annonce")?.textContent)');
  await attendre(t, `${V}.type === 'tribune' && ${V}.pose`); assert.equal(await t.ev('document.querySelectorAll("[data-pari]").length'), 0, 'pas de pari pendant la pose'); await capture(t, '01-pose-tribune');
  await dire({ t: 'pari', tour: await t.ev(V + '.tour'), oui: true });
  await attendre(tv, 'PETANQUE.etat().phase === "boule" && PETANQUE.etat().but'); assert.equal(await tv.ev(`PETANQUE.partie().stats[${JSON.stringify(moi)}].paris`), 0, 'aucun jeton gratuit');

  // Messages hostiles puis double lancer : une seule boule partie.
  await attendre(t, `${V}.type === 'lancer' && !${V}.but`, 40000); const tour = await t.ev(V + '.tour'), avant = await tv.ev('PETANQUE.etat().boules.length'), tir = { t: 'tir', tour, type: 'portee', angle: 0.05, force: 0.3, effet: 0 };
  for (const m of [{ ...tir, force: '<b>1</b>' }, { ...tir, angle: 9 }, { ...tir, type: 'but' }, { ...tir, tour: tour - 1 }, { ...tir, force: 0 }, { t: 'poser', tour, x: 0, z: 0 }, { t: 'pari', tour, oui: true }, { t: 'cri', tour, cri: 99 }]) await dire(m);
  await wait(300); assert.ok(await tv.ev(`PETANQUE.partie().ouvert && PETANQUE.partie().tour === ${tour}`), 'les messages faux ne font rien'); await capture(t, '02-lancer');
  await dire(tir); await dire({ ...tir, angle: 0.2 }); await attendre(tv, '!PETANQUE.partie().ouvert');

  // Page rechargée pendant que la boule roule : le téléphone sait que c'est parti.
  await t.send('Page.reload'); await attendre(t, `${V}.tour === ${tour} && /Regarde la télé/.test(document.querySelector('.consigne, .piste strong')?.textContent) || ${V}.tour > ${tour}`); await capture(t, '03-boule-partie');
  assert.ok(await t.ev(`${V}.tour === ${tour}`), 'rechargé pendant le lancer');
  await attendre(tv, `PETANQUE.partie().tour > ${tour}`); assert.equal(await tv.ev('PETANQUE.etat().boules.length'), avant + 1, 'une seule boule malgré le double envoi');

  // Télé rechargée ; un robot retiré de la salle avant la reprise : sa place reste tenue.
  const suite = await tv.ev('({m:PETANQUE.etat().mene,n:PETANQUE.etat().boules.length})');
  await tv.send('Page.navigate', { url: adresse + '&vite=1' }); await attendre(tv, 'window.PETANQUE && VILLERS_SALLE.phase === "salle" && VILLERS_SALLE.joueurs.length === 3');
  await tv.ev(`document.querySelector('[data-cle^="bot"] .retirer').click()`); await attendre(tv, 'VILLERS_SALLE.joueurs.length === 2');
  await attendre(tv, `VILLERS_SALLE.joueur(${JSON.stringify(moi)}).connecte`); await tv.ev(`document.querySelector('#v-lancer').click()`);
  await attendre(tv, 'PETANQUE.etat() && PETANQUE.partie().tour && document.querySelector("#chargement").hidden');
  const repris = await tv.ev('({m:PETANQUE.etat().mene,n:PETANQUE.etat().boules.length,i:PETANQUE.partie().internes.length})'); assert.ok(repris.i === 2 && repris.m >= suite.m && (repris.m > suite.m || repris.n >= suite.n), 'partie reprise avec un robot remplaçant');

  await tv.ev('window.__annonces=[];new MutationObserver(l=>l.forEach(m=>m.addedNodes.forEach(n=>{if(n.classList?.contains("v-annonce"))window.__annonces.push(n.textContent);}))).observe(document.body,{childList:true,subtree:true});0');
  // Téléphone parti : un robot joue pour lui, d'abord après dix secondes, ensuite plus vite.
  await attendre(t, `${V}.type === 'lancer' || ${V}.type === 'placer'`, 30000); await t.send('Page.navigate', { url: 'about:blank' }); const depart = Date.now(), t0 = await tv.ev('PETANQUE.partie().tour');
  await attendre(tv, 'window.__annonces.some((a) => /un robot joue à sa place/.test(a))', 30000); await capture(tv, '04-relais'); const attente = Date.now() - depart;
  await attendre(tv, `PETANQUE.partie().tour > ${t0}`);
  await tv.ev('PETANQUE.etat().equipes.forEach(q => { q.score = 6; })');
  await attendre(tv, 'VILLERS_SALLE.phase === "resultats"', 40000); await wait(700); await capture(tv, '05-podium');
  const podium = await tv.ev('document.querySelectorAll(".v-podium .v-marche, .v-podium .v-ligne").length'); assert.equal(podium, 4, 'les robots renforts sont au classement');
  // Rejouer sur le même écran, puis retour à la salle.
  await tv.ev('document.querySelector("#v-rejouer").click()'); await attendre(tv, 'PETANQUE.partie().ouvert', 20000); assert.equal(await tv.ev('PETANQUE.etat().equipes.reduce((s,q)=>s+q.score,0)'), 0);
  await wait(300); await capture(tv, '06-rejouer'); await tv.ev('PETANQUE.salle.finir()'); await wait(300); assert.ok(await tv.ev('PETANQUE.etat() === null && document.querySelector("#jeu").hidden && !PETANQUE.scene'), 'tout est arrêté');
  for (const p of [tv, t]) { assert.deepEqual(p.erreurs, []); assert.deepEqual((await p.ev('window.__erreurs')) || [], []); }
  console.log(`PÉTANQUE LIMITES OK (${Math.round((Date.now() - debut) / 1000)} s, relais après ${Math.round(attente / 1000)} s).`);
} catch (e) { console.error('PÉTANQUE LIMITES ÉCHEC :', e.stack); process.exitCode = 1; } finally { clearTimeout(limite); fermer(); }
