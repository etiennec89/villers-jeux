import { infos, cloner, instancier, precharger } from "../commun/modeles/catalogue.js";

const PORTE_OMBRE = /^(arbre|banc|jardiniere|lampadaire|parasol|transat|cabine|velo|chateau|crabe)/;

// Les ressources du catalogue restent en cache ; seules nos ressources sont détruites.
export async function creerDecor(THREE, scene, idTerrain = "digue", avance = () => {}) {
  const groupe = new THREE.Group(), propres = new Set(), mobiles = [], lots = new Map();
  const plage = idTerrain === "plage", place = idTerrain === "place";
  const garder = o => (propres.add(o), o);
  const mat = (couleur, options = {}) => garder(new THREE.MeshStandardMaterial({ color: couleur, roughness: .88, ...options }));
  function objet(geo, matiere, x, y, z) { const o = new THREE.Mesh(garder(geo), matiere); o.position.set(x,y,z); groupe.add(o); return o; }
  function boite(x,y,z,l,h,p,m) { return objet(new THREE.BoxGeometry(l,h,p),m,x,y,z); }
  const toile = document.createElement("canvas"); toile.width = toile.height = 1024;
  const c = toile.getContext("2d"); let graine = 19231;
  const hasard = () => ((graine = (Math.imul(graine,1664525)+1013904223) >>> 0) / 4294967296);
  c.fillStyle = plage ? "#a8926c" : place ? "#c2ab85" : "#bfa67f"; c.fillRect(0,0,1024,1024);
  for(let i=0;i<65000;i++) { const v=90+Math.floor(hasard()*110); c.fillStyle=`rgba(${v},${v-8},${v-20},.28)`; c.fillRect(hasard()*1024,hasard()*1024,1+hasard()*3,1+hasard()*2); }
  if(plage) { c.strokeStyle="#d1bea333"; for(let y=0;y<1024;y+=9) { c.beginPath(); for(let x=0;x<=1024;x+=16)c.lineTo(x,y+3*Math.sin(x*.035+y)); c.stroke(); } }
  c.fillStyle="#554a3618"; for(let i=0;i<50;i++) { c.beginPath(); c.ellipse(hasard()*1024,hasard()*1024,3+hasard()*5,2+hasard()*3,hasard()*6,0,Math.PI*2); c.fill(); }
  c.fillStyle="#554a3610";for(let i=0;i<14;i++){c.beginPath();c.ellipse(300+Math.sin(i*.7)*40+(i%2)*38,120+i*47,8,11,.2,0,Math.PI*2);c.fill();}
  const texture=garder(new THREE.CanvasTexture(toile)); texture.colorSpace=THREE.SRGBColorSpace;
  const sol=objet(new THREE.PlaneGeometry(place||plage?160:89,plage?104:160),mat(plage?"#dcc088":place?"#e6d3b1":"#ecdcc0"),place||plage?0:35.5,-.045,plage?32:0); sol.rotation.x=-Math.PI/2; sol.receiveShadow=true; sol.layers.enable(1);
  if(!plage){const dalles=document.createElement("canvas");dalles.width=dalles.height=512;const p=dalles.getContext("2d");p.lineWidth=2;p.strokeStyle="#c9b795";for(let y=0;y<512;y+=64)for(let x=-64;x<512;x+=128){const d=(y/64)%2*64,n=Math.floor(hasard()*4);p.fillStyle=["#f2ead9","#ebdfc8","#f5efe2","#e6d5ba"][n];p.fillRect(x+d,y,128,64);p.strokeRect(x+d,y,128,64);}const t=garder(new THREE.CanvasTexture(dalles));t.colorSpace=THREE.SRGBColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(place?20:11.125,20);t.anisotropy=8;sol.material.map=t;}
  const terrain=objet(new THREE.PlaneGeometry(4,15),mat("#ffffff",{map:texture,bumpMap:texture,bumpScale:.018,roughness:plage?.42:.95}),0,.003,0); terrain.rotation.x=-Math.PI/2; terrain.receiveShadow=true; terrain.layers.enable(1);
  const bois=mat("#806349"); for(const x of [-2.06,2.06])boite(x,.035,0,.12,.07,15.24,bois); for(const z of [-7.56,7.56])boite(0,.035,z,4,.07,.12,bois);
  const ciel=garder(new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,uniforms:{haut:{value:new THREE.Color(place?"#75b7d4":"#47a9da")},bas:{value:new THREE.Color(place?"#ffe1ad":"#e8f5ef")}},vertexShader:"varying float hauteur; void main(){hauteur=position.y/100.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",fragmentShader:"varying float hauteur; uniform vec3 haut; uniform vec3 bas; void main(){gl_FragColor=vec4(mix(bas,haut,smoothstep(0.,.75,hauteur)),1.);}"}));
  objet(new THREE.SphereGeometry(100,24,12),ciel,0,0,0);
  const blanc=mat("#fff9e9",{roughness:1}); const nuages=new THREE.InstancedMesh(garder(new THREE.SphereGeometry(1,10,6)),blanc,24), matrice=new THREE.Object3D();
  for(let i=0;i<24;i++) { matrice.position.set(Math.sin(i*2.4)*55,19+(i%4)*2,Math.cos(i*2.4)*55); matrice.scale.set(4+i%3,1,2.4); matrice.updateMatrix(); nuages.setMatrixAt(i,matrice.matrix); } groupe.add(nuages);propres.add(nuages);
  const soleil=new THREE.DirectionalLight(place?"#ffdda0":"#fff4d8",2.5),ambiance=new THREE.HemisphereLight("#d9f1ff","#bba580",2); soleil.position.set(-7,12,5); soleil.castShadow=true; soleil.shadow.mapSize.set(2048,2048); Object.assign(soleil.shadow.camera,{left:-10,right:10,top:10,bottom:-10,near:.5,far:40}); soleil.shadow.bias=-.00025; soleil.shadow.normalBias=.025; soleil.layers.enable(1); ambiance.layers.enable(1); groupe.add(soleil,soleil.target,ambiance);
  objet(new THREE.SphereGeometry(2,12,8),garder(new THREE.MeshBasicMaterial({color:"#fff4bb"})),-35,55,25);
  let mer=null;
  if(!place) { mer=objet(new THREE.PlaneGeometry(plage?160:120,140,24,24),mat("#42aabb",{metalness:.28,roughness:.27}),plage?0:-77,plage?-.12:-.9,plage?-90:0); mer.rotation.x=-Math.PI/2; if(!plage){const sable=objet(new THREE.PlaneGeometry(26,140),mat("#e9cd92"),-22,-.8,0); sable.rotation.x=-Math.PI/2;sable.position.x=-14;sable.scale.x=10/26;}ecume(); }
  // Bord de l'eau : sable mouillé, écume irrégulière et, à marée basse, la grève sous la falaise.
  function ecume() {
    const bande=(large,decale,y,couleur,opacite)=>{const g=new THREE.PlaneGeometry(large,140,1,90),p=g.attributes.position;for(let i=0;i<p.count;i++)p.setX(i,p.getX(i)+Math.sin(p.getY(i)*.55)*.35+Math.sin(p.getY(i)*1.7+large)*.14);
      const o=objet(g,mat(couleur,{transparent:true,opacity:opacite,roughness:.5,depthWrite:false}),plage?60:-17.6+decale,y,plage?-19.6+decale:0);o.rotation.x=-Math.PI/2;if(plage)o.rotation.z=-Math.PI/2;};
    if(plage){const greve=objet(new THREE.CircleGeometry(1,48),mat("#dcc088"),-46,.012,-42);greve.rotation.x=-Math.PI/2;greve.scale.set(42,30,1);}
    bande(2.6,1.7,plage?-.035:-.78,"#a98f63",.6);bande(.8,.3,plage?-.03:-.74,"#ffffff",.85);bande(.35,-.9,plage?-.02:-.72,"#ffffff",.55);
  }
  function ajouter(id,x,z,e=1,ry=0,y=0) { if(!infos(id))return; if(!lots.has(id))lots.set(id,[]); lots.get(id).push({x,y,z,e,ry}); }
  if(place) {
    ajouter("eglise",0,-24,.48); ajouter("mairie",-5,20,.55,Math.PI); ajouter("marche_couvert",7,21,.55,Math.PI);
    ["cafe","boulangerie","fleuriste","librairie"].forEach((id,i)=>ajouter(id,i<2?-10:10,(i%2)*13-6,.65,i<2?Math.PI/2:-Math.PI/2));
    for(const x of [-5.7,5.7])for(const z of [-10,0,10]) { ajouter("arbre_rond",x,z,.7); ajouter("velo",x,z+2,.8); }
  } else if(plage) {
    for(let i=1;i<=3;i++)ajouter("falaise_"+i,-2-i*18.6,-50+i*6.6,1,.34);
    for(let i=0;i<6;i++) { ajouter(i%2?"parasol_bleu":"parasol_jaune",i<3?-8:8,(i%3)*6-6,.8); ajouter("transat",i<3?-9:9,(i%3)*6-4,.8); ajouter("serviette_corail",i<3?-6:6,(i%3)*6-5,.7); }
    ajouter("chateau_sable",-7,10,.65); ajouter("barque",10,-14,.8); ajouter("filet_volley",15,4,1); ajouter("crabe",-5,3,.4);
    boite(0,.35,24,70,.7,1.2,mat("#a5967b"));
    const flaque=mat("#9ac2c1",{metalness:.4,roughness:.16}); for(let i=0;i<5;i++){const o=objet(new THREE.CircleGeometry(1,24),flaque,(i%2?-1:1)*(5+i),-.025,i*5-12);o.rotation.x=-Math.PI/2;o.scale.set(1.7,.7,1);}
  } else {
    ajouter("phare",0,-19,1); ajouter("casino",0,23,.6,Math.PI); ajouter("marchand_glaces",6,10,.75,-Math.PI/2);
    const dalle=mat("#e8dfcb"), planche=mat("#b99c76"); const bandes=new THREE.InstancedMesh(garder(new THREE.BoxGeometry(1,.035,160)),planche,8); for(let i=0;i<8;i++){matrice.position.set(-5.4-i*.38,-.01,0);matrice.scale.set(.32,1,1);matrice.updateMatrix();bandes.setMatrixAt(i,matrice.matrix);}groupe.add(bandes);propres.add(bandes);
    boite(-9,.24,0,.22,.48,90,dalle);
    for(let i=0;i<4;i++){ajouter("brise_lames",-21,i*16-24,1,Math.PI/2,-.8);ajouter("optimist",-27-i*6,i*20-30,1, .6,-.85);} ajouter("bouee",-24,5,.8,0,-.8);
    ajouter("mouette",-10,-9,.65,0,5); ajouter("mouette",-12,9,.65,0,6);
  }
  if(!place) { ["cabine_bleue","cabine_jaune","cabine_rose","cabine_verte"].forEach((id,i)=>{for(let j=0;j<2;j++)ajouter(id,plage?(i*3-5):6,plage?18+j*4:i*5-9+j*22,.8,plage?Math.PI:-Math.PI/2);}); ["villa_chalet","villa_colombages","villa_tourelle"].forEach((id,i)=>ajouter(id,plage?i*10-10:16,plage?29:i*17-15,.65,plage?Math.PI:-Math.PI/2)); }
  if(!plage)for(const x of [-4.6,4.6])for(const z of [-11,0,11]) { ajouter("banc",x,z,.8,x<0?Math.PI/2:-Math.PI/2); ajouter("jardiniere",x,z+2,.65); ajouter("lampadaire",x,z-2,.65); }
  if(!plage)for(const z of [-15,15])ajouter("fanions",0,z,1.2);
  scene.add(groupe);
  await precharger([...lots.keys()],avance).catch(()=>{});
  for(const [id,positions] of lots) { try { const o=positions.length>1?await instancier(id,positions,{ombre:PORTE_OMBRE.test(id)}):await cloner(id); if(positions.length===1){const p=positions[0];o.position.set(p.x,p.y,p.z);o.scale.setScalar(p.e);o.rotation.y=p.ry;} o.traverse(n=>{if(n.isMesh){n.castShadow=PORTE_OMBRE.test(id);if(n.isInstancedMesh)propres.add(n);}}); groupe.add(o); if(id==="mouette")mobiles.push(o); }catch(e){console.warn("Décor ignoré :",id,e);} }
  const positions=mer?.geometry.attributes.position, normales=mer?.geometry.attributes.normal, base=positions?positions.array.slice():null;
  return { soleil, maj(t) { if(positions){for(let i=0;i<positions.count;i++){const a=base[i*3]*.23+t*.7,b=base[i*3+1]*.19+t;positions.setZ(i,Math.sin(a)*.07+Math.cos(b)*.04);const nx=-.0161*Math.cos(a),ny=.0076*Math.sin(b),n=Math.hypot(nx,ny,1);normales.setXYZ(i,nx/n,ny/n,1/n);}positions.needsUpdate=true;normales.needsUpdate=true;} for(let i=0;i<mobiles.length;i++){mobiles[i].position.x=Math.sin(t*.22+i)*2;mobiles[i].position.z=Math.cos(t*.17+i)*3;mobiles[i].rotation.y=Math.sin(t*.22+i)*.15;} }, retirer(){groupe.removeFromParent();soleil.shadow.dispose();for(const r of propres)r.dispose?.();} };
}
