export default { id: "bocage", name: "Le Bocage", emoji: "🍎", music: "haras", sky: ["#6ec3ff", "#eaf7ff"], fog: "#d6ecf7", fogFar: 560,
  ground: ["#5fae3e", "#4f9a34"], road: "#6c6c74", curb: ["#e63946", "#ffffff"], w: 12, elargi: 0.2, type: "closed",
  path: [[200, 0, 0], [100, 180, 0.05], [200, 0, -0.05, "ramp"], [100, 180, 0]], lenK: 1,
  bank: 1, fixed: "cone", hills: 20, obst: "tronc", creer: () => ({}) };
