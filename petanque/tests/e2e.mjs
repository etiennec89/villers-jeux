/* node petanque/tests/e2e.mjs [dossier captures] [port=8791]
   Cinq Chrome au maximum, vrais gestes tactiles, gyroscope simulé, aucune dépendance à installer.
   Les quatre premiers lancers essaient les trois façons : précis (deux fois), glisser, bras.
   Ce script lance le serveur lui-même. Délai absolu : 90 secondes. */
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
if (!process.env.LOGICIEL) process.env.GPU = '1';
const { page, wait, fermerTout } = await import('../../boum/outils/chrome.mjs');
const dir = process.argv[2], port = +(process.argv[3] || 8791), racine = fileURLToPath(new URL('../../', import.meta.url));
if (dir) mkdirSync(dir, { recursive: true });
const pages = [], debut = Date.now(), base = `http://127.0.0.1:${port}/`, V = '(window.VILLERS_MANETTE?.S.etat?.vue || {})';
let serveur, journal = '';
const fermer = () => { for (const p of pages) p.fermer(); fermerTout(); serveur?.kill(); };
const limite = setTimeout(() => { console.error('ÉCHEC : délai de 90 secondes dépassé.'); fermer(); process.exit(1); }, 90000);
const erreurs = () => { const e = pages.flatMap((p) => p.erreurs.map((e) => p.nom + ': ' + e)); assert.equal(e.length, 0, e.join('\n')); };
async function attendre(p, expr, ms = 10000) { const t = Date.now(); while (Date.now() - t < ms) { erreurs(); if (await p.ev(expr)) return; await wait(35); } throw new Error('Délai : ' + expr); }
async function toucher(p, css) {
  const r = await p.ev(`(()=>{const e=document.querySelector(${JSON.stringify(css)});if(!e||e.disabled)return null;e.scrollIntoView({block:'center'});const r=e.getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2,d=document.elementFromPoint(x,y);return {x,y,h:r.height,visible:!!d&&(d===e||e.contains(d))};})()`);
  assert.ok(r?.visible, css + ' absent ou recouvert'); assert.ok(r.h >= 48, css + ' trop petit'); await p.toucher('touchStart', [r]); await p.toucher('touchEnd', []);
}
const capture = async (p, nom) => { if (dir) await p.shot(nom + '.png'); };
// Aucun renseignement privé dans les captures, même si le serveur local en fournit.
const neutre = `(()=>{const f=window.fetch;window.fetch=(u,...a)=>/api\\/env/.test(String(u?.url||u))?Promise.resolve(new Response('{}',{headers:{'content-type':'application/json'}})):f(u,...a);window.__erreurs=[];const erreur=console.error;console.error=(...a)=>{window.__erreurs.push(a.map(String).join(' '));erreur(...a);};})()`;
// un gyroscope simulé : __incline est l'inclinaison du téléphone (degrés), que le test fait balancer
const capteur = 'window.__incline=0;setInterval(()=>dispatchEvent(new DeviceOrientationEvent("deviceorientation",{alpha:40,beta:window.__incline,gamma:3})),16);';
try {
  try { const r = await fetch(base); if (r) throw new Error('Port déjà occupé : ' + port); } catch (e) { if (e.message.startsWith('Port déjà')) throw e; }
  serveur = spawn(process.execPath, ['serveur/serveur.mjs', String(port), '--silencieux'], { cwd: racine, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] });
  serveur.stdout.on('data', (b) => { journal += b; }); serveur.stderr.on('data', (b) => { journal += b; });
  let erreurServeur; serveur.on('error', (e) => { erreurServeur = e; });
  for (let i = 0; ; i++) { if (erreurServeur) throw erreurServeur; if (serveur.exitCode != null || i > 100) throw new Error('Serveur indisponible : ' + journal); try { if ((await fetch(base)).ok) break; } catch { /* démarrage */ } await wait(50); }
  const tv = await page(base + 'petanque/index.html?salle=GALE&vite=1&equipes=2&cible=7', { dir, nom: 'Télé', init: neutre }); pages.push(tv);
  await tv.send('Emulation.setDeviceMetricsOverride', { width: 1366, height: 768, deviceScaleFactor: 1, mobile: false });
  await attendre(tv, 'window.PETANQUE && VILLERS_SALLE.phase === "salle"');
  const tels = [];
  for (let i = 0; i < 4; i++) {
    const t = await page(base + 'petanque/manette.html?r=GALE&j=' + (i + 1), { dir, mobile: true, nom: 'Téléphone ' + (i + 1), init: neutre + ';' + capteur }); pages.push(t); tels.push(t);
    await t.send('Emulation.setDeviceMetricsOverride', { width: i === 3 ? 844 : 390, height: i === 3 ? 390 : 844, deviceScaleFactor: 2, mobile: true });
    await attendre(t, 'document.querySelectorAll("[data-ami]:not(:disabled)").length > 3');
    const id = await t.ev(`document.querySelectorAll('[data-ami]:not(:disabled)')[${i}].getAttribute('data-ami')`); await toucher(t, `[data-ami="${id}"]`);
    await attendre(tv, `VILLERS_SALLE.joueurs.length === ${i + 1}`);
  }
  await capture(tv, '00-salle'); await toucher(tels[0], '#v-lancer');
  await attendre(tv, 'PETANQUE.partie().ouvert', 18000);
  let gestes = 0, recharge = false, pari = false, encouragement = false, spectateurPari = null, dernierTour = 0, nb = 0;
  const identites = await Promise.all(tels.map((t) => t.ev('VILLERS_MANETTE.pid')));
  while (await tv.ev('VILLERS_SALLE.phase !== "resultats"')) {
    erreurs(); assert.ok(Date.now() - debut < 87000, 'Partie trop longue');
    const info = await tv.ev('({e:PETANQUE.etat(),p:PETANQUE.partie()})');
    if (!info.p.ouvert || info.p.tour === dernierTour) { await wait(35); continue; }
    dernierTour = info.p.tour; nb++; const i = identites.indexOf(info.e.joueur); assert.ok(i >= 0, 'Tour d’un vrai téléphone'); const t = tels[i];
    await attendre(t, `${V}.tour === ${dernierTour} && ['lancer','placer'].includes(${V}.type)`);
    if (!recharge && info.e.phase !== 'placer') {
      const pid = await t.ev('VILLERS_MANETTE.pid'); await t.send('Page.reload'); await attendre(t, `${V}.tour === ${dernierTour} && ${V}.type === 'lancer' && document.querySelector('.lancer-zone')`);
      assert.equal(await t.ev('VILLERS_MANETTE.pid'), pid); assert.equal(await tv.ev('VILLERS_SALLE.joueurs.length'), 4); recharge = true; await capture(t, '01-tour-retrouve');
    }
    if (!pari) {
      const s = tels[(i + 1) % 4]; await attendre(s, `${V}.tour === ${dernierTour} && ${V}.type === 'tribune'`);
      await s.ev(`window.__pariVu=false;new MutationObserver(()=>{if(/Bien vu|Pas cette fois/.test(document.querySelector('.retour-pari')?.textContent||''))window.__pariVu=true;}).observe(document.body,{subtree:true,childList:true,characterData:true});`);
      spectateurPari = s; await toucher(s, '[data-pari="true"]'); await toucher(s, '[data-cri="0"]'); pari = true;
      await attendre(tv, 'document.querySelectorAll("#bulles .bulle").length > 0'); encouragement = true;
      await capture(s, '02-tribune');
    }
    const lancer = await t.ev(`(async()=>{const v=${V},e=v.etat;if(e.phase==='placer')return {t:'poser',tour:v.tour,x:0,z:e.cercle.z-e.sens*8};const P=await import('./physique.js');const type=e.phase==='but'?'but':'portee';const cible=e.but?{x:e.but.x+.18+(e.boules.length%3)*.14,z:e.but.z+e.sens*.16}:{x:0,z:e.cercle.z-e.sens*8};const r=P.trouverLancer({terrain:e.terrain,cercle:e.cercle,sens:e.sens,boules:[],objet:{id:'test',but:e.phase==='but'},type,cible,effet:0}).lancer;return {t:'tir',tour:v.tour,...r,...(e.phase==='boule'&&e.equipe===1?{angle:.32,force:1}:{})};})()`);
    assert.ok(lancer, 'Lancer calculé');
    if (gestes < 4 && lancer.t === 'tir') {
      const mode = ['precis', 'precis', 'glisser', 'bras'][gestes]; assert.equal(await t.ev('document.querySelectorAll("[data-mode]:not(:disabled)").length'), 3, 'trois façons de lancer');
      if (!(await t.ev(`document.querySelector('[data-mode=${mode}]').getAttribute('aria-pressed') === 'true'`))) await toucher(t, `[data-mode=${mode}]`); await attendre(t, `document.querySelector('[data-mode=${mode}]')?.getAttribute('aria-pressed') === 'true' && !document.querySelector('#mouvement')`); await wait(120);
      if (lancer.type !== 'but') await toucher(t, `[data-type="${lancer.type}"]`);
      if (mode !== 'precis') {
        const z = await t.ev(`(()=>{const r=document.querySelector('#lancer-zone').getBoundingClientRect();return {x:r.x+r.width/2,y:r.bottom-30,h:r.height};})()`); await capture(t, '03-' + mode + (i === 3 ? '-couche' : ''));
        if (mode === 'glisser') { await t.toucher('touchStart', [z]); for (let k = 1; k <= 6; k++) { await t.toucher('touchMove', [{ x: z.x, y: z.y - k * Math.min(26, z.h / 9) }]); await wait(12); } await capture(t, '03-glisser-tenu'); await t.toucher('touchMove', [{ x: z.x, y: z.y }]); await wait(200); assert.ok(await tv.ev('PETANQUE.partie().ouvert'), 'reculer le doigt ne lance rien'); for (let k = 1; k <= 7; k++) { await t.toucher('touchMove', [{ x: z.x, y: z.y - k * Math.min(26, z.h / 9) }]); await wait(12); } await t.toucher('touchEnd', []); }
        else { await t.toucher('touchStart', [z]); await wait(150); await capture(t, '03-bras-tenu'); await t.ev(`new Promise((fin)=>{const d=performance.now(),i=setInterval(()=>{const x=(performance.now()-d)/1000;window.__incline=x<.4?-35*Math.sin(x/.4*Math.PI/2):x<.9?-35+110*(1-Math.cos((x-.4)/.5*Math.PI))/2:75;if(x>1.1){clearInterval(i);fin();}},8);})`); await t.toucher('touchEnd', []); }
        gestes++; await attendre(tv, `!PETANQUE.partie().ouvert || PETANQUE.partie().tour !== ${dernierTour}`, 3000); await t.ev('window.__incline=0'); continue;
      }
      // Angle relatif sur le plan, puis force produite uniquement par le glissement.
      const p = await t.ev(`(()=>{const r=document.querySelector('.petanque-plan').getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2};})()`);
      await t.toucher('touchStart', [p]); await t.toucher('touchMove', [{ x: p.x + lancer.angle / .0007, y: p.y }]); await t.toucher('touchEnd', []);
      const r = await t.ev(`(()=>{const b=document.querySelector('.boule-acier').getBoundingClientRect(),z=document.querySelector('#lancer-zone').getBoundingClientRect();return {x:b.x+b.width/2,y:b.y+b.height/2,h:z.height};})()`);
      let a = 0, b = 1; for (let k = 0; k < 30; k++) { const u = (a + b) / 2; if (u * u * (3 - 2 * u) < lancer.force) a = u; else b = u; }
      const distance = 24 + (r.h * .62 - 24) * (a + b) / 2;
      await t.toucher('touchStart', [{ x: r.x, y: r.y }]);
      for (let k = 1; k <= 6; k++) { await t.toucher('touchMove', [{ x: r.x, y: r.y - distance * k / 6 }]); await wait(20); }
      await capture(t, '03-geste-' + gestes); await t.toucher('touchEnd', []); gestes++;
      await attendre(tv, `!PETANQUE.partie().ouvert || PETANQUE.partie().tour !== ${dernierTour}`);
    } else await t.ev(`VILLERS_MANETTE.envoyer(${JSON.stringify(lancer)})`);
  }
  assert.equal(gestes, 4); assert.ok(recharge && pari && encouragement, 'Reprise, pari et encouragement');
  assert.ok(await spectateurPari.ev('window.__pariVu'), 'Résultat du pari affiché immédiatement');
  assert.ok(nb >= 3); await attendre(tv, 'document.querySelector(".v-podium") || document.querySelector(".v-marche")'); await capture(tv, '04-podium');
  assert.ok(await tv.ev('PETANQUE.etat().equipes.some(e=>e.score===7)'), 'Victoire en sept'); erreurs();
  for (const p of pages) assert.deepEqual(await p.ev('window.__erreurs'), [], p.nom + ' : erreurs dans les rappels du kit');
  console.log(`PÉTANQUE OK : ${nb} tours, quatre lancers à la main (précis, glisser, bras), pari, encouragement, reprise, podium (${Math.round((Date.now() - debut) / 1000)} s).`);
} catch (e) { console.error('PÉTANQUE ÉCHEC :', e.stack); process.exitCode = 1; }
finally { clearTimeout(limite); fermer(); }
