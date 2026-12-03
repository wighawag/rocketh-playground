/**
 * The project a reader downloads: a hardhat-deploy project, ready for
 * `pnpm i && pnpm hardhat compile && pnpm hardhat deploy`.
 *
 * It is the template's files (`web/project-template/`, the published `hardhat-deploy init`
 * template) with the reader's files over them, less any starting file (`STARTING_PROJECT_PATHS`)
 * the project did not hold, so that what installs is what the tab held, and three changes: package.json's `workspace:*`
 * becomes the published hardhat-deploy version, every package the playground also pins gets the
 * playground's version (what ran in the tab is what installs), a package the project imports that
 * the template does not depend on is added at that version, and the README opens with where
 * the project comes from, the commands and its licence (MIT, the template's). The deployment
 * records are never in it (their chain only existed in the tab), nor are the test keys (the runner
 * puts them into the config at run time, `runner/compose-config.ts`; no file holds them).
 *
 * Download for Foundry (`flavour: 'foundry'`) exports the same files as a Foundry project instead,
 * ready for `pnpm i && pnpm test` (which generates, then runs `forge test`): the template's Hardhat files and packages left
 * out, `@rocketh/forge` added at the playground's version, and the files `forge-project.ts` lists.
 *
 * Loaded on demand, when Download is pressed (`download.ts`): it brings fflate, which a first
 * visit does not need.
 */
import {strToU8, zipSync} from 'fflate';
import playground from '../../../../package.json';
import {
	COUNTER_SAMPLE_PATHS,
	STARTING_PROJECT_PATHS,
	TEMPLATE_FILES,
	TEMPLATE_SOURCE,
	type ProjectFiles,
} from './template';
import {
	FORGE_COUNTER_TEST,
	FORGE_FILES,
	FORGE_GENERATE,
	FORGE_LEFT_OUT,
	FORGE_PACKAGE,
	FORGE_PROJECT_COMMANDS,
	FORGE_TEST,
	forgeAgents,
	isHardhatPackage,
} from './forge-project';

/** Which project Download makes: a hardhat-deploy one (the default), or a Foundry one. */
export type ProjectFlavour = 'hardhat' | 'foundry';

/** The name of the downloaded file, and of the folder it unzips to. */
export const PROJECT_NAME = 'rocketh-playground-project';
export const ZIP_NAME = `${PROJECT_NAME}.zip`;
export const FORGE_PROJECT_NAME = 'rocketh-playground-foundry-project';
export const FORGE_ZIP_NAME = `${FORGE_PROJECT_NAME}.zip`;

/** The folder the zip of a `flavour` holds, and the zip's name. */
export const projectName = (flavour: ProjectFlavour = 'hardhat') =>
	flavour === 'foundry' ? FORGE_PROJECT_NAME : PROJECT_NAME;
export const zipName = (flavour: ProjectFlavour = 'hardhat') =>
	`${projectName(flavour)}.zip`;

/** The commands the README names, as the spec words them. */
export const PROJECT_COMMANDS =
	'pnpm i && pnpm hardhat compile && pnpm hardhat deploy';

/**
 * The template's tests of its Counter contract. The reader never sees them, and they call
 * Counter's functions by name, so they are left out when the reader changed `contracts/Counter.sol`:
 * `hardhat build` (what `compile` runs) also compiles Solidity tests, and a test of a Counter that
 * is no more would stop it. They are left out too when the project lacks either file of the
 * Counter sample (`COUNTER_SAMPLE_PATHS`, as a bare link opens): `test/Counter.ts` expects a
 * `Counter` deployment.
 */
export const COUNTER_TESTS = [
	'contracts/Counter.t.sol',
	'test/Counter.ts',
] as const;
const COUNTER = 'contracts/Counter.sol';

/** An exact version, such as `0.26.4`: what `web/package.json` gives every package the tab runs. */
const EXACT = /^\d+\.\d+\.\d+(-[0-9A-Za-z.-]+)?$/;

/**
 * The versions the playground pins: `web/package.json`'s exact ones. A package it gives a range
 * (`@types/node`, a build tool's types that nothing in the tab runs) is not pinned by it, so the
 * template's range stays.
 */
export const PLAYGROUND_VERSIONS: Record<string, string> = Object.fromEntries(
	Object.entries({
		...(playground as {dependencies?: Record<string, string>}).dependencies,
		...playground.devDependencies,
	}).filter(([, spec]) => EXACT.test(spec)),
);

export type ExportOptions = {
	/** Name to version; a package of the template found here gets this version. */
	versions?: Record<string, string>;
	/** Which project to make; `hardhat` when not given. */
	flavour?: ProjectFlavour;
};

const DEPENDENCY_SECTIONS = [
	'dependencies',
	'devDependencies',
	'optionalDependencies',
	'peerDependencies',
] as const;

/**
 * The specifiers a module names: `import ... from`, `export ... from`, `import '...'`,
 * `import('...')` and `require('...')`. Type-only imports count: the downloaded project needs the
 * package to type the file. Read from the text, not from a transpile, so Download needs nothing
 * but the files (it works in a session that failed to start, and in node).
 */
const SPECIFIER =
	/\bfrom\s*(['"])([^'"\n]+)\1|\bimport\s*(['"])([^'"\n]+)\3|\b(?:import|require)\s*\(\s*(['"])([^'"\n]+)\5\s*\)/g;

/** `@scope/name` or `name` of a bare specifier; undefined for a relative path, a `node:` builtin or a URL. */
function packageName(specifier: string): string | undefined {
	if (/^[./]/.test(specifier) || specifier.includes(':')) return undefined;
	const parts = specifier.split('/');
	return parts.slice(0, specifier.startsWith('@') ? 2 : 1).join('/');
}

/** The packages the project's TypeScript and JavaScript files import, sorted. */
export function importedPackages(files: ProjectFiles): string[] {
	const names = new Set<string>();
	for (const [path, text] of Object.entries(files)) {
		if (!/\.[cm]?[jt]s$/.test(path)) continue;
		for (const m of text.matchAll(SPECIFIER)) {
			const name = packageName(m[2] ?? m[4] ?? m[6]);
			if (name) names.add(name);
		}
	}
	return [...names].sort();
}

/**
 * The template's package.json as the export ships it. Versions change, and a package in
 * `imported` that the template does not depend on is added at the version in `versions`, in the
 * section where the template keeps `rocketh` (`dependencies` if it has none), so a project that
 * uses `@rocketh/router` installs it. Nothing is removed, the template's other packages keep its
 * ranges, and an imported package `versions` has no version for is not added: the playground did
 * not run it.
 */
export function exportedPackageJson(
	text: string,
	versions: Record<string, string> = PLAYGROUND_VERSIONS,
	imported: readonly string[] = [],
): string {
	const pkg = JSON.parse(text) as Record<string, unknown>;
	const declared = new Set(
		DEPENDENCY_SECTIONS.flatMap((s) =>
			Object.keys((pkg[s] as Record<string, string> | undefined) ?? {}),
		),
	);
	const missing = imported.filter(
		(name) => !declared.has(name) && name in versions,
	);
	if (missing.length > 0) {
		const section =
			DEPENDENCY_SECTIONS.find((s) =>
				Object.hasOwn((pkg[s] as object | undefined) ?? {}, 'rocketh'),
			) ?? 'dependencies';
		const deps = {...(pkg[section] as Record<string, string> | undefined)};
		for (const name of missing) deps[name] = versions[name];
		pkg[section] = Object.fromEntries(
			Object.keys(deps)
				.sort()
				.map((name) => [name, deps[name]]),
		);
	}
	for (const section of DEPENDENCY_SECTIONS) {
		const deps = pkg[section] as Record<string, string> | undefined;
		if (!deps) continue;
		for (const [name, spec] of Object.entries(deps)) {
			if (spec.startsWith('workspace:')) {
				if (name !== TEMPLATE_SOURCE.package) {
					throw new Error(
						`the project template's package.json has ${name}@${spec}, which no published version replaces`,
					);
				}
				deps[name] = TEMPLATE_SOURCE.version;
			} else if (name in versions) {
				deps[name] = versions[name];
			}
		}
	}
	return `${JSON.stringify(pkg, null, 2)}\n`;
}

/**
 * The template's package.json for a Foundry project: Hardhat's packages (`isHardhatPackage`) left
 * out, `@rocketh/forge` added at the version in `versions` (which must pin it), the scripts forge
 * needs instead of Hardhat's, and then everything `exportedPackageJson` does.
 */
export function exportedForgePackageJson(
	text: string,
	versions: Record<string, string> = PLAYGROUND_VERSIONS,
	imported: readonly string[] = [],
): string {
	if (!(FORGE_PACKAGE in versions))
		throw new Error(
			`the playground pins no ${FORGE_PACKAGE}, which a Foundry project needs`,
		);
	const pkg = JSON.parse(text) as Record<string, unknown>;
	pkg.name = FORGE_PROJECT_NAME;
	pkg.description =
		'A Foundry project that deploys with rocketh, downloaded from the rocketh playground';
	for (const section of DEPENDENCY_SECTIONS) {
		const deps = pkg[section] as Record<string, string> | undefined;
		if (!deps) continue;
		for (const name of Object.keys(deps))
			if (isHardhatPackage(name)) delete deps[name];
	}
	pkg.scripts = {generate: FORGE_GENERATE, test: FORGE_TEST};
	return exportedPackageJson(JSON.stringify(pkg), versions, [
		...imported,
		FORGE_PACKAGE,
	]);
}

/** `a`, `a` and `b`, or `a`, `b` and `c`, each in backticks. */
function pathList(paths: readonly string[]): string {
	const quoted = paths.map((p) => `\`${p}\``);
	return quoted.length < 2
		? quoted.join('')
		: `${quoted.slice(0, -1).join(', ')} and ${quoted[quoted.length - 1]}`;
}

/**
 * The section the README opens with. `droppedTests` are the Counter tests left out, and `absent`
 * the starting files the project did not hold (left out too): the tests were dropped for those
 * when one of them is a Counter sample file, and because Counter changed otherwise.
 */
export function readmePreamble(
	droppedTests: readonly string[],
	absent: readonly string[] = [],
	flavour: ProjectFlavour = 'hardhat',
): string {
	const sample: readonly string[] = COUNTER_SAMPLE_PATHS;
	const absentSample = absent.filter((p) => sample.includes(p));
	const opening =
		flavour === 'foundry'
			? [
					'This project was downloaded from the [rocketh playground](https://play.rocketh.dev), with its contracts and deploy scripts as you left them there. It is a [Foundry](https://getfoundry.sh) project whose deploy scripts rocketh runs: it needs Foundry (`forge` and `anvil`) and Node.js. To install, build and test it, run',
					'',
					'```bash',
					FORGE_PROJECT_COMMANDS,
					'```',
					'',
					`\`pnpm test\` runs \`pnpm generate\`, then \`forge test\`. \`pnpm generate\` builds the contracts with forge, writes the typed artifacts the deploy scripts import (\`rocketh-forge artifacts\`), and runs the deploy scripts on a fresh anvil to make the fixture \`forge test\` starts from (\`rocketh-forge solidity\`), so a test reads what they deployed by name: \`deployer.Counter()\` in \`${FORGE_COUNTER_TEST}\`. The tests import what it generates, so a plain \`forge test\` compiles only once \`pnpm generate\` has run, and needs it again after a contract or a deploy script changes. [Use rocketh with Foundry](https://rocketh.dev/documentation/foundry/) explains the rest: deploying to a network, forge scripts that read the deployments, and verification.`,
					'',
				]
			: [
					'This project was downloaded from the [rocketh playground](https://play.rocketh.dev), with its contracts and deploy scripts as you left them there. It is a hardhat-deploy project: to install, compile and deploy it, run',
					'',
					'```bash',
					PROJECT_COMMANDS,
					'```',
					'',
				];
	const lines = [
		'# From the rocketh playground',
		'',
		...opening,
		"The packages in `package.json` that the playground runs (rocketh and its extensions, viem, TypeScript) have the versions it ran. The playground's deployment records are not included, since their chain only existed in your browser tab, and neither are its accounts: they were throwaway test keys, given to the deploy scripts at run time.",
	];
	if (absent.length > 0) {
		lines.push(
			'',
			`The template's ${pathList(absent)} ${absent.length === 1 ? 'is' : 'are'} left out because your project in the playground did not have ${absent.length === 1 ? 'it' : 'them'}.`,
		);
	}
	if (droppedTests.length > 0) {
		lines.push(
			'',
			absentSample.length > 0
				? `The template's tests of its Counter contract (${pathList(droppedTests)}) are left out because your project has no ${pathList(absentSample)}: they test a Counter deployment it does not make.`
				: `The template's tests of its Counter contract (${droppedTests.map((p) => `\`${p}\``).join(' and ')}) are left out because you changed \`${COUNTER}\`: they would no longer match it.`,
		);
	}
	lines.push(
		'',
		'## Licence',
		'',
		flavour === 'foundry'
			? "This project is generated from the `hardhat-deploy init` template, made into a Foundry project, and like it is under the MIT licence. The rocketh playground's own code is AGPL-3.0; none of it is in this project."
			: "This project is generated from the `hardhat-deploy init` template and, like it, is under the MIT licence. The rocketh playground's own code is AGPL-3.0; none of it is in this project.",
		'',
		'',
	);
	return lines.join('\n');
}

/** Whether a path is a deployment record, which the export never holds. */
const isRecord = (path: string) =>
	path === 'deployments' || path.startsWith('deployments/');

/**
 * The exported project's files, by path relative to its root: the template's, the reader's over
 * them, less the starting files the reader's project lacks (and the Counter tests, as above),
 * with package.json and the README changed as above.
 */
export function exportedProject(
	files: ProjectFiles,
	options: ExportOptions = {},
): ProjectFiles {
	const foundry = options.flavour === 'foundry';
	const absent: string[] = STARTING_PROJECT_PATHS.filter(
		(p) => p in TEMPLATE_FILES && !(p in files),
	);
	const counterChanged =
		files[COUNTER] !== undefined && files[COUNTER] !== TEMPLATE_FILES[COUNTER];
	const counterAbsent = COUNTER_SAMPLE_PATHS.some((p) => absent.includes(p));
	// a Foundry project's base: the template less its Hardhat files, plus forge's own
	const base: ProjectFiles = foundry
		? {
				...Object.fromEntries(
					Object.entries(TEMPLATE_FILES).filter(
						([p]) => !(FORGE_LEFT_OUT as readonly string[]).includes(p),
					),
				),
				...FORGE_FILES,
			}
		: TEMPLATE_FILES;
	const counterTests: readonly string[] = foundry
		? [FORGE_COUNTER_TEST]
		: COUNTER_TESTS;
	const dropped: string[] =
		counterChanged || counterAbsent
			? counterTests.filter((p) => p in base && !(p in files))
			: [];
	const out: ProjectFiles = {};
	for (const [path, text] of Object.entries({...base, ...files})) {
		if (isRecord(path) || dropped.includes(path) || absent.includes(path))
			continue;
		out[path] = text;
	}
	if (foundry) {
		out['package.json'] = exportedForgePackageJson(
			out['package.json'],
			options.versions,
			importedPackages(out),
		);
		if (out['AGENTS.md'] !== undefined)
			out['AGENTS.md'] = forgeAgents(out['AGENTS.md']);
		out['README.md'] =
			readmePreamble(dropped, absent, 'foundry') + (out['README.md'] ?? '');
		return out;
	}
	out['package.json'] = exportedPackageJson(
		out['package.json'],
		options.versions,
		importedPackages(out),
	);
	out['README.md'] = readmePreamble(dropped, absent) + (out['README.md'] ?? '');
	return out;
}

/** The zip: the exported project in one folder, `projectName(flavour)/`. */
export function zipProject(
	files: ProjectFiles,
	options: ExportOptions = {},
): Uint8Array {
	const project = exportedProject(files, options);
	const folder = projectName(options.flavour);
	const entries: Record<string, Uint8Array> = {};
	for (const path of Object.keys(project).sort())
		entries[`${folder}/${path}`] = strToU8(project[path]);
	return zipSync(entries, {level: 9});
}
