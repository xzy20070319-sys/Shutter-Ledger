import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { audit } from './model.mjs';

const shot = JSON.parse(readFileSync(new URL('./fixtures/shot.json',import.meta.url)));
const run = changes => audit({...shot,...changes});
const row = (frame,weight) => ({frame,weight});

test('A/B: central samples and file count pass; shutter support fails', () => {
  assert.equal(run({taps:[[0,1]]}).covered,true);
  const job = audit(shot);
  assert.equal(job.sourceCount,shot.inventory.length);
  assert.equal(job.covered,false);
  assert.deepEqual(job.missing.map(x => [x.frame,x.affected]),[[1000,[0]],[1003,[1]]]);
  assert.deepEqual(job.missing[0].alternatives,[{view:'R',revision:'v7'}]);
  assert.deepEqual(job.missing[1].alternatives,[{view:'L',revision:'v6'}]);
});

test('hand-derived exact weights for both retimed outputs', () => {
  const [first,second] = audit(shot).timeline;
  assert.deepEqual(first.samples,[row(1000,'120/1001'),row(1001,'761/1001'),row(1002,'120/1001')]);
  assert.deepEqual(second.samples,[row(1001,'281/2002'),row(1002,'761/1001'),row(1003,'199/2002')]);
});

test('only both correct replacements clear coverage; other shots cannot help', () => {
  const [left,right] = audit(shot).missing.map(({shot,view,revision,frame}) =>
    ({shot,view,revision,frame}));
  for (const replacement of [left,right]) {
    assert.equal(run({inventory:[...shot.inventory,replacement]}).missing.length,1);
  }
  assert.equal(run({inventory:[...shot.inventory,left,{...right,shot:'other'}]}).covered,false);
  assert.equal(run({inventory:[...shot.inventory,left,right]}).covered,true);
});

test('a hold needs one integral sample even with repeated exposures', () => {
  const result = run({speed:[0,1],inventory:[],outputs:3});
  assert.equal(result.sourceCount,1);
  assert.deepEqual(result.timeline[0].samples,[row(1001,'1/1')]);
  assert.deepEqual(result.missing[0].affected,[0,1,2]);
});

test('reverse includes signed shutter offset and floors below zero', () => {
  const result = run({speed:[-1,1],anchor:0,sourceFPS:[25,1],taps:[[1,4]]});
  assert.deepEqual(result.timeline[0].samples,[row(-1,'1/4'),row(0,'3/4')]);
  assert.deepEqual(result.timeline[1].samples,[row(-2,'1/4'),row(-1,'3/4')]);
});

test('an approximate 24 fps centre would miss an obligatory neighbour', () => {
  const plan = {anchor:0,outputs:26,taps:[[0,1]]};
  assert.deepEqual(run(plan).timeline[25].samples,[row(23,'24/1001'),row(24,'977/1001')]);
  assert.deepEqual(run({...plan,sourceFPS:[24,1]}).timeline[25].samples,[row(24,'1/1')]);
});

test('tiny nonzero weight is not rounded away on a large frame number', () => {
  const r = run({anchor:1000000000,taps:[[1,1000000000]],sourceFPS:[25,1]});
  assert.equal(r.timeline[0].samples[1].weight,'1/1000000000');
});

test('independent small-integer oracle: positive support, sorted, unit mass, correct moment', () => {
  for (const speed of [-3,-1,0,1,4]) {
    for (const taps of [[[-1,4],[1,4]],[[0,1]],[[1,2],[1,2],[2,3]]]) {
      const job = run({speed:[speed,2],taps,outputs:40,anchor:-5});
      for (const {output,samples} of job.timeline) {
        let total = 0, moment = 0, prev = -Infinity;
        for (const {frame,weight} of samples) {
          const [n,d] = weight.split('/').map(Number);
          assert.ok(n > 0 && d > 0 && frame > prev);
          prev = frame;
          total += n/d;
          moment += frame*n/d;
        }
        const phase = taps.reduce((s,[p,q]) => s+p/q,0)/taps.length;
        const expected = -5 + (output+phase) * speed/2 * (24000/1001) / 25;
        assert.ok(Math.abs(total-1) < 1e-12);
        assert.ok(Math.abs(moment-expected) < 1e-11);
      }
    }
  }
});

test('invalid rates, unsafe arithmetic, ambiguous manifests and unbounded plans are refused', () => {
  for (const invalid of [
    {taps:[]},{taps:[[1,0]]},{sourceFPS:[0,1]},{speed:[1,-1]},{outputs:10001},
    {speed:[1.1,1]},{view:'L:bad'},{inventory:[...shot.inventory,shot.inventory[0]]},
    {inventory:null},{anchor:Number.MAX_SAFE_INTEGER},{outputFPS:[25,0]}
  ]) assert.throws(() => run(invalid),TypeError);
});

test('JSON command emits one result; HOLD, invalid input and usage are distinguishable', () => {
  const cli = fileURLToPath(new URL('./inspect.mjs',import.meta.url));
  function call(...args) {
    return spawnSync(process.execPath,[cli,...args],{encoding:'utf8',windowsHide:true});
  }
  const hold = call('--json');
  assert.equal(hold.status,2);
  assert.deepEqual(JSON.parse(hold.stdout),audit(shot));
  const malformed = call(fileURLToPath(new URL('./evidence/pin.json',import.meta.url)));
  assert.equal(malformed.status,1);
  assert.equal(malformed.stdout,'');
  assert.match(call('--not-an-option').stderr,/Usage/);
});
