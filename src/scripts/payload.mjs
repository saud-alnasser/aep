// What a release installs, what it retired, and what it seeds, declared once.
//
// The installer, the manifest, the release stamper and the verification suite
// all read this, so "what ships" has a single home. A file that is neither
// payload, nor seed, nor listed as build-only is a verification failure rather
// than a silent omission.

import { CANONICAL_ENTRYPOINT } from './contract.mjs';

export { CANONICAL_ENTRYPOINT, PER_CLONE_DIRS, REPOSITORY_DIRS, RETIRED } from './contract.mjs';

/** Protocol-owned files installed at the root of `.aep/`. */
export const PAYLOAD_FILES = ['protocol.md'];

/** Protocol-owned directories copied wholesale into `.aep/`. */
export const PAYLOAD_DIRS = ['skills', 'agents', 'templates'];

/**
 * Scripts the protocol ships into `.aep/scripts/`, in addition to its Markdown.
 * `usage.mjs` ships because `aep usage` delegates to it, and `disk.mjs`
 * because `aep.mjs` keeps a worktree's disk with it, as `gate.mjs` does for the
 * repository's own check, and `footprint.mjs` for what an effort leaves outside it; `board-render.mjs` is
 * `board.mjs`'s render code, `board-serve.mjs` what keeps the board live, `glass.mjs` the look its pages
 * share, `sketches.mjs` the small drawings in them, and `style.mjs` how all of them show a state.
 */
export const PAYLOAD_SCRIPTS = [
  'contract.mjs',
  'index.mjs',
  'validate.mjs',
  'check.mjs',
  'reconcile.mjs',
  'aep.mjs',
  'disk.mjs',
  'gate.mjs',
  'shown.mjs',
  'waits.mjs',
  'later.mjs',
  'incoming.mjs',
  'report.mjs',
  'runs.mjs',
  'cards.mjs',
  'launch.mjs',
  'footprint.mjs',
  'carry.mjs',
  'settings.mjs',
  'tests.mjs',
  'upgrade.mjs',
  'usage.mjs',
  'hours.mjs',
  'board.mjs',
  'board-render.mjs',
  'board-serve.mjs',
  'catchup.mjs',
  'page.mjs',
  'glass.mjs',
  'look.mjs',
  'sketches.mjs',
  'style.mjs',
];

/**
 * Scripts that never ship into a repository: they build, install, and verify
 * the distribution. `guard.mjs` is the plugins' hook, reached from a plugin,
 * not from a repository's tree.
 */
export const BUILD_ONLY_SCRIPTS = [
  'payload.mjs',
  'adapters.mjs',
  'plugins.mjs',
  'install.mjs',
  'manifest.mjs',
  'release.mjs',
  'verify.mjs',
  'guard.mjs',
];

/**
 * What a published plugin carries of them, in its own copy of AEP: enough to
 * install into a repository, upgrade one, and add the guardrails.
 */
export const PLUGIN_SCRIPTS = [...PAYLOAD_SCRIPTS, 'payload.mjs', 'adapters.mjs', 'install.mjs'];

export const STAMPS_SOURCE = 'stamps.json';
export const GITIGNORE_SOURCE = 'gitignore';
export const LABEL_SEED = 'seed/labels.json';

/**
 * Directories a release retired. An upgrade removes what AEP put there; one
 * still holding a file AEP never shipped is left and reported, because that
 * file is somebody's work.
 *
 * `shipped` names what AEP itself wrote in one that held a working tree's state
 * and was never committed: no copy of anything else there exists in git.
 */
export const RETIRED_DIRS = [
  { dir: 'modes', since: '3.0.0', was: 'the working posture, now stated in each skill' },
  { dir: 'policies', since: '5.0.0', was: 'the policies, now in protocol.md and the skills' },
  { dir: 'position', since: '5.0.0', was: 'the drift marker, which nothing reads any more', shipped: ['marker.json'] },
];

/**
 * Things a person checks after crossing a release, shown once by the upgrade
 * that crosses it. 4.x notices went with what they described.
 */
export const NOTICES = [
  {
    since: '5.0.0',
    check:
      'AEP 5 replaces the 4.x procedure. Its skills (vision, effort, review, learn, handoff, ' +
      'write, install, manage, labels, ci, repo, and reframe from 5.4) and three agents (reviewer, scout, builder) replace the 4.x ones; policies/ ' +
      'is gone, its rules now in protocol.md. An effort is one spec.md with # Checks and no ' +
      'tickets, plan, log, or lane; efforts already in .aep/efforts/ are kept as they are, as ' +
      'history. aep.mjs keeps status, open, close, and check, and adds usage; start, dispatch, ' +
      'land, release, yield, raise, and record are gone. Seeded references that nobody edited ' +
      'were removed; the ones you edited are yours and stay, and the learn skill pins new ones ' +
      'to the tool version they were verified against. Links in your own files that point into ' +
      'a retired path are listed above with their successor: repairing them is yours. The ' +
      'manage skill page manage/upgrade-4 walks the rest.',
  },
  {
    since: '5.4.0',
    check:
      'Each effort now runs at a reasoning effort its spec names (effort: low to max), ' +
      'which the agent maps to its own tool, and nothing runs above a cap: high unless ' +
      'effort-cap: in the frontmatter of ~/.aep/profile.md says otherwise, and lower where a ' +
      'vision sets effort-cap:. Specs without effort: still run; give open ones a level. A vision ' +
      'may grant its own product calls with product: vision. New: /aep:reframe, run once for a ' +
      'new vision; aep board, the progress page; an optional .aep/product.md above the ' +
      'visions, which the agent drafts for you to confirm; and an optional drive page, .aep/skills/effort/drive.md, that efforts verify through. ' +
      'Shared files name a tier (fast, strong or frontier) and a role, never a model; your profile masks them onto your models with a models: roster ' +
      'and floor:, which the agent proposes for you to confirm (skills/learn/models, skills/learn/roster); aep route picks each agent\'s model, never weaker than ' +
      'the work needs (nothing that builds or judges runs on fast), runs a costly model only when one of its when: triggers fires, and runs a model ' +
      'this machine cannot reach on the best one it can. Two review rounds are a budget that only a spec change resets, counted from when the scope is frozen. ' +
      'Words you learn go to a private ~/.aep/words.md (aep word), never into specs or contexts. An optional .aep/rules/agents.md can lower the cap and set the default tier for this repository. ' +
      'The session hook now says what to offer in every repository and where knowledge is written, so a global instructions file ' +
      'no longer needs AEP rules: the parts this upgrade names can be deleted. skills/learn/home says what ~/.aep/ holds. ' +
      'Pull request and issue bodies end with one closed AEP fold: node .aep/scripts/aep.mjs bodies shows what it would change in the open ones AEP wrote, and --apply writes it.',
  },
  {
    since: '5.4.2',
    check:
      'The model tiers are four: fast, balanced, strong, frontier. The roster in ~/.aep/profile.md has a new shape (skills/learn/roster): ' +
      'a default: block with model, floor (a tier and a level) and cap; on each model, provider: (required), tier: (what it is), fills: ' +
      '(the tiers it serves; every tier must be filled), when: (a hint), only-when: (a gate) and fallback:. Your older roster still routes ' +
      'as before, and aep status lists what it now reports: propose the new shape to the human with /aep:manage and write it once they ' +
      'confirm. A vision or .aep/rules/agents.md lowers the cap with cap: { level: ... }; effort-cap: still reads. Reachability is now ' +
      'found at each launch, a usable plan and not only a sign-in: unset AEP_REACH unless the runtime must override it. The profile is ' +
      'shared by every repository on the machine, and a release before 5.4.2 misreads the new shape: upgrade every repository the ' +
      'human works in before writing it.',
  },
  {
    since: '5.7.0',
    check:
      'Settings and one-line preferences live in one file name in three places, the later winning: ~/.aep/settings.md (the human, everywhere; was profile.md), ' +
      '.aep/settings.md (the team, committed) and .aep/settings.local.md (the human, in this project, gitignored). The old files are read until 6.0. ' +
      'Show the human node .aep/scripts/aep.mjs settings --move, and write it with --apply on their yes. ~/.aep/profile.md is shared: rename it with ' +
      '--move --home --apply only once every repository they work in runs 5.7, then offer to move each preference that names one project into that ' +
      'project\'s settings.local.md (skills/learn/home). A CODEOWNERS that names .aep/rules/ should name .aep/settings.md too, since it holds the gate. ' +
      'node .aep/scripts/aep.mjs upgrade --from <aep> lists everything else that still has an older release\'s shape, here, on the forge and on this machine, ' +
      'whichever upgrade left it: show it to the human once and update what they approve (skills/manage/upgrade).',
  },
];

/** The merge-time job each forge can carry, by forge. */
export const AUTOMATIONS = {
  github: 'seed/automation/github.yml',
  gitlab: 'seed/automation/gitlab.yml',
};

/**
 * Repository-owned starting points: written once where absent, and never
 * reconsidered by any later run.
 *
 * Tool references stopped being seeded at 5.0.0. Generic ones copied into
 * every repository went stale in all of them at once; a reference is now
 * written by the learn skill when an agent had to look something up, pinned to
 * the version it was verified against, in the repository or in the user-scope
 * home.
 */
export const SEEDS = [
  { source: 'seed/AGENTS.md', target: CANONICAL_ENTRYPOINT, root: true },
  { source: 'seed/contexts/repository.md', target: 'contexts/repository.md' },
  { source: 'seed/settings.md', target: 'settings.md' },
  { source: 'seed/rules/version-control.md', target: 'rules/version-control.md' },
];

/**
 * SHA-256 of every `seed/references/*.md` any release ever shipped, taken from
 * this repository's history before the seeds were deleted, with CRLF read as
 * LF. A reference in a repository hashing to one of these holds no human edit,
 * so the 5.0 upgrade removes it; anything else under references/ is the
 * repository's and stays. Frozen: no release adds to it.
 */
export const SEEDED_REFERENCE_HASHES = new Set([
  '00586dca62799d348c57c7823fba728660edcea0e9fe6a3274b4b9d8a8ebd55f',
  '00726716767ba24e7871793740dc057b0f14956897395494d2d291381aa71e56',
  '013c1d49bd23dc4a01cd74bbb7781d1848c3b2b3165d7c13662d6043f0c62163',
  '01e95690bea6206700ff2e5525129620033e6984d4f42a0a813c6f3fb961e9c2',
  '0210097f1a3a346facd776ec7d4b6d37fd73778e799f3634617a9fd7f0cdaa0a',
  '0217fd7d06d7ca7873122f9655a28b8b5c67d43130a4e89e3831d996da1dd72a',
  '022bfaa45e8f6be1436ad1e637b9594196d2051eb8f2199ab13b88d3b45757f3',
  '0332ed4495b96be409a8c8f9d9901e4296362c1799a5356276b9c7f2f36a2ad9',
  '0344a1e35e1d8366dfd77d156a32ab846efbcae8f73c39bc3bf11f7bb897d509',
  '035e56b179b3c256d8b51ea5b14856ccc96cd34f8bf6ae3f7d095fda27560830',
  '038572b4a3efd4cec4f013ccc1322a6a495f9d0b13d02d8069aead98451f4b06',
  '03cdcd70365153b7fe7fb6321f86e0d71609c791e7191ff529bd33a84f72e81f',
  '03fc557ad58427f270ebad43989367d5a99c3fc68d0a016c4c633a5e36b11b74',
  '0408f0c4e2f934e77b8b9ce52e63e6600e4174376bd8e4b3ec6c7602a2ca8160',
  '0414e5c07ab41a4059d55e2f8c236e6c8cc4143738ddf1bfac49cfc6c8715ae6',
  '066725871b577a2a009dd1e3ea60e1f95a55c3230272db4db870703abc17a1a5',
  '06e2ded08ece7220eb23c4fadf01f0ba185f2e6a6c1047080ec2836985faa74f',
  '077fc0c15881f16bde0481a03736acd3051811327ada56d720abeb843f5cf180',
  '09654b5d759b909829bc8c573517b32b6deec647fd839248b299dce3428686b7',
  '0b6a82e80f5c0bdce33e07b100558ea6f91c013317ebbe9ad166d7b9ab06c7b6',
  '0b7bf032fd8e97cdd0e741345601f700acc89b51c1e2dedda1a39a3e515c0dcc',
  '0cd9dccbbf16061b955d77b18a1b485482c13b92814d8390f1031eb5e6759382',
  '0d8d7b73c7a9a5e7623840d5010dfa6f537a481201be8408dfffd2f285f103e8',
  '0d92cbdd2e78c7c259c39f7f8f24421f4ea584f192689400f86949dc197792c6',
  '0e0ebc577e927a223e864f92f90d96d82b6532ef90f63a374305e8efb3a38d99',
  '0ea8bd1df001ab21449af9ba3f55827b94bb73bc24a3246503209d6e200df847',
  '0eb0f80d2e0aa8b54c13bccaba535a5f2524ee1d14e1df1d0c44b197ed7920ca',
  '0eb37051596207df2abee7ab8f96282b1fd41152c1427eb0927cc0bc883a68c0',
  '0ed2e672b2f786d2f119bdc0c427997d990cbe5796bb8a3e5ccdf18679728849',
  '11a7f5ce8cce485e8011af91f069064d37f695f677ac873632df1fd62c688ce7',
  '11c231076a0bc06230ca1bcbf9b2ba3b87319e7948fc39cdbb1de2130aa94362',
  '11f3010385b948c57daab7120102bd4fbbf2e709e70ea4b55172318e2525e0bf',
  '1207219a9c9c7c49c72fbcf995cde3f4d6b1d312a417ee8fb9801bd07d614aca',
  '130ac00105e43f8c8e6a208154cf5b6c74153fab494edde14f162cc843f1ef1f',
  '161a3b44d5d6444fc2048f1546dd2a4eb83eeb6cb839b6a23ca9af333b37f705',
  '1686f78c10475f17d20cbdf0f61d29e43dfb0b97b596fa3e86d46dff3715adce',
  '17a814e06bf85ed1ff2ec21c7b2df52fa27f7660624770528a792a3749dbe3e1',
  '17e6dfaa60099a292f26666e61f0f60f015feaa35901f96810f8bac25a1b0b2d',
  '190b7d889b66fa22129b2e39b3642e1e4b68cadb831ec36470866547e780ecbc',
  '19183311f2b0a77134b39381d8e7a4ddafd4ceda06a9fcbd798ee45dd1040630',
  '19464b40d3adf01fd14ab9ac70bdef8a11fae95e87abd2ac4d499918f3dd09fd',
  '197a6d26974a9ec9681dcb7ba7651107aa519cf7e8c6a03a2e256f4b415c8166',
  '19feee3699c0d57913d0de25cfbd81ed4842cf6e9900ffbee489b52c0a4b1626',
  '1a2b278ffc5afbba614e95e72330d2d92eac275180878adbb31f8cdc9b969d02',
  '1aa18232f094957bd0101d967992036e496a3a48cba1184b2a57051c0d19d13f',
  '1abf978c9514dc76fc640f168377a54d0c634d9d4cc34ca59fac82e6b6d8e130',
  '1ce80c45a99f84c2cbb712808a9a4bdf6d9f59e2ac36d8b332e2ebdba4e0f9f4',
  '1d59bb4d2afa4095b3bfe20220dd5bf705d34b40a7e5d91a16ea57ee951d4be5',
  '1e5de0058b4f3a4fa9f902676a8ffaee1acc7d12e8f53c253970efbcf22f207c',
  '1e6b5f88020c3e05e2c24c9403981146346f58ac8ada27b2eba193b1c86667b8',
  '1f772ec2d4e3d2f394b4431a43de5c69425e2a3db71f3cafa1ede812dd436666',
  '1f8b9c37c915b5816e80a5df61b2fa1e1bda075355520a1d208fcfa9c02afa3a',
  '21c0050f94f48b3cf452582de65427e4d380540ed64aa312cc3416746cfdb6a0',
  '23641be3efeb750dda7b0369d8bf3ed79ca0cb7662169dfc4b2b3b78db6b1dcc',
  '23e2c8627ba57f388b7e15ab2023d3a44c4b17fe4dbfc44ed2c7ea7a96954f5b',
  '2408c3c4bf7312d5ce33f2cfe9ba83085126e8dd6721d9a3678f5634d22cbc30',
  '24e74f0e9e90b82873b03e36056ff6f72b6571a0ea784159d824ee3d413534a4',
  '25f81f9183f451a4972f95c39f8f1f693b3d1d75849efe8d9241696c82ee99c9',
  '26ca5a359e8cd4a3345ee67ab7581d6efe4227d43ca91b7f0f506ca6bbfe419e',
  '2869234ab3aa9a7b04415de6a8c2105810ace942f70ab365a73e2efe204c25f6',
  '288398671153596fe73930a70a82ba0ad1e66ed10d10de9ef7a92df5c95201de',
  '2a3e9c613a6faf5ab378912aaa35d4da6bb344395ef74415799b372501ee4172',
  '2a82e44a2c1a3f531fdadb2688ddc38a1bcee0fc4d69e2e79f6ae6bee12b936b',
  '2acdc1f9693ec5eb74f587cda88dc0242ccf21b255df40ae003a60276832d5b8',
  '2b0e96e5772144bca51075cc3c55834340d8b858c11cd1ceba4afaaea42e4108',
  '2b6b86488e0805b56ea0437698e7d4abfaa0f57ad0f6c6dd7630811da0c8e6e0',
  '2bb47b04439fb31139fc29430f25dcc91aa1329b208e613aaef8047a32082272',
  '2ce89495887a31866421a002d26b7af055cc01cbb9797695052fcc72347e7d63',
  '2d00a189a7ffa338896074ee36973009f7713c3389aa0b80768e3941568e3d52',
  '2d05f45d921fa18e003bb73182d8f62988167ac7952caea4b00bc58716d20dd9',
  '2d45d9416c83423d0fb7ecb3080a7ac55d9682d85b51ac778215d4f1995b1feb',
  '2dc2ea9ee7144ed44e3813871eb5115edbc80681ca08aa6f2c61e7dca354cc33',
  '2dea65ebf3d3575822a431e3f4d7cd2c3fe8f49b50ddd1638f56d7b04fd313de',
  '2f04af48dee48faa7bbcb22fb9f5df5e480a2f5be42cf717e1dd1db0b29852cb',
  '2fd60d80e07defb7942f8b7ec87660402ee0df2c528b86970b242ff9d320cf27',
  '30283ec127b47fb126807b0470704e6b5cb5b2eba780fec70fbfd2a48a7b2950',
  '31131c71a3895d419852ac209e03302aea8e6417ebb40763dff2253e0ae145e7',
  '3127554198dd720702d935c89ab495e0b248c875206cd78c8464af6d10f423ba',
  '31808112662ef21d8740dcec821a70ecac1a011ab7fc4660c0af42bac72d2cb9',
  '319df626f83b1f2be31b6a71746b382d98b0e5fa535ba3f707dcf8ef4c7b5a4f',
  '3235973f1c5d3594da87ed13866a1d7c797b4c0897c81dc0deb727ceed418c19',
  '326e5bc1c5f619ac04230c11834ee469e606f7665c8f9f9e4a8af536da90f28f',
  '336a5e8bc885cc6ccac1b53e1424ab5080b158939e58cf0cc8602ccf3e620911',
  '3399f310147d9af738fbc2592ef0ccf60856aa5fb27cea3fa3b5a4614c8a3fc8',
  '3498a0e2c86fd54db29c0cdcbef7f713cf6d8f425099b958b41833b730867e46',
  '35f0f833225397f56a58b594423abcaf1fc8a95655360bcd126a4a6cd764f689',
  '367f3a7881f83f365c838a51fa5648e1d095df6c069d980ba745bdee7d0c766a',
  '36e913a96d65838cdb11e7f5eb6cace302367ea97f51f5c075752f993c5a68f2',
  '370b763880531ee8ca7639c868dd8ff3e85348a8afb1bb33128b06e6d47928db',
  '37686b72807fa437c5b840ca7118cefe7922fb265abdf864127eeade879e3c6b',
  '3839387205f3f889abf036b91b3b0bf9186d67f0b9d83f5874393724a8aadc12',
  '388f8149b3320f772c879e9404a35c52dfbc0d066a939e3aabc19be6a19848ee',
  '3a54d2f1f84133f4acc6ba8e39208b1396e65dc6b8e0d9ecca30692dc878597d',
  '3a635f81641faa8fb5ace78f3990e7b4dc1e08d260f9c18ffb94e7dd9a5f6b09',
  '3b91c3c3d7dab642052363000727acbf7e2594a5bb615a80dde5eb76155c434b',
  '3b965e1a6d5e03ead5087e6ad3b4afda6ebdfb1468fd9ca0cbbb119d0eb882f1',
  '3c1f8b973da7c16f748d7ffabafdae1dbb09170dcb6425f1cff2dd61978982c6',
  '3cd8406941519f86731d58cb7ddeea47921d2f7c553df97749c28f20fd95e661',
  '3d0a61954f30ff0d48934fae7017d76a93a92a5aecd847a9b9f7e70e7a390535',
  '3da81095c5cbc7c452ab96238a01f038b5424d60f8726ab515641cfbe3aa9acc',
  '3dd75c93f2a5c75bffbc04117017be39617bf4fc68c1772b1dc3fd57c934e9d9',
  '3e0d5f0bd875ae4d073533805218835ee93cf61655c6da42c0f9b979085c39d9',
  '3e6493f786b14ef95f9737450a49d72c3c17b090d8ed8fff65644d02a0c0c62f',
  '3e7b003288354cd212296a6fbaeffc2b2c59962f3c70e1e294447360d2c43d3b',
  '3e83a15b9092f91e5025f1acee3666e3280f608a2acfa10186d53ef9aa1cb5d3',
  '3ec81e9cb0af6b19e39124829496244de1f6d2f5c27d27a9116e1e9c20f216c9',
  '3f9a3725691dd3ac3c6f1f61b9dbecbda7f38f9601890ca1f1f396e5cdcfecde',
  '3f9f872251375969f00d9d87be15738d2f19c8f876d07fc5760d80295d3715a4',
  '3ff11371314c30b895cd7ed965305c4c44d7dd53ee19aad106a7de3f4dc42f87',
  '401a212bab41ef4189d5e41e39307e16f5a8a8815beb12a84fa9fe82b9b1cf3c',
  '41688adad0bb74354759e0d0dba6c42d1cddbc5689c89e26154c3bf19c738556',
  '421997f971eb539f48a6842820b6e34402f7a4678449893c44e692ea4ab95e60',
  '42500de4dfc54661dc6bcb3ad05c42614a2296ca3bd2433d68f4d7cbc6c6b7d6',
  '4296bbb1378e7a5b4b72fe4782d9f41eded179934c6a891fc480d46d5aa4e0cf',
  '441fe68d08332965afb38974a0a894b1ad7d3b84aca99787e14b15432a760f49',
  '456afddccc1dd16943b04f53c049c2dffa8062cba68fa57a78415adc224a8d6a',
  '461ecf78cf29ae94ff34ab6c79503903e5d5e70ad99b4130967091d4d3368e3c',
  '462c067725a5225baa3d0b7b34e651577cd5667997ca7b9ca14e24b2ce98f26c',
  '4639a85b772f462bdcf1ad682f02a63be32a736b4c730432a8ca75dad69dd566',
  '46c2e325233c9d92f25252ba89b72840f3c0e1974eeb80c27cea788b41c6f142',
  '4735a61a295852133d0a63244b8ae230c021b47d2be4e4a0c1f608d565c31368',
  '475fdec71f84a8c76c293084292c25731e3f68c0872329564ea9635134ad5a3d',
  '49c06b3336453be922131493b8272dcca41a0ec57a9d9d3c288181a441de0bac',
  '49da618803f45f3f6fd975bb91edc127b6df80bdecfed45cdffb28b131f2c353',
  '4a8913d76c78ada77763c673a150344a57ed129a93843d73f416065d7d8909fb',
  '4ab8e825052ac927f832e25730ffb0346804006498be243fe2410a2f0d199dfb',
  '4bc4cb3445f76ad37193ea21d872d132a9c1cefd646d3275a79647916dab27c5',
  '4df3af0e9acd1a3e0911539be68ac7015ee46d9fbb5920c13f19c822cd51ac7c',
  '4e4bcd472b7f77ba1cbc3ba0fb9cce6eddcba5c8851c77a398eefeac0339a494',
  '4ed9408e021b236e93dacaf6548c7cabc4a37d0954f1653acc7a6e32d47f9629',
  '4fc0babc493267f614a2a5ec10cb8774c815a53deb523741cd03de6439b9ee9c',
  '4fe23537018bb89fe2614f7c3a03c7c8513b77159240d379c42a3d4df32261df',
  '4ff79aa24a666eb9252efbca8cf447a9b323bd83a880b9612a642d41d295695b',
  '5051139705fed0e16a033dd350d832560ff9c24e3a9961460e445f65598a6011',
  '50c042d6955ac44cf5fc836069a3ddfed501a9b881d0636e6b2f02cf074f3ba2',
  '51177a253c9dbc31e2f2961d67b0c4da93a474967352a6484b9728c54b9063c6',
  '52179159d76ba481b3d0784ad41a2aac12f2feaf1fa7fcae94dbdc39839ad41d',
  '522941740b9841bd187f5e62defa509373482d4bf12c6acab30881456a916292',
  '52f4832cd3d1943291ab04477f989eac0e70734b0a19c46ceffee62dd79b0f65',
  '532fb17aaaaf6d8153c3b0c06588bd7d22f25432c034dc73cc3efd0b434c4de8',
  '54574d47af93eb013442236b3f53b57b203ffa8a8a21d23ebd7a736178c09d8a',
  '546d3cdf90e2db4963d37830656ae62b42d7b6a6534935905325de84c608166b',
  '55f68233d1143355fa2957ac8561e0631ddbdf126a16619d34fa7efaa5926423',
  '560bcb49b357f32ce52f9846eadd4e30e5a194fc01c8c38a7473265fbdc00925',
  '56327acfe1ee6d1513313e6e39bff0ff2d54f664f3b0c2d0a67d270cdf0ebe02',
  '5647011fd94143ad9f39ff4155d69c949cd24b566908a4d54b2b60570fb175d0',
  '56d9dd2d9e8031d5a60d5a47c1d685bed7212f07c5dbafe6540fb590d0b309f5',
  '57355cd8725c104be29f86aba4af93fcfe172bd7d01e62a2d6c0c5c18d40c47d',
  '5844259648f7bed993c7a845906d02ba9bc567c3b8c84d69cade56cefa2f3d52',
  '586a73a3673d478a7d75e17336536906ac463996bee812d3387586408c1d2844',
  '58a2a1e6c23d3181fd3d30704631ce2445701437661dd967119e5a3212f0b5b5',
  '58aceac89ae0c6651d6f07f12718028b979dcedd3058d45853211a2ac6cff227',
  '58b6c77d43a5f1238e2bd2495f8fe8bce830d937c8289d718bcb3816e17a781e',
  '591cc424e6077238820dcc963338667c5a64be1a888e1e2f90627da149c71d60',
  '59b3ee2cf6a7b97a8000e72960fc394a0ef7c53bbdc3e0544f6809f3926ecb77',
  '5a6e56802d882d4a905ddd55b1811116ec1487fdf07212e3b93fc184f18a17ed',
  '5a84c79d0c9a127ab2bb73af1546bea1a868352f1a7049b5fd007b15371aa944',
  '5ab1a4dc00d7c6f85c20c6f441a64cc33fd3cffe3862c8a8b52e3ea4f3be928c',
  '5ad6aaecbc1d3a206231eeddfcdbdd8dabbed071753f7370209437317c07906a',
  '5b3c4d9a1f97c8f982714d2327eaaf3168895617f81cfd0eb936e3a7bdfe499b',
  '5c724093bc8ebe65db4df4451cc5ec8da7af62dd3e87995f8a8d8d215547f460',
  '5caf43451294e8e162d361ee996410ccf7da2c80566e237cdae9b3fb060d4187',
  '5d57af0c9c184049807631aa92e85fc5077fbae5d53f380103a4ee58541c5cb4',
  '5db3e1dadfcdb19e69d2699dee80dc222fc2720647ea39ebcc3752f19e97ea82',
  '5dda4dc5a53ed8c6263917e9364be12a3d430fa2c1cc472eb65e8526494abdac',
  '5f82673873241d233049675c9a55f8f208762ed4bd03be90e5df2864b7bd67fb',
  '6060eb8e5701781916d2542c6d3f849f996e4138efb18cc086c2dad358ee73be',
  '60ee00bb29c457638ef2660b43242f83be36c3672a8c9f611d365ab694ba8b6f',
  '61870ee0ca8b639ca66804251e3f47b8a924adc26294c244ba1475882a8906c9',
  '632c433f4d15e6107f8c1089e3ed458aa86c6fe8a90f86941df8d18c307d6eba',
  '650838e75bf014ad6b6d902b468b964f4d2718baa4e1de9068253058671f232f',
  '659154a8e57b077b4dfe30616cdb32e51d6183dc2836b9b2c81ce4d9874318c7',
  '682a6a6facad345e425b83394809483c9bc4a2fdefd74db91e874bbee6cb512b',
  '683b7c6f59a860ba13fb949a2f549f56992eb639bbda7312d49e912081d30918',
  '68db931dc4d1f2f475f2ba652828542896f2fecd8d7fbee1c91fd77f308329ff',
  '6aa2296a8c11a18eac7dae84c7cff617969f76d5c1588b72153c9b6f0e15f51f',
  '6b30042b45dddf9c41e157a2f84c9d53e585a87c2e064037ed53456b45645382',
  '6cfd8b7696072c246a6d601abeb307b9b8fa0649222ec7b807e96e0f8ce26220',
  '6ddb21004c28e7aa272dd8375818c0a3c6c3c633917ea31b7d99d435d1e12e29',
  '6e987791bafd154d969cb6dedb683ab858c8388ea2cb21c34f0f1f7ae96c91ba',
  '6f1dac9ac4d7e784662b50907b7d3bdf7fa3c227d12bc0861c44ef651d13ce0c',
  '6f95bcfcba55b8d2340ac8ab91a288c1b4bd0b55718b087c08085f53fe61daf3',
  '705f4947b3deadbef8d2d8305dbdbd54fdd956149c4b8a4f153d502629179a57',
  '70f27cdd2c6beb946db93299e48a1202cdc8f47a95d255596a40b0c58a38c236',
  '7322dafbedeb5d0086677dace39d3f564073fed58394c01aa377aac14b85fc07',
  '7390ef55e1fe5ac438a76a27ed3514b9c34271f86e2655cc714690bb636b882f',
  '73a2df55c8c7e9749a48b5a410ad008462deda6484c8575ba188963084f7b960',
  '7400245e4f84db989f926ff5d8b7a42b770f36c35fc4fbc154bb8e112c183b6b',
  '7413bd4f71c25b1039bde549ab9e608bf10e8ff29abf5cca0cbc0f16401f7290',
  '745e2f95828eb6170580563f6e511e6da3595dfb26b832fd5229a1e218b7da24',
  '74d0b48a92c9d2d73ac26d0aca06ebd33bb0a642e012d3ccac230eaa710fd6ed',
  '761e5b669b5394dc1975158639e75030b34d5e5b62f73f17715c9d63c02abafd',
  '76e0b4dc68ac1b30f77b3e5aa88f9061e5d9ddad567c5005b592859d343aae80',
  '7716950707a0f6c9899764fddebe3171c3a9a00c267faf045aaee470c37ec008',
  '7791bce6ecb5aaacd684a1739ef24c7ffdb9cebfb7552d5ece1acfa910edf30e',
  '7816cf5a262f081ec8e2629566864ce5c0a6c7d5bc5b7648b9152ebebbaa402c',
  '7821be05fa4fbee1b07a56f8cb606ed8f6e54f382e1f5c8dc0d24aa61c465558',
  '7926960e9e716718cd389e4a4f24875fe6ce56fafb4ef8cf07e3b1ee660966c2',
  '797acc90ee67680d715328a5eeea54eb1ffaf0b3b6d7ae56fd3bd36bcb405ad9',
  '7990dd017424faced520f277721a7b0e9cc1ecabf81d0a9b76fbfa07a321ffe5',
  '799e07aeeca814b081d816e2284066a59c7ee1e55ab43f228561dea15b02d718',
  '79c1e802b58d698dbfc2ef38928366171b1ae5162d7da33f9824843529891dfe',
  '7b2c239864718ca07ed40575ce99c4be06a4f04aa322260819b8002ba407a675',
  '7ba89bdb329bd1f96164a698c7b2b43bde8edb6d44adc97f3dc319ad6f42368f',
  '7c5b50f65b1a401a11382206878b8e7aa8fd7b406e803b8ad990f6017566d803',
  '7db10f015ab9f1f5bc04383f6c58c9e054db997abaa299e1a829ce90f2c61c4a',
  '7e1a8fe9ecdf22e787b812017e1f60249c6e36f219ac64dc9ea9d96917b0b0df',
  '7e4317078de0707f9dd8d588bd17925b37ebbb83b5bdd04f1cd77fcc648a9193',
  '7ff4c40db753881a63a7234767342d4bdb96a47b6311420cbf823da2159c04fc',
  '80637d249f54ffef6642fdb93efb31e9ae2814e6d0b159e19cb7f7bb60942776',
  '816296c1d09f0be5a72023a0d716499163354350e08ca50582ddac044863f03e',
  '818728469320c95d7f265ef2e6e31945e44bcc861295def13bf5f3c756fb8c26',
  '81fd6e05315340b18485a0ed20f9bd226807bdde9a622a0afabf97118187fbe8',
  '838f56ab01129e64eb055a2f84042b6ff06183189b65f6ffaddd12d4773ba0c0',
  '83fc8b37db6ceed573592e2eea474aaea10bc9e596b556c917919c61fbbdec1c',
  '8447432f64daeb88a90cb3159d804206196e12671a72cb0e98e05eeaa5c09ac5',
  '84de9a1dc5438b652fac863a991ad6130a18528607a95122a087803aa4e0adaf',
  '858b425dd61c2d8a986d1b554cab7b2a154edeb7d1b53b5b4e4f91f67c68e598',
  '85ee5b171c6dd582c2cbca990e7313678c94e10dd2a82989d217924ed92947bc',
  '86534acf19ebab3a1c42a044e84f34f609959c5aee558a0c9c02cb626b1a85fa',
  '89554c314b7517c5fe9837e1ecee59e16c926830ab87c8a783933d29657e2b72',
  '8a6ef259691a937d79b594c210639d0f2d96c75218b0b22d071008815d33e98f',
  '8b7035fdf9875f1cb65b5a4e1ec5c642e122e38f27db27edad7e9334ef66e74b',
  '8ba5b808892cd5ea7036dea9a3c229ad34e04bff7ec046464df3cd10689c2a28',
  '8c6b3b63bee92612f7778784fb77bbee41731ac4d87f2a2d092c7b27f707a73a',
  '8dc06a10c25638c794f0f3f140df032dff5d0511469157cf5ea8d40ded4c0695',
  '8de102f5bef745222b5b620763366037cb203b25989bc40359cb112cfde01602',
  '8f1765dc48fdd9c27457c3c104b55952aa822ca88ca0b7931e8bb6b5438b87e9',
  '8fd4da3a9196a591719191755ad2c316329795286d6ee94639f143f026ef56cb',
  '90420c9827cbd15bcf3b9e5351692e47a8a145d4abf93d6c5a8bdcec37cf9b2a',
  '90b1e4e6110a9462c86ad425a13a7d177305c2745baa16fc1785aefa3e2c54d5',
  '90e56dd1cc17a1c7824d8722aa93828682bc51e46b290b13bb8e6f31ecc9b487',
  '90ef5be47ef7bd7238f20d1adc125f8a4493f6c1cc79192821934108c696391c',
  '90f286e6a76f3d93a8ccde5593b0ac6c302fb2e433a820e42a0f7f3b70b1ac78',
  '9287c0c757fb5d787b29117132461f3abbea4277ef78a71fbd304351b6d10a3f',
  '92d7755b76c4435b576f9f22feeb4c20b6649dbb282c1e5f0d88ba25e09925fa',
  '931b4d2cfa03e75848bbe2728011c6642750f613a0b3fefaf5ef60122fe072c6',
  '93a5378577ce32a2da047314564c02b7173e1164d83bf81969241c64be921872',
  '93c10d936b357a94baae01ae481f3f2a1b8742f568c4cecac066e44bb20524ee',
  '946ca5238e507b8723ad0d6d3c2ae906b5582a0e29ec24504e3ee031b3ba4d94',
  '950d0a6164d4d9b032cbd85531d0c481eb11f00a72c4a799ccdb4ab48d807b5c',
  '95a35131aeddd23c02896390b3dae4f68f0ea6af90f78891fe3ffcf5e642570f',
  '95e2ba496997c757e2f351804869aaeaa759915a71331a45d1b22f83aae71bf1',
  '9665cb2f97d9a0c0973333b14f73463909acab8c128342fae4d83b2ef00793e8',
  '973c2958f3c2f05cfd3f192bde0e0c1c59c4ffdb4855c5b6dc0c329c58e93abf',
  '97e0d6d66a73a0046a42e724fe31f891e8ab35092fd8f7edc10076663246ba01',
  '9867064a6dc31d648aa2a407030a6d1f20d61cadcb0af75557253bf86fb4f1af',
  '99db7bfaaf9b93db7cbbe3e29137639837eb439aacd66f1c0ac54290371f3b2c',
  '9a7528745a95c5dd551e0c973d9cf633bfbde976ee84d0201dcc1d3f490d4feb',
  '9b60b2b590b7649634c088f4a80eecf8930bfaf20bbf2da02bc6ba6ddba73f3a',
  '9bacaafa3df2f947d5e2b1853d6b886f975da79a78856ae32b416f64ecfff0ef',
  '9cd7bd6ff6f6e7c487d1606d26e25a889cd09186c445f30f5141c91525796660',
  '9d06038e3a1db6ed98f79b266b17a57d0a69cd183ba364754e19531280ef75ae',
  '9d432a9a1d77afee39c43cb59684743fff505ee906b7dcf9074a09bb3982a723',
  '9f160eba072418fbba54a4e46751df54c85dcd972f24bf650fa00cc0a45eaefb',
  'a036e96f822ae8c6ea6caa167282cede3392bd9cd8cfcd6e636a9e2ecf37108d',
  'a1256642c2294e884c7b5a5b67770fd38109aaba144dcaf30fde9392dbb49518',
  'a1b8e87138e363d089e3b3dc55b47c288e0518737088fa0fea8408a3b810a2d4',
  'a20f69083ca1a1a8fe18ad59876729d3de27b19a5f87086aa540a9f76abb4cc1',
  'a3f8db968fc55fa28a5d43a6a156549ca5dbf6a2418b1f4038ebd25980862e86',
  'a5b693a359918816e11e02ff09c647534faff0388ce7ff4a920a9509f791a9ee',
  'a7b0053dcafc7461a1bbe9b05ef7e3692b1254212dd6d6400d49954456cbc82f',
  'a8a5036c99ef74c8a7adc03d6c1c2bf5dcc99534f0189db6a1d9d81fca576230',
  'a9c2b61b49284025e6049af043b03fddebab6f2317aa87fd3677931b915ca75e',
  'aa84a3731d6e4f29ae240ba298198ce52d26699e69c8f0ce78b76188f57c3820',
  'ac7047e04f348f7c682be985abe88dd612fc7f47fb40066c12d71627cbd0e3e5',
  'acde91e909c1dbb3ff0b0c4256b27355b9260aee5f6c9d8452d05fc26c6ba5ec',
  'ad1bf5fcc56443fcfea6c2ce1067c69933afb1b3d2b8709e975d5d78ed496f50',
  'adcb7f8cd9113673f566f7d3185cb054beba8e6f14f51c0269406ca10a92210d',
  'aeb6b7bb795e6870af1607c8b0c161249f5ef28646eddc038fbd537f03851295',
  'aee667e7cbdb32ad6480f8616d92b93e6b16915b27af658f0a383f1a491ec2bc',
  'aeeefe51d095172474347b72fe111914969c2e333e0e9844f2a05b4bdb9281c7',
  'af3904f14cd359fb1e6280b977b175501de59af82f1578af6558834193e188b2',
  'b13b843c116be3c11ec53bab0299fb87bd14c65d87d7477c367781f4d7233a06',
  'b3a7aebf6b8b9fa50372c9698bc47b369126949aee818c2062afd8d4b3fbef56',
  'b3c2f58961758d17a44a06f608d20482a4426abca9ec0d0c53613c1d29efc251',
  'b41f6bdfb7a5ec036547da24659eaaa4c5eddfa287282e8606aa31cf5c3b92df',
  'b501b3e25c3a4dd1fe448b5eab0968ed8d94092f4e7eb9f875fedf66857fce9a',
  'b53d1059937fa8405dac98720c77b4df5f9d5eb60c5c5e65485a5982adfe4e3d',
  'b71b558a81426ebbf4dce401e79f0ad58c99edb510cf26ae95235be5852c6288',
  'b78b941e53df84d352c9d79d6df21785bc273f64d87382e7c2cb16d588f1e524',
  'b8f165097afc042260b3cbb49443a7775825ee4344523fe73747d10f7537f7a4',
  'b91d686ffb835ef96c843c7bc889c0283f12ee70c5becc06f869efc3ebc9d035',
  'bd66c4ec445ab4ef655fde8b76373b0310d150219b6ea02349366726c5991bda',
  'bda95237dad357320d2c84ccdd4615e788555bd40d35035b1e648c2d1878df76',
  'be0d9bd5ff6a02237e2a09812da50df58c62449030e59327e0e1da7d741b21ab',
  'bf480b15300b73ef430bf27c8f7a57d5bb374e991c923845eaaeedd7ec0fa147',
  'bfb9ec911e46c2745d433a42bb89028c0aec836c05fd682af609d9552e4112e5',
  'bfe04c8f3a2fffe8a9e27d937060bc8da345947db94d95fe6e1b25303668ed94',
  'c0d8445625d3cccfe13303c2f7799fd97cb3134dc2b89ea8e39e6cd4668c0c88',
  'c17f1a27ae96cbefe2495c27cb0882c8d5802acd1f58b4e588667df0d47045b4',
  'c280494069c9b33d12bc771e9999a16ff1a62920bdc03eba5cfd41358842028c',
  'c4ba5801eb975c0c2846514cd63d68b0bd44afee9e34beb9a05dbea33a8dc624',
  'c66c68bb75462e8d5bf2c38977b15429890fa40878b8b82ecae8a05dcf926cce',
  'c7036c0167568ccea5df0f47d5867fadb875a45673f4d19c28f418e8f4c9c391',
  'c7db3ac08591698fa8932c8ccba49ca7e83bb5bc9e6a3064cfa2141ef9d19009',
  'c8c75c9589cc0fd6a63e4111b9f9faff831d1a33ea30ab67ce6909a4aee521ca',
  'c924afc5dbfe9cc557bf44c05a5b7d93ad060ee775c1570764ef577d936b604c',
  'c9b9483a9d937b07459884a1e3791bd77139505dd4c04b402849c18612401f44',
  'c9ce9b8ba7282c323759b43357436603cee930608fef2c10cedb0e08a0d18b5e',
  'ca45ac69e19ab930295eb6233b2b60df4e0f97c9afc67699bc6e1984649d99cb',
  'ca77cf3a6c8731df9df80d5cb90bcb4d7a9cc3c499c1ce3dbc119f4650daefc6',
  'cc9bd6d9651af682704f6bec33656051de916c6eb29c13282e394e15c25fbfee',
  'ceff05d97f293af73d20b7af3c1c0c294284182c3721481efbeca489548b9bbe',
  'cf00a3065d9348b4ff70e588d59fde51202755ac2be233cb215bc4a65ec1f568',
  'cf56f791bbb7d3be17453f3fb507f4ab84b09dc740c9e567e5c5a20df6f08c0b',
  'cf6922b1a2587f2e4116560863a2d954e6c7ac87ef67476dfbe63ef11747b487',
  'd03535d63f9defc2a9f8de68762c5ffd021e790b89ff0603fd22cd2db93e7c61',
  'd168da62c1a840df4daf70176b8f476cc2ca7b5a415ee25b9283bb3d647844f7',
  'd1d861388054144ae5f4e2c2a0d6fc0c32866c460bfa06555f065e26c91b8512',
  'd2153630ea8c81241bccf289f4cffbac1de5f204699a798b34932c2477e19444',
  'd2ccb04befe1576624c2cec91873318d2cf9fe5faed50270294f646c3418451e',
  'd31b285661e8e4047959dc4df6f21f53b9bfa50cd6608f4eee994e04ba081459',
  'd3b8dc7c45e4d6f0ea4ffad2aebfb6b9709d2a8eb33eb80efd1464737002ec61',
  'd48b058b46a412253d0bdcd3615ef1e6c87da019b0c417188c4db74011ab9078',
  'd5498b8cbd35de158d749e87ed3c65a8917c436d6f9a4ebf3cbf03ab4b59cb2d',
  'd58d283dbea6cd30c6bd7a7b6a4c7cf67111b196caf7af0bd7ba1f424bd40e5d',
  'd619e407384b1ea811698488be279324e5222eae183ce64afe7ccd744ab3d7fb',
  'd66aee392c125050bd2cc07781e0bfc3e4c7d9c159c2336da6995c212970f710',
  'd6bc74daaa65c673bab328432e6ea24b62449ce06566c006c4b5b7a85def25f3',
  'd8394e1df5ce89429152daa20eac3caa32bf5bf8f8528bff79455b076c8fd178',
  'd9d3666b9c455fc77fddc172922a3c79bca84064029a27f6eab064e831b8a778',
  'da61aba94a4a951557e00e19873930d721c0f37f2f95536b241d64ece70a0b10',
  'da794f6a52e60a3d5e368357f1f356e013dcff6e03b862b7ae522608fa7ac307',
  'db975a9d7522ad1b0ee8b281e52a1f44049dd0d651320a8469e1717ee5d5d910',
  'dbba894ed208c92114dccd5019170ec7a1d30f7807d87e1c9f2a8519665fcafb',
  'dbc13c45a3b7047fed90ead17604722251ea1678090e68d32b94fc828d3b7be1',
  'dd72392448164009bb72b7bc0dd80a1b20c12dc8d772b39e96c5888b45315c95',
  'de1476eb998782ebcfc3e116c5b09c20d294890e7b47ddd0cc3fce14e0932837',
  'de22253353df4f3824cfd1d18532feabc76ed1bf42a63cc7d1d346df1d996ae9',
  'de3e80bf1cb5de54490480c685e7bc599ad5b46edcfa4bec1c13aae5ac19c916',
  'df13b18ce37bf183ec2ac2a7ba57caa5e549959735724018aeba8bf0b871a299',
  'df14a602b56b7492b0044570c7832aaa3508e60ebe1e945cae20201820496b85',
  'df5f277831b62572ac581d6973ed116a1d6a686f9cfef27a2f49b2c89487bb40',
  'e078f488a468f1d34b55f11e9a7b61ba9adb133aa48eea4bb7f0ff8f18759a9c',
  'e08fceb04f7a2613ed66901a996cef303b54b14934bf8d7a9e130923d0ddd8c3',
  'e0c1d19e2cf4ca2fd5bea3c6e538f9affff40c1c675e01255d2e356bb083c58e',
  'e0d5d5b9f67ac2f0dc8e04f24a39b7906bc585b73a1be08253933a1433a841e5',
  'e1a739592ebae2cd0875bab82a8d1c75ec8a30a539dbb3cace217a90a2203d4a',
  'e2c8a8239c367dacca35b8e8f02401d6df02cd5b4c36fc953a3ef5206df405e9',
  'e2d68a4121db4e4ee3fff32888ed6803acd368866674d27c1982603e5c5779a3',
  'e416b2893cafcc503dcf18c23a038ecf5b9d35ed205f02250b37818d70fbbd8c',
  'e44478ac6af5cd0405c31e0a43365dbcd130b8eb61f80393169b5c011ee7e949',
  'e47de3394f741ea4e094eae8372a03b9a2c96f9accef96e2254f96a6fa5b8c4b',
  'e74166a70bea96fee50e411b5c59605e8703b2827e022b3e103bf22b4289c619',
  'e7e50d462635ee8cab77ec5b9263eebfd16bce7f4ab20108f20be36d607ae276',
  'e9243930aa53dfd3652ded28c72d6489aad23ab17e13da991399cfa5d2d2b355',
  'e95d8a5f04250ed7250aea01799b7bcdf46b8942e021fd41bfedf77dc8382083',
  'eaacee56966d4c055ac118ee4ff77141da19a62d494a136b56c18ef6ef3d724b',
  'eabf176eb5b11351d9ce6ed9b00a8f303646a2ba2938446a5dd2c1e087ebad49',
  'eb313a1c702d078e9bcb7bf66e21c045808645bf90baeff992e604b4ab887456',
  'eb58f7a23f32d8588884216e94a77de145c01376a86dd7fe29547a5c51a69460',
  'ebdfd3bf89941f34f8314993a9348db88bc1e24a74d6e2a781d1e4a6d9697786',
  'ecd62e469cc15f5a84668a29e89af94cd548cfeb38e806a26a2a82d246b69b39',
  'ee3221529eaa5d073f5037856b21d2de79a85370d3d8bbd9df67a856e184ff84',
  'ee824ef3c36dbd93f7b6ec5e62e65b2c914deba9d21511807ca567aa3996f41a',
  'ef519fd399d5797b1e5d78855257109256ea8f3dd34f4ec47ff0f40eb29e8eba',
  'ef7efb2c290ff2494ba0423e42e08fbef54fbd0b712aca7fd0f345d6c3d7b9d1',
  'f023700eede9af959a33d5b810ac8a2d06a0fd62c4b767865b00e431c0bc7aef',
  'f15d896e030f260c226d7f86552fb4788eae867a21fc741220c24719307f6d76',
  'f222eba53c928ca43fa4ee6b8173e3fa404ffcacf4553c501bf29e452ca4f3b3',
  'f77ee0a55c73069e69f70798434b807ca0ee117ff125398f54d01be32bc7565d',
  'f80c293bad99310bdd14b62fb9ddaaecf322251659868be3536b34bec9893e01',
  'fa400214e5e6a75eac149566f09d8d07ff430775863c8323ac59446fb293aede',
  'fb4e1614c66c080f52b66b95e5080ea954c665b27cea661821de54134c397a17',
  'ff038954aafa386143908381303f3cf4554ac0cd6bbc0b64b0a5818d38132734',
  'ff87300071c039547c53bfc13ac711a11367ce115f19ddb2589d752a76db372e',
]);

/** How a reference is hashed for that comparison: line endings normalised, nothing else. */
export function seededHashInput(text) {
  return String(text).replace(/\r\n/g, '\n');
}
