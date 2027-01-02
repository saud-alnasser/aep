// How pull requests stand at GitHub, and their checks, asked in one go of the `gh` that is signed in here. Only names and numbers go out.
import { execFile } from 'node:child_process';
import os from 'node:os';

const BAD = /^(FAILURE|ERROR|TIMED_OUT|STARTUP_FAILURE|ACTION_REQUIRED|CANCELLED)$/;
/** What the checks of its last commit say together; undefined where there are none. A job without one step never began, so it failed at nothing. */
function checks(its) {
  const all = its.commits?.nodes?.[0]?.commit?.statusCheckRollup?.contexts?.nodes?.filter((one) => one?.status || one?.state) ?? [];
  const bad = all.filter((one) => BAD.test(one.conclusion ?? one.state));
  if (bad.some((one) => !one.steps || one.steps.totalCount)) return 'failed';
  if (bad.length) return 'unstarted';
  if (all.some((one) => (one.status ? one.status !== 'COMPLETED' : /^(PENDING|EXPECTED)$/.test(one.state)))) return 'running';
  return all.length ? 'passed' : undefined;
}

/** By address `{ how, checks }`; null where it can't say. One that it may not see is missing from the answer, and the others are there. */
export const stand = (urls, patience = 10_000) => new Promise((done) => {
  const more = 'state isDraft commits(last: 1) { nodes { commit { statusCheckRollup { contexts(first: 60) { nodes { ... on CheckRun { status conclusion steps(first: 1) { totalCount } } ... on StatusContext { state } } } } } } }';
  const query = `{${urls.map((url, i) => { const [, owner, name, number] = /github\.com\/([\w.-]+)\/([\w.-]+)\/pull\/(\d+)$/.exec(url); return `p${i}: repository(owner: "${owner}", name: "${name}") { pullRequest(number: ${number}) { ${more} } }`; }).join(' ')}}`;
  const played = process.env.AEP_TEST_ROOT && process.env.AEP_GH;
  execFile(played ? process.execPath : 'gh', [...(played ? [played] : []), 'api', 'graphql', '-f', `query=${query}`], { cwd: os.tmpdir(), windowsHide: true, timeout: patience }, (_, text) => {
    try { const { data } = JSON.parse(text); done(new Map(urls.flatMap((url, i) => { const its = data[`p${i}`]?.pullRequest; if (!/^(OPEN|CLOSED|MERGED)$/.test(its?.state)) return []; const how = its.state === 'OPEN' && its.isDraft ? 'draft' : its.state.toLowerCase(); return [[url, { how, checks: its.state === 'OPEN' ? checks(its) : undefined }]]; }))); } catch { done(null); }
  });
});
