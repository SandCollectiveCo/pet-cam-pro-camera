// One link, "Add a camera" (docs/API.md, One link; vectors/add-camera-v1.json),
// as the page takes part in it: it reads the link, asks as a temporary camera
// with the proof over that, registers with its browser, and takes its pass
// under the invite's own MAC. A member's side (the sealed token, listings,
// codes and approvals) and the app's (asking as a camera, its keyring) are
// the home's own devices' work, under keys a page never holds.

import { b64url, fromB64url } from '../src/crypto/bytes.js';
import { TEMPORARY_CAMERA, inviteKeys, inviteKeysFromKept, nonceCommitment } from '../src/crypto/invite.js';
import { BROWSERS } from '../src/device.js';
import { registration } from '../src/join/api.js';
import { cameraIdOf } from '../src/join/id.js';
import { readAddCameraLink, readCameraInviteLink, readPageLink } from '../src/join/link.js';
import { takePass } from '../src/join/pass.js';
import { assert, suite, test, vectors } from './lib/harness.js';
import { deviceKey, outcome } from './lib/keys.js';

const file = () => vectors('add-camera-v1');

suite('add-camera-v1');

test('read one link as its own only at its own address, whole, with a path or at a root', async () => {
    const f = await file();
    for (const cases of [f.link, f.link.at_a_root]) {
        for (const c of cases.reads) {
            const got = readAddCameraLink(c.link, cases.page);
            assert.equal([got?.inviteId, got && b64url(got.token)], [c.invite_id, c.token], c.why);
            // Read for the door: it asks with it as a temporary camera.
            const read = readPageLink(c.link, cases.page);
            assert.equal([read?.inviteId, read?.joinsAs], [c.invite_id, TEMPORARY_CAMERA], c.why);
        }
        for (const c of cases.refused) {
            assert.equal(readAddCameraLink(c.link, cases.page), null, c.why);
            // The door reads nothing else of these, but a camera invite's link (version 3), which it still reads as one.
            const read = readPageLink(c.link, cases.page);
            assert.ok(read === null || (read.joinsAs === null && readCameraInviteLink(c.link, cases.page) !== null), c.why);
        }
    }
    assert.equal([readAddCameraLink(f.link.link, f.link.at_a_root.page), readAddCameraLink(f.link.at_a_root.link, f.link.page)], [null, null]);
    for (const not of [null, undefined, 7, '', '#']) assert.equal(readPageLink(not, f.link.page), null);
    assert.equal(readPageLink(f.link.link, null), null, 'a build that carries no address reads no link');
});

test("read a camera invite's link as before, never as one link, and one link never as it", async () => {
    const f = await file();
    const invite = (await vectors('temporary-camera-v1')).invite.link;
    const read = readPageLink(invite.link, invite.page);
    assert.equal([read?.inviteId, read?.joinsAs], [readCameraInviteLink(invite.link, invite.page)?.inviteId, null]);
    assert.equal([readAddCameraLink(invite.link, invite.page), readCameraInviteLink(f.link.link, f.link.page)], [null, null]);
});

test('ask as a temporary camera: its body field for field, its proof over that way and not the proofs it isn’t, and the code both show', async () => {
    const f = await file();
    const page = f.requests.page;
    const token = () => fromB64url(f.invite.token);
    const keys = await inviteKeys(token(), TEMPORARY_CAMERA);
    assert.equal(keys.joinsAs, TEMPORARY_CAMERA);
    assert.equal(await cameraIdOf(fromB64url(page.public_key)), page.device_id, 'its id is its key’s');
    assert.equal(await nonceCommitment(fromB64url(page.joiner_nonce)), page.nonce_commitment, 'it commits to its nonce alone, as every app does');
    assert.equal(await keys.proof(f.invite.id, page.public_key, page.nonce_commitment), page.proof);
    assert.equal(await keys.request(f.invite.id, page.public_key, page.nonce_commitment), page.body);
    assert.equal(page.body.joins_as, page.joins_as);
    // A camera invite's proof, which says nothing of how it asks, is version 1: never the one it makes on one link.
    const v1 = await inviteKeys(token());
    assert.equal(await v1.proof(f.invite.id, page.public_key, page.nonce_commitment), f.requests.not_this_proof.page_v1);
    assert.ok(![f.requests.not_this_proof.page_v1, f.requests.not_this_proof.page_as_a_camera].includes(page.proof));
    assert.equal('joins_as' in (await v1.request(f.invite.id, page.public_key, page.nonce_commitment)), false, 'a camera invite’s request says nothing of how it asks');
    // It never asks as a camera, which is for the home's keys.
    for (const way of ['camera', 'Temporary_camera', '']) assert.equal((await outcome(() => inviteKeys(token(), /** @type {any} */ (way)))).expect, 'refused', way);
    // The six digits are any invite's.
    assert.equal(await keys.code(f.invite.id, page.public_key, fromB64url(page.joiner_nonce), page.member_nonce), page.code);
});

test('keep how it asks across a reload, and read back no way it never asks', async () => {
    const f = await file();
    const keys = await inviteKeys(fromB64url(f.invite.token), TEMPORARY_CAMERA);
    const kept = keys.kept();
    assert.equal(kept.joinsAs, TEMPORARY_CAMERA);
    const back = inviteKeysFromKept(kept);
    assert.equal(await back?.proof(f.invite.id, f.requests.page.public_key, f.requests.page.nonce_commitment), f.requests.page.proof);
    // What a release from before one link kept says no way: a camera invite's.
    const { joinsAs: _, ...before } = kept;
    assert.equal(inviteKeysFromKept(before)?.joinsAs, null);
    for (const way of ['camera', 7, '']) assert.equal(inviteKeysFromKept({ ...kept, joinsAs: way }), null, String(way));
});

test('register with its browser, in one of the six words, as the file has the body', async () => {
    const f = await file();
    const body = f.registration.body;
    assert.equal(registration({ publicKey: body.public_key, model: body.model, browser: body.browser, appVersion: body.app_version }), body);
    assert.equal(await cameraIdOf(fromB64url(body.public_key)), f.registration.device_id);
    // None said, none sent: never an empty one.
    assert.equal('browser' in registration({ publicKey: body.public_key, model: body.model, browser: null, appVersion: body.app_version }), false);
    assert.equal(BROWSERS, f.browsers.known);
    for (const c of f.browsers.cases) assert.equal(c.browser !== null && BROWSERS.includes(c.browser) ? c.browser : null, c.shows, c.why);
});

test('take its pass under the invite’s own MAC, and never a keyring as one', async () => {
    const f = await file();
    const approval = f.approval.page;
    const page = await deviceKey(f.devices.page.private_key, f.devices.page.public_key);
    const invite = await inviteKeys(fromB64url(f.invite.token), TEMPORARY_CAMERA);
    const take = (listed, givenId = f.ids.page) => outcome(() => takePass({ deviceKey: page, givenId, householdId: f.household_id, inviteId: f.invite.id, invite, listed, now: approval.taken_at }));
    const taken = await take(approval.listed);
    assert.equal(taken.expect, 'opens');
    assert.equal([taken.value.cameraId, taken.value.startedAt, taken.value.endsAt, taken.value.latestEndAt, taken.value.startedBy], [f.ids.page, 1767225600000, 1767312000000, 1767830400000, 'Maya Lopez']);
    // The app's keyring, handed to the app: nothing the page takes, whoever it's listed for.
    assert.equal((await take(f.approval.app.listed)).expect, 'refused');
    // Under an id that isn't its key's, nothing.
    assert.equal((await take(approval.listed, f.ids.app)).expect, 'refused');
});
