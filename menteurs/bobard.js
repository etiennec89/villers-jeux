/* Maître Bobard, le vieux dictionnaire qui présente le jeu : dessin SVG original, animé en CSS (menteurs.css).
   Sa moustache s'allonge à mesure que les joueurs se piègent. */
export function bobard() {
  const element = document.createElement("div"); element.className = "bobard"; element.setAttribute("aria-hidden", "true");
  element.innerHTML = `<svg viewBox="0 0 320 330" overflow="visible">
  <ellipse cx="160" cy="318" rx="104" ry="11" fill="#0005"/>
  <g class="jambes" stroke="#432a1c" stroke-width="13" stroke-linecap="round" fill="none"><path d="M126 268v36h-20"/><path d="M194 268v36h20"/></g>
  <g class="corps">
    <path d="M70 34q0-16 16-16h150q18 0 18 18v222q0 18-18 18H86q-16 0-16-16z" fill="#6b1420"/>
    <path d="M84 246h162v22H84q-9-3-9-11t9-11z" fill="#fff4d8"/><path d="M84 253h160M82 260h162" stroke="#d9bd85" stroke-width="2.5"/>
    <path d="M70 34q0-16 16-16h150q14 0 14 14v202q0 12-12 12H86q-16 0-16 14z" fill="#b3283a"/>
    <path d="M70 34q0-16 16-16h10v228H86q-16 0-16 14z" fill="#8f1c27"/>
    <rect x="108" y="32" width="130" height="200" rx="9" fill="none" stroke="#e8b93c" stroke-width="5"/>
    <path d="M108 54q22 0 22-22M238 54q-22 0-22-22M108 210q22 0 22 22M238 210q-22 0-22 22" fill="none" stroke="#e8b93c" stroke-width="4"/>
    <text x="173" y="222" text-anchor="middle" font-family="Georgia,serif" font-weight="700" font-size="22" fill="#ffd767" letter-spacing="3">A–Z</text>
    <path d="M226 246v44l10-9 10 9v-44z" fill="#1b6a97"/>
    <g class="yeux"><ellipse cx="144" cy="98" rx="24" ry="27" fill="#fff"/><ellipse cx="204" cy="98" rx="24" ry="27" fill="#fff"/><g class="pupilles" fill="#14304f"><circle cx="148" cy="102" r="11"/><circle cx="208" cy="102" r="11"/><circle cx="152" cy="98" r="3.6" fill="#fff"/><circle cx="212" cy="98" r="3.6" fill="#fff"/></g>
      <g class="paupieres" fill="#b3283a"><path d="M118 96a26 29 0 0 1 52 0z"/><path d="M178 96a26 29 0 0 1 52 0z"/></g>
      <circle cx="204" cy="98" r="29" fill="none" stroke="#e8b93c" stroke-width="5"/><path d="M232 106q14 30 4 62" fill="none" stroke="#e8b93c" stroke-width="3"/></g>
    <g class="sourcils" stroke="#432a1c" stroke-width="10" stroke-linecap="round" fill="none"><path class="s1" d="M120 62q22-14 44-2"/><path class="s2" d="M186 58q22-12 42 4"/></g>
    <path d="M164 118q-8 22 2 26 10 4 18-2 6-6-4-24" fill="#d8596a"/>
    <path class="bouche" d="M152 178q22 18 46-2-6 26-24 25-17-1-22-23z" fill="#4a0d16"/>
    <g class="moustache" fill="#432a1c"><path class="mg"/><path class="md"/></g>
  </g>
  <g class="bras" stroke="#432a1c" stroke-width="12" stroke-linecap="round" fill="none"><path d="M72 168q-30 6-34 40"/><g class="salut"><path d="M252 160q34-4 36-44"/><g stroke="#14304f" stroke-width="3" fill="#fffdf6"><circle cx="288" cy="104" r="17"/><path d="M280 92q-7-34 2-38 8-2 9 34M296 90q-2-32-14-42 -8-3-9 5"/><path d="M291 92q10-30 3-40-9-6-12 6"/></g></g><circle cx="38" cy="214" r="16" fill="#fffdf6" stroke="#14304f" stroke-width="3"/></g>
</svg>`;
  const mg = element.querySelector(".mg"), md = element.querySelector(".md");
  function regler({ moustache = 0, humeur = "malin" } = {}) {
    const l = 38 + Math.max(0, Math.min(1, moustache)) * 112, h = 8 + l * 0.16, x = 174, y = 158;
    const cote = (s) => `M${x} ${y - 6}q${s * l * 0.45} ${-h * 0.7} ${s * l * 0.8} ${h * 0.7}q${s * l * 0.22} ${h * 0.5} ${s * l * 0.26} ${-h * 1.5}q${s * l * 0.16} ${h * 2.7} ${-s * l * 0.34} ${h * 2.1}q${-s * l * 0.5} ${h * 0.5} ${-s * l * 0.72} ${-h * 1.1}z`;
    mg.setAttribute("d", cote(-1)); md.setAttribute("d", cote(1)); element.dataset.humeur = humeur;
  }
  regler(); return { element, regler };
}
