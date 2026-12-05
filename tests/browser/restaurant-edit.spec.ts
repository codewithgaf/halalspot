import { expect, test } from '@playwright/test';

test.use({ permissions: ['local-network-access'] });

const editUrl = '/admin/restaurants/42/edit';
const updateUrl = '/admin/restaurants/42';

const restaurant = {
    id: 42,
    name: 'Al Barakah Restaurant',
    city: 'Iligan City',
    province: 'Lanao del Norte',
    description: 'Family-friendly restaurant.',
    address: '123 Sample Street',
    restaurant_category_id: null,
    cuisine_ids: [],
    classification: { category: null, cuisines: [] },
    photos: [
        {
            id: 101,
            url: '/admin/places/42/photos/101',
            position: 1,
            is_cover: true,
        },
        {
            id: 102,
            url: '/admin/places/42/photos/102',
            position: 2,
            is_cover: false,
        },
    ],
};

test('prefills restaurant details and submits edited values', async ({
    page,
}) => {
    let submittedData: Record<string, unknown> | null = null;
    let coverChanged = false;
    let coverPatchCount = 0;
    let confirmedDeleteCount = 0;
    let photos = restaurant.photos.map((photo) => ({ ...photo }));

    function payload() {
        return {
            component: 'admin/restaurants/edit',
            props: {
                restaurant: {
                    ...restaurant,
                    photos: photos.map((photo) => ({
                        ...photo,
                        is_cover: coverChanged
                            ? photo.id === 102
                            : photo.id === 101,
                    })),
                },
                cuisines: [],
                restaurantCategories: [],
                errors: {},
                auth: {
                    user: null,
                    canSavePlaces: false,
                },
                name: 'HalalSpot',
            },
            url: editUrl,
            version: null,
            clearHistory: false,
            encryptHistory: false,
        };
    }

    // Mock the edit page while using the real React application.
    await page.route(`**${editUrl}`, async (route) => {
        if (route.request().headers()['x-inertia']) {
            await route.fulfill({
                json: payload(),
                headers: {
                    'X-Inertia': 'true',
                },
            });

            return;
        }

        const shell = await page.request.get('/login');

        expect(shell.ok()).toBe(true);

        const html = (await shell.text()).replace(
            /<body\b[^>]*>[\s\S]*<\/body>/,
            () =>
                `<body class="font-sans antialiased"><script data-page="app" type="application/json">${JSON.stringify(payload()).replaceAll('<', '\\u003c')}</script><div id="app"></div></body>`,
        );

        await route.fulfill({
            contentType: 'text/html',
            body: html,
        });
    });

    // Capture the details PATCH without changing the database.
    await page.route(`**${updateUrl}`, async (route) => {
        if (route.request().method() !== 'PATCH') {
            await route.fallback();
            return;
        }

        submittedData = route.request().postDataJSON();

        await route.fulfill({
            json: payload(),
            headers: {
                'X-Inertia': 'true',
            },
        });
    });

    // Mock the cover-photo PATCH request.
    await page.route(
        '**/admin/restaurants/42/photos/102/cover',
        async (route) => {
            expect(route.request().method()).toBe('PATCH');

            coverPatchCount++;
            coverChanged = true;

            // Return updated Inertia props directly.
            // This avoids redirecting to the real login page
            // in our unauthenticated browser mock.
            await route.fulfill({
                json: payload(),
                headers: {
                    'X-Inertia': 'true',
                },
            });
        },
    );

    let uploadRequestCount = 0;

    // Mock uploading additional restaurant photos.
    await page.route('**/admin/restaurants/42/photos', async (route) => {
        expect(route.request().method()).toBe('POST');

        expect(route.request().headers()['content-type']).toContain(
            'multipart/form-data',
        );

        expect(route.request().postData()).toContain('new-photo.png');

        uploadRequestCount++;

        const response = payload();

        if (uploadRequestCount === 1) {
            // First attempt: Laravel rejects the uploaded photo.
            await route.fulfill({
                json: {
                    ...response,
                    props: {
                        ...response.props,
                        errors: {
                            'photos.0':
                                'The photo upload was rejected by the server.',
                        },
                    },
                },
                headers: { 'X-Inertia': 'true' },
            });

            return;
        }

        // Second attempt: persist the uploaded photo in the mock state.
        photos.push({
            id: 103,
            position: 3,
            is_cover: false,
            // Reuse a mocked thumbnail URL for this test.
            url: restaurant.photos[0].url,
        });

        await route.fulfill({
            json: payload(),
            headers: { 'X-Inertia': 'true' },
        });
    });

    // UI.2E.4D.2 — Mock deletion of the newly uploaded photo.
    await page.route('**/admin/restaurants/42/photos/103', async (route) => {
        expect(route.request().method()).toBe('DELETE');

        confirmedDeleteCount++;

        if (confirmedDeleteCount === 1) {
            // Failed deletion must retain all three photos.
            const response = payload();

            await route.fulfill({
                json: {
                    ...response,
                    props: {
                        ...response.props,
                        errors: {
                            deletion: 'Photo deletion failed.',
                        },
                    },
                },
                headers: { 'X-Inertia': 'true' },
            });

            return;
        }

        // Only a successful deletion changes the mock gallery.
        photos = photos.filter((photo) => photo.id !== 103);

        await route.fulfill({
            json: payload(),
            headers: { 'X-Inertia': 'true' },
        });
    });

    await page.goto(editUrl);

    // Verify the saved restaurant details.
    await expect(page.getByLabel(/Restaurant name/)).toHaveValue(
        restaurant.name,
    );

    await expect(page.getByLabel('Description')).toHaveValue(
        restaurant.description,
    );

    await expect(page.getByLabel('Street address')).toHaveValue(
        restaurant.address,
    );

    // Verify the existing restaurant photo gallery.
    const gallery = page.getByRole('region', {
        name: 'Existing restaurant photos',
    });

    await expect(gallery).toBeVisible();

    // UI.2E.4D — Photo deletion confirmation.
    let deleteRequestCount = 0;

    page.on('request', (request) => {
        if (
            request.method() === 'DELETE' &&
            request.url().includes('/admin/restaurants/42/photos/102')
        ) {
            deleteRequestCount++;
        }
    });

    // The administrator can request removal of photo 2.
    await page
        .getByRole('button', {
            name: 'Remove photo 2',
        })
        .click();

    // A confirmation dialog must appear before deletion.
    const removeDialog = page.getByRole('dialog', {
        name: 'Remove restaurant photo?',
    });

    await expect(removeDialog).toBeVisible();

    // Cancelling must leave the photo untouched.
    await removeDialog
        .getByRole('button', {
            name: 'Cancel',
        })
        .click();

    await expect(removeDialog).not.toBeVisible();

    await expect(gallery.getByRole('img')).toHaveCount(2);

    // No DELETE request should have been sent.
    expect(deleteRequestCount).toBe(0);

    // The editor must show how many photo slots remain.
    await expect(gallery).toContainText('2 of 5 photos');

    // An accessible file picker must be available.
    await expect(page.getByLabel('Add restaurant photos')).toBeVisible();

    // Uploading is disabled until files are selected.
    await expect(
        page.getByRole('button', { name: 'Upload photos' }),
    ).toBeDisabled();

    const images = gallery.getByRole('img');

    // A restaurant with two existing photos has three slots left.
    // Selecting four more photos must be rejected by the frontend.
    const extraPhotos = Array.from({ length: 4 }, (_, index) => ({
        name: `extra-photo-${index + 1}.png`,
        mimeType: 'image/png',
        buffer: Buffer.from(
            'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/bH8AAAAASUVORK5CYII=',
            'base64',
        ),
    }));

    await page.getByLabel('Add restaurant photos').setInputFiles(extraPhotos);

    // Show a helpful capacity error.
    await expect(
        page.getByRole('alert', {
            name: '',
        }),
    ).toContainText('You can select up to 3 more photo(s).');

    // Reject the entire invalid batch without creating previews.
    await expect(
        page.getByRole('region', {
            name: 'Selected for upload',
        }),
    ).toHaveCount(0);

    // Prevent the invalid upload.
    await expect(
        page.getByRole('button', { name: 'Upload photos' }),
    ).toBeDisabled();

    // No upload request should be sent.
    expect(uploadRequestCount).toBe(0);

    // Select a small PNG image.
    await page.getByLabel('Add restaurant photos').setInputFiles({
        name: 'new-photo.png',
        mimeType: 'image/png',
        buffer: Buffer.from(
            'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/bH8AAAAASUVORK5CYII=',
            'base64',
        ),
    });

    // The interface should recognize the selected image.
    await expect(
        page.getByRole('status').filter({ hasText: '1 photo(s) selected' }),
    ).toContainText('1 photo(s) selected');

    // Uploading should now be enabled.
    await expect(
        page.getByRole('button', { name: 'Upload photos' }),
    ).toBeEnabled();

    // Submit the photo without saving restaurant details.
    await page
        .getByRole('button', {
            name: 'Upload photos',
        })
        .click();

    // Verify that one upload POST request was sent.
    await expect.poll(() => uploadRequestCount).toBe(1);

    // Laravel's indexed photo validation error must be visible.
    await expect(
        page.getByRole('alert').filter({
            hasText: 'The photo upload was rejected by the server.',
        }),
    ).toBeVisible();

    // Retry the photo after the server validation error.
    await page.getByRole('button', { name: 'Upload photos' }).click();

    // Confirm the second POST request was sent.
    await expect.poll(() => uploadRequestCount).toBe(2);

    // The refreshed gallery must now show three photos.
    await expect(gallery).toContainText('3 of 5 photos');

    // The newly uploaded photo is not the cover.
    await expect(
        gallery.getByRole('button', {
            name: 'Set photo 3 as cover',
        }),
    ).toBeVisible();

    // Successful upload should clear the selected files.
    await expect(
        page.getByRole('button', { name: 'Upload photos' }),
    ).toBeDisabled();

    // Uploading photos must not submit restaurant details.
    expect(submittedData).toBeNull();

    await expect(images).toHaveCount(3);

    // Photos must appear in their saved positions.
    await expect(images.nth(0)).toHaveAttribute(
        'src',
        '/admin/places/42/photos/101',
    );

    await expect(images.nth(1)).toHaveAttribute(
        'src',
        '/admin/places/42/photos/102',
    );

    // Photo 1 is initially the cover.
    await expect(
        gallery.getByText('Cover photo', { exact: true }),
    ).toBeVisible();

    // Photo 2 should offer a cover-selection button.
    await expect(
        gallery.getByRole('button', {
            name: 'Set photo 2 as cover',
        }),
    ).toBeVisible();

    // The current cover should not offer this action.
    await expect(
        gallery.getByRole('button', {
            name: 'Set photo 1 as cover',
        }),
    ).toHaveCount(0);

    // UI.2E.4D.2 — Confirm deletion of the newly uploaded photo.
    await expect(images).toHaveCount(3);

    await gallery.getByRole('button', { name: 'Remove photo 3' }).click();

    const confirmDeleteDialog = page.getByRole('dialog', {
        name: 'Remove restaurant photo?',
    });

    await expect(confirmDeleteDialog).toBeVisible();
    expect(confirmedDeleteCount).toBe(0);

    const confirmRemoveButton = confirmDeleteDialog.getByRole('button', {
        name: 'Remove photo',
        exact: true,
    });

    // First DELETE attempt fails.
    await confirmRemoveButton.click();
    await expect.poll(() => confirmedDeleteCount).toBe(1);

    await expect(confirmDeleteDialog).toBeVisible();
    await expect(confirmDeleteDialog.getByRole('alert')).toContainText(
        'Unable to remove photo. Please try again.',
    );

    // A failed deletion must preserve the gallery and allow retry.
    await expect(images).toHaveCount(3);
    await expect(gallery).toContainText('3 of 5 photos');
    await expect(confirmRemoveButton).toBeEnabled();

    // Second DELETE attempt succeeds.
    await confirmRemoveButton.click();
    await expect.poll(() => confirmedDeleteCount).toBe(2);

    await expect(images).toHaveCount(2);
    await expect(gallery).toContainText('2 of 5 photos');
    await expect(confirmDeleteDialog).toBeHidden();
    await expect(
        gallery.getByRole('button', { name: 'Remove photo 3' }),
    ).toHaveCount(0);

    // Deleting a photo must not submit restaurant details.
    expect(submittedData).toBeNull();

    // Edit restaurant information without saving it yet.
    await page.getByLabel(/Restaurant name/).fill('Updated Al Barakah');

    await page.getByLabel('Description').fill('Updated description.');

    await page.getByLabel('Street address').fill('456 New Street');

    // Change the cover photo independently.
    await gallery
        .getByRole('button', {
            name: 'Set photo 2 as cover',
        })
        .click();

    // Verify exactly one cover PATCH request was received.
    await expect.poll(() => coverPatchCount).toBe(1);

    await expect(images).toHaveCount(2);

    // Photo 2 should now be marked as the cover.
    await expect(
        gallery
            .locator('figure')
            .nth(1)
            .getByText('Cover photo', { exact: true }),
    ).toBeVisible();

    // Photo 1 can now be selected as the cover.
    await expect(
        gallery.getByRole('button', {
            name: 'Set photo 1 as cover',
        }),
    ).toBeVisible();

    // Unsaved restaurant details must remain intact.
    await expect(page.getByLabel(/Restaurant name/)).toHaveValue(
        'Updated Al Barakah',
    );

    await expect(page.getByLabel('Description')).toHaveValue(
        'Updated description.',
    );

    await expect(page.getByLabel('Street address')).toHaveValue(
        '456 New Street',
    );

    // Cover selection must not submit restaurant details.
    expect(submittedData).toBeNull();

    // Now save the edited restaurant details.
    await page.getByRole('button', { name: 'Save changes' }).click();

    // Verify only the expected text fields were submitted.
    await expect
        .poll(() => submittedData)
        .toEqual({
            name: 'Updated Al Barakah',
            description: 'Updated description.',
            address: '456 New Street',
        });

    // Saving details must not cause another cover PATCH.
    expect(coverPatchCount).toBe(1);
    expect(confirmedDeleteCount).toBe(2);
    await expect(images).toHaveCount(2);
});

test('displays server validation errors without losing form values', async ({
    page,
}) => {
    let errors: Record<string, string> = {};
    let patchCount = 0;

    const restaurant = {
        id: 42,
        name: 'Al Barakah Restaurant',
        city: 'Iligan City',
        province: 'Lanao del Norte',
        description: 'Family-friendly restaurant.',
        address: '123 Sample Street',
        restaurant_category_id: null,
        cuisine_ids: [],
        classification: { category: null, cuisines: [] },
        photos: [],
    };

    function payload() {
        return {
            component: 'admin/restaurants/edit',
            props: {
                restaurant,
                cuisines: [],
                restaurantCategories: [],
                errors,
                auth: {
                    user: null,
                    canSavePlaces: false,
                },
                name: 'HalalSpot',
            },
            url: editUrl,
            version: null,
            clearHistory: false,
            encryptHistory: false,
        };
    }

    // Mock the restaurant edit page.
    await page.route(`**${editUrl}`, async (route) => {
        if (route.request().headers()['x-inertia']) {
            await route.fulfill({
                json: payload(),
                headers: {
                    'X-Inertia': 'true',
                },
            });

            return;
        }

        const shell = await page.request.get('/login');

        expect(shell.ok()).toBe(true);

        const html = (await shell.text()).replace(
            /<body\b[^>]*>[\s\S]*<\/body>/,
            () =>
                `<body class="font-sans antialiased"><script data-page="app" type="application/json">${JSON.stringify(payload()).replaceAll('<', '\\u003c')}</script><div id="app"></div></body>`,
        );

        await route.fulfill({
            contentType: 'text/html',
            body: html,
        });
    });

    // Simulate Laravel returning a validation error.
    await page.route(`**${updateUrl}`, async (route) => {
        if (route.request().method() !== 'PATCH') {
            await route.fallback();
            return;
        }

        patchCount++;

        errors = {
            name: 'The restaurant name is required.',
        };

        await route.fulfill({
            json: payload(),
            headers: {
                'X-Inertia': 'true',
            },
        });
    });

    await page.goto(editUrl);

    const nameInput = page.getByLabel(/Restaurant name/);
    const addressInput = page.getByLabel('Street address');

    // Submit invalid restaurant information.
    await nameInput.fill('   ');
    await addressInput.fill('456 Updated Street');

    await page.getByRole('button', { name: 'Save changes' }).click();

    // Server validation error should be visible.
    await expect(
        page.getByRole('alert').filter({
            hasText: 'The restaurant name is required.',
        }),
    ).toBeVisible();

    // The invalid field should be identified accessibly.
    await expect(nameInput).toHaveAttribute('aria-invalid', 'true');

    // Unrelated edits must not disappear after validation.
    await expect(addressInput).toHaveValue('456 Updated Street');

    // Exactly one details PATCH request should occur.
    expect(patchCount).toBe(1);
});
