/* Pétanque sur la digue — mètres, secondes, x est, y haut, z sud.
   Rayons un peu agrandis pour rester lisibles sur une télé. */
export const R_BOULE = .05, R_BUT = .026, R_CERCLE = .25;
export const LARGEUR = 4, LONGUEUR = 15, GRAVITE = 9.81;
export const TERRAINS = {
  digue: { id: 'digue', nom: 'La digue', mu: .12, rebond: .24, accroche: .18, bosses: .001 },
  place: { id: 'place', nom: 'La place', mu: .12 / .65, rebond: .28, accroche: .3, bosses: .002 },
  plage: { id: 'plage', nom: 'La plage', mu: .12 / .35, rebond: .035, accroche: .65, bosses: .0006 }
};
// Le cochonnet, en bois et trente grammes, s'enfonce et freine bien plus vite qu'une boule : sans cela, un choc sur deux le sort.
export const FREIN_BUT = 2.5, RESTITUTION = .75, RESTITUTION_BUT = .2;
const PAS = 1 / 480, IMAGE = 1 / 120;
const borner = (v, a, b) => Math.max(a, Math.min(b, v));
const solDe = t => typeof t === 'string' ? TERRAINS[t] : t || TERRAINS.digue;
export function hauteur(terrain, x, z) {
  const t = solDe(terrain);
  return t.bosses * (.55 * Math.sin(1.7 * x + .6 * z) + .3 * Math.sin(2.1 * z - .4 * x) + .15 * Math.sin(3 * x - z));
}
function pente(t, x, z) {
  return [t.bosses * (.935 * Math.cos(1.7*x+.6*z)-.12*Math.cos(2.1*z-.4*x)+.45*Math.cos(3*x-z)),
    t.bosses * (.33*Math.cos(1.7*x+.6*z)+.63*Math.cos(2.1*z-.4*x)-.15*Math.cos(3*x-z))];
}
export function vitesseDe(lancer, cercle = {x:0,z:6}, sens = 1) {
  const { type = 'demi', angle = 0 } = lancer, f = borner(lancer.force ?? .5, 0, 1);
  const distance = 3 + 10*f, effet = borner(lancer.effet || 0,-1,1);
  let y, vy, v, retro = 0;
  if (type === 'roulette') { y = R_BOULE; vy = 0; v = Math.sqrt(2*GRAVITE*TERRAINS.digue.mu*distance); }
  else if (type === 'tir') { y = .18; v = 12; retro=.97; const vol=distance/v; vy=(GRAVITE*vol*vol/2-y+R_BOULE)/vol; }
  else {
    y = type === 'but' ? .4 : .65;
    vy = type === 'portee' ? 6.5 : type === 'but' ? 4.7 : 3.4;
    retro = type === 'portee' ? .94 : type === 'but' ? .96 : .45;
    const vol = (vy + Math.sqrt(vy*vy+2*GRAVITE*(y-(type==='but'?R_BUT:R_BOULE))))/GRAVITE;
    v = distance / vol;
    if (type === 'demi') {
      const conserve=(1-TERRAINS.digue.accroche)*(1-retro);
      const chute=Math.sqrt(vy*vy+2*GRAVITE*(y-R_BOULE));
      const temps=vol+conserve*2*chute*TERRAINS.digue.rebond/(GRAVITE*(1-TERRAINS.digue.rebond));
      const frein=conserve*conserve/(2*GRAVITE*TERRAINS.digue.mu);
      v=2*distance/(temps+Math.sqrt(temps*temps+4*frein*distance));
    }
  }
  return {x:cercle.x,y,z:cercle.z,vx:sens*Math.sin(angle)*v,vy,vz:-sens*Math.cos(angle)*v,effet,retro};
}

// Le moteur sans enregistrement sert aussi à la recherche de visée.
function calculer(options, enregistrer = true) {
  const { boules = [], lancer, cercle = {x:0,z:6}, sens = 1, objet = {id:'lancee',but:false} } = options;
  const terrain = solDe(options.terrain), v = options.vitesse || vitesseDe(lancer,cercle,sens);
  const corps = [...boules,objet].map((b,i) => {
    const r = b.but ? R_BUT : R_BOULE, dernier = i === boules.length;
    const x = dernier ? v.x : b.x, z = dernier ? v.z : b.z;
    return {...b,x,z,r,m:b.but?.03:.7,y:dernier? v.y+(options.vitesse?0:hauteur(terrain,x,z)):hauteur(terrain,x,z)+r,
      vx:dernier?v.vx:0,vy:dernier?v.vy:0,vz:dernier?v.vz:0,
      effet:dernier?v.effet||0:0,retro:dernier?v.retro||0:0,
      actif:dernier&&!b.dehors, dehors:!!b.dehors, impact:false, sortie:0, glisse:0,
      roule:!dernier||(v.y<=r&&v.vy<=0)};
  });
  const dernier = corps.at(-1), evenements = [], images = [], contacts = new Map();
  let temps = 0, donnee = null, proche = Infinity;
  const noter = (type,a,force=0,b=null) => {
    if(enregistrer) evenements.push({t:temps,type,a:a.id,b:b?.id??null,force,x:a.x,y:a.y,z:a.z});
  };
  const photo = () => { if(enregistrer) for(const b of corps) images.push(b.x,b.y,b.z); };
  noter('lache',dernier); photo();
  let pas = 0;
  for(pas=1;pas<=6720;pas++) {
    temps = pas*PAS;
    let actifs = false;
    for(const b of corps) {
      if(!b.actif) continue;
      actifs = true;
      const sol = hauteur(terrain,b.x,b.z)+b.r;
      const auSol = b.roule && b.vy <= 0;
      if(auSol) {
        b.y=sol; b.vy=0;
        const vitesse=Math.hypot(b.vx,b.vz);
        if(vitesse < .025 || (b.dehors && temps-b.sortie>.35)) {
          b.vx=b.vy=b.vz=0;b.actif=false;noter('arret',b);continue;
        }
        const [px,pz]=pente(terrain,b.x,b.z), frein=terrain.mu*GRAVITE*(b.glisse>0?1.12:1)*(b.but?FREIN_BUT:1);
        const reste=Math.max(0,1-frein*PAS/vitesse), rotation=b.effet*.16*PAS;
        const vx=b.vx, vz=b.vz;
        b.vx=(vx-vz*rotation)*reste-GRAVITE*px*PAS;
        b.vz=(vz+vx*rotation)*reste-GRAVITE*pz*PAS;
        b.effet*=1-PAS*.8;b.glisse-=PAS;
      } else {b.roule=false;b.vy-=GRAVITE*PAS;}
      b.x+=b.vx*PAS;b.z+=b.vz*PAS;b.y+=b.vy*PAS;
      const niveau=hauteur(terrain,b.x,b.z)+b.r;
      if(b.y<niveau) {
        const choc=-b.vy;b.y=niveau;
        if(choc>.15) noter('rebond',b,choc);
        if(b===dernier && !donnee) donnee={x:b.x,z:b.z};
        if(!b.impact && choc>.15) {
          const perte=(1-terrain.accroche)*(1-b.retro);
          b.vx*=perte;b.vz*=perte;b.impact=true;b.glisse=.15;
        }
        const caprice=terrain.id==='place'? .9+.1*Math.sin(b.x*17+b.z*13):1;
        b.vy=choc*terrain.rebond*caprice;
        if(b.vy<.15) b.vy=0;
        b.roule=b.vy===0;
      }
      if(!b.dehors && (Math.abs(b.x)>LARGEUR/2+b.r || Math.abs(b.z)>LONGUEUR/2+b.r)) {
        b.dehors=true;b.sortie=temps;noter('sortie',b,Math.hypot(b.vx,b.vy,b.vz));
      }
    }
    for(let i=0;i<corps.length;i++) for(let j=i+1;j<corps.length;j++) {
      const a=corps[i],b=corps[j];
      if(a.dehors||b.dehors||(!a.actif&&!b.actif)) continue;
      const dx=b.x-a.x,dy=b.y-a.y,dz=b.z-a.z,r=a.r+b.r;
      const d2=dx*dx+dy*dy+dz*dz;
      if(d2>=r*r) continue;
      const d=Math.sqrt(d2),nx=d?dx/d:1,ny=d?dy/d:0,nz=d?dz/d:0;
      const ia=1/a.m,ib=1/b.m,correction=(r-d+1e-7)/(ia+ib);
      a.x-=nx*correction*ia;a.y-=ny*correction*ia;a.z-=nz*correction*ia;
      b.x+=nx*correction*ib;b.y+=ny*correction*ib;b.z+=nz*correction*ib;
      const relatif=(b.vx-a.vx)*nx+(b.vy-a.vy)*ny+(b.vz-a.vz)*nz;
      if(relatif<0) {
        const impulsion=-(1+(a.but||b.but?RESTITUTION_BUT:RESTITUTION))*relatif/(ia+ib);
        a.vx-=impulsion*nx*ia;a.vy-=impulsion*ny*ia;a.vz-=impulsion*nz*ia;
        b.vx+=impulsion*nx*ib;b.vy+=impulsion*ny*ib;b.vz+=impulsion*nz*ib;
        a.actif=b.actif=true;
        const cle=i*corps.length+j;
        if(-relatif>=.15 && temps-(contacts.get(cle)??-1)>=.06) { noter('choc',a,-relatif,b);contacts.set(cle,temps); }
      }
    }
    if(options.cibleTir) {
      const c=options.cibleTir;
      proche=Math.min(proche,Math.hypot(dernier.x-c.x,dernier.z-c.z,dernier.y-hauteur(terrain,c.x,c.z)-R_BOULE));
    }
    if(pas%4===0) photo();
    if(!actifs && pas%4===0) break;
  }
  // Projection au repos : plusieurs passes résolvent aussi les petits amas.
  for(const b of corps) {
    if(b.actif) noter('arret',b);
    b.vx=b.vy=b.vz=0;b.y=hauteur(terrain,b.x,b.z)+b.r;
  }
  for(let tour=0;tour<80;tour++) {
    let erreur=0;
    for(let i=0;i<corps.length;i++) for(let j=i+1;j<corps.length;j++) {
      const a=corps[i],b=corps[j];if(a.dehors||b.dehors) continue;
      const dx=b.x-a.x,dz=b.z-a.z,d=Math.hypot(dx,dz),manque=a.r+b.r-d;
      if(manque<=1e-7) continue;
      erreur=Math.max(erreur,manque);const nx=d?dx/d:1,nz=d?dz/d:0;
      a.x-=nx*manque/2;a.z-=nz*manque/2;b.x+=nx*manque/2;b.z+=nz*manque/2;
    }
    if(erreur<1e-6) break;
  }
  for(const b of corps) {
    b.y=hauteur(terrain,b.x,b.z)+b.r;
    if(!b.dehors&&(Math.abs(b.x)>LARGEUR/2+b.r||Math.abs(b.z)>LONGUEUR/2+b.r)) {b.dehors=true;noter('sortie',b);}
  }
  if(enregistrer) {
    images.splice(-corps.length*3);photo();
    // Une image immobile après la résolution du repos, sans dépasser quatorze secondes.
    if(pas<6720) {photo();pas+=4;}
  }
  const ids=corps.map(b=>b.id), plat=new Float32Array(images), nombre=corps.length;
  const trajet={ids,pas:IMAGE,images:plat,lire(k,t) {
    k=typeof k==='number'?k:ids.indexOf(k);
    if(k<0||k>=nombre) throw new RangeError('Boule inconnue');
    const fin=plat.length/(nombre*3)-1,u=borner(t/IMAGE,0,fin),a=Math.floor(u),b=Math.min(a+1,fin),f=u-a;
    const lire=axe=>plat[(a*nombre+k)*3+axe]*(1-f)+plat[(b*nombre+k)*3+axe]*f;
    return {x:lire(0),y:lire(1),z:lire(2)};
  }};
  const resultat=corps.map(b=>({id:b.id,x:b.x,z:b.z,but:!!b.but,dehors:b.dehors}));
  return {trajet,duree:Math.min(pas,6720)*PAS,evenements,boules:resultat,objet:resultat.at(-1),donnee:donnee||{x:v.x,z:v.z},proche};
}
export function simuler(options) {
  const {donnee,proche,...resultat}=calculer(options);return resultat;
}
export function trouverLancer(options) {
  const {cercle,sens=1,cible,type='demi',effet=0}=options;
  const direction=Math.atan2(sens*(cible.x-cercle.x),-sens*(cible.z-cercle.z)),distance=Math.hypot(cible.x-cercle.x,cible.z-cercle.z);
  let angle=direction,force=borner((distance-3)/10,0,1),precedent=null,meilleur=null;
  // Sécante amortie et correction latérale, douze simulations au maximum.
  for(let i=0;i<12;i++) {
    const lancer={type,angle,force,effet};
    const r=calculer({...options,boules:[],lancer,cibleTir:type==='tir'?cible:null},false);
    const p=type==='tir'?r.donnee:r.objet;
    const obtenu=Math.hypot(p.x-cercle.x,p.z-cercle.z),erreur=obtenu-distance;
    const ecart=type==='tir'?r.proche:Math.hypot(p.x-cible.x,p.z-cible.z);
    if(!meilleur||ecart<meilleur.ecart) meilleur={lancer,ecart};
    if(ecart<.015) break;
    const derivee=precedent&&Math.abs(force-precedent.force)>.00001?(obtenu-precedent.distance)/(force-precedent.force):10;
    const suivante=borner(force-erreur/borner(derivee,2,40),0,1);
    precedent={force,distance:obtenu};
    angle+=direction-Math.atan2(sens*(p.x-cercle.x),-sens*(p.z-cercle.z));
    if(Math.abs(suivante-force)<.00001&&Math.abs(erreur)>.12) break;
    force=suivante;
  }
  return meilleur;
}
export function apercu(options) {
  const r=calculer({...options,boules:[]}),points=[],n=r.trajet.images.length/3;
  for(let i=0;i<Math.min(60,n);i++) points.push(r.trajet.lire(0,i*r.duree/(Math.min(60,n)-1||1)));
  return {points,donnee:r.donnee,arret:{x:r.objet.x,z:r.objet.z}};
}
