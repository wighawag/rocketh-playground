# rocketh playground

A site where you edit Solidity contracts and [rocketh](https://rocketh.dev) deploy scripts in the browser, compile them in the tab, run the real deploy scripts against an EVM in the tab, and download the result as a hardhat-deploy project that runs unchanged with `pnpm i && pnpm hardhat deploy`. Nothing touches a network.

It is meant to live at [play.rocketh.dev](https://play.rocketh.dev). It is being built: the design is the spec [`work/specs/tasked/rocketh-playground.md`](work/specs/tasked/rocketh-playground.md).

## Where this sits

This repository grows from [template-svelte-shadcn](https://github.com/wighawag/template-svelte-shadcn), tracked as the `stem` remote, which grows from template-svelte-tailwind and template-svelte. [`TEMPLATE-TREE.md`](TEMPLATE-TREE.md) has the whole tree and what this repository inherits from it. A fix that is not specific to the playground belongs in the template, and comes down from there.

## Adding components

```bash
cd web
npx shadcn-svelte@latest add <component>
```

They land in `src/lib/shadcn/ui/` per the aliases in `components.json`.

## Developing

Node.js 24 or later and pnpm 11 (the exact version is `packageManager` in `package.json`; `corepack enable` provides it). [Zellij](https://zellij.dev/) is optional.

```bash
pnpm i
pnpm start          # with Zellij: the dev server and the type checker, each in a pane
pnpm start:pnpm     # without Zellij: the dev server only
pnpm verify         # format, type check, unit tests, build, bundle budgets, e2e: what CI runs
pnpm test:export    # installs and deploys the projects Download exports (network, minutes; Foundry for the Foundry export)
```

The app is at <http://localhost:5173> (vite prints the address, and takes the next free port when that one is busy). `pnpm verify` ends with Playwright's e2e tests, which need Chromium once per machine: `pnpm --filter ./web exec playwright install chromium`.

In a fresh clone, run `pnpm exec offshoot tree fetch-stems` once before `pnpm verify`: one of its tests compares this repository with its template, and fails until it has been fetched. [`TEMPLATE-TREE-NODE.md`](https://github.com/wighawag/template-svelte/blob/main/TEMPLATE-TREE-NODE.md) says how the repository takes an update from the template.

## License

[AGPL-3.0](LICENSE). A project you download from the playground is generated from the MIT-licensed `hardhat-deploy init` template and is yours, under MIT; the AGPL covers this site's code, not what you build with it.
