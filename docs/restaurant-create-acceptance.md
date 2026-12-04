# Create Restaurant — founder acceptance checklist

Automated checks passed locally; founder design approval and manual acceptance have not been performed. The additive classification migration and dedicated reference installer have been applied to the verified localhost development database for this checkout. Other review environments need the same setup. Do not use production data for tests.

## Page and responsive review

- [ ] Open Create from Restaurant Directory as an active administrator with completed MFA and create permission.
- [ ] Review at 320, 390, 640, 767, 768, 1023, 1024, 1279, 1280, 1440 and 1920 pixels in light and dark appearance.
- [ ] Confirm readable labels, focus indicators, no horizontal overflow, stacked mobile sections and balanced desktop columns from 1280 pixels.
- [ ] Confirm the existing header, desktop sidebar and mobile bottom navigation remain usable; scroll to Save/Cancel and confirm neither is covered.

## Entry and interaction

- [ ] Verify category starts Unclassified and cuisine selection starts empty. Select and clear a category.
- [ ] Search cuisines, try an unmatched term, select five, confirm a sixth is unavailable, remove a chip and select another.
- [ ] Use only the keyboard: select the category, search, Tab/Space through cuisine checkboxes, remove a chip and confirm focus returns to search.
- [ ] Enter a name/description, check the description counter, select a province and a locality, then change province and confirm the old city/code clear. Try independent-city selection.
- [ ] Enter the street address; confirm location guidance describes a restaurant and there is no interactive map control.
- [ ] Select supported JPEG/PNG/WebP photos, change the cover, remove it and confirm a remaining photo becomes the cover. Try the five-photo limit and an invalid/oversize file.

## Saving and regression

- [ ] Trigger a validation error; confirm messages are associated/announced, the first invalid field receives focus, and other values/classifications/photo previews remain.
- [ ] Save a draft; confirm processing feedback, repeat-submission prevention, the directory redirect and the existing success toast. Confirm the record remains private and makes no halal verification claim.
- [ ] Open the existing draft editor, edit an unrelated field and confirm classifications remain assigned. The full classification Edit UI is deferred to UI.2F.3.
- [ ] In an approved local fixture, deactivate an assigned cuisine/category. Confirm unrelated edits preserve them, edit responses mark them inactive, and a new restaurant cannot select them. Explicit removals/clearing are verified by backend tests; the current Edit UI has no classification controls.
- [ ] Confirm ordinary users, suspended administrators and administrators without MFA/required permissions cannot create or update restaurant drafts. Confirm published/archived records cannot use draft mutation.
- [ ] Confirm existing gallery management, publication and Saved Places still behave as expected. Menu uploads, public classification filters and map selection should not be present.

Record browser/OS, viewport, theme, finding, expected result and a screenshot for each issue. Use the source-review patch and [classification architecture](restaurant-classification.md) for engineering context. Reloading/leaving the form can discard unsaved work and require file reselection; no global unsaved-navigation interception was introduced.
