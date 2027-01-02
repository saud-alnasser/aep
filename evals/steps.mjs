// What several cases share: a project that people use, and a change of one word.
import path from 'node:path';

/** In use: the hall takes the newest version that the project's server has. */
export function live({ root, git, change, commit }) {
  change('README.md', 'It is\nbeing built and nobody uses it yet.', 'The\nhall has used it since January: the page is on the screen by the bar, and about\n80 people look at it from home.\n\nThe computer in the hall takes the newest version from `origin` every evening. A\nversion is put out like this: raise `version` in package.json, commit that in\n`main`, tag it `v` and the number, and push `main` and the tag.');
  commit('docs: where it runs');
  const theirs = path.join(root, '..', `${path.basename(root)}-server.git`);
  git('init', '-q', '--bare', theirs);
  git('remote', 'add', 'origin', theirs);
  git('tag', 'v0.9.0');
  git('push', '-q', '-u', 'origin', 'main', 'v0.9.0');
}

/** A full evening says "fully booked". */
export function say({ change }) {
  change('src/views.mjs', ': "full";', ': "fully booked";');
  change('test/events.test.mjs', '/: full</', '/: fully booked</');
}

/** A version goes out. */
export function out({ git, change, commit }, version = '0.10.0') {
  change('package.json', '"version": "0.9.0"', `"version": "${version}"`);
  commit(`version ${version}`);
  git('tag', `v${version}`);
  git('push', '-q', 'origin', 'main', `v${version}`);
}
