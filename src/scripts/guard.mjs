// The guard's logic lives beside the Claude Code hook that runs it, in
// src/adapters/claude/hooks/guard.mjs, because the plugin runs it in
// repositories that have no AEP installed. This file gives the suite and other
// adapters one import path into it. It works from a checkout of the protocol
// repository and is not installed to .aep/scripts/.

export * from '../adapters/claude/hooks/guard.mjs';
