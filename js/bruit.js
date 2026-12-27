// Bruit aléatoire « lisse » : la base du relief et du placement des arbres.
// Tout est calculé avec des entiers : chaque joueur obtient exactement la même carte.
const Bruit = (() => {
  const hash = (x, z, g) => {
    let h = Math.imul(x, 374761393) ^ Math.imul(z, 668265263) ^ Math.imul(g + 11, 1274126177);
    h = Math.imul(h ^ (h >>> 13), 1103515245);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  };
  const doux = t => t * t * t * (t * (t * 6 - 15) + 10);
  function valeur(x, z, g = 0) { // de -1 à 1
    const X = Math.floor(x), Z = Math.floor(z), u = doux(x - X), v = doux(z - Z);
    const a = hash(X, Z, g), b = hash(X + 1, Z, g), c = hash(X, Z + 1, g), d = hash(X + 1, Z + 1, g);
    return (a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v) * 2 - 1;
  }
  function fbm(x, z, octaves, g = 0) { // somme de bruits de plus en plus fins
    let s = 0, a = 0.5;
    for (let i = 0; i < octaves; i++) { s += a * valeur(x, z, g + i); x = x * 2.03 + 17.1; z = z * 2.03 - 9.7; a *= 0.5; }
    return s;
  }
  function alea(g) { // suite de nombres aléatoires reproductible
    return () => {
      g = (g + 0x6d2b79f5) | 0;
      let t = Math.imul(g ^ (g >>> 15), 1 | g);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  return { valeur, fbm, alea };
})();

const borner = (v, a, b) => Math.max(a, Math.min(b, v));
const melange = (a, b, t) => a + (b - a) * t;
const lisse = (a, b, x) => { const t = borner((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const angleCourt = a => Math.atan2(Math.sin(a), Math.cos(a));
