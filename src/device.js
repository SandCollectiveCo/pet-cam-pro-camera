// What kind of device this page is on, as far as the page can tell: what
// it says it is when it registers (its `model`, which the home calls it by
// until someone names it: docs/API.md, Temporary cameras, Its name) and the
// plain word the page's own lines use for it.
//
// The model is one of eight words, exactly, and never anything else: the
// apps show a `web` device's model only when it is one of them
// (vectors/temporary-camera-v1.json, `models`).

/**
 * @typedef {object} DeviceKind
 * @property {'iphone' | 'ipad' | 'android_phone' | 'android_tablet' | 'mac' | 'windows' | 'chromebook' | 'computer'} kind
 * @property {string} name its `model` as it registers, and what the home lists it as: "Android phone"
 * @property {'phone' | 'tablet' | 'computer'} noun for "borrowing this phone as a camera"
 * @property {string} this for "this Mac's microphone": "this Mac", "this phone"
 * @property {boolean} runsTheApp an iPhone or iPad: the page says the app is the better camera for one that will stay a camera (decision 8)
 * @property {boolean} appIsOut an iPhone, iPad or Mac: Pet Cam Pro's app is out for it, so the device may have it, and the page can say to get it or update it
 */

const KINDS = Object.freeze({
    iphone: { name: 'iPhone', noun: 'phone', this: 'this iPhone', runsTheApp: true, appIsOut: true },
    ipad: { name: 'iPad', noun: 'tablet', this: 'this iPad', runsTheApp: true, appIsOut: true },
    android_phone: { name: 'Android phone', noun: 'phone', this: 'this phone', runsTheApp: false, appIsOut: false },
    android_tablet: { name: 'Android tablet', noun: 'tablet', this: 'this tablet', runsTheApp: false, appIsOut: false },
    mac: { name: 'Mac', noun: 'computer', this: 'this Mac', runsTheApp: false, appIsOut: true },
    windows: { name: 'Windows PC', noun: 'computer', this: 'this PC', runsTheApp: false, appIsOut: false },
    chromebook: { name: 'Chromebook', noun: 'computer', this: 'this Chromebook', runsTheApp: false, appIsOut: false },
    // A computer the page can tell no more about (Linux, say).
    computer: { name: 'Computer', noun: 'computer', this: 'this computer', runsTheApp: false, appIsOut: false },
});

/** Every word a page may say it is: its `model`. */
export const MODELS = Object.freeze(Object.values(KINDS).map((kind) => kind.name));

/**
 * Every word a page may say its browser is when it registers, beside its
 * model (docs/API.md, One link, The page's browser; vectors/add-camera-v1.json,
 * `browsers`): the apps show one of these, exactly, and the device alone for
 * anything else, as "Chrome on a Mac · as a temporary camera for a day".
 */
export const BROWSERS = Object.freeze(['Chrome', 'Safari', 'Edge', 'Firefox', 'Samsung Internet', 'Opera']);

/**
 * This browser in one of the six words, where the page can tell, or null.
 * Its name is only what it says it is: an app's own web view, and browsers
 * built on Chrome's or Safari's engine that say they're one of those, are
 * left out rather than named for what they copy, where they say so at all.
 * Nothing rests on it: the viewer shows it beside the code, and the code is
 * the check.
 * @param {{ userAgent?: string, brave?: unknown }} agent a browser's `navigator`
 * @returns {string | null}
 */
export function browserName(agent) {
    const ua = agent.userAgent ?? '';
    // Brave says it's Chrome, and owns up only to a page that looks.
    if (agent.brave) return null;
    // An app's own web view, or a browser with a name of its own that isn't one of the six.
    if (/; wv\)|\b(?:FBAN|FBAV|FB_IAB|Instagram|LinkedInApp|Line\/|MicroMessenger|Snapchat|musical_ly|BytedanceWebview|Pinterest|GSA\/|DuckDuckGo|Ddg\/|YaBrowser|Vivaldi|UCBrowser|Brave|Twitter)/.test(ua)) return null;
    if (/\bEdg(?:e|A|iOS)?\//.test(ua)) return 'Edge';
    if (/\bSamsungBrowser\//.test(ua)) return 'Samsung Internet';
    if (/\b(?:OPR|OPiOS|OPT|OPX)\//.test(ua)) return 'Opera';
    if (/\b(?:Firefox|FxiOS)\//.test(ua)) return 'Firefox';
    if (/\bCriOS\//.test(ua) || /\bChrome\/\d/.test(ua)) return 'Chrome';
    // Safari says its version and Safari; another app on Safari's engine says neither, or names itself.
    if (/\bVersion\/[\d.]+ (?:Mobile\/\S+ )?Safari\//.test(ua)) return 'Safari';
    return null;
}

/**
 * @param {{ userAgent?: string, platform?: string, maxTouchPoints?: number }} agent a browser's `navigator`
 * @returns {DeviceKind}
 */
export function deviceKind(agent) {
    const ua = agent.userAgent ?? '';
    /** @type {DeviceKind['kind']} */
    let kind = 'computer';
    if (/iPhone|iPod/.test(ua)) kind = 'iphone';
    // An iPad says it's a Mac unless asked for the mobile site; a Mac has no touch screen.
    else if (/iPad/.test(ua) || (/Macintosh/.test(ua) && (agent.maxTouchPoints ?? 0) > 1)) kind = 'ipad';
    else if (/Android/.test(ua)) kind = /Mobile/.test(ua) ? 'android_phone' : 'android_tablet';
    else if (/CrOS/.test(ua)) kind = 'chromebook';
    else if (/Windows/.test(ua)) kind = 'windows';
    else if (/Macintosh|Mac OS X/.test(ua)) kind = 'mac';
    return { kind, ...KINDS[kind] };
}
