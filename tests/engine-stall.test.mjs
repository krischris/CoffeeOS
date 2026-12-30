import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createReady} from './engine-stall.mjs';

const loading = 'Loading the database worker and Wasm';
const stalledWorker = {engine: {workers: 1, loaded: false}, phase: loading};
/** One start that times out in `first`, then a healthy page after a reload. */
function start(first, {firefox = true, message = 'Startup timed out: {"html":"original"}', recovers = true} = {}) {
  const calls = {reloads: 0, logs: [], stalls: []};
  const failing = () => !calls.reloads || !recovers;
  const browser = {
    ready: async () => { if (failing()) throw new Error(message); },
    sync: async () => failing() ? first : {engine: {workers: 1, loaded: true}, phase: 'Database ready'},
    api: async path => { assert.equal(path, '/refresh'); calls.reloads++; },
  };
  return {calls, run: createReady({browser, firefox, build: () => 'candidate', stalls: calls.stalls, log: line => calls.logs.push(line)})};
}

test('a worker that never loads in Firefox is reloaded once, logged first and counted', async () => {
  for (const first of [stalledWorker, {...stalledWorker, phase: null}]) {
    const {calls, run} = start(first);
    await run();
    assert.equal(calls.reloads, 1);
    assert.deepEqual(calls.stalls, ['candidate']);
    assert.match(calls.logs[0], /UNSTABLE START of the candidate build.*original.*"workers":1/);
  }
});

test('every other timeout fails without a reload, even if a reload would help', async () => {
  const loaded = {workers: 1, loaded: true};
  for (const [label, first, options] of [
    ['schema check', {engine: loaded, phase: 'Checking database compatibility'}],
    ['photo migration', {engine: loaded, phase: 'Converting saved photos to WebP (1/2)'}],
    ['WAL recovery', {engine: {workers: 2, loaded: true}, phase: 'Finishing an interrupted storage upgrade'}],
    // Recovery starts further engines, which show the same loading phase.
    ['engine started by WAL recovery', {engine: {workers: 2, loaded: true}, phase: loading}],
    ['second worker', {engine: {workers: 2, loaded: false}, phase: loading}],
    ['release without phases, engine loaded', {engine: loaded, phase: null}],
    ['before any worker', {engine: {workers: 0, loaded: false}, phase: 'Reading the saved backend and snapshot'}],
    ['no trace', {engine: null, phase: loading}],
    ['Safari', stalledWorker, {firefox: false}],
    ['application error', stalledWorker, {message: 'The database worker could not load.'}],
  ]) {
    const {calls, run} = start(first, options);
    await assert.rejects(run(), label);
    assert.deepEqual([calls.reloads, calls.stalls.length], [0, 0], label);
  }
});

test('a stall that survives the reload fails', async () => {
  const {calls, run} = start(stalledWorker, {recovers: false});
  await assert.rejects(run(), /Startup timed out/);
  assert.equal(calls.reloads, 1);
});
