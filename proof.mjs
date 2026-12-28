import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { spawn, spawnSync } from 'node:child_process';
import { createInterface } from 'node:readline';
import { once } from 'node:events';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  mkdtempSync, rmSync, mkdirSync, writeFileSync, readFileSync, copyFileSync,
  readdirSync, existsSync, lstatSync
} from 'node:fs';

const root = dirname(fileURLToPath(import.meta.url));
const evidence = join(root, 'evidence');
const read = file => readFileSync(file, 'utf8');
const json = file => JSON.parse(read(file));
const put = (file, data) => writeFileSync(file, JSON.stringify(data, null, 2) + '\n', {flag:'wx'});
const hash = file => createHash('sha256').update(readFileSync(file)).digest('hex');
const queries = [
  ['handles', 'missing shutter handles', '1000 for output 0'],
  ['cadence', 'exact cadence sample weights', '199/2002'],
  ['identity', 'wrong eye stale revision', 'entire expected key'],
  ['reverse', 'reverse playback freeze exceptions', 'negative infinity']
];

const mode = process.argv[2] ?? 'check';
assert.ok(['check','record'].includes(mode), 'usage: node proof.mjs check|record');
if (mode === 'record' && existsSync(evidence)) {
  throw Error('Will not overwrite evidence. Move the previous edition first.');
}
const work = mkdtempSync(join(root,'.shutter-'));
const env = {HOME:work, USERPROFILE:work, TMPDIR:work, TMP:work, TEMP:work};
for (const name of ['PATH','SystemRoot','WINDIR','ComSpec']) {
  if (process.env[name]) env[name] = process.env[name];
}
const bin = name => join(root,'node_modules','@knolo',name,'bin',
  name === 'cli' ? 'knolo.mjs' : 'knolo-' + name + '.mjs');

function run(name, args, fail = false) {
  const r = spawnSync(process.execPath,[bin(name),...args],
    {env, cwd:work, encoding:'utf8', timeout:25000, windowsHide:true});
  if (r.error) throw r.error;
  if (fail) {
    assert.ok(r.status > 0 && r.stdout.trim() === '', 'bad evidence yielded a citation');
    return;
  }
  assert.equal(r.status,0,r.stderr);
  return r.stdout.trim();
}

// Minimal newline-delimited stdio client: one outstanding JSON-RPC request.
async function sample(config, pin) {
  const child = spawn(process.execPath,[bin('mcp'),'--config',config],
    {cwd:work,env,windowsHide:true,stdio:'pipe'});
  const done = once(child,'exit');
  const reader = createInterface({input:child.stdout, crlfDelay:Infinity});
  const lines = reader[Symbol.asyncIterator]();
  const timeout = setTimeout(() => child.kill(),30000);
  let id = 0, error = '';
  child.stderr.setEncoding('utf8').on('data', text => error += text);
  const send = msg => child.stdin.write(JSON.stringify({jsonrpc:'2.0',...msg}) + '\n');
  async function rpc(method, params) {
    send({id:++id,method,params});
    for (;;) {
      const line = await lines.next();
      if (line.done) throw Error(error || 'MCP closed unexpectedly');
      const msg = JSON.parse(line.value);
      if (msg.id === undefined) continue;
      assert.equal(msg.id,id);
      assert.ok(!msg.error,JSON.stringify(msg.error));
      return msg.result;
    }
  }
  async function tool(name, args) {
    const res = await rpc('tools/call',{name,arguments:args});
    assert.ok(!res.isError,JSON.stringify(res.content));
    return res.structuredContent ?? JSON.parse(res.content[0].text);
  }
  try {
    await rpc('initialize',{protocolVersion:'2025-11-25',capabilities:{},
      clientInfo:{name:'shutter-ledger',version:'1.0.0'}});
    send({method:'notifications/initialized'});
    const {results} = await tool('knolo_verify',{imageId:'ledger'});
    assert.ok(results.length === 1 && results[0].valid);
    assert.equal(results[0].byteSha256,pin.sha256);
    assert.equal(results[0].stateRoot,pin.stateRoot);
    const rows = [];
    for (const [slug,query,needle] of queries) {
      const result = await tool('knolo_search',{query,imageIds:['ledger'],limit:1});
      assert.equal(result.hits[0]?.match,'all');
      assert.equal(result.hits.length,1);
      const {objectId,stateRoot,imageId} = result.hits[0];
      assert.equal(stateRoot,pin.stateRoot);
      const object = await tool('knolo_get',{imageId,objectId,stateRoot});
      assert.ok(object.content.includes(needle));
      assert.ok(object.content.includes('source: notes/' + slug + '.md'));
      rows.push({slug,query,receiptId:result.hits[0].receiptId,objectId});
    }
    return rows;
  } finally {
    child.stdin.end();
    if (child.exitCode === null) child.kill();
    await done;
    clearTimeout(timeout);
    reader.close();
  }
}

async function proof() {
  // Copy only known regular files; no user memory, no transcripts, no private overrides.
  const src = join(work,'notes'), out = join(work,'built'), share = join(work,'share');
  const box = join(work,'box.json');
  mkdirSync(src);
  for (const [slug] of queries) {
    const f = slug + '.md', file = join(root,'notes',f);
    assert.ok(lstatSync(file).isFile());
    copyFileSync(file,join(src,f));
  }
  put(box, {output:out,grokHome:work,agents:['ledger'],agentId:'ledger',autoRebuild:false,
    scopes:{files:{roots:[src]}, memory:{roots:[]}, transcripts:{roots:[]}, skills:{roots:[]}}});
  run('box',['build','--config',box]);
  const report = JSON.parse(run('box',['export','--config',box,'--scope','files',
    '--out',share,'--license','Apache-2.0']));
  assert.ok(report.ok && !report.findings.length && !report.overrides.length);
  const {sha256,stateRoot,chunks} = report.images[0];
  assert.equal(chunks,queries.length);
  const pin = {sha256,stateRoot};
  const image = join(share,'files.v5'), policy = join(out,'policy.json');
  assert.equal(hash(image),sha256);
  run('cli',['verify',image]);
  console.log('Pin',JSON.stringify(pin));
  const config = join(work,'mcp.json');
  put(config,{agentId:'ledger',auditDir:join(out,'audit'),
    mounts:[{id:'ledger',path:image,...pin,policyPath:policy,agents:['ledger'],principal:'box:reader'}]});
  const rows = await sample(config,pin);
  const captures = join(work,'captures');
  mkdirSync(captures);
  copyFileSync(image,join(captures,'ledger.v5'));
  copyFileSync(policy,join(captures,'policy.json'));
  put(join(captures,'pin.json'),pin);
  put(join(captures,'queries.json'),rows);
  function verify(dir,slug) {
    const pack = join(dir,'ledger.v5');
    const bundle = join(dir,slug + '.receipt.json');
    const output = {};
    for (const action of ['verify','cite']) {
      const result = run('cli',['receipt',action,bundle,'--pack',pack]);
      output[action] = JSON.parse(result);
      const destination = join(dir,slug + '.' + action + '.json');
      if (dir === captures) writeFileSync(destination,result + '\n',{flag:'wx'});
      else assert.deepEqual(json(destination),output[action]);
    }
    const {verify,cite} = output;
    assert.equal(verify.ok,true);
    assert.equal(verify.decision,'allow');
    assert.equal(verify.integrity,'record-and-replay');
    assert.equal(cite.bundleSha256,'sha256-' + hash(bundle));
    assert.equal(cite.pack.byteSha256,pin.sha256);
    assert.equal(cite.pack.stateRoot,pin.stateRoot);
    const observed = json(bundle);
    const expected = json(join(dir,'queries.json'));
    assert.equal(expected.length,rows.length);
    const row = expected.find(item => item.slug === slug);
    const live = rows.find(item => item.slug === slug);
    assert.equal(row.objectId,live.objectId);
    assert.equal(row.query,live.query);
    assert.equal(observed.receipt.receiptId,row.receiptId);
    assert.equal(observed.receipt.query,live.query);
    assert.equal(observed.receipt.hitCount,1);
    assert.equal(observed.receipt.queryResult.hits[0].objectId,live.objectId);
    assert.equal(observed.receipt.match,'all');
    return observed;
  }
  for (const {slug,receiptId} of rows) {
    const bundle = join(captures,slug + '.receipt.json');
    run('cli',['receipt','export',receiptId,'--config',config,'--out',bundle]);
    const item = verify(captures,slug);
    if (slug === 'handles') {
      const changed = join(work,'changed.receipt.json');
      item.receipt.query = 'a different question';
      put(changed,item);
      run('cli',['receipt','cite',changed,'--pack',image],true);
      console.log('  Altered receipt refused; no citation emitted.');
    }
    console.log('  ' + slug + ': export, verify, cite OK');
  }
  if (mode === 'record') {
    mkdirSync(evidence);
    for (const name of readdirSync(captures)) copyFileSync(join(captures,name),join(evidence,name));
  } else {
    assert.deepEqual(json(join(evidence,'pin.json')),pin);
    assert.equal(hash(join(evidence,'ledger.v5')),sha256);
    assert.deepEqual(readdirSync(evidence).sort(),readdirSync(captures).sort());
    assert.deepEqual(json(join(evidence,'policy.json')),json(policy));
    for (const {slug} of rows) verify(evidence,slug);
    console.log('  Frozen pin and 4 portable receipts replayed.');
  }
  const invalid = join(work,'wrong.v5');
  const data = readFileSync(image);
  data[data.length - 1] ^= 1;
  writeFileSync(invalid,data);
  run('cli',['receipt','cite',join(captures,'handles.receipt.json'),'--pack',invalid],true);
  console.log('  Wrong image refused; no citation emitted.');
}
try { await proof(); } finally {
  rmSync(work,{recursive:true,force:true,maxRetries:3,retryDelay:100});
}
