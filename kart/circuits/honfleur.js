export default { id: "honfleur", name: "Port d'Honfleur", emoji: "⚓", music: "port", sky: ["#58b4f5", "#e2f3ff"], fog: "#cfe8f7", fogFar: 560,
  ground: ["#7cbf4a", "#6aa83e"], road: "#6c6c74", curb: ["#e63946", "#ffffff"], w: 12, elargi: 0.2, type: "closed",
  path: [[200, 0, 0], [100, 180, 0.05], [200, 0, -0.05, "ramp"], [100, 180, 0]], lenK: 1,
  bank: 1, fixed: "cone", hills: 20, obst: "tronc", creer: () => ({}) };
