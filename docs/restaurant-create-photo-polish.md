# Create Restaurant photo preview and layout polish — UI.2F.2-P01

Baseline: `8b1aac2` on `feat/cls-ui2f2-restaurant-create`. Founder visual acceptance remains pending.

## Bottom workspace root cause

The black area was reproduced with the complete 24-cuisine reference list. The installed Radix Checkbox renders an invisible, absolutely positioned native input beside each checkbox button. The cuisine options scrollport had no positioned containing block, so those inputs were positioned relative to the body and extended document overflow beyond the visible admin shell.

At 1440 × 900, the shell ended at document coordinate 1370px, but the document scroll height was 1620px. At maximum scroll, the shell ended at viewport coordinate 650px, exposing 250px of the body's black dark-theme background. The same mismatch exposed the white body background in light mode. A reduced six-option browser fixture did not reproduce it; layout regression fixtures now use all 24 options.

Adding `relative` to the existing cuisine options scrollport contains the hidden inputs within its existing overflow boundary. The document now ends at 1370px and the shell reaches the viewport bottom at maximum scroll. A 2000px-tall viewport separately verifies short-content fill. No arbitrary height, hidden document overflow, padding removal or global body-theme change was needed. Admin layout, header, sidebar and mobile navigation code remain unchanged.

## Preview controls and state

- Every preview has a persistent 44 × 44px semantic Button with a decorative Lucide X, full-filename accessible name, contrast background, destructive hover state and visible keyboard focus. It stays inside the top-right image bounds.
- Selected cover cards have a top-left emerald Cover badge, subtle emerald border/ring and Check + Cover photo caption. Other cards show Set as cover.
- Cover controls remain native radios within a labelled fieldset. Transparent full-target inputs and styled labels preserve mutual exclusion, checked-state announcements and native arrow-key navigation without displaying the previous bare native radio style.
- Cover captions stay on one line at 320px. A cross-row cover-change regression reproduced a 6px grid shift before tightening the caption's padding/icon size; card geometry is now stable when the cover moves between rows.
- The original grid breakpoints, square object-fit previews, filename truncation/title and upload limits remain in place. The new helper explains the cover's purpose; future menu guidance remains truthful.
- Cover/photo state and file submission still belong to the existing parent form. The presentation component holds only DOM refs for focus. Removal targets the next photo's X, otherwise the previous photo's X, otherwise the upload input. Existing parent handlers still synchronize arrays/indexes, select fallback covers, clear indexed errors and revoke object URLs.

## Verification

New browser checks cover one, two and five synthetic images (wide, portrait and square), long filenames, overlay geometry/touch size, nonoverlapping badge/X, unclipped cover labels, stable image geometry/order when changing cover, empty/repopulated galleries, keyboard activation, focus recovery, URL revocation on removal/unmount, absence of server-side deletion, processing guards and Save visibility at the document bottom.

Photo cards are exercised at 320, 390, 640, 767, 768, 1023, 1024, 1279, 1280, 1440 and 1920px in both themes. Separate full-taxonomy layout cases verify short/long content, document geometry, containing blocks and actual painted background. Existing classification recovery, locality/gallery payload, Edit and real administrator/MFA creation tests are retained.

The first layout diagnostic required waiting for React to mount before scrolling; the corrected full-reference test reproduced the actual overflow. A later unmount-cleanup test uses a consistent mocked Inertia asset version so it exercises React cleanup rather than a server-triggered full asset reload. These are test-harness corrections, not product fixes. Full final command evidence and screenshots are exported in the engineering handoff.

Run the standard SQLite and PostgreSQL suites sequentially because their fake filesystem roots are shared. Browser tests retain their existing isolated database and server configuration.

## Founder visual acceptance checklist

- [ ] Compare the dark/light viewport captures before and after the bottom-space correction; scroll to the bottom on desktop and mobile.
- [ ] Review two and five photos at desktop, mobile and 320px. Check cropping, filename truncation and badge/X separation.
- [ ] Change the cover; verify one badge/caption, stable photo order and preserved restaurant details.
- [ ] Remove a non-cover, then the cover, then the final photo. Confirm fallback cover, empty state and focus placement; add another photo.
- [ ] Use Tab, arrow keys, Enter and Space to select covers and remove previews; inspect focus indicators and spoken checked state.
- [ ] Save a private draft with/without photos and confirm Save/Cancel stay accessible above mobile navigation.

No backend, taxonomy data/schema, authorization/MFA, publication, Edit redesign, menu, map or dependency change is part of this polish. Chromium automation is not formal accessibility certification; founder/browser/OS/screen-reader acceptance remains manual.
