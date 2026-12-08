// The links the page reads: the page's address exactly as the build carries
// it, "#", then base64url of the JSON {"v": <version>, "i": "<invite id>",
// "t": "<token>"}. Nothing of the home's is in either: no id, no name.
//
//   version 4  one link, "Add a camera" (docs/API.md, One link: "Add a
//              camera", The link; vectors/add-camera-v1.json, `link`): the
//              page asks with it as a temporary camera, where an app that
//              opens it asks as a camera
//   version 3  a camera invite's (docs/API.md, Temporary cameras, The camera
//              invite; vectors/temporary-camera-v1.json, `invite.link`),
//              which only internal builds ever made: read while any is in use
//
// The address is compared whole, with a path or with none: nothing reads
// it as an origin and a path. The payload rides in the fragment only, which
// a browser never sends to the host.
//
// This reads, and nothing else. Taking the fragment out of the address at
// once, and asking with the invite, are the door's (src/join/door.js).

import { fromB64url, textOf } from '../crypto/bytes.js';
import { TEMPORARY_CAMERA } from '../crypto/invite.js';

const UUID_ANY_CASE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** One link's version, and a camera invite's. */
export const ADD_CAMERA_LINK_VERSION = 4;
export const CAMERA_INVITE_LINK_VERSION = 3;

/**
 * The invite in a link of one version, or null for anything that isn't one
 * of this page's: another address, another version, a token that isn't 32
 * bytes, an id that isn't a UUID. The id reads lowercase.
 * @param {unknown} link the page's whole address as it was opened
 * @param {string | null} page the page's own address, as the build carries it (src/config.js, `PAGE`)
 * @param {number} version
 * @returns {{ inviteId: string, token: Uint8Array } | null}
 */
function readLinkOf(link, page, version) {
    if (typeof link !== 'string' || typeof page !== 'string' || !link.startsWith(`${page}#`)) return null;
    let payload;
    try {
        payload = JSON.parse(textOf(fromB64url(link.slice(page.length + 1))));
    } catch {
        return null;
    }
    if (payload === null || typeof payload !== 'object' || Array.isArray(payload) || payload.v !== version || typeof payload.i !== 'string' || typeof payload.t !== 'string') return null;
    let token;
    try {
        token = fromB64url(payload.t);
    } catch {
        return null;
    }
    if (token.length !== 32 || !UUID_ANY_CASE.test(payload.i)) return null;
    return { inviteId: payload.i.toLowerCase(), token };
}

/** One link's invite ("Add a camera", version 4), or null. @param {unknown} link @param {string | null} page */
export const readAddCameraLink = (link, page) => readLinkOf(link, page, ADD_CAMERA_LINK_VERSION);

/** A camera invite's (version 3), or null. @param {unknown} link @param {string | null} page */
export const readCameraInviteLink = (link, page) => readLinkOf(link, page, CAMERA_INVITE_LINK_VERSION);

/**
 * The invite in any link the page reads, and how it asks with it, or null:
 * one link, on which it asks as a temporary camera (`joinsAs`), or a camera
 * invite's, on which a request says nothing of how it asks.
 * @param {unknown} link @param {string | null} page
 * @returns {{ inviteId: string, token: Uint8Array, joinsAs: typeof TEMPORARY_CAMERA | null } | null}
 */
export function readPageLink(link, page) {
    const one = readAddCameraLink(link, page);
    if (one) return { ...one, joinsAs: TEMPORARY_CAMERA };
    const invite = readCameraInviteLink(link, page);
    return invite && { ...invite, joinsAs: null };
}
