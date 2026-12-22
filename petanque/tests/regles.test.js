import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as R from '../regles.js';
import {simuler,trouverLancer} from '../physique.js';
const creer=(n=2)=>R.nouvellePartie({equipes:Array.from({length:n},(_,i)=>({nom:`Équipe ${i}`,joueurs:[`j${i}`]})),cible:7,terrain:'digue',alea:()=>0});
const demarrer=(n=2)=>R.jouerBut(creer(n),{x:0,z:-1});
test('Quotas communs et répartition équilibrée des robots',()=>{
  for(const [tailles,quota] of [[[1,1],3],[[1,2],6],[[3,2],6],[[4,2],4],[[7,2],7],[[2,2,2],4],[[5,1,1],5]]) assert.equal(R.boulesParEquipe(tailles),quota);
  const joueurs=Array.from({length:17},(_,i)=>({cle:String(i),bot:i<7})),eq=R.repartir(joueurs,3);
  assert.ok(Math.max(...eq.map(q=>q.length))-Math.min(...eq.map(q=>q.length))<=1);
  const bots=eq.map(q=>q.filter(c=>+c<7).length);assert.ok(Math.max(...bots)-Math.min(...bots)<=1);
});
test('1 — Tirage et rotation des joueurs selon quota et ancienneté',()=>{
  const e=R.nouvellePartie({equipes:[{nom:'A',joueurs:['a','b']},{nom:'B',joueurs:['c','d']}],alea:()=>.9});assert.equal(e.equipe,1);assert.equal(e.joueur,'c');
  R.jouerBut(e,{x:0,z:-1});assert.equal(e.joueur,'d');R.jouerBoule(e,{x:0,z:-1});assert.equal(e.joueur,'a');R.passerTour(e);assert.equal(e.joueur,'b');
});
test('2 — Bord du cercle, limites, un essai et pose adverse corrigée',()=>{
  const e=creer();assert.ok(R.butValable(e,{x:0,z:-.25}).ok);assert.ok(!R.butValable(e,{x:0,z:0}).ok);assert.ok(!R.butValable(e,{x:1.6,z:-1}).ok);
  R.jouerBut(e,{x:0,z:0});assert.equal(e.phase,'placer');assert.equal(e.equipe,1);R.poserBut(e,{x:10,z:10});assert.ok(R.butValable(e,e.but).ok);assert.equal(e.equipe,0);assert.equal(e.phase,'boule');
});
test('3, 4 — Sans le point on rejoue ; terrain vide, alternance',()=>{
  const e=demarrer();R.passerTour(e);assert.equal(e.equipe,1);R.passerTour(e);assert.equal(e.equipe,0);
  R.jouerBoule(e,{x:0,z:-.8});assert.equal(e.equipe,1);R.jouerBoule(e,{x:0,z:0});assert.equal(e.equipe,1);R.jouerBoule(e,{x:0,z:-.95});assert.equal(e.equipe,0);
});
test('5 — Égalité millimétrique, dernier rejoue puis alternance et mène nulle',()=>{
  const e=demarrer();R.jouerBoule(e,{x:.2,z:-1});R.jouerBoule(e,{x:-.2005,z:-1});assert.ok(R.situation(e).egalite);assert.equal(e.equipe,1);
  R.passerTour(e);assert.equal(e.equipe,0);while(e.phase==='boule')R.passerTour(e);assert.equal(e.finMene.raison,'égalité');assert.equal(e.finMene.points,0);
});
test('6, 9 — Points, distances aux bords, score plafonné et classement',()=>{
  const e=demarrer();e.equipes[0].score=6;
  while(e.phase==='boule') R.jouerBoule(e,{x:e.equipe===0?.1:1,z:-1});
  assert.equal(e.phase,'fin');assert.equal(e.gagnant,0);assert.equal(e.equipes[0].score,7);assert.equal(e.finMene.points,3);assert.ok(Math.abs(R.situation(e).distances[0].d-.024)<1e-9);assert.equal(R.classement(e,{})[0].cle,'j0');
});
test('7 — But mort : une seule réserve marque, plusieurs annulent, moins de 3 m',()=>{
  let e=demarrer();R.jouerBoule(e,{x:0,z:0},[],{x:0,z:4});assert.equal(e.finMene.points,0);assert.ok(e.butMort);
  e=demarrer();R.jouerBoule(e,{x:0,z:-.9});R.passerTour(e);R.passerTour(e);R.passerTour(e);
  R.jouerBoule(e,{x:0,z:0},[],{x:3,z:-1,dehors:true});assert.equal(e.finMene.equipe,0);assert.equal(e.finMene.points,1);assert.equal(e.finMene.raison,'but mort');
});
test('8 — Mène suivante, vainqueur, cercle au but, recul et sens inversé',()=>{
  const e=demarrer();while(e.phase==='boule')R.jouerBoule(e,{x:e.equipe===0?.1:1,z:-1});
  R.meneSuivante(e);assert.equal(e.sens,-1);assert.equal(e.equipe,0);assert.equal(e.mene,2);assert.equal(e.cercle.z,-3.25);assert.equal(e.phase,'but');
  R.jouerBut(e,{x:0,z:4});R.jouerBoule(e,{x:0,z:0},[],{x:3,z:4,dehors:true});const avant={...e.cercle};R.meneSuivante(e);assert.equal(e.droitBut,0);assert.equal(e.cercle.x,avant.x);assert.equal(e.cercle.z,3.25);
});
test('Trois équipes : la plus loin joue, puis la moins récente ; reprise JSON',()=>{
  let e=demarrer(3);R.jouerBoule(e,{x:.1,z:-1});assert.equal(e.equipe,1);R.jouerBoule(e,{x:.5,z:-1});assert.equal(e.equipe,2);R.jouerBoule(e,{x:1,z:-1});assert.equal(e.equipe,2);
  const copie=JSON.parse(JSON.stringify(e));while(e.phase==='boule'){R.passerTour(e);R.passerTour(copie);}assert.deepEqual(copie,e);assert.equal(e.finMene.equipe,0);
});
test('Trente parties de robots avec la vraie physique vont à 7 sans dépasser les quotas',()=>{
  let graine=987654;const alea=()=>((graine=(1664525*graine+1013904223)>>>0)/4294967296);
  // Cent parties ont été vérifiées, mais dépassent le budget de quinze secondes.
  for(let partie=0;partie<30;partie++) {
    const e=creer(2+partie%2);e.terrain=['digue','place','plage'][partie%3];let tours=0;
    while(e.phase!=='fin'&&tours++<1500) {
      if(e.phase==='finMene'){R.meneSuivante(e);continue;}
      if(e.phase==='but'){R.jouerBut(e,{x:0,z:e.cercle.z-e.sens*7.5});continue;}
      if(e.phase==='placer'){R.poserBut(e,{x:0,z:e.cercle.z-e.sens*7.5});continue;}
      const coup=R.choisirCoupRobot(e,(partie%10)/9,alea),objet={id:'nouvelle',but:false};
      const vise=trouverLancer({terrain:e.terrain,cercle:e.cercle,sens:e.sens,type:coup.type,cible:coup.cible,objet});
      const lancer={...vise.lancer,angle:vise.lancer.angle+coup.bruitAngle,force:Math.max(0,Math.min(1,vise.lancer.force+coup.bruitForce))};
      const r=simuler({terrain:e.terrain,cercle:e.cercle,sens:e.sens,lancer,objet,boules:[...e.boules,{id:'but',...e.but,but:true}]});
      R.jouerBoule(e,r.objet,r.boules,r.boules.find(b=>b.id==='but'));
      const quota=R.boulesParEquipe(e.equipes.map(q=>q.joueurs.length));
      for(let i=0;i<e.equipes.length;i++){assert.ok(e.boules.filter(b=>b.equipe===i).length<=quota);assert.ok(e.equipes[i].reste>=0);}
    }
    assert.equal(e.phase,'fin',`Partie ${partie}, ${e.mene} mènes`);assert.equal(e.equipes[e.gagnant].score,7);
  }
});
