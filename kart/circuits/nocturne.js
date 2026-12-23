export default { id: "nocturne", name: "Villers by night", emoji: "🌃", music: "ville", sky: ["#070b24", "#2a1f5c"], fog: "#1a1840", fogFar: 560, night: true,
  ground: ["#2b2d3a", "#24252f"], road: "#6c6c74", curb: ["#e63946", "#ffffff"], w: 12, elargi: 0.2, type: "closed",
  path: [[200, 0, 0], [100, 180, 0.05], [200, 0, -0.05, "ramp"], [100, 180, 0]], lenK: 1,
  bank: 1, fixed: "cone", hills: 20, obst: "tronc", creer: () => ({}) };
