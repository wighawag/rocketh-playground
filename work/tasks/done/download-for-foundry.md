---
title: 'Download the project as a Foundry project zip'
slug: download-for-foundry
spec: rocketh-playground
blockedBy: [download-project-zip]
covers: [13]
---

## What to build

A "Download for Foundry" button beside Download saves the reader's project as a Foundry project that rocketh deploys, ready for `pnpm i && pnpm test` (its `test` script runs `pnpm generate`, then `forge test`), now that `@rocketh/forge` (0.1.0) gives forge typed artifacts and lets a forge test read what the deploy scripts deployed (`deployer.Counter()`). It is the same export as Download (`export-project.ts`, `flavour: 'foundry'`), with the differences in `project/forge-project.ts`:

- the template's Hardhat files left out (`hardhat.config.ts`, its two Counter tests, `rocketh/environment.ts`, which imports hardhat-deploy's helpers, and the Hardhat README), and its Hardhat packages (`hardhat`, `hardhat-deploy`, `@nomicfoundation/*`);
- `@rocketh/forge` added at the version `web/package.json` pins (so the release follower follows it like every `@rocketh/*`), and a `generate` script, with `test` running it before `forge test`, since the tests import what it generates and a fresh download has none;
- a `foundry.toml` keeping the reader's layout (`src = "contracts"`), forge-std from npm as the template already has it (`libs = ["node_modules"]` and a remapping, so the zip needs no git submodule), the solc the playground compiled with, `use_literal_content = true` and the `fs_permissions` the generated Solidity needs;
- `test/Counter.t.sol`, a forge test of the deployed Counter, left out when the reader changed Counter or lacks the Counter sample (the rule the Hardhat export applies to its Counter tests);
- a `rocketh/environment.ts` without Hardhat, a `.gitignore`, the template's AGENTS.md saying Foundry, and a README section naming the commands, what `pnpm generate` does, the guide (https://rocketh.dev/documentation/foundry/) and the MIT licence.

`@rocketh/forge` needs rocketh 0.28 and `@rocketh/node` 0.24, so this lands with the playground's packages followed to the current releases (what the release follower would open), hardhat-deploy's template included (2.6.0, whose package.json has `@rocketh/node` `^0.24.0`).

## Acceptance criteria

- [x] Node tests build the Foundry export of the starting, a changed and a bare project, and check the files left out and added, `@rocketh/forge` at the playground's version, no Hardhat package, no record, no test key, the README's commands, and the zip's own name and folder (`web/test/lib/playground/export-project.test.ts`).
- [x] `pnpm test:export` downloads the starting project and a bare link's project for Foundry, installs them with the published packages, runs `pnpm test` (which generates, then runs `forge test`; three tests pass on the starting project), and the release follower's workflow installs Foundry for it.
- [x] The e2e test presses Download for Foundry and receives a Foundry project zip holding the reader's edit.
- [x] The on-demand Download chunk's budget is raised, with the new measurement and date (`web/scripts/bundle-budgets.mjs`); the first load stays within its budget (899,400 B raw, 292,390 B gzip, against 895,667 / 291,466 measured on 2026-11-20, from the followed packages and the button).
