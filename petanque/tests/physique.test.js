import { test } from 'node:test';
import assert from 'node:assert/strict';
import { simuler, TERRAINS, vitesseDe, trouverLancer, apercu, R_BOULE, R_BUT } from '../physique.js';
const cercle={x:0,z:6},objet={id:'neuve',but:false};
const plat={...TERRAINS.digue,bosses:0};
const lancer=(force,type='roulette',effet=0)=>({type,force,angle:0,effet});
const distance=r=>Math.hypot(r.objet.x-cercle.x,r.objet.z-cercle.z);
test('Déterminisme bit à bit, arguments intacts et aperçu borné',()=>{
  const options={terrain:'digue',boules:[{id:'a',x:.3,z:0}],cercle,sens:1,objet,lancer:lancer(.4,'demi')};
  const avant=JSON.stringify(options),a=simuler(options),b=simuler(options);
  assert.equal(JSON.stringify(a),JSON.stringify(b));assert.equal(JSON.stringify(options),avant);
  assert.ok(apercu(options).points.length<=60);assert.ok(a.duree<=14);
});
test('La force augmente la portée sur les trois sols pour chaque geste',()=>{
  for(const terrain of Object.values(TERRAINS)) for(const type of ['roulette','demi','portee','tir','but']) {
    let precedent=0;
    for(const force of [0,.2,.4,.6,.8,1]) {
      const r=simuler({terrain,boules:[],cercle,sens:1,objet:{...objet,but:type==='but'},lancer:lancer(force,type)});
      const d=distance(r);assert.ok(d>precedent,`${terrain.id} ${type} ${force} : ${d} <= ${precedent}`);precedent=d;
    }
  }
});
test('Roulement 1 / 0,65 / 0,35 à vitesse égale',()=>{
  const distances=Object.values(TERRAINS).map(terrain=>distance(simuler({terrain:{...terrain,bosses:0},cercle,objet,vitesse:{x:0,y:.05,z:6,vx:0,vy:0,vz:-3}})));
  assert.ok(Math.abs(distances[1]/distances[0]-.65)<.02);assert.ok(Math.abs(distances[2]/distances[0]-.35)<.02);
});
test('Angle à droite dans les deux sens et effet symétrique sans relief',()=>{
  for(const sens of [1,-1]) {
    assert.ok(vitesseDe({...lancer(.5),angle:.2},cercle,sens).vx*sens>0);
    const r=simuler({terrain:plat,cercle:{x:0,z:sens*6},sens,objet,lancer:lancer(.4,'roulette',1)});
    assert.ok(r.objet.x*sens>0);
  }
  const a=simuler({terrain:plat,cercle,objet,lancer:lancer(.4,'roulette',1)}),b=simuler({terrain:plat,cercle,objet,lancer:lancer(.4,'roulette',-1)});
  assert.ok(a.objet.x>0);assert.ok(Math.abs(a.objet.x+b.objet.x)<1e-10);assert.equal(a.objet.z,b.objet.z);
});
test('Carreau, transfert au cochonnet et énergie décroissante',()=>{
  const r=simuler({terrain:plat,cercle,objet,boules:[{id:'cible',x:0,z:1,but:false}],vitesse:{x:0,y:.05,z:1.2,vx:0,vy:0,vz:-3}});
  const d=Math.abs(r.boules[0].z-1);assert.ok(d>.5);assert.ok(Math.abs(r.objet.z-1)<d/2);
  const but=simuler({terrain:plat,cercle,objet,boules:[{id:'but',x:0,z:1,but:true}],vitesse:{x:0,y:.05,z:1.2,vx:0,vy:0,vz:-3}});
  assert.ok(Math.abs(but.boules[0].z-1)>.2);
  const images=r.trajet;let maximum=0;
  for(let i=1;i<images.images.length/6;i++) {
    let energie=0;for(let k=0;k<2;k++) {const a=images.lire(k,(i-1)/120),b=images.lire(k,i/120);energie+=.35*((b.x-a.x)**2+(b.y-a.y)**2+(b.z-a.z)**2)*120**2;}
    maximum=Math.max(maximum,energie);
  }
  assert.ok(maximum<=.35*9+1e-5);
});
test('200 lancers à douze boules : aucun chevauchement final, arrêt et sortie définitive',()=>{
  let graine=123;const alea=()=>((graine=(1664525*graine+1013904223)>>>0)/4294967296);
  for(let n=0;n<200;n++) {
    const boules=Array.from({length:12},(_,i)=>({id:i,x:(i%4-.5)*.16-.24,z:Math.floor(i/4)*.16-1,but:false}));
    const r=simuler({terrain:Object.values(TERRAINS)[n%3],boules,cercle,objet,lancer:{type:['demi','roulette','portee','tir'][n%4],force:alea(),angle:(alea()-.5)*.3,effet:alea()*2-1}});
    for(let i=0;i<r.boules.length;i++) for(let j=i+1;j<r.boules.length;j++) {const a=r.boules[i],b=r.boules[j];if(!a.dehors&&!b.dehors) assert.ok(Math.hypot(a.x-b.x,a.z-b.z)>=2*R_BOULE-1e-4);}
    assert.ok(r.duree<=14);
    for(let k=0;k<r.boules.length;k++) {
      const a=r.trajet.lire(k,r.duree),b=r.trajet.lire(k,r.duree-1/120);
      assert.ok(Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z)<1e-4,'Dernière image réellement au repos');
    }
  }
  const r=simuler({terrain:plat,cercle,objet,vitesse:{x:1.99,y:.05,z:0,vx:4,vy:0,vz:0}});
  assert.ok(r.objet.dehors);assert.equal(r.evenements.filter(e=>e.type==='sortie').length,1);assert.ok(r.objet.x>2.05);
});
test('Visée à douze centimètres, but accessible et recherche rapide',()=>{
  for(const terrain of Object.values(TERRAINS)) for(const d of [6.25,8.25,10.25]) {
    const options={terrain,cercle,sens:1,objet,type:'portee',cible:{x:.2,z:6-d}};
    const debut=performance.now(),vise=trouverLancer(options),temps=performance.now()-debut;
    assert.ok(vise.ecart<.12,`${terrain.id} ${d}: ${vise.ecart}`);assert.ok(temps<25,`${temps} ms`);
    const but=trouverLancer({...options,type:'but',objet:{id:'but',but:true}});
    assert.ok(but.ecart<.12);assert.ok(but.lancer.force>=.15&&but.lancer.force<=.95);
  }
});
test('Chocs en chaîne, événements espacés et boule morte sans collision',()=>{
  const boules=[0,1,2].map(i=>({id:`posée${i}`,x:0,z:1-i*.11,but:false}));
  const r=simuler({terrain:plat,objet,boules,vitesse:{x:0,y:.05,z:1.3,vx:0,vy:0,vz:-4}});
  assert.ok(r.boules[2].z<.28,'La dernière boule de la chaîne bouge de plus de 50 cm');
  const couples=new Map();let avant=-1;
  for(const e of r.evenements) {
    assert.ok(e.t>=avant);avant=e.t;
    if(e.type==='rebond'||e.type==='choc') assert.ok(e.force>=.15);
    if(e.type==='choc') {const cle=[e.a,e.b].sort().join('/');assert.ok(e.t-(couples.get(cle)??-1)>=.06);couples.set(cle,e.t);}
  }
  const morte=simuler({terrain:plat,objet,boules:[{id:'morte',x:0,z:1,dehors:true}],vitesse:{x:0,y:.05,z:1.3,vx:0,vy:0,vz:-4}});
  assert.equal(morte.boules[0].z,1);assert.ok(!morte.evenements.some(e=>e.type==='choc'));
});
test('Le tir vise le fer et les portées couvrent environ 3 à 13 mètres sur digue',()=>{
  for(const type of ['roulette','demi','portee','tir','but']) {
    const options={terrain:plat,cercle,objet:{id:type,but:type==='but'}};
    const debut=distance(simuler({...options,lancer:lancer(0,type)})),fin=distance(simuler({...options,lancer:lancer(1,type)}));
    assert.ok(Math.abs(debut-3)<.4,`${type} minimum ${debut}`);assert.ok(Math.abs(fin-13)<.5,`${type} maximum ${fin}`);
  }
  for(const terrain of Object.values(TERRAINS)) for(const d of [6.25,8.25,10.25]) {
    const vise=trouverLancer({terrain,cercle,sens:1,objet,type:'tir',cible:{x:0,z:6-d}});
    assert.ok(vise.ecart<.08,`${terrain.id} tir ${d} : ${vise.ecart}`);
  }
});
test('Le cochonnet touché de plein fouet par une boule pointée recule sans quitter le terrain',()=>{
  for(const terrain of ['digue','place','plage']) for(const type of ['roulette','demi','portee']) {
    const but={id:'but',but:true,x:0,z:-1},{lancer}=trouverLancer({terrain,cercle:{x:0,z:6},objet:{id:'a'},type,cible:{x:0,z:-1.3}});
    const r=simuler({terrain,cercle:{x:0,z:6},boules:[but],lancer,objet:{id:'a'}}),b=r.boules.find(q=>q.but);
    assert.ok(!b.dehors,`${terrain} ${type}`);assert.ok(Math.hypot(b.x,b.z+1)<4.5,`${terrain} ${type} ${b.x} ${b.z}`);
  }
});
