import test from 'node:test';
import assert from 'node:assert/strict';
import { solve, FRICTION_TRUTH, FACE, W, K_SPRING, MU_AB, MU_FLOOR, P_DEG, RAD } from '../src/physics.js';

const near = (a, b, msg, tol = 1e-6) => assert.ok(Math.abs(a - b) < tol, `${msg}: ${a} vs ${b}`);

test('the given values', () => {
  assert.deepEqual([W, K_SPRING, MU_AB, MU_FLOOR, P_DEG], [490, 800, 0.5, 0.2, 30]);
  near(RAD, Math.PI / 180, 'RAD');
});

test('solve matches the textbook solution', () => {
  const r = solve();
  near(r.P, 1976.3560814900, 'P');
  near(r.NBA, 2022.7699504932, 'N_BA'); near(r.NAB, r.NBA, 'N_AB');
  near(r.fBA, 1011.3849752466, 'f_BA'); near(r.fAB, r.fBA, 'f_AB');
  near(r.NAC, 1968.1780407450, 'N_AC');
  near(r.fAC, 393.6356081490, 'f_AC');
  near(r.Fs, 1317.9389653452, 'F_s');
  near(r.x, 1.6474237067, 'x');
});

test('A alone balances (its forces from B, the floor and the spring)', () => {
  const r = solve(), d = FACE.down, n = FACE.n;
  // on A: N_AB along -n, f_AB up the face (-down), floor N_AC up, f_AC +x, spring F_s +x, weight down
  const fx = -r.NAB * n.x - r.fAB * d.x + r.fAC + r.Fs;
  const fy = -r.NAB * n.y - r.fAB * d.y + r.NAC - W;
  assert.ok(Math.abs(fx) < 1e-9 && Math.abs(fy) < 1e-9, `${fx}, ${fy}`);
});

test('B balances with friction at its limit', () => {
  const r = solve(), d = FACE.down, n = FACE.n, c = Math.cos(P_DEG * RAD), s = Math.sin(P_DEG * RAD);
  near(r.fBA, MU_AB * r.NBA, 'f_BA = mu N_BA', 1e-9);
  near(r.NBA * n.x + r.fBA * d.x - r.P * c, 0, 'B x', 1e-9);
  near(r.NBA * n.y + r.fBA * d.y - r.P * s - W, 0, 'B y', 1e-9);
  near(r.fAC, MU_FLOOR * r.NAC, 'f_AC = mu N_AC', 1e-9);
});

test('truth signs: f_BA down the face, f_AB up it, f_AC to +x', () => {
  assert.deepEqual({ ...FRICTION_TRUTH }, { fBA: 1, fAB: -1, fAC: 1 });
  assert.ok(Object.isFrozen(FRICTION_TRUTH));
});

test('face units: unit length, normal to each other, the 5-12-13 face falling to the right', () => {
  const d = FACE.down, n = FACE.n;
  near(Math.hypot(d.x, d.y), 1, '|down|', 1e-12); near(Math.hypot(n.x, n.y), 1, '|n|', 1e-12);
  near(d.x * n.x + d.y * n.y, 0, 'dot', 1e-12);
  assert.deepEqual([d.x, d.y, n.x, n.y], [12 / 13, -5 / 13, 5 / 13, 12 / 13]);
});
