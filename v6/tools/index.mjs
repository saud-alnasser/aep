// The list of pages in pages/aep.md, from each page's `when:` line.
//   node tools/index.mjs           says whether it fits      --write   writes it anew
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'pages');
const file = path.join(HERE, 'aep.md');
const pages = fs.readdirSync(HERE, { recursive: true }).map((one) => one.replaceAll('\\', '/')).filter((one) => one.endsWith('.md') && one !== 'aep.md').sort();
const mute = [];
const list = pages.map((one) => {
  const when = /^---\r?\n[\s\S]*?^when: *(.+?)\r?$/m.exec(fs.readFileSync(path.join(HERE, one), 'utf8'))?.[1];
  if (!when) mute.push(one);
  return `- \`${one}\`: ${when}\n`;
}).join('');
const page = fs.readFileSync(file, 'utf8');
const next = page.replace(/(<!-- index -->\n)[\s\S]*?(<!-- end of index -->)/, (_, from, to) => from + list + to);
if (mute.length) { console.error(`pages without a when: line: ${mute.join(', ')}`); process.exitCode = 1; }
else if (process.argv.includes('--write')) { fs.writeFileSync(file, next); console.log(`${pages.length} pages listed`); }
else if (next !== page) { console.error('the list is old\nNext: node tools/index.mjs --write'); process.exitCode = 1; }
else console.log('the list fits');
