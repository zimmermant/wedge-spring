// The physics of Todd's wedge-and-spring problem (Hibbeler-style). Wedge A sits on floor C with its vertical left face
// against a spring; its top face is a 5-12-13 slope falling to the right. Block B rests on that face; a push P at B's
// top-right corner points left and 30 degrees below the horizontal. Fixed values: nothing is an input.
// At impending slip B slides UP A's face (up and left relative to A), so f_BA points down the face at its limit
// mu' N_BA. A slides left into the spring as it compresses (the textbook's assumption), so floor friction f_AC is at
// its limit mu N_AC and points +x. Coordinates: x to the right, y up. Names: the first subscript is the body acted on.
export const W = 490;                // weight of each block, lb
export const K_SPRING = 800;         // lb/ft
export const MU_AB = 0.5;            // between A and B (mu')
export const MU_FLOOR = 0.2;         // between A and floor C
export const P_DEG = 30;             // P's angle below the horizontal
export const RAD = Math.PI / 180;

// A's top face: "down the face" (right and down) and its outward normal (up and right).
export const FACE = Object.freeze({ down: Object.freeze({ x: 12 / 13, y: -5 / 13 }), n: Object.freeze({ x: 5 / 13, y: 12 / 13 }) });

// The way each friction points. fBA, fAB: +1 = down A's face. fAC: +1 = +x.
export const FRICTION_TRUTH = Object.freeze({ fBA: 1, fAB: -1, fAC: 1 });

// B:  x: N n.x + f down.x - P cos30 = 0;  y: N n.y + f down.y - P sin30 - W = 0, with f = mu' N.
// A and B together:  N_AC = 2W + P sin30;  F_s = P cos30 - f_AC;  x = F_s / k.
export function solve() {
  const c = Math.cos(P_DEG * RAD), s = Math.sin(P_DEG * RAD), d = FACE.down, n = FACE.n;
  const nPerP = c / (n.x + MU_AB * d.x);                  // N_BA per unit P, from B's x equation
  const P = W / (nPerP * (n.y + MU_AB * d.y) - s);       // B's y equation
  const NBA = nPerP * P, fBA = MU_AB * NBA;
  const NAC = 2 * W + P * s, fAC = MU_FLOOR * NAC;
  const Fs = P * c - fAC;
  return { P, NBA, fBA, NAB: NBA, fAB: fBA, NAC, fAC, Fs, x: Fs / K_SPRING };
}
