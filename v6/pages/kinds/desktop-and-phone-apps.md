---
when: something is installed on a person's computer or phone: an installer, an app store, a window of its own, Electron, Tauri, SwiftUI, Android
checked: 2026-12-28
---
# Desktop and phone apps

- **Way:** try it. The core, without its window, is proven.
- **How sure:** the facts are the platforms' own rules; the order is a judgement.

## First

- The core as a part that runs and is tested without a window.
- Which systems, and what each one demands: signing, permissions, the store's rules, where files may lie. Read their current pages: they change each year, and one of them can end the plan.
- An installed build in the first days, not the last.

## How it fails

- A new screen drifts from the ones beside it, or gives a sign that people know a second meaning. Before it is built: `kinds/designed-screens.md`.
- It works only where it was built. The path, the missing library, the font and the permission are all there on the builder's computer.
- A bad update cannot be called back, only followed by a newer one. So the updater is tried from the old version to the new one before the first release.
- The key that signs updates is lost, and every installed copy is cut off for good. Say where it is kept, before the first release.
- Phones: the app is put away in the middle of something, the network goes, a permission is refused.

## Look at it

Install, first start, update, uninstall, on a computer or phone that never had it. How it feels in the hand is the person's to say; an emulator does not tell.

## Try it in seconds

The core from the command line. The window driven by its accessibility names, with a data folder of its own for each run. Windows Sandbox (not on Windows Home) or a fresh virtual machine for the installed package.

## Sources

- [Windows Sandbox](https://learn.microsoft.com/en-us/windows/security/application-security/application-isolation/windows-sandbox/)
- [Tauri: signed updates](https://v2.tauri.app/plugin/updater/)
- [electron-builder: updates](https://www.electron.build/docs/features/auto-update)
