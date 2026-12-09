// The rule for names (docs/API.md, Sealed messages, Names), which the page
// holds each name it's handed to before it shows one. No vector pins the
// rule: these are the apps' own cases for it (SharedTests/NameRuleTests),
// one for one, so the page and the apps cut a name the same way.

import { NAME_MAX_BYTES, NAME_MAX_CHARACTERS, cleanName, inPhrase } from '../src/names.js';
import { WORDS } from '../src/words.js';
import { assert, suite, test } from './lib/harness.js';

const bytes = (text) => new TextEncoder().encode(text).length;
const characters = (text) => [...new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(text)].length;

suite('names');

test('a name is one line with nothing at its ends', () => {
    assert.equal(cleanName('  Kitchen   iPad \n'), 'Kitchen iPad');
    assert.equal(cleanName('Hall\tphone\r\nupstairs'), 'Hall phone upstairs');
    // A no-break space and a line separator are spaces too.
    assert.equal(cleanName('Hall phone upstairs'), 'Hall phone upstairs');
    // Control characters.
    assert.equal(cleanName('\u0007Hall\u0000\u001Bphone\u007F'), 'Hall phone');
    for (const nothing of ['', '   ', '\n\t', '\u0000\u0007', ' ']) assert.equal(cleanName(nothing), null, JSON.stringify(nothing));
    // What isn't text is no name.
    for (const nothing of [undefined, null, 7, true, ['Kitchen iPad'], { name: 'Kitchen iPad' }]) assert.equal(cleanName(nothing), null);
});

test('a name keeps sixty characters as a person counts them', () => {
    assert.equal([NAME_MAX_CHARACTERS, NAME_MAX_BYTES], [60, 240]);
    assert.equal(characters(cleanName('a'.repeat(200))), 60);
    assert.equal(characters(cleanName('王'.repeat(200))), 60);
    // A letter with its accent written apart is one, and stays whole.
    const accented = cleanName('é'.repeat(200));
    assert.equal([characters(accented), [...accented].length], [60, 120]);
    // Sixty of four bytes each: exactly both limits.
    const foxes = cleanName('🦊'.repeat(200));
    assert.equal([characters(foxes), bytes(foxes)], [60, 240]);
    // At the limit it stays as it is, and one more is cut.
    const sixty = `${'ab '.repeat(19)}abc`;
    assert.equal(characters(sixty), 60);
    assert.equal(cleanName(sixty), sixty);
    assert.equal(cleanName(`${sixty}d`), sixty);
    // Never cut to end on a space.
    assert.equal(cleanName(`${'a'.repeat(59)} b`), 'a'.repeat(59));
    assert.equal(cleanName(`${'a'.repeat(58)} b`), `${'a'.repeat(58)} b`);
});

test('a name keeps 240 bytes in whole characters', () => {
    // A family is seven code points and 25 bytes; a flag two and eight.
    const family = '👨‍👩‍👧‍👦';
    assert.equal([characters(family), bytes(family)], [1, 25]);
    assert.equal(cleanName(family.repeat(60)), family.repeat(9));
    assert.equal(cleanName('🇵🇱'.repeat(60)), '🇵🇱'.repeat(30));
    // One character too big for a name by itself leaves nothing.
    const stacked = `a${'́'.repeat(200)}`;
    assert.equal(characters(stacked), 1);
    assert.equal(cleanName(stacked), null);
    assert.equal(cleanName(`Hall ${stacked}`), 'Hall');
});

test('a name inside a phrase keeps its own direction and lends the phrase none', () => {
    assert.equal(inPhrase('Maya Lopez'), 'Maya Lopez');
    assert.equal(inPhrase('王秀英'), '王秀英');
    // Arabic and Hebrew names go between Unicode's isolates, as the apps write them.
    assert.equal(inPhrase('نور الهدى'), '⁨نور الهدى⁩');
    assert.equal(inPhrase('דנה'), '⁨דנה⁩');
    // So does a name carrying a mark that turns text round, which then stops at the name's end.
    assert.equal(inPhrase('‮enohp'), '⁨‮enohp⁩');
    assert.equal(WORDS.watching(['نور الهدى', '王秀英']), '⁨نور الهدى⁩ and 王秀英 watching');
    assert.equal(WORDS.whose('نور'), "⁨نور⁩'s camera");
});

test('the page has words for a camera whose pass named nobody', () => {
    const now = new Date(2026, 10, 24, 14, 10, 0).getTime();
    const named = WORDS.borrowing('Maya Lopez', 'phone', now + 86_400_000, now);
    assert.ok(/^Maya Lopez is borrowing this phone as a camera until tomorrow, /.test(named), named);
    const unnamed = WORDS.borrowing(null, 'phone', now + 86_400_000, now);
    assert.ok(/^This phone is being borrowed as a camera until tomorrow, /.test(unnamed), unnamed);
    assert.equal([WORDS.whose('Maya Lopez'), WORDS.whose(null)], ["Maya Lopez's camera", 'Temporary camera']);
});

test('every word the page shows keeps Pet Cam Pro on one line and uses a straight apostrophe, as the apps do', () => {
    const now = Date.UTC(2026, 11, 8, 12);
    const devices = [{ this: 'this iPhone', appIsOut: true }, { this: 'this phone', appIsOut: false }];
    /** Every string a word can be, each function called with what the page hands it. */
    const said = [];
    const walk = (value) => {
        if (typeof value === 'string') said.push(value);
        else if (typeof value === 'function') {
            for (const args of [[devices[0]], [devices[1]], ['this iPhone'], ['phone'], ['Maya Lopez'], [null], [now + 86_400_000, now], ['Maya Lopez', 'phone', now + 86_400_000, now], [null, 'phone', now + 86_400_000, now], [['Kitchen iPad', 'Maya Lopez']], ['AirPods', 'this Mac']]) {
                try { walk(value(...args)); } catch { /* not this word's arguments */ }
            }
        } else if (value !== null && typeof value === 'object') for (const inner of Object.values(value)) walk(inner);
    };
    for (const [key, value] of Object.entries(WORDS)) if (key !== 'title') walk(value);
    assert.ok(said.length > 40, `${said.length} strings`);
    for (const text of said) {
        assert.ok(!text.includes('’'), `a curly apostrophe: ${text}`);
        assert.ok(!/Pet[ \t]+Cam|Cam[ \t]+Pro/.test(text), `Pet Cam Pro can break across lines: ${text}`);
    }
    assert.ok(said.some((text) => text.includes('Pet Cam Pro')));
    // The tab's name is the browser's to lay out, and stays as it is.
    assert.equal(WORDS.title, 'Pet Cam Pro camera');
});

test('one link where the plan has no temporary camera says to get or update the app, where the app is out for the device', () => {
    assert.equal(WORDS.turned.plan_required({ this: 'this iPad', appIsOut: true }),
        'A browser can be a camera only on a Pet\u00a0Cam\u00a0Pro plan. Get or update the Pet\u00a0Cam\u00a0Pro app on this iPad, then open the link again.');
    assert.equal(WORDS.turned.plan_required({ this: 'this phone', appIsOut: false }), 'A browser can be a camera only on a Pet\u00a0Cam\u00a0Pro plan.');
});
