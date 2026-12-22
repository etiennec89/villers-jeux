/* Ginette, la mouette qui tient le café de la digue : dessin original en SVG, animé par la feuille de style (probable.css).
   ginette() → { element, dire(texte, humeur) } ; humeurs : calme, rit, choc. */
import { el } from "../commun/partie.js";
const DESSIN = `<svg viewBox="0 0 220 250" aria-hidden="true">
<ellipse cx="104" cy="240" rx="62" ry="8" fill="#14304f" opacity=".28"/>
<g stroke="#e8842c" stroke-width="7" stroke-linecap="round" fill="none"><path d="M88 196v38m-15 3 15-6 14 6M120 196v38m-14 3 14-6 15 6"/></g>
<path d="M46 150q-32 26-40 58 30-2 58-24z" fill="#5d6f82"/><path d="M8 206q10-28 26-42l8 16q-14 16-34 26z" fill="#243447"/>
<path d="M104 78c40 0 62 36 60 74-2 36-26 56-60 56s-60-20-62-56c-2-38 22-74 62-74z" fill="#fffdf6"/>
<path d="M66 134h78l10 40c-6 22-26 34-50 34s-46-12-50-34z" fill="#cf2f3b"/><path d="M80 134v70m24-70v74m24-74v70" stroke="#fffdf6" stroke-width="9"/><path d="M60 134h88" stroke="#8f1c27" stroke-width="7" stroke-linecap="round"/>
<path class="aile-g" d="M50 112c-20 16-26 44-14 68 14-6 28-24 32-52z" fill="#8fa3b5"/>
<g class="plateau"><path d="M150 112c22 2 36-8 42-26l-20-2c-6 6-18 8-30 6z" fill="#8fa3b5"/><path d="M156 82h56" stroke="#c8d3dc" stroke-width="7" stroke-linecap="round"/><path d="M168 56h26v12q0 10-13 10t-13-10z" fill="#fffdf6" stroke="#14304f" stroke-width="3"/><path d="M194 60q9 0 8 6t-9 5" fill="none" stroke="#14304f" stroke-width="3"/><path class="fumee" d="M176 48q-5-6 0-12t0-12m11 24q-5-6 0-12t0-12" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".8"/></g>
<g class="tete-g"><path d="M104 14c30 0 46 20 46 44s-18 42-46 42-46-18-46-42 16-44 46-44z" fill="#fffdf6"/><path d="M92 16q4-14 16-12-6 6-2 11 6-10 16-5-8 3-8 9z" fill="#fffdf6"/>
<g class="yeux"><circle cx="90" cy="48" r="11" fill="#fff" stroke="#14304f" stroke-width="3"/><circle cx="128" cy="48" r="11" fill="#fff" stroke="#14304f" stroke-width="3"/><circle cx="93" cy="49" r="5" fill="#14304f"/><circle cx="126" cy="49" r="5" fill="#14304f"/></g>
<g class="paupieres" fill="none" stroke="#14304f" stroke-width="4" stroke-linecap="round"><path d="M80 50q10-10 20 0M118 50q10-10 20 0"/></g>
<path class="bec-bas" d="M92 72q18 20 36 0z" fill="#b9551a"/><path d="M84 66q26-16 52 0-10 16-26 16t-26-16z" fill="#f5a623"/><circle cx="110" cy="77" r="3" fill="#cf2f3b"/></g>
<path d="M104 106 78 94v26zM104 106l26-12v26z" fill="#14304f"/><circle cx="104" cy="107" r="7" fill="#ffc933"/></svg>`;
export function ginette() {
  const oiseau = el("div", { class: "ginette" }), bulle = el("div", { class: "bulle" }); oiseau.innerHTML = DESSIN; // dessin fixe : aucun texte de joueur ne passe ici
  let t = null;
  return { element: el("aside", { class: "comptoir" }, bulle, oiseau), oiseau,
    dire(texte, humeur = "calme") { bulle.textContent = texte; bulle.classList.remove("v-saute"); void bulle.offsetWidth; bulle.classList.add("v-saute"); oiseau.className = "ginette parle " + humeur; clearTimeout(t); t = setTimeout(() => oiseau.classList.remove("parle"), 1500); } };
}
