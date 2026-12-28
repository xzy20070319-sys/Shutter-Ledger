// Source dependency audit for a declared linear temporal resampler. No file I/O.
function requireValue(ok, what) {
  if (!ok) throw new TypeError(what);
}

function integer(x, key) {
  requireValue(Number.isSafeInteger(x), key + ' must be a safe integer');
  return BigInt(x);
}

function pair(value, key, positive = false) {
  requireValue(Array.isArray(value) && value.length === 2, key + ' needs [n,d]');
  const n = integer(value[0],key), d = integer(value[1],key);
  requireValue(d > 0n && (!positive || n > 0n), 'invalid ' + key);
  return [n,d];
}

function reduced(a,b) {
  let x = a;
  let y = b;
  while (y) [x,y] = [y,x % y];
  return [a/x,b/x];
}

function weights(index, anchor, stepN, stepD, taps) {
  const sums = new Map();
  const count = BigInt(taps.length);
  function contribute(f, n, d) {
    if (n === 0n) return;
    requireValue(Number.isSafeInteger(Number(f)), 'source frame outside safe range');
    const [a,b] = sums.get(f) ?? [0n,1n];
    sums.set(f, reduced(a*d + n*b,b*d));
  }
  for (const [p,q] of taps) {
    const d = stepD*q;
    const n = anchor*d + (BigInt(index)*q+p)*stepN;
    // BigInt division truncates toward zero; the left neighbour needs floor.
    const r = ((n % d)+d) % d;
    const left = (n-r)/d;
    contribute(left,d-r,d*count);
    contribute(left+1n,r,d*count);
  }
  return [...sums.entries()].map(([frame,[n,d]]) => ({
    frame:Number(frame), weight:n + '/' + d
  })).sort((a,b) => a.frame-b.frame);
}

function identity(row) {
  for (const key of ['shot','revision','view']) {
    requireValue(typeof row?.[key] === 'string' && /^[a-zA-Z0-9_.-]{1,64}$/.test(row[key]),
      'invalid ' + key);
  }
}

export function audit(job) {
  identity(job);
  const [a,b] = pair(job.sourceFPS,'sourceFPS',true);
  const [c,d] = pair(job.outputFPS,'outputFPS',true);
  const [u,v] = pair(job.speed,'speed');
  const anchor = integer(job.anchor,'anchor');
  const {outputs,inventory,shot,view,revision} = job;
  requireValue(Number.isInteger(outputs) && outputs > 0 && outputs <= 10000,
    'outputs must be 1..10000');
  requireValue(Array.isArray(job.taps) && job.taps.length && job.taps.length <= 16,
    'taps must contain 1..16 fractions');
  const taps = Array.from(job.taps,t => pair(t,'tap'));
  requireValue(Array.isArray(inventory) && inventory.length <= 100000,
    'inventory must be an array of at most 100000 records');

  const byFrame = new Map(), unique = new Set();
  for (const row of inventory) {
    identity(row);
    integer(row.frame,'frame');
    const id = [row.shot,row.view,row.revision,row.frame].join(':');
    requireValue(!unique.has(id),'duplicate inventory key: ' + id);
    unique.add(id);
    if (row.shot !== shot) continue;
    if (!byFrame.has(row.frame)) byFrame.set(row.frame,[]);
    byFrame.get(row.frame).push({view:row.view, revision:row.revision});
  }

  const timeline = [], required = new Map();
  for (let output = 0; output < outputs; output++) {
    const samples = weights(output,anchor,a*d*u,b*c*v,taps);
    timeline.push({output,samples});
    for (const {frame} of samples) {
      if (!required.has(frame)) required.set(frame,[]);
      required.get(frame).push(output);
    }
  }
  const missing = [];
  for (const [frame,affected] of required) {
    const alternatives = byFrame.get(frame) ?? [];
    if (!alternatives.some(x => x.view === view && x.revision === revision)) {
      missing.push({shot,view,revision,frame,affected,alternatives});
    }
  }
  missing.sort((x,y) => x.frame-y.frame);
  return {covered:missing.length === 0, sourceCount:required.size, missing, timeline};
}
