import { readFileSync, writeFileSync } from 'node:fs';
import { audit } from './model.mjs';

const here = file => new URL('./' + file,import.meta.url);
const shot = JSON.parse(readFileSync(here('fixtures/shot.json'),'utf8'));
const fixed = audit(shot).missing.map(({frame,view,revision,shot}) => ({frame,view,revision,shot}));
const plans = [
  ['Two taps',shot,'Two edges are missing.','The first output needs the left eye at 1000. The second needs revision v7 at 1003.'],
  ['Centre only',{...shot,taps:[[0,1]]},'The shortcut passes.','No outer tap means no edge dependencies. A valid result for a different job is not a valid release check.'],
  ['Fix 1000',{...shot,inventory:[...shot.inventory,fixed[0]]},'One edge remains.','Output 0 is now covered. Output 1 still draws 199/2002 of its weight from a source that is not present.'],
  ['Fix both',{...shot,inventory:[...shot.inventory,...fixed]},'Both outputs covered.','The two new keys close both gaps. Inspect the actual render before releasing: manifest coverage is not pixel verification.']
];

function cell(samples,frame,missing) {
  const weight = samples.find(x => x.frame === frame)?.weight;
  if (!weight) return '<td class="empty" aria-label="Unused">—</td>';
  const [n,d] = weight.split('/').map(Number);
  const absent = missing.some(x => x.frame === frame);
  return `<td class="${absent?'bad':'good'}">
    <strong>${weight}</strong><span>${absent?'Missing':'Present'}</span>
    <i style="width:${n/d*100}%"></i></td>`;
}

function panel([label,job,title,detail],index) {
  const {sourceCount,missing,timeline} = audit(job);
  const frames = [1000,1001,1002,1003];
  return `<section aria-label="${label}" id="panel${index}">
    <div class="summary"><h2>${title}</h2>
    <b class="${missing.length?'bad':'good'}">${sourceCount-missing.length} / ${sourceCount} keys</b></div>
    <p class="detail">${detail}</p>
    <table><caption>Output weight by source frame · ${index===1?'p = 0':'p = −¼, +¼'}</caption>
    <thead><tr><th>Output</th>${frames.map(frame=>`<th>${frame}</th>`).join('')}</tr></thead>
    <tbody>${timeline.map(({output,samples})=>`<tr><th>${String(output).padStart(2,'0')}</th>
    ${frames.map(frame=>cell(samples,frame,missing)).join('')}</tr>`).join('')}</tbody></table></section>`;
}

const html = `<!doctype html>
<html lang="en"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'">
<title>Shutter Ledger — Frame audit</title>
<style>
*{box-sizing:border-box} body{font:16px/1.5 system-ui,sans-serif;color:#e9efef;background:#0a151a;margin:0}
main{max-width:975px;margin:0 auto;padding:38px 24px}header,.summary{display:flex;align-items:center;justify-content:space-between;gap:10px}
header,caption,footer,th,.eyebrow{font:600 12px/1.5 ui-monospace,Consolas,monospace;letter-spacing:.07em;text-transform:uppercase}
header{color:#80ead4;border-bottom:1px solid #325059;padding-bottom:16px}header span:last-child{color:#acbcc5}
h1{font-size:clamp(33px,5vw,56px);line-height:1.07;letter-spacing:-.05em;margin:28px 0 12px}h2{font-size:clamp(19px,3vw,29px);letter-spacing:-.03em;margin:0}
p{color:#b8c9cf;margin:0 0 20px;max-width:790px}.detail{margin:6px 0 18px;min-height:3em}
.cards{display:grid;grid-template-columns:repeat(4,1fr);gap:6px;margin:10px 0 26px}
article{font:14px/1.5 ui-monospace,monospace;border:1px solid #304953;padding:12px;border-radius:7px}
article strong{display:block;font-size:1.3em;color:#fff}article span{font:13px system-ui;display:block}
fieldset{border:none;padding:0;margin:0;min-width:0}legend,.eyebrow{color:#adc0c8;padding:0;margin-bottom:8px}
legend{font-size:14px}label{display:inline-block;padding:9px 14px;border-radius:6px;cursor:pointer;background:#21343b;color:#d8e1e4;font-weight:600;font-size:14px;margin:0 5px 6px 0}
input{position:absolute;opacity:0;pointer-events:none}input:checked+label{background:#a2f4df;color:#0c292a}input:focus-visible+label{outline:2px solid white;outline-offset:3px}
section{display:none;background:#11242c;margin-top:10px;padding:24px;border-radius:12px}
${plans.map((_,i)=>`#choice${i}:checked~#panel${i}{display:block}`).join('')}
.summary b{white-space:nowrap;font-size:13px}.bad{color:#ffaf79}.good{color:#88e6ce}
table{width:100%;border-spacing:4px;table-layout:fixed}caption{text-align:left;color:#c8d2d5;margin-bottom:8px}
th,td{padding:7px 2px;text-align:center}th{color:#adc0c8}td{position:relative;overflow:hidden;border-radius:4px}
td.bad{background:#452c22}td.good{background:#163c3b}td.empty{background:#172e36;color:#64808a}
td strong{font:600 15px ui-monospace,Consolas,monospace;display:block}td span{font-size:12px}td i{position:absolute;bottom:0;left:0;height:3px;background:currentColor}
footer{margin-top:24px;color:#88a3ae;text-transform:none;letter-spacing:0}a{color:#91ecd7}
@media(max-width:620px){main{padding:18px 10px}article{padding:6px;font-size:12px}article span{font-size:11px}section{padding:13px 8px}
label{font-size:12px;padding:8px;margin-right:3px}table{border-spacing:2px}td strong{font-size:clamp(9px,2.6vw,14px)}td span,th{font-size:10px}th:first-child{width:14%}
header{font-size:10px}.summary b{font-size:11px}.detail{font-size:14px}header span:last-child{max-width:120px;text-align:right}}
</style>
</head><body><main>
<header><span>▥ Shutter Ledger</span><span>Glass · L · v7</span></header>
<h1>Four files. Two wrong frames.</h1>
<p>Two outputs at 25 fps sample a 24000/1001 fps shot anchored at frame 1001. Each needs the left eye at revision v7. Is the render ready?</p>
<div class="eyebrow">Original delivery / before repairs</div>
<div class="cards">${shot.inventory.map(({frame,view,revision})=>`<article class="${view==='L' && revision==='v7'?'good':'bad'}"><strong>${frame}</strong>${view} · ${revision}<span>${view!=='L'?'Wrong eye':revision!=='v7'?'Old revision':'Exact key'}</span></article>`).join('')}</div>
<fieldset><legend>Compare checks, then add the missing keys.</legend>
${plans.map(([label],i)=>`<input type="radio" name="plan" id="choice${i}" ${i===0?'checked':''} aria-controls="panel${i}"><label for="choice${i}">${label}</label>`).join('')}
${plans.map(panel).join('')}</fieldset>
<footer>Linear temporal interpolation · equal tap weights · no clamping · synthetic data<br>
<a href="notes/handles.md">Read the rule</a> &nbsp; <a href="evidence/handles.verify.json">Verification</a> &nbsp; <a href="evidence/handles.cite.json">Citation</a><br>
The receipt covers the search, not the frame calculation. Recompute with node inspect.mjs.</footer>
</main></body></html>
`;

if (process.argv[2] === '--check') {
  if (readFileSync(here('index.html'),'utf8') !== html) throw Error('Rebuild with node report.mjs');
  console.log('  Offline comparison matches the fixture and arithmetic.');
} else writeFileSync(here('index.html'),html);
