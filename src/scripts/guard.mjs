// The guard's logic lives in src/hooks/guard.mjs, which every plugin carries a
// copy of, because a plugin runs it in repositories that have no AEP installed.
// This file gives the suite one import path into it. It works from a checkout
// of the protocol repository and is not installed to .aep/scripts/.

export * from '../hooks/guard.mjs';
