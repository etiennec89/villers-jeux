// Points de vue de contrôle : 10 lieux à hauteur d'homme, 4 heures, vues du ciel.
import { bord, sDe, VACHES } from "../plan.js"; import { sol } from "../terrain.js";
const oeil = (x, z, h = 1.7) => [x, sol(x, z) + h, z], b = (x, d, h = 1.7) => { const p = bord(sDe(x), d); return oeil(p.x, p.z, h); };
// nom : [position, regard, heure, météo]
export const VUES = {
  eglise: [oeil(-49, 13), [-8, 13.5, 0], 16], chevet: [oeil(35, 25), [6, 12, -4], 10], parvis: [oeil(-47, -3, 3.4), [-12, 8, 1], 14.5], garage: [oeil(50, 1), [59, 8, 13], 11], pre: [oeil(VACHES[0].x + 5, VACHES[0].z + 4), [VACHES[0].x, 0.9 + sol(VACHES[0].x, VACHES[0].z), VACHES[0].z], 15], passants: [oeil(-37, 14), [-56, 9, 30], 11], commerces: [oeil(-40, 9), [-64, 9.5, -8], 9.5], mairie: [oeil(36, -20), [56, 13, -37], 17], foch: [oeil(-22, -71), [20, 9, -118], 11], feine: [oeil(100, -104), [160, 7, -175], 14], mermoz: [oeil(33, -101), [54, 8, -128], 12],
  casino: [b(174, -78), [166, 8, -196], 15], digue: [b(96, -7), [196, 5, -236], 18], plage: [b(70, 24), [150, 5, -215], 13], digue_ouest: [b(20, -6), [-120, 6, -112], 19.2], falaises: [b(-215, 26), [-262, 8, -52], 18.5], belvedere: [oeil(-258, -30, 2), [0, 0, -170], 12], paleo: [oeil(346, -176), [380, 7, -196], 11], gare: [oeil(330, 117), [343, 9, 146], 9], marais: [oeil(322, -128), [292, 3, -146], 8], republique: [oeil(214, -207), [262, 8, -228], 16],
  coucher: [b(60, -4), [-160, 8, -330], 20.6], nuit_place: [oeil(-46, 15), [-12, 12, 0], 23], nuit_digue: [b(110, -8), [196, 5, -230], 22.5], matin: [b(200, 20), [120, 5, -200], 6.8], brume: [oeil(-49, -14), [-10, 13, 0], 9, "brume"],
  ciel_ville: [[-150, 90, 120], [60, 0, -120], 14], ciel_plage: [[260, 80, -380], [80, 0, -120], 17], ciel_est: [[430, 80, 60], [200, 0, -160], 11] };
