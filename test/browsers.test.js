// Which browsers the first version takes, by what each says it is
// (docs/WEB-CAMERA.md § 1 and decision 6: a browser that hasn't passed its
// check is left out). Chrome from 120, Edge, and Safari from 16.4 come
// first; Firefox hasn't been on a call with the app yet.

import { canBeACamera, isLeftOut } from '../src/app.js';
import { BROWSERS, browserName } from '../src/device.js';
import { assert, suite, test } from './lib/harness.js';

const chromeOnAndroid = (version) => `Mozilla/5.0 (Linux; Android 14; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/${version}.0.0.0 Mobile Safari/537.36`;
const chromeOnAMac = (version) => `Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/${version}.0.0.0 Safari/537.36`;
const edgeOnWindows = (version) => `Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/${version}.0.0.0 Safari/537.36 Edg/${version}.0.0.0`;
const safariOnAMac = (version) => `Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/${version} Safari/605.1.15`;
const safariOnAnIPhone = (system) => `Mozilla/5.0 (iPhone; CPU iPhone OS ${system.replace('.', '_')} like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/${system} Mobile/15E148 Safari/604.1`;
const safariOnAnIPad = (system) => `Mozilla/5.0 (iPad; CPU OS ${system.replace('.', '_')} like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/${system} Mobile/15E148 Safari/604.1`;
const chromeOnAnIPhone = (system) => `Mozilla/5.0 (iPhone; CPU iPhone OS ${system.replace('.', '_')} like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/131.0.6778.73 Mobile/15E148 Safari/604.1`;

suite('which browsers');

test('takes Chrome from 120, Edge, and Safari from 16.4, and leaves the rest out', () => {
    const takes = [
        chromeOnAndroid(158), chromeOnAndroid(120), chromeOnAndroid(138), chromeOnAMac(131), edgeOnWindows(130),
        'Mozilla/5.0 (X11; CrOS x86_64 14541.0.0) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
        safariOnAMac('27.2'), safariOnAMac('17.6.1'), safariOnAMac('16.4'), safariOnAMac('16.6.1'),
        safariOnAnIPhone('16.4'), safariOnAnIPhone('17.5'), safariOnAnIPhone('18.1'), safariOnAnIPad('16.4'), safariOnAnIPad('18.0'),
    ];
    const leavesOut = [
        // Before AES-GCM was offered (Android 7's last Chrome among them).
        chromeOnAndroid(119), chromeOnAndroid(98), chromeOnAMac(119), edgeOnWindows(119),
        // Before a page could keep a screen awake.
        safariOnAMac('16.3'), safariOnAMac('15.6.1'), safariOnAMac('14.1'), safariOnAnIPhone('16.3'), safariOnAnIPhone('15.8'), safariOnAnIPad('15.7'),
        // On an iPhone every browser is Safari's engine at the system's version.
        chromeOnAnIPhone('16.2'),
        // Firefox, which hasn't been on a call with the app, wherever it runs.
        'Mozilla/5.0 (Macintosh; Intel Mac OS X 10.15; rv:132.0) Gecko/20100101 Firefox/132.0',
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:132.0) Gecko/20100101 Firefox/132.0',
        'Mozilla/5.0 (Android 14; Mobile; rv:132.0) Gecko/132.0 Firefox/132.0',
        'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) FxiOS/132.0 Mobile/15E148 Safari/605.1.15',
    ];
    for (const agent of takes) assert.equal(isLeftOut({ userAgent: agent }), false, agent);
    for (const agent of leavesOut) assert.equal(isLeftOut({ userAgent: agent }), true, agent);
    // A browser that says nothing of itself isn't left out by name: what it can do decides.
    assert.equal([isLeftOut({}), isLeftOut({ userAgent: '' }), isLeftOut({ userAgent: 'Mozilla/5.0' })], [false, false, false]);
    // Another browser on a new enough iPhone passes this, and is held to a camera's terms on each call like any other.
    assert.equal(isLeftOut({ userAgent: chromeOnAnIPhone('17.5') }), false);
});

test('a browser that is left out cannot be a camera, whatever it can do', () => {
    const able = (agent) => ({
        agent: { userAgent: agent }, secure: true, framed: false,
        mediaDevices: { getUserMedia: async () => null },
        rtc: { RTCPeerConnection: function RTCPeerConnection() {}, RTCRtpSender: {}, MediaStream: function MediaStream() {} },
    });
    assert.equal(canBeACamera(/** @type {any} */ (able(chromeOnAndroid(158)))), true);
    assert.equal(canBeACamera(/** @type {any} */ (able(safariOnAnIPhone('17.5')))), true);
    for (const agent of [chromeOnAndroid(119), safariOnAnIPhone('16.3'), 'Mozilla/5.0 (Android 14; Mobile; rv:132.0) Gecko/132.0 Firefox/132.0']) assert.equal(canBeACamera(/** @type {any} */ (able(agent))), false, agent);
    // And one that is taken still needs the page somewhere a browser gives a camera, and not inside a frame.
    assert.equal(canBeACamera(/** @type {any} */ ({ ...able(chromeOnAndroid(158)), secure: false })), false);
    assert.equal(canBeACamera(/** @type {any} */ ({ ...able(chromeOnAndroid(158)), framed: true })), false);
    assert.equal(canBeACamera(/** @type {any} */ ({ ...able(chromeOnAndroid(158)), mediaDevices: undefined })), false);
});

test('says its browser in one of the six words where it can tell, and nothing otherwise', () => {
    const cases = [
        [chromeOnAMac(131), 'Chrome'],
        [chromeOnAndroid(131), 'Chrome'],
        [chromeOnAnIPhone('18.1'), 'Chrome'],
        [safariOnAMac('18.1'), 'Safari'],
        [safariOnAnIPhone('18.1'), 'Safari'],
        [safariOnAnIPad('18.1'), 'Safari'],
        // An iPad asking for the desktop site says it's a Mac: still Safari.
        ['Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Safari/605.1.15', 'Safari'],
        [edgeOnWindows(131), 'Edge'],
        ['Mozilla/5.0 (Linux; Android 14; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36 EdgA/131.0.0.0', 'Edge'],
        ['Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) EdgiOS/131.0.2903.68 Version/18.0 Mobile/15E148 Safari/604.1', 'Edge'],
        ['Mozilla/5.0 (Macintosh; Intel Mac OS X 10.15; rv:133.0) Gecko/20100101 Firefox/133.0', 'Firefox'],
        ['Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) FxiOS/133.0 Mobile/15E148 Safari/605.1.15', 'Firefox'],
        ['Mozilla/5.0 (Linux; Android 14; SM-S918B) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/26.0 Chrome/122.0.0.0 Mobile Safari/537.36', 'Samsung Internet'],
        ['Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36 OPR/115.0.0.0', 'Opera'],
        ['Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1 OPT/4.3.2', 'Opera'],
        // An app's own web view, and browsers with names of their own: nothing said.
        ['Mozilla/5.0 (Linux; Android 14; Pixel 8; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/131.0.0.0 Mobile Safari/537.36', null],
        ['Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Instagram 337.0.3.23.54 (iPhone15,2; iOS 17_5; en_US)', null],
        ['Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 [FBAN/FBIOS;FBAV/470.0.0.40.98]', null],
        ['Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) GSA/344.0.689637230 Mobile/15E148 Safari/604.1', null],
        ['Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 DuckDuckGo/7 Safari/605.1.15', null],
        ['Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 YaBrowser/24.4.0.0 Safari/537.36', null],
        ['Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 musical_ly_32.5.0 JsSdk/2.0', null],
        // Safari's engine in an app that says neither its version nor Safari.
        ['Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148', null],
        ['', null],
    ];
    for (const [userAgent, word] of cases) assert.equal(browserName({ userAgent }), word, userAgent || 'no user agent');
    // Brave says it's Chrome, and its own object says otherwise.
    assert.equal(browserName({ userAgent: chromeOnAMac(131), brave: {} }), null);
    // Every word it says is one of the six the apps show.
    for (const [userAgent] of cases) assert.ok(browserName({ userAgent }) === null || BROWSERS.includes(/** @type {string} */ (browserName({ userAgent }))));
});
