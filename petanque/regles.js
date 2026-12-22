/* État JSON uniquement : aucune horloge, aucune dépendance au rendu. */
import { R_BOULE, R_BUT, R_CERCLE, LARGEUR, LONGUEUR } from './physique.js';
export const BUT_MIN=6, BUT_MAX=10, MARGE=.5, BUT_MORT_MIN=3;
export function boulesParEquipe(tailles) {
  const n=Math.max(...tailles),quota=n===1?3:n<=3?6:n;
  return tailles.length===3?Math.max(n,Math.min(4,quota)):quota;
}
export function repartir(joueurs,nbEquipes) {
  const equipes=Array.from({length:nbEquipes},()=>[]),robots=equipes.map(()=>0);
  for(const j of [...joueurs].sort((a,b)=>Number(b.bot)-Number(a.bot))) {
    const ordre=equipes.map((_,i)=>i).sort((a,b)=>equipes[a].length-equipes[b].length||(j.bot?robots[a]-robots[b]:0)||a-b);
    const i=ordre[0];equipes[i].push(j.cle);if(j.bot) robots[i]++;
  }
  return equipes;
}
function choisirJoueur(e) {
  const equipe=e.equipes[e.equipe];
  e.joueur=[...equipe.joueurs].sort((a,b)=>equipe.restePar[b]-equipe.restePar[a]||(e.recent[a]??-1)-(e.recent[b]??-1))[0];
}
function remplir(e) {
  const quota=boulesParEquipe(e.equipes.map(q=>q.joueurs.length));
  for(const q of e.equipes) {
    q.reste=quota;q.restePar=Object.fromEntries(q.joueurs.map(j=>[j,0]));
    const ordre=[...q.joueurs].sort((a,b)=>(e.recent[a]??-1)-(e.recent[b]??-1));
    for(let i=0;i<quota;i++) q.restePar[ordre[i%ordre.length]]++;
  }
}
export function nouvellePartie({equipes,cible=7,terrain='digue',alea=Math.random}) {
  if(equipes.length<2||equipes.length>3||equipes.some(q=>!q.joueurs.length)) throw new Error('Il faut deux ou trois équipes non vides');
  const premier=Math.min(equipes.length-1,Math.floor(alea()*equipes.length));
  const e={terrain,cible,equipes:equipes.map(q=>({nom:q.nom,joueurs:[...q.joueurs],score:0,reste:0,restePar:{}})),
    mene:1,sens:1,cercle:{x:0,z:6},but:null,boules:[],phase:'but',equipe:premier,joueur:null,
    derniereEquipe:null,historique:[],gagnant:null,droitBut:premier,recent:{},recentEquipes:equipes.map(()=>-1),tour:0,alternance:false,butMort:false};
  remplir(e);choisirJoueur(e);return e;
}
export function butValable(e,p) {
  if(!Number.isFinite(p.x)||!Number.isFinite(p.z)) return {ok:false,raison:'Position invalide'};
  const d=Math.hypot(p.x-e.cercle.x,p.z-e.cercle.z)-R_CERCLE;
  if(d<BUT_MIN-1e-9||d>BUT_MAX+1e-9) return {ok:false,raison:'Le but doit être entre 6 et 10 mètres du bord du cercle'};
  if(Math.abs(p.x)>LARGEUR/2-MARGE+1e-9||Math.abs(p.z)>LONGUEUR/2-MARGE+1e-9) return {ok:false,raison:'Le but doit rester à 50 centimètres des limites'};
  return {ok:true,raison:''};
}
export function jouerBut(e,p) {
  if(e.phase!=='but') return e;
  e.recent[e.joueur]=++e.tour;
  if(p.dehors||!butValable(e,p).ok) {e.phase='placer';e.equipe=(e.droitBut+1)%e.equipes.length;}
  else {e.but={x:p.x,z:p.z};e.phase='boule';e.equipe=e.droitBut;}
  choisirJoueur(e);return e;
}
// Projection exacte sur rectangle ∩ couronne : bords droits et arcs candidats.
function positionValable(e,p) {
  const candidats=[],cx=e.cercle.x,cz=e.cercle.z,xmax=LARGEUR/2-MARGE,zmax=LONGUEUR/2-MARGE;
  const ajouter=(x,z)=>{if(butValable(e,{x,z}).ok)candidats.push({x,z});};
  const limite=(v,m)=>Math.max(-m,Math.min(m,v));
  ajouter(p.x,p.z);ajouter(limite(p.x,xmax),limite(p.z,zmax));
  for(const r of [BUT_MIN+R_CERCLE,BUT_MAX+R_CERCLE]) {
    const angle=Math.atan2(p.z-cz,p.x-cx);ajouter(cx+r*Math.cos(angle),cz+r*Math.sin(angle));
    for(const x of [-xmax,xmax]) {const d=r*r-(x-cx)**2;if(d>=0) for(const s of [-1,1]) ajouter(x,cz+s*Math.sqrt(d));}
    for(const z of [-zmax,zmax]) {const d=r*r-(z-cz)**2;if(d>=0) for(const s of [-1,1]) ajouter(cx+s*Math.sqrt(d),z);}
  }
  for(const x of [-xmax,xmax]) {ajouter(x,limite(p.z,zmax));for(const z of [-zmax,zmax]) ajouter(x,z);}
  for(const z of [-zmax,zmax]) ajouter(limite(p.x,xmax),z);
  candidats.sort((a,b)=>Math.hypot(a.x-p.x,a.z-p.z)-Math.hypot(b.x-p.x,b.z-p.z));
  if(!candidats.length) throw new Error('Aucune position valable pour le but');
  return candidats[0];
}
export function poserBut(e,p) {
  if(e.phase!=='placer') return e;
  e.but=positionValable(e,p);e.phase='boule';e.equipe=e.droitBut;choisirJoueur(e);return e;
}
export function situation(e) {
  const distances=e.but?e.boules.filter(b=>!b.dehors).map(b=>({id:b.id,equipe:b.equipe,joueur:b.joueur,d:Math.max(0,Math.hypot(b.x-e.but.x,b.z-e.but.z)-R_BOULE-R_BUT)})).sort((a,b)=>a.d-b.d):[];
  if(!distances.length) return {equipe:null,points:0,distances,egalite:false};
  const premiere=distances[0],adverse=distances.find(b=>b.equipe!==premiere.equipe);
  const egalite=!!adverse&&adverse.d-premiere.d<=.001+1e-12;
  return {equipe:egalite?null:premiere.equipe,points:egalite?0:distances.filter(b=>b.equipe===premiere.equipe&&(!adverse||b.d<adverse.d-.001)).length,distances,egalite};
}
function terminerMene(e,equipe,points,raison) {
  e.finMene={equipe,points,raison};e.historique.push({mene:e.mene,...e.finMene});
  if(equipe!==null&&points>0) {
    e.equipes[equipe].score=Math.min(e.cible,e.equipes[equipe].score+points);
    if(e.equipes[equipe].score===e.cible) {e.gagnant=equipe;e.phase='fin';return e;}
  }
  e.phase='finMene';return e;
}
function suite(e) {
  const disponibles=e.equipes.map((q,i)=>q.reste>0?i:-1).filter(i=>i>=0),s=situation(e);
  if(e.butMort) {
    const seul=disponibles.length===1?disponibles[0]:null;
    return terminerMene(e,seul,seul===null?0:e.equipes[seul].reste,seul===null?'nulle':'but mort');
  }
  if(!disponibles.length) return terminerMene(e,s.equipe,s.points,s.egalite?'égalité':s.equipe===null?'nulle':'points');
  if(!s.distances.length || s.egalite) {
    if(s.egalite&&!e.alternance&&disponibles.includes(e.derniereEquipe)) e.equipe=e.derniereEquipe;
    else e.equipe=disponibles.reduce((a,b)=>((b-e.derniereEquipe+e.equipes.length)%e.equipes.length||e.equipes.length)<((a-e.derniereEquipe+e.equipes.length)%e.equipes.length||e.equipes.length)?b:a);
    e.alternance=s.egalite;
  } else {
    e.alternance=false;
    const adversaires=disponibles.filter(i=>i!==s.equipe);
    const distance=i=>s.distances.find(b=>b.equipe===i)?.d??Infinity;
    e.equipe=(adversaires.length?adversaires:disponibles).sort((a,b)=>{
      const da=distance(a),db=distance(b);return da===db?e.recentEquipes[a]-e.recentEquipes[b]:db-da;
    })[0];
  }
  choisirJoueur(e);return e;
}
export function jouerBoule(e,p,autres=[],but=e.but) {
  if(e.phase!=='boule') return e;
  const q=e.equipes[e.equipe];if(!q.reste||!q.restePar[e.joueur]) return e;
  for(const b of e.boules) {
    const nouveau=autres.find(a=>a.id===b.id);
    if(nouveau) {b.x=nouveau.x;b.z=nouveau.z;b.dehors=b.dehors||!!nouveau.dehors;}
  }
  e.boules.push({id:`${e.mene}-${e.boules.length}`,equipe:e.equipe,joueur:e.joueur,x:p.x,z:p.z,dehors:!!p.dehors});
  q.reste--;q.restePar[e.joueur]--;e.recent[e.joueur]=++e.tour;e.recentEquipes[e.equipe]=e.tour;e.derniereEquipe=e.equipe;
  if(but) {
    e.but={x:but.x,z:but.z};e.butMort=!!but.dehors||Math.hypot(but.x-e.cercle.x,but.z-e.cercle.z)-R_CERCLE<BUT_MORT_MIN;
  }
  return suite(e);
}
export function passerTour(e) {return jouerBoule(e,{x:e.cercle.x,z:e.cercle.z,dehors:true});}
export function meneSuivante(e) {
  if(e.phase!=='finMene') return e;
  if(!e.butMort&&e.but) e.cercle={x:e.but.x,z:e.but.z};
  e.cercle.x=Math.max(-LARGEUR/2+1,Math.min(LARGEUR/2-1,e.cercle.x));
  e.cercle.z=Math.max(-LONGUEUR/2+1,Math.min(LONGUEUR/2-1,e.cercle.z));
  e.sens*=-1;
  if(e.sens===1) e.cercle.z=Math.max(e.cercle.z,BUT_MAX+R_CERCLE-(LONGUEUR/2-MARGE));
  else e.cercle.z=Math.min(e.cercle.z,(LONGUEUR/2-MARGE)-BUT_MAX-R_CERCLE);
  if(e.finMene.points>0) e.droitBut=e.finMene.equipe;
  e.equipe=e.droitBut;e.mene++;e.but=null;e.boules=[];e.phase='but';e.butMort=false;e.alternance=false;e.derniereEquipe=null;
  delete e.finMene;remplir(e);choisirJoueur(e);return e;
}
/* Le ruban ne sort que si le point est vraiment disputé : la meilleure boule contre la meilleure adverse.
   La clé ne change pas tant que ces deux boules et le but n'ont pas bougé : on ne mesure pas deux fois la même chose. */
export function litige(e,seuil=.06) {
  if(e.butMort) return null;
  const {distances:d}=situation(e),a=d[0],b=a&&d.find(q=>q.equipe!==a.equipe);
  if(!b||b.d-a.d>=seuil) return null;
  return {boules:[a,b],cle:[a.id,b.id,...[a.d,b.d].map(x=>x.toFixed(3))].join('|')};
}
// À points égaux dans une équipe, les plus en réussite montent d'abord sur le podium.
export function classement(e,stats={}) {
  const s=cle=>stats[cle]||{};
  return e.equipes.flatMap((q,i)=>q.joueurs.map(cle=>({cle,points:q.score,equipe:i}))).sort((a,b)=>Number(b.equipe===e.gagnant)-Number(a.equipe===e.gagnant)||b.points-a.points||a.equipe-b.equipe
    ||(s(b.cle).carreaux||0)-(s(a.cle).carreaux||0)||(s(a.cle).proche??99)-(s(b.cle).proche??99));
}
export const cm=d=>d<.005?'au contact':d<1?Math.round(d*100)+' cm':d.toFixed(2).replace('.',',')+' m';
export function noteDe(stats,cle) {
  const s=stats[cle]||{},roi=Math.max(0,...Object.values(stats).map(x=>x.paris||0));
  if(s.carreaux) return s.carreaux+(s.carreaux>1?' carreaux':' carreau');
  if(s.paris>=2&&s.paris===roi) return 'Roi du pronostic : '+s.paris+' bons paris';
  return s.proche!=null?'Boule la plus proche : '+cm(s.proche):'Le sourire de la digue';
}
export function choisirCoupRobot(e,niveau,alea) {
  niveau=Math.max(0,Math.min(1,niveau));
  const s=situation(e),adverse=s.distances.find(b=>b.equipe!==e.equipe),b=adverse&&e.boules.find(q=>q.id===adverse.id);
  // On tire une boule gênante seulement si le but est à l'abri : ni collé à elle, ni dans l'axe derrière ou devant.
  let tir=false;
  if(niveau>=.55&&s.equipe!==e.equipe&&adverse?.d<.25) {
    const dx=b.x-e.cercle.x,dz=b.z-e.cercle.z,n=Math.hypot(dx,dz)||1,travers=Math.abs((e.but.x-e.cercle.x)*dz-(e.but.z-e.cercle.z)*dx)/n;
    tir=travers>.13&&alea()<niveau;
  }
  // Chercher une place libre évite de pousser systématiquement le but ou ses partenaires.
  let cible={x:e.but.x+.12,z:e.but.z+e.sens*.12},trouve=false;
  for(const rayon of [.17,.25,.35,.45]) {
    for(const angle of [Math.PI/4,-Math.PI/4,0,Math.PI/2,-Math.PI/2,Math.PI]) {
      const p={x:e.but.x+rayon*Math.sin(angle),z:e.but.z+e.sens*rayon*Math.cos(angle)};
      if(Math.abs(p.x)<1.9&&Math.abs(p.z)<7.4&&e.boules.every(q=>q.dehors||Math.hypot(q.x-p.x,q.z-p.z)>.115)) {cible=p;trouve=true;break;}
    }
    if(trouve) break;
  }
  return {type:tir?'tir':e.terrain==='plage'?'portee':'demi',cible:tir?{x:b.x,z:b.z}:cible,effet:0,
    bruitAngle:(alea()-.5)*(.065*(1-niveau)+.002),bruitForce:(alea()-.5)*(.12*(1-niveau)+.003)};
}
