// Tests that only make sense in Node: what reads this folder's own files.
// run-node.mjs imports this after test/all.js.

import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import { APP_VERSION, PAGE, PAGE_NAME, PAGE_ORIGIN, PAGE_PATH, RELEASE } from '../src/config.js';
import { b64url, fromB64url, textOf, utf8 } from '../src/crypto/bytes.js';
import { APP_STORE_BADGE } from '../src/ui/badge.js';
import { APPLE_APP_SITE_PATH, APP_ID, appleAppSiteAssociation } from '../tools/app-site.mjs';
import { BADGE_HEIGHT, BADGE_MODULE, BadgeRefused, badgeModuleText, placeholderModuleText, readBadge } from '../tools/badge.mjs';
import { build } from '../tools/build.mjs';
import { RELEASE_LIMITS, RELEASE_SIGNED_PREFIX, ReleaseError, checkRelease, checkServed, isListedPath, isPageAddress, makeCheckKey, problemsWithList, releaseDocument, releaseListText, releaseSignedBytes, signRelease, verifyP256 } from '../tools/release.mjs';
import { BADGE_PLACEHOLDER, buildsTheSameTwice, filesIn, problemsForAViewer, problemsIn } from '../tools/verify-build.mjs';
import { assert, suite, test, vectors } from './lib/harness.js';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');

/** Every file under a folder of this one (or of `base`), as paths from its root. @param {string} folder @param {string} [base] @returns {string[]} */
function filesUnder(folder, base = root) {
    const out = [];
    for (const name of readdirSync(path.join(base, folder)).sort()) {
        const relative = `${folder}/${name}`;
        if (statSync(path.join(base, relative)).isDirectory()) out.push(...filesUnder(relative, base));
        else out.push(relative);
    }
    return out;
}

/**
 * The accounts build machines run as: GitHub's runners are `runner`, and
 * the rest are other services' and cloud images' own. Nobody's name, and
 * words these files may use (a test runner, Node).
 */
const SERVICE_ACCOUNTS = new Set(['runner', 'gitlab-runner', 'buildkite-agent', 'circleci', 'travis', 'jenkins', 'vsts', 'cloudtest', 'root', 'admin', 'ubuntu', 'ec2-user', 'vagrant', 'node', 'build', 'builder', 'user']);

/**
 * What a folder that names nobody can't hold, for the machine described:
 * its account's name, unless that's a build machine's own; its home folder;
 * and its name. Each of four characters or more.
 * @param {{ username: string, homedir: string, hostname: string }} machine
 */
function marksOf(machine) {
    const user = SERVICE_ACCOUNTS.has(machine.username.toLowerCase()) ? '' : machine.username;
    return [user, machine.homedir, machine.hostname.replace(/\.local$/, '')].filter((mark) => mark.length >= 4);
}

/** The files of a folder that's to be a public repository's (this one, or `base`) that hold any of `marks`, in any case. @param {string[]} marks @param {string} [base] */
function filesNaming(marks, base = root) {
    // The public repository's own files are repository/ here, and release/ and .github/ there.
    const folders = ['src', 'dev', 'test', 'tools', 'vectors', 'repository', 'release', '.github'].filter((folder) => existsSync(path.join(base, folder)));
    const files = [...folders.flatMap((folder) => filesUnder(folder, base)), ...['package.json'].filter((name) => existsSync(path.join(base, name))), ...readdirSync(base).filter((name) => name.endsWith('.md'))];
    return files.filter((file) => {
        const text = readFileSync(path.join(base, file), 'utf8').toLowerCase();
        return marks.some((mark) => text.includes(mark.toLowerCase()));
    });
}

suite('this folder');

test("only the release's entry may reach for a real camera or microphone", () => {
    // The page's code is handed the browser's devices by whoever starts it
    // (src/main.js, in a release). Nothing else names them: not the rest of
    // the page, and nothing a test or a dev page runs, which feed it a drawn
    // picture instead. dev/guard.js names them to refuse them.
    const allowed = new Set(['src/main.js', 'dev/guard.js']);
    const reaching = /navigator\s*\.\s*mediaDevices|\bgetUserMedia\s*\(|\bgetDisplayMedia\s*\(/;
    const found = [];
    for (const file of [...filesUnder('src'), ...filesUnder('dev'), ...filesUnder('test'), ...filesUnder('tools')]) {
        if (!/\.(js|mjs|html)$/.test(file) || allowed.has(file)) continue;
        const lines = readFileSync(path.join(root, file), 'utf8').split('\n');
        lines.forEach((line, i) => {
            // A line that only says so in words (a comment) asks for nothing.
            const code = line.replace(/\/\/.*$/, '').replace(/^\s*\*.*$/, '');
            if (!reaching.test(code)) return;
            // The page's own code asks through what it was handed (`this.devices.getUserMedia`), and stand-ins define their own.
            if (/this\.devices\.getUserMedia\(|^\s*async getUserMedia\(/.test(code)) return;
            found.push(`${file}:${i + 1}: ${line.trim()}`);
        });
    }
    assert.equal(found, [], 'nothing but src/main.js reaches for the real devices');
});

test('names no machine and nobody who built it', () => {
    // The folder is to stand in a public repository of its own. Whoever runs
    // this is the check: their account's name, their home folder and their
    // machine's name are in none of its files.
    assert.equal(filesNaming(marksOf({ username: os.userInfo().username, homedir: os.homedir(), hostname: os.hostname() })), []);
});

// A GitHub-hosted runner, as the public repository's workflow runs on one:
// the account `runner`, its home folder, and a machine name of GitHub's.
// The last two are written in pieces, since this file is one the check reads.
const RUNNER = { username: 'runner', homedir: ['', 'home', 'runner'].join('/'), hostname: ['runnervm', '8qn3k'].join('') };

test('and holds where the public repository runs it, on GitHub’s runners', () => {
    // The repository's first publish stopped here, on test/all.js and
    // test/lib/harness.js, which say "runner" for what runs the tests. A
    // build machine's account is nobody's name, so it isn't looked for; its
    // home folder and its name are.
    assert.equal(marksOf(RUNNER), [RUNNER.homedir, RUNNER.hostname]);
    assert.equal(filesNaming(marksOf(RUNNER)), []);
});

test("and still finds a person's name, a home folder or a machine's name, in any file it looks at", () => {
    const folder = mkdtempSync(path.join(os.tmpdir(), 'petcam-web-camera-test-'));
    try {
        const write = (file, text) => {
            mkdirSync(path.dirname(path.join(folder, file)), { recursive: true });
            writeFileSync(path.join(folder, file), text);
        };
        write('src/harness.js', '// A small test runner.\n');
        write('test/out.js', `const out = '${RUNNER.homedir}/work/out';\n`);
        write('tools/built.mjs', `// Built on ${RUNNER.hostname}.\n`);
        write('.github/workflows/by.yml', '# By JAppleseed.\n');
        write('README.md', 'Made on Johnny-Appleseeds-MacBook.\n');
        assert.equal(filesNaming(marksOf(RUNNER), folder), ['test/out.js', 'tools/built.mjs'], "a runner's home folder and name, never the word");
        const person = { username: 'jappleseed', homedir: '/Users/jappleseed', hostname: 'Johnny-Appleseeds-MacBook.local' };
        assert.equal(marksOf(person), ['jappleseed', '/Users/jappleseed', 'Johnny-Appleseeds-MacBook']);
        assert.equal(filesNaming(marksOf(person), folder), ['.github/workflows/by.yml', 'README.md'], 'a person’s account and machine, in any case');
    } finally {
        rmSync(folder, { recursive: true, force: true });
    }
});

suite('a release');

test('carries the app-site file the contract names: Release’s app, the address with a fragment, nothing else', async () => {
    // docs/API.md, One link, The link: "naming 7H2ZD24M77.sandcollective.PetCamPro for the address `/` with a
    // fragment of one character or more ("components": [{ "/": "/", "#": "?*" }]) and nothing else".
    const folder = mkdtempSync(path.join(os.tmpdir(), 'petcam-web-camera-test-'));
    try {
        await build(folder);
        const text = readFileSync(path.join(folder, '.well-known', 'apple-app-site-association'), 'utf8');
        assert.equal(JSON.parse(text), { applinks: { details: [{ appIDs: ['7H2ZD24M77.sandcollective.PetCamPro'], components: [{ '/': '/', '#': '?*' }] }] } });
        assert.equal([APP_ID, APPLE_APP_SITE_PATH, text], ['7H2ZD24M77.sandcollective.PetCamPro', '.well-known/apple-app-site-association', appleAppSiteAssociation('/')]);
        assert.ok(text.endsWith('}\n') && !text.includes('\r') && !/<|script/i.test(text), 'JSON, a line end, and nothing a browser runs');
        // In the list a release signs, like every file it serves.
        const list = JSON.parse(JSON.parse(readFileSync(path.join(folder, 'release.json'), 'utf8')).list);
        assert.ok(list.files.some((file) => file.path === APPLE_APP_SITE_PATH && isListedPath(file.path)));
        // Apple reads it at an origin's root, so a page under a path has nowhere to put it.
        assert.equal((await assert.throws(async () => appleAppSiteAssociation('/petcam/'))).message, "the app-site file is for a page at its origin's root, not under /petcam/");
    } finally {
        rmSync(folder, { recursive: true, force: true });
    }
});

test('fails its own check while the App Store badge is the placeholder, so it can’t ship, and carries Apple’s file unaltered once it’s in', async () => {
    const folder = mkdtempSync(path.join(os.tmpdir(), 'petcam-web-camera-test-'));
    try {
        await build(folder);
        const problems = await problemsIn(folder);
        const bytes = Buffer.from(APP_STORE_BADGE.base64, 'base64');
        if (APP_STORE_BADGE.placeholder) {
            // The placeholder, and nothing else: npm run verify fails, and so does the publish workflow's check.
            assert.equal(problems, [BADGE_PLACEHOLDER]);
            assert.equal([readFileSync(BADGE_MODULE, 'utf8'), bytes.toString('utf8').includes('badge placeholder')], [placeholderModuleText(), true], 'the tool’s own placeholder, which says what it is');
        } else {
            // Apple's file, as tools/badge.mjs took it: its bytes are the ones its hash names, and nothing else is wrong.
            assert.equal([problems, APP_STORE_BADGE.sha256, APP_STORE_BADGE.height], [[], createHash('sha256').update(bytes).digest('hex'), BADGE_HEIGHT]);
            assert.equal(readBadge(bytes).base64, APP_STORE_BADGE.base64, 'and the tool would still take it');
        }
    } finally {
        rmSync(folder, { recursive: true, force: true });
    }
});

test('takes a badge file as it is, at 40 pixels high, and refuses one with anything a browser would run or fetch', async () => {
    // Made up for the test, not Apple's: references within the file are fine, as Apple's gradients are.
    const svg = '<?xml version="1.0" encoding="UTF-8"?>\n<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="119.66407" height="40" viewBox="0 0 119.66407 40"><defs><linearGradient id="g"/></defs><rect fill="url(#g)" width="10" height="10"/><use xlink:href="#g"/></svg>\n';
    const read = readBadge(Buffer.from(svg));
    assert.equal([read.width, read.height, Buffer.from(read.base64, 'base64').toString('utf8'), read.sha256], [120, 40, svg, createHash('sha256').update(svg).digest('hex')]);
    assert.equal(readBadge(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 80"/>')).width, 120, 'its size from its view box where it says none');
    const svgWith = (inside, attributes = '') => `<svg xmlns="http://www.w3.org/2000/svg" width="120" height="40"${attributes}>${inside}</svg>`;
    const refused = [
        ['', 'nothing'], ['<html><body></body></html>', 'not an SVG'], [svgWith('<script>void 0</script>'), 'a script'], [svgWith('', ' onload="void 0"'), 'a handler'],
        [svgWith('<image href="https://example.com/a.png"/>'), 'a link out'], [svgWith('<use xlink:href="other.svg#a"/>'), 'a link to another file'],
        [svgWith('<rect style="fill:url(https://example.com/a)"/>'), 'a style address'], [svgWith('<style>@import "x.css";</style>'), 'an import'],
        [svgWith('<foreignObject/>'), 'a foreign object'], [svgWith('<a href="javascript:void 0"/>'), 'a javascript: address'],
        ['<svg xmlns="http://www.w3.org/2000/svg"/>', 'no size'], [svgWith('x'.repeat(70_000)), 'too big'],
    ];
    for (const [text, why] of refused) assert.ok((await assert.throws(async () => readBadge(Buffer.from(text)))) instanceof BadgeRefused, why);
    // What it writes is a module the page imports as it is: the bytes, the hash, the size, and the data: address.
    const folder = mkdtempSync(path.join(os.tmpdir(), 'petcam-web-camera-test-'));
    try {
        const file = path.join(folder, 'badge.mjs');
        writeFileSync(file, badgeModuleText({ ...read, from: 'made-up.svg', placeholder: false }));
        const written = await import(pathToFileURL(file).href);
        assert.equal([written.APP_STORE_BADGE.placeholder, written.APP_STORE_BADGE.from, written.APP_STORE_BADGE.sha256, written.APP_STORE_BADGE.width, written.badgeSource()], [false, 'made-up.svg', read.sha256, 120, `data:image/svg+xml;base64,${read.base64}`]);
    } finally {
        rmSync(folder, { recursive: true, force: true });
    }
});

test('is the same bytes built twice from the same files', async () => {
    // The second build runs in another process, with another time zone, language and working folder.
    const twice = await buildsTheSameTwice();
    assert.equal(twice.differing, []);
    assert.equal(twice.files.map((file) => file.name.replace(/\.[0-9a-f]{16}\./, '.<hash>.')).sort(), [APPLE_APP_SITE_PATH, 'camera.<hash>.css', 'camera.<hash>.js', 'index.html', 'release.json']);
});

test("keeps the page's rules, and a build that breaks one is caught", async () => {
    const folder = mkdtempSync(path.join(os.tmpdir(), 'petcam-web-camera-test-'));
    // While the badge is the placeholder, the check says that and nothing else; a break is caught only by something more.
    const placeholder = APP_STORE_BADGE.placeholder ? [BADGE_PLACEHOLDER] : [];
    const beyond = async () => (await problemsIn(folder)).filter((problem) => problem !== BADGE_PLACEHOLDER);
    try {
        const { files } = await build(folder);
        assert.equal(await problemsIn(folder), placeholder);
        const built = filesIn(folder);
        const script = files.find((file) => file.path.endsWith('.js')).path;
        const page = built.get('index.html').toString('utf8');
        // Each of these is a rule someone could break by hand, or a build could by mistake.
        const breaks = {
            'a byte of the script changed': () => writeFileSync(path.join(folder, script), built.get(script).toString('utf8').replace('Live', 'Lyve')),
            'script written into the page': () => writeFileSync(path.join(folder, 'index.html'), page.replace('</body>', '<script>void 0</script></body>')),
            'a script from another address': () => writeFileSync(path.join(folder, 'index.html'), page.replace('</head>', '<script src="https://example.com/x.js"></script></head>')),
            'a policy that allows inline script': () => writeFileSync(path.join(folder, 'index.html'), page.replace("script-src 'self'", "script-src 'self' 'unsafe-inline'")),
            'no integrity on the script': () => writeFileSync(path.join(folder, 'index.html'), page.replace(/ integrity="sha384-[^"]+"><\/script>/, '></script>')),
            'a file the list leaves out': () => writeFileSync(path.join(folder, 'extra.js'), 'void 0;\n'),
            "a file loaded from the origin's root": () => writeFileSync(path.join(folder, 'index.html'), page.replace(`src="${script}"`, `src="/${script}"`)),
            'a base for its addresses': () => writeFileSync(path.join(folder, 'index.html'), page.replace('<title>', '<base href="/"><title>')),
            'something to play a sound with': () => writeFileSync(path.join(folder, script), built.get(script).toString('utf8').replace("this.el('video')", "this.el('audio')")),
            'a signature it never made': () => writeFileSync(path.join(folder, 'release.json'), built.get('release.json').toString('utf8').replace('"signatures": []', '"signatures": [{ "key": "BA", "sig": "AA" }]')),
            'a list for another release': () => writeFileSync(path.join(folder, 'release.json'), built.get('release.json').toString('utf8').replace(`\\"release\\":${RELEASE},`, `\\"release\\":${RELEASE + 1},`)),
            'a list for another page': () => writeFileSync(path.join(folder, 'release.json'), built.get('release.json').toString('utf8').replace(`\\"page\\":\\"${PAGE}\\"`, `\\"page\\":\\"${PAGE}petcam/\\"`)),
            'a list with no page': () => writeFileSync(path.join(folder, 'release.json'), built.get('release.json').toString('utf8').replace(`\\"page\\":\\"${PAGE}\\"`, '\\"page\\":null')),
            // The app-site file: Release's app, for the address with a fragment, and nothing else.
            'another app in the app-site file': () => writeFileSync(path.join(folder, APPLE_APP_SITE_PATH), built.get(APPLE_APP_SITE_PATH).toString('utf8').replace(APP_ID, '7H2ZD24M77.example.Another')),
            'the app-site file claiming the address with no fragment': () => writeFileSync(path.join(folder, APPLE_APP_SITE_PATH), built.get(APPLE_APP_SITE_PATH).toString('utf8').replace('"?*"', '"*"')),
            'the app-site file left out': () => rmSync(path.join(folder, APPLE_APP_SITE_PATH)),
            'a file in a folder the list leaves out': () => writeFileSync(path.join(folder, '.well-known', 'assetlinks.json'), '[]\n'),
            'the page naming the app-site file': () => writeFileSync(path.join(folder, 'index.html'), page.replace('<title>', `<link rel="alternate" href="${APPLE_APP_SITE_PATH}"><title>`)),
            // The badge: what ships is what src/ui/badge.js carries.
            'another badge in the script': () => writeFileSync(path.join(folder, script), built.get(script).toString('utf8').replace(`base64: '${APP_STORE_BADGE.base64}'`, `base64: '${Buffer.from('<svg/>').toString('base64')}'`)),
        };
        const snapshot = () => JSON.stringify([...filesIn(folder)].map(([name, bytes]) => [name, bytes.toString('base64')]));
        for (const [what, change] of Object.entries(breaks)) {
            await build(folder);
            const before = snapshot();
            change();
            assert.ok(snapshot() !== before, `the change changed nothing: ${what}`);
            assert.ok((await beyond()).length > 0, `not caught: ${what}`);
        }
    } finally {
        rmSync(folder, { recursive: true, force: true });
    }
});

test('writes its list as the contract pins one, unsigned', async () => {
    const folder = mkdtempSync(path.join(os.tmpdir(), 'petcam-web-camera-test-'));
    try {
        const built = await build(folder);
        const document = JSON.parse(readFileSync(path.join(folder, 'release.json'), 'utf8'));
        assert.equal(Object.keys(document), ['v', 'list', 'signatures']);
        assert.equal([document.v, document.signatures, document.list], [1, [], built.list], 'the list rides as text, and a build signs nothing');
        const list = JSON.parse(document.list);
        assert.equal(Object.keys(list), ['v', 'page', 'release', 'entry', 'files']);
        assert.equal([list.v, list.page, list.release, list.entry], [1, PAGE, RELEASE, 'index.html']);
        assert.equal(APP_VERSION, `web (${RELEASE})`, "a camera's status names the release its list does");
        // Its address is a name of its own and that origin's root: the name, the origin and the path are settings that have to agree, and its address is the three together.
        assert.equal([PAGE_NAME, PAGE_ORIGIN, PAGE_PATH, PAGE], ['camera.petcampro.com', 'https://camera.petcampro.com', '/', 'https://camera.petcampro.com/']);
        assert.equal([PAGE_ORIGIN, PAGE, isPageAddress(PAGE)], [`https://${PAGE_NAME}`, `${PAGE_ORIGIN}${PAGE_PATH}`, true]);
        // It loads its two files by their names alone, which are the names its list has: the same files serve at a root or under any path.
        const html = readFileSync(path.join(folder, 'index.html'), 'utf8');
        assert.equal([...html.matchAll(/\b(?:src|href)="([^"]*)"/g)].map((found) => found[1]).filter((address) => address !== 'data:,').every((address) => /^camera\.[0-9a-f]{16}\.(?:js|css)$/.test(address)), true);
        for (const file of list.files) assert.equal(Object.keys(file), ['path', 'sha256', 'bytes']);
        assert.equal(list.files.map((file) => file.path.replace(/\.[0-9a-f]{16}\./, '.<hash>.')).sort(), [APPLE_APP_SITE_PATH, 'camera.<hash>.css', 'camera.<hash>.js', 'index.html']);
        assert.equal(list.files.map((file) => file.path), list.files.map((file) => file.path).sort(), 'in the order of their names, so the same files always make the same text');
        assert.equal(problemsWithList(document.list), []);
        // Under a path, the same files make a list with nothing wrong too, and the same text every time; one that names no page is no viewer's to take.
        assert.equal(problemsWithList(releaseListText({ ...list, page: null })), ['names no page']);
        const named = releaseListText({ ...list, page: 'https://camera.example/petcam/' });
        assert.equal(problemsWithList(named), []);
        assert.equal(named, releaseListText(JSON.parse(named)));
        assert.equal(releaseDocument(named), `${JSON.stringify({ v: 1, list: named, signatures: [] }, null, 2)}\n`);
        assert.equal(RELEASE_SIGNED_PREFIX, 'petcam.release.v1|');
    } finally {
        rmSync(folder, { recursive: true, force: true });
    }
});

test('knows a list a viewer would refuse', () => {
    const file = { path: 'index.html', sha256: 'a'.repeat(64), bytes: 163 };
    const good = { v: 1, page: 'https://camera.example/petcam/', release: 3, entry: 'index.html', files: [file] };
    const wrong = (change) => problemsWithList(JSON.stringify({ ...good, ...change })).length > 0;
    assert.equal(problemsWithList(JSON.stringify(good)), []);
    assert.ok(problemsWithList('not json').length > 0 && problemsWithList('[]').length > 0 && problemsWithList('null').length > 0);
    for (const change of [
        { v: 2 }, { page: null }, { page: 'http://camera.example/petcam/' }, { page: 'https://camera.example/petcam' }, { page: 'https://camera.example/petcam/?x=1' }, { page: 'https://camera.example/petcam/#x' },
        { release: 0 }, { release: 2 ** 31 }, { release: 1.5 }, { release: '3' },
        { entry: 'other.html' }, { entry: '../index.html' }, { files: [] }, { files: 'index.html' },
        { files: [file, file] }, { files: Array.from({ length: 65 }, (_, i) => ({ ...file, path: i === 0 ? 'index.html' : `f${i}.js` })) },
        { files: [{ ...file, sha256: 'A'.repeat(64) }] }, { files: [{ ...file, sha256: 'a'.repeat(63) }] },
        { files: [{ ...file, bytes: 8 * 1024 * 1024 + 1 }] }, { files: [{ ...file, bytes: -1 }] }, { files: [{ ...file, bytes: 1.5 }] },
        { entry: 'a/../index.html', files: [{ ...file, path: 'a/../index.html' }] }, { entry: 'in dex.html', files: [{ ...file, path: 'in dex.html' }] },
    ]) assert.ok(wrong(change), JSON.stringify(change).slice(0, 80));
    // 2^31 − 1 is the last release there can be, and 64 files the most.
    assert.equal(problemsWithList(JSON.stringify({ ...good, release: 2 ** 31 - 1, files: Array.from({ length: 64 }, (_, i) => ({ ...file, path: i === 0 ? 'index.html' : `f${i}.js` })) })), []);
    assert.equal([isListedPath('camera.0123456789abcdef.js'), isListedPath('a/b/c.css'), isListedPath('a//b'), isListedPath('/a'), isListedPath('.'), isListedPath('a/..'), isListedPath(`${'a'.repeat(125)}.js`), isListedPath(`${'a'.repeat(126)}.js`)], [true, true, false, false, false, false, true, false]);
    // An address ends in its slash, at a root as under a path.
    assert.equal([isPageAddress('https://camera.example/'), isPageAddress('https://camera.example/petcam/'), isPageAddress('https://camera.example'), isPageAddress('https://camera.example/petcam'), isPageAddress('http://camera.example/'), isPageAddress(null)], [true, true, false, false, false, false]);
});

test('is turned away by a viewer only for being unsigned, and taken once signed, for its own address', async () => {
    const folder = mkdtempSync(path.join(os.tmpdir(), 'petcam-web-camera-test-'));
    try {
        const built = await build(folder);
        assert.equal(await problemsForAViewer(folder, { PAGE, RELEASE }), []);
        // The same, step by step, with a key made for this and kept nowhere.
        const key = await makeCheckKey();
        const carries = { keys: [b64url(key.publicKey)], page: PAGE, minimum: RELEASE };
        const code = async (document, how = carries) => (await assert.throws(() => checkRelease(document, how))).code;
        assert.equal(await code(readFileSync(path.join(folder, 'release.json'))), 'not_signed');
        const signed = releaseDocument(built.list, [await signRelease(built.list, key)]);
        const taken = await checkRelease(signed, carries);
        assert.equal([taken.page, taken.release, taken.entry, taken.files.length], [PAGE, RELEASE, 'index.html', 4]);
        // What the folder would serve is what the list gives, the address itself serving the entry.
        const served = Object.fromEntries(filesIn(folder));
        await checkServed(taken, { address: served['index.html'], files: served });
        assert.equal((await assert.throws(() => checkServed(taken, { address: null, files: served }))).code, 'file_missing');
        // The app-site file is one of the files a viewer fetches: a host that left it out (as GitHub's upload does a
        // dot-folder, unless told) serves a release no viewer takes.
        const { [APPLE_APP_SITE_PATH]: _, ...withoutAppSite } = served;
        assert.equal((await assert.throws(() => checkServed(taken, { address: served['index.html'], files: withoutAppSite }))).code, 'file_missing');
        assert.equal((await assert.throws(() => checkServed(taken, { address: served['index.html'], files: { ...served, 'index.html': Buffer.concat([served['index.html'], Buffer.from('\n')]) } }))).code, 'file_changed');
        // For a build that carries another address, another key, or a later oldest release, it isn't one to take.
        assert.equal(await code(signed, { ...carries, page: 'https://sandcollectiveco.github.io/' }), 'another_page');
        assert.equal(await code(signed, { ...carries, page: PAGE_ORIGIN }), 'another_page', 'the origin with no slash is another address');
        assert.equal(await code(signed, { ...carries, keys: [b64url((await makeCheckKey()).publicKey)] }), 'not_signed');
        assert.equal(await code(signed, { ...carries, minimum: RELEASE + 1 }), 'too_old');
        assert.equal(await code(signed, { ...carries, newestSeen: RELEASE + 1 }), 'older_than_seen');
    } finally {
        rmSync(folder, { recursive: true, force: true });
    }
});

suite('page-release-v1');

/** A build as a case describes one: the keys it carries, by the file's names for them. @param {any} file @param {any} c */
const carriedBy = (file, c) => ({ keys: c.build.keys.map((name) => file.keys[name].public_key), page: c.build.page, minimum: c.build.minimum, newestSeen: c.newest_seen });

/** What checking came to: 'takes' with the release, or the refusal's code. @param {() => Promise<any>} check */
async function verdict(check) {
    try {
        return { expect: 'takes', release: await check() };
    } catch (error) {
        if (!(error instanceof ReleaseError)) throw error;
        return { expect: error.code };
    }
}

test("write a release's list and what its signature is over as the file has them", async () => {
    const file = await vectors('page-release-v1');
    assert.equal([file.signed_prefix, file.limits.document_bytes, file.limits.signatures_read, file.limits.files, file.limits.file_bytes, file.limits.path_characters, file.limits.largest_release],
        [RELEASE_SIGNED_PREFIX, RELEASE_LIMITS.documentBytes, RELEASE_LIMITS.signaturesRead, RELEASE_LIMITS.files, RELEASE_LIMITS.fileBytes, RELEASE_LIMITS.pathLength, RELEASE_LIMITS.release]);
    // From the same files, in the same order, the same text.
    const files = [];
    for (const [name, content] of Object.entries(file.release.files)) {
        const bytes = fromB64url(content);
        files.push({ path: name, bytes: bytes.length, sha256: Buffer.from(await globalThis.crypto.subtle.digest('SHA-256', bytes)).toString('hex') });
    }
    const list = releaseListText({ page: file.page, release: 3, entry: 'index.html', files });
    assert.equal(list, file.release.list);
    assert.equal(textOf(releaseSignedBytes(list)), file.release.signed);
    assert.equal(problemsWithList(list), []);
    // The document's own text is the reader's to parse, not to compare: what it carries is the list as text and its signature.
    assert.equal(JSON.parse(releaseDocument(list, [file.release.signature])), JSON.parse(file.release.document));
    assert.ok(await verifyP256(fromB64url(file.release.signature.key), utf8(file.release.signed), fromB64url(file.release.signature.sig)));
    // Signed here, with the file's made-up key, it is taken as the file's own signature is: r then s, as a release carries it.
    const made = file.keys.release;
    const point = fromB64url(made.public_key);
    const privateKey = await globalThis.crypto.subtle.importKey('jwk', { kty: 'EC', crv: 'P-256', d: made.private_key, x: b64url(point.subarray(1, 33)), y: b64url(point.subarray(33)) }, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
    const entry = await signRelease(list, { privateKey, publicKey: point });
    assert.equal([entry.key, fromB64url(entry.sig).length], [made.public_key, 64]);
    assert.equal((await checkRelease(releaseDocument(list, [entry]), { keys: [made.public_key], page: file.page, minimum: 1 })).release, 3);
});

test('check a signature alone as every side does: r then s, 64 bytes, and nothing else', async () => {
    const file = await vectors('page-release-v1');
    for (const c of file.ecdsa.cases) {
        let key = new Uint8Array(0);
        let signature = new Uint8Array(0);
        try {
            key = fromB64url(c.public_key);
            signature = fromB64url(c.signature);
        } catch {
            // Not base64url: nothing to check with.
        }
        assert.equal(await verifyP256(key, utf8(c.message), signature), c.ok, c.why);
    }
    assert.equal(file.ecdsa.cases.length, 10);
});

test('check a release as a viewer does, and turn each one away for what the file says', async () => {
    const file = await vectors('page-release-v1');
    const seen = new Map();
    for (const c of file.checking.cases) {
        const got = await verdict(() => checkRelease(c.document, carriedBy(file, c)));
        assert.equal(got.expect, c.expect, `${c.name}: ${c.why}`);
        if (c.reads) assert.equal([got.release.release, got.release.entry, got.release.files.map((each) => each.path), got.release.page], [c.reads.release, c.reads.entry, c.reads.files, c.build.page], c.name);
        seen.set(c.expect, (seen.get(c.expect) ?? 0) + 1);
        // As its bytes, as a host serves it, it reads the same.
        assert.equal((await verdict(() => checkRelease(utf8(c.document), carriedBy(file, c)))).expect, c.expect, `${c.name}, as bytes`);
    }
    assert.equal(file.checking.cases.length, 77);
    assert.equal([...seen.keys()].sort(), ['another_page', 'not_a_release', 'not_signed', 'older_than_seen', 'takes', 'too_old']);
    // A page at its origin's root is a page like any other: an address is compared whole.
    const byName = Object.fromEntries(file.checking.cases.map((c) => [c.name, c]));
    assert.equal([byName.a_page_at_a_root.build.page, byName.a_page_at_a_root.expect, byName.a_root_for_a_page_with_a_path.expect, byName.a_root_one_slash_short.expect], ['https://camera.example/', 'takes', 'another_page', 'another_page']);
});

test("hold a build's own check of a list to what a viewer makes of one", async () => {
    const file = await vectors('page-release-v1');
    let lists = 0;
    for (const c of file.checking.cases) {
        let outer = null;
        try {
            outer = JSON.parse(c.document);
        } catch {
            // Not a document at all.
        }
        const isADocument = outer !== null && typeof outer === 'object' && !Array.isArray(outer) && outer.v === 1 && typeof outer.list === 'string' && Array.isArray(outer.signatures) && utf8(c.document).length <= RELEASE_LIMITS.documentBytes;
        if (!isADocument) {
            assert.ok(c.expect === 'not_a_release' || c.expect === 'not_signed', c.name);
            continue;
        }
        const problems = problemsWithList(outer.list);
        // A list a viewer takes is one a build may write. One it turns away as no release, though signed, is one the build's check catches.
        if (c.expect === 'takes') assert.equal(problems, [], c.name);
        if (c.expect === 'not_a_release') assert.ok(problems.length > 0, `${c.name}: ${c.why}`);
        // Signed for an address one slash short, the build's check says so before a viewer could say "another page".
        if (c.expect === 'another_page' && !JSON.parse(outer.list).page.endsWith('/')) assert.ok(problems.length > 0, c.name);
        lists += 1;
    }
    assert.ok(lists >= 60);
});

test('hold what a host serves to the list: the address itself, and every file', async () => {
    const file = await vectors('page-release-v1');
    const release = await checkRelease(file.release.document, { keys: [file.keys.release.public_key], page: file.page, minimum: 1 });
    const bytes = (value) => (value === null || value === undefined ? null : fromB64url(value));
    for (const c of file.serving.cases) {
        const served = { address: bytes(c.served.address), files: Object.fromEntries(Object.entries(c.served.files).map(([name, content]) => [name, bytes(content)])) };
        let got = 'served';
        try {
            await checkServed(release, served);
        } catch (error) {
            if (!(error instanceof ReleaseError)) throw error;
            got = error.code;
        }
        assert.equal(got, c.expect, `${c.name}: ${c.why}`);
    }
    assert.equal(file.serving.cases.length, 9);
});
