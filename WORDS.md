# The camera page's words

Every word the page shows is in `src/words.js`, and every one is picked:

- the plan's own, on 2026-11-19 (`docs/WEB-CAMERA.md` § 1, § 4 and § 5);
- the apps' own words, where the page says the same thing an app does;
- the rest on 2026-11-24, each from two or three drafts, the microphone's line among them. The drafts each was picked from are in this file at commit `97e9812`;
- one link's on 2026-11-26, each the first of three drafts. Those drafts are in this file at commit `67e32e6`.

Apple's words are Apple's, not picks: its badge's own, and the credit line that goes with it, which is petcampro.com's footer's (the owner's, 2026-11-26).

A word added after this is a draft until it's picked too: put it here with two or three drafts and a pick.

Pictures of every state, with these words in place: `npm run shots`, then `.tmp/shots/sheet.png`.

The page keeps to the apps' rules for copy: a label says what it is, with nothing under it; it says what happens to which device ("this phone", never "it"); errors are plain and short. It never says "home" or "account": the page knows neither, only "the viewer" that started it. "Phone" below is whatever the device is: a tablet, a computer, and "this Mac", "this iPhone" where the page can tell.

## Before it's a camera

| Where | The words |
|---|---|
| The browser tab's name | "Pet Cam Pro camera" |
| The page opened with no code and nothing kept | "To use this as a camera, scan the code a Pet Cam Pro viewer shows." |
| A browser that can't be one: too old, or not one the first version takes | "This browser can't be a camera. Use Chrome or Safari, up to date." |
| Asking, before there's a code | "Asking the viewer…" |
| Under the six digits | "Tap Approve on the viewer if it shows this code." |
| The viewer said no | "The viewer didn't approve this camera." |
| The code was used, or is past its ten minutes | "That code has been used or is too old. Start again from the viewer." |
| A link that was never one | "That link isn't one Pet Cam Pro made." |
| One link, when it asks, where the viewer's plan has no temporary camera, on an iPhone, iPad or Mac, over Apple's App Store badge (picked 2026-11-26; "Get or update", his pick of 2026-12-09, with the app's line over Add a camera's code) | "A browser can be a camera only on a Pet Cam Pro plan. Get or update the Pet Cam Pro app on this iPhone, then open the link again." |
| The same, on a device with no Pet Cam Pro app (picked 2026-11-26) | "A browser can be a camera only on a Pet Cam Pro plan." |
| One link, when it asks, where there's a temporary camera already (picked 2026-11-26) | "There's a temporary camera already. End it on the viewer, then open the link again." |
| One link's first screen, under "Asking the viewer…" and then the code, on an iPhone, iPad or Mac, over Apple's App Store badge (picked 2026-11-26) | "This iPhone works better as a camera in the Pet Cam Pro app." |
| The App Store badge's own words, for a screen reader (Apple's artwork) | "Download on the App Store" |
| Small at the page's foot, wherever the badge shows (Apple's credit line, not a pick: petcampro.com's footer's words) | "Apple, iPhone, iPad, Mac and Apple Watch are trademarks of Apple Inc." |

## Approved

| Where | The words |
|---|---|
| The approved page (the plan's) | "Maya Lopez is borrowing this phone as a camera until tomorrow, 2:10 PM." |
| The same, where whoever started it gave the app no name | "This phone is being borrowed as a camera until tomorrow, 2:10 PM." |
| Its button (the apps' own) | "Start the camera" |
| The button, while the browser is asking | "Starting the camera…" |
| On an iPhone or iPad only (decision 8) | "Keeping this iPhone as a camera? Use the Pet Cam Pro app instead." |
| The person said no to the camera or the microphone, or the browser did | "The camera and microphone are off for this page. Allow both, then tap Start the camera." |
| No camera at all | "No camera found." |
| It didn't start, for no reason the browser gave | "The camera didn't start." |

## A camera

| Where | The words |
|---|---|
| Its state (the apps' own) | "Live" |
| Whose camera it is | "Maya Lopez's camera" |
| The same, where its pass named nobody (the viewers' own name for one) | "Temporary camera" |
| Until when (the plan's) | "until tomorrow, 2:10 PM" |
| Who's watching (the apps' cameras' own line) | "Kitchen iPad watching", "Kitchen iPad and Maya's iPhone watching", "Kitchen iPad and 2 more watching" |
| Someone is watching and their device's call gave no name (a grid tile's stills never do) | "Someone is watching", "3 devices watching" |
| The two rows' captions | "Camera", "Microphone" |
| The microphone isn't the device's own (the first of the plan's three drafts, § 4) | "Sound is coming from AirPods, not this Mac." |
| Under that line (the plan's) | "Use this Mac's microphone" |
| A picture with no sound: no microphone, or one that stopped | "No sound from the microphone." |
| Not live: the picture stopped | "No picture from the camera" |
| Not live: the page lost the camera's permission | "The camera is off for this page" |
| Not live: no camera, or it didn't start | "No camera found", "The camera didn't start" |
| Not live: no connection | "No connection. Trying again." |
| Not live: this device's clock is too far from the Worker's to be watched | "This phone's clock is wrong, so nobody can watch. Set the date and time." |
| Not live: the plan the camera runs on ended while the camera lives. It stays a camera, and says so under anything this device can put right | "Nobody can watch: the Pet Cam Pro plan this camera runs on has ended." |
| What a page can't do for itself | "Leave this page open and in front. Turn the screen's brightness down." |
| Where the browser says it isn't charging | "Plug this phone in." |
| Its one control (the plan's) | "Stop" |
| Stop asks first (the apps ask the same way) | "Stop the camera?" with "Stop Camera" and "Cancel" |
| For a screen reader, on the dark page | "Show the camera's controls" |

## Over

| Where | The words |
|---|---|
| The page at its end (the plan's) | "That's the camera done. Close the page and it's just a phone again." |
| Under it, when its time ran out | "The camera's time was up." |
| Under it, when a viewer ended it, while the page was open or while it was shut and opened again | "A viewer ended the camera." |
| The one thing that can outlast the camera on someone else's device | "If you let this page use the camera every time, you can take that back in the browser's settings for this site." |
| The same camera, open in a second tab | "This camera is running in another tab. Close this one." |

## One link and Apple's badge

One link ("Add a camera", `docs/API.md` › One link) opens the app where it's installed and up to date, and this page anywhere else. "This iPhone" in its lines is whatever the page can tell the device is: "this iPad", "this Mac". On an iPhone, iPad or Mac, its first screen shows Apple's "Download on the App Store" badge under the line that the camera works better in the app, and so does the line that says to get the app where the viewer's plan has none (the owner's ask of 2026-11-26: scanned from the Camera app where the app isn't installed, "open in the web camera flow with an app store badge saying it works better in the app"). The badge leads to the app's listing, where the App Store says Get, Update or Open, so one line serves a device without the app and one whose app is too old to take the link.

The badge is Apple's artwork and words, unaltered: their `download-on-the-app-store.svg`, put in with `tools/badge.mjs` on 2026-11-26 (10,804 bytes, SHA-256 `a26fc5b38380272c92e9019a2eb8b45542a66814b3e2b203772db8904b9fb99f`). Apple's guidelines ask for a credit line where the badge is used: wherever it shows, the page has petcampro.com's footer's, small at its foot.
