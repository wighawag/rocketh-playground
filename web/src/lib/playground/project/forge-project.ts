/**
 * What makes the downloaded project a Foundry one: the files a Foundry project has and the
 * hardhat-deploy template does not, and the template's Hardhat-only files and packages, which it
 * leaves out. `export-project.ts` applies them when Download is asked for Foundry.
 *
 * The reader's files keep their paths: `foundry.toml` points forge's `src` at `contracts/`, and the
 * deploy scripts read the typed artifacts `rocketh-forge artifacts` writes where hardhat-deploy
 * writes them (`generated/artifacts/`), so `rocketh/deploy.ts` is used as the reader left it.
 * forge-std comes from npm, as the template already depends on it, so the zip needs no git
 * submodule. See https://rocketh.dev/documentation/foundry/ for the setup this follows.
 */
import solc from '../../../../solc.json';

/** The command that builds, writes the typed artifacts and makes the fixture `forge test` reads. */
export const FORGE_GENERATE =
	'forge build --skip test --skip script && rocketh-forge artifacts && rocketh-forge solidity';

/**
 * The commands the README names. `pnpm test` generates first: a forge test imports the generated
 * Solidity, which a fresh download does not have, so a bare `forge test` would not compile.
 */
export const FORGE_PROJECT_COMMANDS = 'pnpm i && pnpm test';

/** The project's `test` script. */
export const FORGE_TEST = 'pnpm generate && forge test';

/** The template's files a Foundry project has no use for, or has its own version of. */
export const FORGE_LEFT_OUT = [
	'hardhat.config.ts',
	// the template's tests of Counter: a Hardhat (node:test) test, and a Solidity test that
	//  deploys its own Counter; `test/Counter.t.sol` below tests the deployed one instead
	'test/Counter.ts',
	'contracts/Counter.t.sol',
	// it imports hardhat-deploy's helpers; replaced below
	'rocketh/environment.ts',
	// it documents the Hardhat project; the README's own section says what this one is
	'README.md',
] as const;

/** Whether a package of the template's package.json is Hardhat's, which a Foundry project drops. */
export const isHardhatPackage = (name: string) =>
	name === 'hardhat' ||
	name === 'hardhat-deploy' ||
	name.startsWith('@nomicfoundation/');

/** The package that reads forge's build; it gets the version the playground pins. */
export const FORGE_PACKAGE = '@rocketh/forge';

/**
 * The test of the deployed Counter. It calls Counter's functions by name, so it is left out when
 * the reader changed `contracts/Counter.sol` or lacks the Counter sample, as the Hardhat export
 * leaves the template's tests out.
 */
export const FORGE_COUNTER_TEST = 'test/Counter.t.sol';

/** Files the Foundry project adds, by path. */
export const FORGE_FILES: Record<string, string> = {
	'foundry.toml': `[profile.default]
# the playground's layout: contracts in contracts/, as hardhat-deploy has them
src = "contracts"
out = "out"
test = "test"
libs = ["node_modules"]
remappings = ["forge-std/=node_modules/forge-std/src/"]
# the solc the playground compiled with
solc = "${solc.version}"
# put the sources in the solc metadata, which rocketh records with each deployment and verification needs
use_literal_content = true
# the Solidity rocketh-forge generates reads the fixture and the deployment records at test time
fs_permissions = [{access = "read", path = "./generated"}, {access = "read", path = "./deployments"}]
`,
	[FORGE_COUNTER_TEST]: `// SPDX-License-Identifier: UNLICENSED
pragma solidity ^0.8.28;

import {Test} from "forge-std/Test.sol";
import {Deployer, getDeployer} from "../generated/solidity/Deployments.g.sol";
import {Counter} from "../contracts/Counter.sol";

/// Tests the Counter the deploy scripts deployed: \`pnpm generate\` runs them on a fresh chain,
/// and \`getDeployer()\` starts each test from the state they left.
contract CounterTest is Test {
    Deployer deployer;

    function setUp() public {
        deployer = getDeployer();
    }

    function test_Deployed() public view {
        assertEq(deployer.Counter().x(), 0);
    }

    function test_Inc() public {
        Counter counter = deployer.Counter();
        counter.inc();
        assertEq(counter.x(), 1);
    }

    function testFuzz_IncBy(uint8 by) public {
        vm.assume(by > 0);
        deployer.Counter().incBy(by);
        assertEq(deployer.Counter().x(), by);
    }
}
`,
	'rocketh/environment.ts': `import {type Accounts, type Data, type Extensions, extensions} from './config.js';
import {setupEnvironmentFromFiles} from '@rocketh/node';

// for TypeScript tests and scripts: runs the deploy scripts, or loads an environment's deployments
export const {loadAndExecuteDeploymentsFromFiles, loadEnvironmentFromFiles} = setupEnvironmentFromFiles<
	Extensions,
	Accounts,
	Data
>(extensions);
`,
	'.gitignore': `node_modules
out
cache
broadcast
# rewritten by \`pnpm generate\` from the build and the deployments
generated
`,
};

/** The template's AGENTS.md opening, and what the Foundry project says instead. */
const AGENTS_HARDHAT =
	'This project deploys with hardhat-deploy v2 and rocketh.';
const AGENTS_FORGE =
	'This project deploys with rocketh and builds and tests with Foundry (`@rocketh/forge`, see https://rocketh.dev/documentation/foundry/).';

/** The template's AGENTS.md for a Foundry project; throws when the template changed what it replaces. */
export function forgeAgents(text: string): string {
	if (!text.includes(AGENTS_HARDHAT))
		throw new Error(
			`the project template's AGENTS.md no longer says "${AGENTS_HARDHAT}"`,
		);
	return text.replace(AGENTS_HARDHAT, AGENTS_FORGE);
}
