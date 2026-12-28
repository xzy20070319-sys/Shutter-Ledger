import { readFileSync } from 'node:fs';
import { audit } from './model.mjs';

try {
  const args = process.argv.slice(2);
  const paths = args.filter(x => x !== '--json');
  if (paths.length > 1 || paths.some(x => x.startsWith('-'))) {
    throw Error('Usage: node inspect.mjs [manifest.json] [--json]');
  }
  const input = paths[0] ?? new URL('./fixtures/shot.json',import.meta.url);
  const job = JSON.parse(readFileSync(input,'utf8').replace(/^\uFEFF/,''));
  const result = audit(job);
  if (args.includes('--json')) {
    console.log(JSON.stringify(result,null,2));
  } else {
    console.log('Shot ' + job.shot + ' / ' + job.view + ' / ' + job.revision);
    for (const {output,samples} of result.timeline) {
      console.log('Output ' + output + ' <- ' +
        samples.map(x => x.frame + ' @ ' + x.weight).join(' + '));
    }
    for (const {frame,affected,alternatives} of result.missing) {
      const found = alternatives.map(x => x.view + ' ' + x.revision).join(', ') || 'none';
      console.log('Request ' + frame + ' for output(s) ' + affected.join(', ') +
        ' (other versions/views: ' + found + ')');
    }
    console.log(result.covered ? 'COVERED: declared keys only' : 'HOLD: incomplete manifest');
  }
  if (!result.covered) process.exitCode = 2;
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
