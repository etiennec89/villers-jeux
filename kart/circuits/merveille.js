export default { id: "merveille", name: "Mont-Saint-Michel", emoji: "⛪", music: "mont", sky: ["#8fb9d8", "#f5ecdc"], fog: "#e3dccd", fogFar: 560,
  ground: ["#c9b98f", "#b8a77c"], road: "#6c6c74", curb: ["#e63946", "#ffffff"], w: 12, elargi: 0.2, type: "closed",
  path: [[200, 0, 0], [100, 180, 0.05], [200, 0, -0.05, "ramp"], [100, 180, 0]], lenK: 1,
  bank: 1, fixed: "cone", hills: 20, obst: "tronc", creer: () => ({}) };
