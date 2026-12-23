export default { id: "neiges", name: "Station des neiges", emoji: "⛄", music: "neige", sky: ["#8fb8e8", "#f2f7ff"], fog: "#e6eef8", fogFar: 560,
  ground: ["#f4f8ff", "#e3ecf7"], road: "#6c6c74", curb: ["#e63946", "#ffffff"], w: 12, elargi: 0.2, type: "closed",
  path: [[200, 0, 0], [100, 180, 0.05], [200, 0, -0.05, "ramp"], [100, 180, 0]], lenK: 1,
  bank: 1, fixed: "cone", hills: 20, obst: "tronc", creer: () => ({}) };
