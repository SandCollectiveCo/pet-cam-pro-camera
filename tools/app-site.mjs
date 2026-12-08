// The app-site file the page's host serves (docs/API.md, One link: "Add a
// camera", The link): which app may open the page's links, so that one link
// opens Pet Cam Pro where it's installed and this page anywhere else.
//
//   .well-known/apple-app-site-association
//       Release's app, on the iPhone, iPad and Mac, for the page's address
//       with a fragment of one character or more, and nothing else: the
//       address with no fragment stays the page's alone, since a viewer's
//       own check fetches it through no Universal Link.
//
// It's a file of the release like any other (tools/build.mjs): in the signed
// list, so a viewer's check fetches it and the watch sees any change to it,
// and a change to it is a new release signed on the release key's Mac. The
// page's own code never reads it, and it carries no script.
//
// Android's (.well-known/assetlinks.json) waits for the Play app signing
// certificate's SHA-256.

/** Release's app id: its team's and its bundle's, which never change (CLAUDE.md). */
export const APP_ID = '7H2ZD24M77.sandcollective.PetCamPro';

/** Where it's served, as a path under the page's address: its origin's root, where the page is. */
export const APPLE_APP_SITE_PATH = '.well-known/apple-app-site-association';

/**
 * The file as the build writes it, for a page at its origin's root: JSON,
 * two spaces, a newline at its end. Apple reads it at the origin's own
 * /.well-known/, so a page under a path has nowhere to put it.
 * @param {string} pagePath the page's path (src/config.js, `PAGE_PATH`)
 */
export function appleAppSiteAssociation(pagePath) {
    if (pagePath !== '/') throw new Error(`the app-site file is for a page at its origin's root, not under ${pagePath}`);
    return `${JSON.stringify({ applinks: { details: [{ appIDs: [APP_ID], components: [{ '/': '/', '#': '?*' }] }] } }, null, 2)}\n`;
}
