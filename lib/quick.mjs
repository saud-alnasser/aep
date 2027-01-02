// Whether a command only reads, so that no hook has to look at it. It loads
// nothing, since most commands of an agent are of this kind. What it does not
// know for certain is looked at.
const READS = /^(ls|cat|head|tail|grep|rg|wc|pwd|echo|cd|true|which|date|nl|cut|tr|diff|stat|basename|dirname|git (status|diff|log|show|ls-files|rev-parse|blame)|Get-Content|Get-ChildItem|Select-String|Get-Location|node --version)( |$)/;
/** Something in it may write, start another program, or hide a second command. */
const MORE = /[>`(){}]|\$[^\w\s]|--output|--pre\b|--ext-diff|--textconv|<</;

export function onlyReads(command) {
  const line = String(command ?? '').replace(/ 2>(?:&1|\/dev\/null)/g, '').trim();
  return line !== '' && !MORE.test(line) && line.split(/&&|\|\||[;|&\n]/).every((one) => READS.test(one.trim()));
}

const PUBLISH = '(publish|unpublish|deprecate|dist-tag|yank|release)( |$)';
/**
 * What puts something out or changes what is live: each tool with the form its own
 * words have there, without flags. The wall and its first glance both read this list.
 */
export const RELEASES = {
  'npm|pnpm|yarn|bun|cargo|poetry|uv|hatch|flit|pdm|deno|jsr|vsce|ovsx|lerna|changeset|clojars': `^(npm |workspace \\S+ |workspaces foreach |changeset )?${PUBLISH}`,
  'dart|flutter': '^pub publish', pub: '^publish', gem: '^push|^yank', twine: '^upload', dotnet: '^nuget (push|delete)', nuget: '^push|^delete',
  'mvn|mvnw': '(^| )(\\S+:)?(deploy|release)( |:|$)', 'gradle|gradlew|sbt': '(^| )\\S*publish(?!\\S*[Ll]ocal)', 'docker|podman|oras': '^((image|compose|manifest) )?push( |$)', helm: '^push',
  'semantic-release|np|release-it': '', goreleaser: '^release', fastlane: '(^| )\\S*(release|deploy|beta|deliver|supply|pilot|upload|publish)', eas: '^(submit|update)', xcrun: '^altool',
};
export const DEPLOYS = {
  vercel: '^(?!(dev|build|pull|link|login|logout|logs|ls|list|inspect|whoami|env (ls|pull)|domains ls)( |$))', netlify: '^(deploy|rollback|api|\\S+:(set|unset|delete|create|import))( |$)', prisma: '^migrate deploy', 'surge|gh-pages|ansible-playbook': '',
  'wrangler|firebase|fly|flyctl|sam|cdk|serverless|sls|sst|amplify|clasp|cap|kamal|railway|dokku|heroku|supabase|render|now': '(^| |:)(deploy|publish|launch|destroy|delete|remove|rm|up|push|put|rollback|release|promote|reset|set|unset|add|scale|restart|stop|suspend|execute|apply|import|secrets?|secret put)( |$)',
  // Of these all counts but what only shows something or brings files here.
  aws: '^(?!s3 (ls|presign)|configure|sso|login|help|\\S+ (describe|list|get|head|wait|help|filter|lookup|batch-get|query|scan|tail|decode|test|validate))(?!s3 (cp|sync) s3:\\S* (?!s3:))\\S',
  'gcloud|az': '(^| )(deploy|create|delete|purge|update|patch|rollback|promote|remove|rm|reset|restart|start|stop|resize|failover|swap|import|restore|execute|submit|add|set|set-\\S+|remove-\\S+|cp|mv|rsync|up)( |$)',
  'kubectl|oc': '^(apply|create|delete|replace|patch|scale|autoscale|set|edit|drain|cordon|taint|label|annotate|expose|run|rollout (restart|undo|pause|resume))( |$)', helm: '^(install|upgrade|uninstall|delete|rollback)( |$)',
  'terraform|tofu|terragrunt': '^(run-all )?(apply|destroy|import|taint|untaint|force-unlock|state (rm|mv|push|replace-provider))( |$)', pulumi: '^(up|destroy|import|cancel|state)( |$)',
};
/** Tools that are at work all day: of these a line is looked at only with one of the words below. */
const DAILY = /^(npm|pnpm|yarn|bun|cargo|poetry|uv|hatch|flit|pdm|deno|jsr|vsce|ovsx|lerna|changeset|clojars|pub|gem|dart|flutter|dotnet|nuget|mvn|mvnw|gradle|gradlew|sbt|docker|podman|oras|now|cap|render|prisma)$/;
const TOOLS = [RELEASES, DEPLOYS].flatMap((list) => Object.keys(list).join('|').split('|')).filter((one) => !DAILY.test(one)).join('|');

/** Only a line with one of these can meet a wall. */
export const MAY = new RegExp(`(^|[\\s/\\\\\"'(;&|])(${TOOLS})(\\.\\w+)?(?=[\\s\"']|$)|${/\b(rm|rmdir|unlink|del|erase|rd|ri|remove-item|mv|cp|xcopy|move|copy|move-item|copy-item|cpi|mi|ren|rni|rename-item|tee|truncate|set-content|clear-content|clc|sc|out-file|find|xargs|eval|gh|scp|rsync|sftp|curl|wget|irm|iwr|invoke-\w+|\w*publish\w*|unpublish|deprecate|dist-tag|yank|deploy|release|push|upload|apply|destroy|launch|up|down|prod\w*|promote|rollback|delete|uninstall|helm|upgrade|submit|surge|gh-pages|dropdb|drop|truncate|flush\w*|reset|prune|volumes?|fastlane|ansible-playbook|semantic-release|np|release-it|goreleaser|stripe|commit|merge|subst|net\s+use|new-psdrive|ndr|restore|checkout|switch|clean|stash|branch|worktree|filter-branch|filter-repo|reflog|gc|update)\b|(^|[^>-])>(?![>&])|[sr]k_live_|--put\b|--remove-files\b|moveto\b|-sdel\b|\bzip\b|\bshred\b|\brobocopy\b/.source}`, 'i');
