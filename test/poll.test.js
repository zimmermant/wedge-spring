import test from 'node:test';
import assert from 'node:assert/strict';
import { pollAnswer } from '../src/view.js';
import { pollSender } from '../src/poll.js';
import { FRICTION_TRUTH } from '../src/physics.js';

// The Livelier poll (Todd, 2026-12-02): a multiple-choice poll on f_BA, answered by the simulation at the student's
// first Check. Livelier's guide: "a multiple-choice poll takes the number of the choice (the first is 0) ... Calling it
// again replaces the answer ... It counts only while the question is open." Choices: 0 = down A's face, 1 = up A's face.

const P = (fBA) => ({ fBA, fAB: 1, fAC: 1 });

test('pollAnswer: down A\'s face is choice 0, up is choice 1, no pick is null', () => {
  assert.equal(pollAnswer(P(1)), 0);
  assert.equal(pollAnswer(P(-1)), 1);
  assert.equal(pollAnswer(P(0)), null);
});

test('pollAnswer: the true direction of f_BA is choice 0, the first in the poll', () => {
  assert.equal(pollAnswer(P(FRICTION_TRUTH.fBA)), 0);
});

// A stand-in for what Livelier puts on a student's phone: state, answer and onState (which calls back at once).
function fakeLivelier(state = 'open') {
  const L = { state, sent: [], fns: [] };
  L.answer = (v) => L.sent.push(v);
  L.onState = (f) => { L.fns.push(f); f(L.state); };
  L.set = (s) => { L.state = s; L.fns.forEach(f => f(s)); };
  return L;
}

test('pollSender: sends the first answer once while the poll is open; a later answer is never sent', () => {
  const L = fakeLivelier('open'), offer = pollSender(L);
  offer(1);
  assert.deepEqual(L.sent, [1]);
  offer(0);
  assert.deepEqual(L.sent, [1], 'a second Check does not replace the first answer');
  L.set('revealed'); L.set('open');
  assert.deepEqual(L.sent, [1], 'no resend when the state changes');
});

test('pollSender: an answer given while the poll is locked waits, then goes once when it opens', () => {
  const L = fakeLivelier('locked'), offer = pollSender(L);
  offer(0);
  assert.deepEqual(L.sent, []);
  L.set('open');
  assert.deepEqual(L.sent, [0]);
  L.set('locked'); L.set('open');
  assert.deepEqual(L.sent, [0]);
});

test('pollSender: two answers while the poll is locked (Check, Try again, Check): the FIRST goes when it opens', () => {
  const L = fakeLivelier('locked'), offer = pollSender(L);
  offer(0); offer(1);
  L.set('open');
  assert.deepEqual(L.sent, [0]);
});

test('pollSender: null is no answer; the first real one is still sent', () => {
  const L = fakeLivelier('open'), offer = pollSender(L);
  offer(null);
  assert.deepEqual(L.sent, []);
  offer(1);
  assert.deepEqual(L.sent, [1]);
});

test('pollSender: without Livelier, or without its answer call, it does nothing and throws nothing', () => {
  assert.doesNotThrow(() => pollSender(undefined)(0));
  assert.doesNotThrow(() => pollSender({ parts: [] })(0));
});
