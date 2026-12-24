/* La régate de Villers — téléphone : le stick du kit (la barre) et deux boutons, « Turbo » et « Seau ». */
import { creerManette } from "../commun/manette-kit.js";
creerManette({ jeu: "regate", titre: "La régate de Villers", orientation: "paysage", vues: { stick: "stick" } });
