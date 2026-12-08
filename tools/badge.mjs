// Puts Apple's "Download on the App Store" badge into the page, unaltered:
//
//   node tools/badge.mjs <download-on-the-app-store.svg>   Apple's file, into src/ui/badge.js
//   node tools/badge.mjs --placeholder                      the placeholder back
//   (either with --out <file> to write somewhere else)
//
// Apple's file is download-on-the-app-store.svg, linked from Apple's App
// Store marketing guidelines (https://developer.apple.com/app-store/
// marketing/guidelines/, "Download (All Versions)", the first badge):
// https://developer.apple.com/assets/elements/badges/download-on-the-app-store.svg,
// 10,804 bytes as Apple's server described it on 2026-11-26. A person
// downloads it: nothing here fetches it.
//
// It writes src/ui/badge.js with the file's bytes as base64, their SHA-256,
// and the size the page shows it at: 40 pixels high, Apple's least for a
// screen, in proportion. The bytes go into the page as they are, since
// Apple's guidelines allow no change: the page shows the badge from a data:
// address its own script carries, so it comes from the page alone (the
// policy's img-src is data: only), and the script's integrity covers it.
//
// It refuses a file that isn't an SVG, or that holds anything a browser
// would run or fetch: a script, a handler, a foreign object, an address
// that isn't a reference within the file. Until it has written Apple's,
// src/ui/badge.js is a placeholder, and a build with it fails the page's
// own check (tools/verify-build.mjs) and isn't signed (tools/sign-release.mjs).

import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
/** The module the page imports the badge from. */
export const BADGE_MODULE = path.join(root, 'src', 'ui', 'badge.js');
/** The height the page shows the badge at, in CSS pixels: Apple's least for a screen. */
export const BADGE_HEIGHT = 40;
/** The largest file it takes: Apple's is about 11 KB. */
const MOST_BYTES = 65_536;

/** A plain dashed box that says what it is, and is nothing like Apple's artwork. */
const PLACEHOLDER = '<svg xmlns="http://www.w3.org/2000/svg" width="120" height="40" viewBox="0 0 120 40"><rect x="1" y="1" width="118" height="38" rx="6" fill="none" stroke="#8e8e93" stroke-width="1.5" stroke-dasharray="4 3"/><text x="60" y="24.5" font-family="-apple-system, sans-serif" font-size="11" text-anchor="middle" fill="#8e8e93">badge placeholder</text></svg>';

/** Why a badge file was turned away. */
export class BadgeRefused extends Error {
    /** @param {string} message */
    constructor(message) {
        super(message);
        this.name = 'BadgeRefused';
    }
}

/** A length in an SVG's own attribute, in user units: a plain number, or one in px. @param {string | undefined} value */
const length = (value) => (value !== undefined && /^\s*\d+(?:\.\d+)?(?:px)?\s*$/.test(value) ? Number.parseFloat(value) : null);

/**
 * A badge file, checked: its bytes, their SHA-256, and its size at 40 pixels high.
 * @param {Uint8Array} bytes
 * @returns {{ base64: string, sha256: string, width: number, height: number }}
 */
export function readBadge(bytes) {
    const data = Buffer.from(bytes);
    if (data.length === 0 || data.length > MOST_BYTES) throw new BadgeRefused(`A badge file is 1 to ${MOST_BYTES} bytes, not ${data.length}.`);
    const text = data.toString('utf8');
    if (!/^﻿?\s*(?:<\?xml[^>]*\?>\s*)?(?:<!--[\s\S]*?-->\s*|<!DOCTYPE[^>]*>\s*)*<svg\b/.test(text)) throw new BadgeRefused("That isn't an SVG file.");
    const runs = [
        [/<script\b/i, 'a script'], [/\son[a-z]+\s*=/i, 'an event handler'], [/<foreignObject\b/i, 'a foreign object'], [/javascript:/i, 'a javascript: address'],
        [/(?:xlink:)?href\s*=\s*["'](?!#)/i, 'a link that leaves the file'], [/url\(\s*['"]?(?!#)/i, 'a style address that leaves the file'], [/@import\b/i, 'a style import'],
    ];
    for (const [pattern, what] of runs) if (pattern.test(text)) throw new BadgeRefused(`That SVG holds ${what}: nothing a browser would run or fetch goes into the page.`);
    const tag = /<svg\b([^>]*)>/.exec(text)?.[1] ?? '';
    const attribute = (name) => new RegExp(`\\s${name}\\s*=\\s*["']([^"']*)["']`).exec(tag)?.[1];
    const box = attribute('viewBox')?.trim().split(/[\s,]+/).map(Number);
    const width = length(attribute('width')) ?? (box?.length === 4 ? box[2] : null);
    const height = length(attribute('height')) ?? (box?.length === 4 ? box[3] : null);
    if (!width || !height || !(width > 0) || !(height > 0)) throw new BadgeRefused("That SVG doesn't say its size.");
    return { base64: data.toString('base64'), sha256: createHash('sha256').update(data).digest('hex'), width: Math.round((BADGE_HEIGHT * width) / height), height: BADGE_HEIGHT };
}

/**
 * The module the page imports, for a badge or for the placeholder.
 * @param {{ base64: string, sha256: string | null, width: number, height: number, from: string | null, placeholder: boolean }} badge
 */
export function badgeModuleText(badge) {
    return `// Apple's "Download on the App Store" badge, which the page shows under one
// link's line on an iPhone, iPad or Mac, leading to the app's listing
// (src/config.js, APP_STORE). Written by tools/badge.mjs: don't edit it by
// hand.
//
// It is Apple's own artwork, unaltered, as Apple's guidelines require: the
// bytes of their file, carried in the page's own script and shown from a
// data: address, so it comes from the page alone (the policy's img-src is
// data: only) and the script's integrity covers it.
${badge.placeholder ? `//
// THIS IS A PLACEHOLDER: a plain box, not Apple's artwork. A build with it
// fails the page's own check (tools/verify-build.mjs) and isn't signed
// (tools/sign-release.mjs). Apple's file goes in with
// node tools/badge.mjs <download-on-the-app-store.svg>.
` : ''}
export const APP_STORE_BADGE = Object.freeze({
    placeholder: ${badge.placeholder},
    /** The file it was made from. */
    from: ${JSON.stringify(badge.from)},
    /** Its bytes' SHA-256, hex. */
    sha256: ${JSON.stringify(badge.sha256)},
    /** Its size on the page, CSS pixels: 40 high, Apple's least for a screen. */
    width: ${badge.width},
    height: ${badge.height},
    /** Its bytes, base64. */
    base64: '${badge.base64}',
});

/** The badge as an image address the page's policy allows. */
export const badgeSource = () => \`data:image/svg+xml;base64,\${APP_STORE_BADGE.base64}\`;
`;
}

/** The placeholder's module, as it is in src/ui/badge.js until Apple's file goes in. */
export const placeholderModuleText = () => badgeModuleText({ base64: Buffer.from(PLACEHOLDER).toString('base64'), sha256: null, width: 120, height: 40, from: null, placeholder: true });

if (process.argv[1] === fileURLToPath(import.meta.url)) {
    const args = process.argv.slice(2);
    const at = args.indexOf('--out');
    const out = at >= 0 ? path.resolve(args[at + 1]) : BADGE_MODULE;
    const file = args.find((arg, i) => !arg.startsWith('--') && (at < 0 || i !== at + 1));
    try {
        if (args.includes('--placeholder')) {
            writeFileSync(out, placeholderModuleText());
            console.log(`Wrote the placeholder to ${path.relative(process.cwd(), out)}: a build with it fails the page's check, and isn't signed.`);
        } else if (!file) {
            console.error('Usage: node tools/badge.mjs <download-on-the-app-store.svg> [--out <file>], or --placeholder');
            process.exitCode = 2;
        } else {
            const badge = readBadge(readFileSync(file));
            writeFileSync(out, badgeModuleText({ ...badge, from: path.basename(file), placeholder: false }));
            console.log(`Wrote ${path.basename(file)} into ${path.relative(process.cwd(), out)}, unaltered: ${Buffer.from(badge.base64, 'base64').length} bytes, SHA-256 ${badge.sha256}, shown ${badge.width} by ${badge.height}.`);
        }
    } catch (error) {
        console.error(error instanceof BadgeRefused ? `Not written: ${error.message}` : error);
        process.exitCode = 1;
    }
}
