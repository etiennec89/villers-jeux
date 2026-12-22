/* Dessins originaux du quiz (SVG écrits à la main). Une fonction rend un élément prêt à poser. */
const svg = (vue, corps, classe) => { const d = document.createElement("div"); d.className = "dessin " + (classe || ""); d.setAttribute("aria-hidden", "true"); d.innerHTML = `<svg viewBox="${vue}">${corps}</svg>`; return d; };
const T = 'stroke="#14304f" stroke-width="4" stroke-linejoin="round" stroke-linecap="round"';

/* Firmin, le goéland de la digue, qui présente (et qui a toujours un avis) */
export const firmin = () => svg("0 0 140 176", `
  <g ${T}>
    <g class="pattes" fill="none" stroke="#e07b1a" stroke-width="7"><path d="M58 142v24m-10 2h20M84 142v24m-10 2h20"/></g>
    <path d="M22 118 4 134l24 0z" fill="#8fa3b5"/>
    <path d="M70 50c34 0 48 30 46 58-2 26-22 40-48 40s-48-14-48-38c0-34 18-60 50-60z" fill="#fff"/>
    <path class="aile" d="M34 84c-14 14-20 34-14 50 18 4 40-4 48-22 4-10 2-20-4-28-8-6-22-6-30 0z" fill="#a9bccb"/>
    <path d="M20 134c8 2 18 0 26-4M22 122c10 1 20-2 28-8" fill="none"/>
    <path d="M48 74c14 10 44 10 58-2l-2 12c-14 10-40 10-54 2z" fill="#cf2f3b"/>
    <path d="M58 84l-8 26 12-5 6 10 6-28z" fill="#cf2f3b"/>
    <g class="tete">
      <path d="M78 14c22 0 34 16 34 34s-14 32-34 32-34-14-34-32 14-34 34-34z" fill="#fff"/>
      <path class="bec-b" d="M104 56c12 0 22 4 30 10-10 8-24 8-34 2z" fill="#e0901a"/>
      <path d="M102 44c16-2 32 6 36 20-12 0-26-2-38-4z" fill="#ffc933"/>
      <circle cx="130" cy="58" r="3" fill="#cf2f3b" stroke="none"/>
      <circle cx="90" cy="42" r="9" fill="#ffe9a0"/><circle class="oeil" cx="92" cy="42" r="4.5" fill="#14304f" stroke="none"/>
      <path d="M78 30c8-6 18-6 24 0" fill="none"/>
      <path d="M44 24C50 6 66-2 84 2c14 3 22 12 24 22-20-4-44-4-64 0z" fill="#fff"/>
      <path d="M42 26c22-6 48-6 68 0l0 8c-22-6-46-6-68 0z" fill="#14304f"/>
      <path d="M70 12h16M78 6v14m-8-4c2 6 14 6 16 0" fill="none" stroke="#b98900" stroke-width="3.5"/>
    </g>
  </g>`, "firmin");

/* le crabe clandestin */
export const crabe = () => svg("0 0 200 130", `
  <g ${T} fill="#e2483d">
    <g class="pattes" fill="none" stroke="#b5302a" stroke-width="8"><path d="M52 92 26 104l-8 18M60 104l-20 14-2 10M148 92l26 12 8 18M140 104l20 14 2 10"/></g>
    <g class="pince g"><path d="M54 66C36 62 28 50 28 38" fill="none" stroke-width="11" stroke="#b5302a"/><path d="M30 42C8 38 2 14 18 2c0 12 6 16 10 18 0-8 4-14 12-16 10 14 6 34-10 38z"/></g>
    <g class="pince d"><path d="M146 66c18-4 26-16 26-28" fill="none" stroke-width="11" stroke="#b5302a"/><path d="M170 42c22-4 28-28 12-40 0 12-6 16-10 18 0-8-4-14-12-16-10 14-6 34 10 38z"/></g>
    <path d="M82 58V40M118 58V40" fill="none" stroke-width="6"/>
    <path d="M100 52c36 0 56 18 56 38 0 22-24 34-56 34S44 112 44 90c0-20 20-38 56-38z"/>
    <circle cx="82" cy="34" r="12" fill="#fff"/><circle cx="118" cy="34" r="12" fill="#fff"/><circle cx="85" cy="35" r="5" fill="#14304f" stroke="none"/><circle cx="115" cy="35" r="5" fill="#14304f" stroke="none"/>
    <path d="M78 92c10 14 34 14 44 0" fill="none"/><path d="M60 78c4-8 10-12 18-14" fill="none" stroke="#ff9d8c" stroke-width="5"/>
  </g>`, "crabe");

/* la corne de brume, montée sur sa caisse */
export const corne = () => svg("0 0 320 210", `
  <g ${T} stroke-width="5">
    <path d="M60 138h110v64H60z" fill="#8a5a3c"/><path d="M60 160h110M60 182h110" fill="none" stroke="#5e3b26"/>
    <path d="M100 138v-26h30v26z" fill="#c9a35e"/>
    <path d="M28 88c0-10 8-18 18-18h70l130-52v148L116 114H46c-10 0-18-8-18-18z" fill="#e2b13c"/>
    <path d="M116 70v44M150 57v70" fill="none" stroke="#a87a12"/>
    <ellipse cx="248" cy="92" rx="26" ry="74" fill="#f5cf6a"/><ellipse cx="250" cy="92" rx="15" ry="54" fill="#5b3a10"/>
    <path d="M50 82h52" stroke="#fff3c4" stroke-width="7"/><path d="M28 92H8" stroke-width="12" stroke="#a87a12"/>
  </g>`, "corne");

export const phare = () => svg("0 0 160 400", `
  <g ${T}>
    <path d="M20 392c10-26 34-34 60-34s50 8 60 34z" fill="#7d6b58"/>
    <path d="M52 120h56l16 240H36z" fill="#fffdf6"/>
    <path d="M49 160h62l3 46H46zM43 252h74l3 48H40z" fill="#cf2f3b" />
    <path d="M70 360v-34a10 10 0 0 1 20 0v34z" fill="#14304f"/><rect x="72" y="214" width="16" height="22" rx="8" fill="#14304f"/>
    <path d="M42 120h76v-12H42z" fill="#14304f"/><rect class="lampe" x="56" y="66" width="48" height="42" fill="#ffe27a"/>
    <path d="M72 66v42M88 66v42" fill="none"/><path d="M48 66h64L80 34z" fill="#cf2f3b"/><path d="M80 34V18" fill="none"/>
  </g>`, "phare");

export const locomotive = () => svg("0 0 260 200", `
  <g ${T} stroke-width="5">
    <path d="M196 60V20h30v40z" fill="#14304f"/><path d="M188 20h46" stroke-width="9"/>
    <path d="M20 18h92v20H20z" fill="#cf2f3b"/><path d="M30 38h72v110H30z" fill="#fffdf6"/><rect x="44" y="50" width="44" height="40" rx="5" fill="#a9dcee"/>
    <path d="M102 60h118c18 0 30 18 30 44s-12 44-30 44H102z" fill="#1b6a97"/><path d="M130 60v88M176 60v88" stroke="#ffc933" stroke-width="7"/>
    <path d="M148 60c0-20 24-20 24 0z" fill="#ffc933"/><path d="M14 148h238v14H14z" fill="#14304f"/>
    <g class="roue"><circle cx="66" cy="168" r="24" fill="#ffc933"/><path d="M66 146v44M44 168h44"/></g><g class="roue r2"><circle cx="138" cy="172" r="19" fill="#ffc933"/><path d="M138 155v34M121 172h34"/></g><g class="roue r3"><circle cx="196" cy="172" r="19" fill="#ffc933"/><path d="M196 155v34M179 172h34"/></g>
    <circle cx="246" cy="86" r="10" fill="#ffe27a"/>
  </g>`, "loco");

export const cloche = () => svg("0 0 120 130", `<g ${T} stroke-width="5"><path d="M20 10h80" stroke="#6b4630" stroke-width="12"/><g class="battant"><path d="M60 12v14" stroke-width="8"/><path d="M60 24c22 0 28 20 30 44 1 14 8 20 14 26H16c6-6 13-12 14-26 2-24 8-44 30-44z" fill="#e2b13c"/><circle cx="60" cy="104" r="10" fill="#a87a12"/><path d="M42 50c2-8 6-12 12-14" stroke="#fff3c4" fill="none"/></g></g>`, "cloche");

export const cabine = () => svg("0 0 200 230", `<g ${T} stroke-width="5"><path d="M24 84h152v136H24z" fill="#fffdf6"/><path d="M24 84h22v136H24zM68 84h21v136H68zM111 84h21v136h-21zM154 84h22v136h-22z" fill="#cf2f3b"/><path d="M100 8 192 78v16H8V78z" fill="#1b6a97"/><path d="M62 112h76v108H62z" fill="#ffc933"/><path d="M62 112h76M100 112v108" fill="none"/><path d="M88 60c0-8 5-12 12-12s12 5 12 12c0 7-12 7-12 14" fill="none" stroke="#fffdf6" stroke-width="7"/><circle cx="100" cy="85" r="3" fill="#fffdf6" stroke="none"/><circle cx="128" cy="166" r="5" fill="#14304f" stroke="none"/></g>`, "cabine-d");
export const bouee = () => svg("0 0 220 200", `<g ${T} stroke-width="5"><path d="M4 150c18-14 36-14 53 0s36 14 53 0 36-14 53 0 36 14 53 0v46H4z" fill="#59b3c6"/><g class="flotte"><circle cx="110" cy="86" r="76" fill="#fffdf6"/><path d="M56 32a76 76 0 0 1 108 0l-30 30a34 34 0 0 0-48 0zM56 140a76 76 0 0 0 108 0l-30-30a34 34 0 0 1-48 0z" fill="#cf2f3b"/><circle cx="110" cy="86" r="34" fill="#a9dcee"/></g><path d="M4 168c18-14 36-14 53 0s36 14 53 0 36-14 53 0 36 14 53 0v30H4z" fill="#1b6a97"/></g>`, "bouee");
export const escalier = () => svg("0 0 240 200", `<g ${T} stroke-width="5"><path d="M20 192v-30h40v-30h40v-30h40V72h40V42h44v150z" fill="#e9cd97"/><path d="M200 42V6" stroke-width="6"/><path d="M202 6l34 12-34 12z" fill="#cf2f3b"/><path d="M4 164c15-12 30-12 45 0s30 12 45 0 30-12 45 0 30 12 45 0 30-12 52 0v32H4z" fill="#59b3c6" fill-opacity=".9"/></g>`, "escalier-d");
