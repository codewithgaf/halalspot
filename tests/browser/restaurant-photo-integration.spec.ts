import { expect, test } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { resolve } from 'node:path';

test.use({ permissions: ['local-network-access'] });

type FixtureAction = 'otp' | 'media-fixture' | 'media-state' | 'media-cleanup';

type SavedPhoto = {
    id: number;
    path: string;
    position: number;
    is_cover: boolean;
    exists: boolean;
    size: number | null;
};

type MediaState = {
    id: number;
    photos: SavedPhoto[];
    files: string[];
};

function fixture(action: FixtureAction): string {
    return execFileSync(
        'php',
        ['tests/browser/support/restaurant-smoke.php', action],
        {
            encoding: 'utf8',
            env: {
                ...process.env,
                APP_ENV: 'testing',
                DB_CONNECTION: 'sqlite',
                DB_DATABASE: resolve('playwright/.cache/database.sqlite'),
                DB_URL: '',
                APP_CONFIG_CACHE: resolve('playwright/.cache/config.php'),
                FILESYSTEM_LOCAL_ROOT: resolve(
                    'playwright/.cache/private-storage',
                ),
                SESSION_DRIVER: 'file',
                CACHE_STORE: 'array',
                QUEUE_CONNECTION: 'sync',
            },
        },
    ).trim();
}

function mediaState(): MediaState {
    return JSON.parse(fixture('media-state'));
}

const png = Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/bH8AAAAASUVORK5CYII=',
    'base64',
);

test('real administrator uploads, changes cover and deletes restaurant photos using isolated private storage', async ({
    page,
}) => {
    // Remove any dedicated fixture left by an earlier failed run.
    fixture('media-cleanup');

    try {
        const id = Number(fixture('media-fixture'));

        expect(Number.isInteger(id)).toBe(true);
        expect(id).toBeGreaterThan(0);

        const editUrl = `/admin/restaurants/${id}/edit`;

        // Authenticate through the real Laravel application.
        await page.goto('/login');

        await page
            .getByRole('textbox', { name: 'Email address' })
            .fill('restaurant-admin@example.test');

        await page
            .getByLabel('Password', { exact: true })
            .fill('playwright-test-only-2026');

        await page.getByRole('button', { name: 'Log in' }).click();

        await expect(page).toHaveURL(/\/two-factor-challenge$/);

        await page.getByLabel('Authentication code').fill(fixture('otp'));

        await page
            .getByRole('button', {
                name: 'Verify code',
                exact: true,
            })
            .click();

        await expect(page).not.toHaveURL(/two-factor-challenge/);

        // Open the dedicated restaurant draft.
        await page.goto(editUrl);

        await expect(
            page.getByRole('heading', {
                name: 'Edit restaurant draft',
            }),
        ).toBeVisible();

        const gallery = page.getByRole('region', {
            name: 'Existing restaurant photos',
        });

        const savedImages = gallery.getByAltText(/^Restaurant photo \d+$/);

        const previews = page.getByRole('region', {
            name: 'Selected for upload',
        });

        const uploadButton = page.getByRole('button', {
            name: 'Upload photos',
            exact: true,
        });

        // Establish an empty initial database and filesystem.
        expect(mediaState()).toEqual({
            id,
            photos: [],
            files: [],
        });

        await expect(savedImages).toHaveCount(0);

        // Select actual valid PNG files.
        await page
            .getByLabel('Add restaurant photos', {
                exact: true,
            })
            .setInputFiles([
                {
                    name: 'restaurant-front.png',
                    mimeType: 'image/png',
                    buffer: png,
                },
                {
                    name: 'restaurant-interior.png',
                    mimeType: 'image/png',
                    buffer: png,
                },
            ]);

        await expect(previews.getByRole('img')).toHaveCount(2);

        await expect(uploadButton).toBeEnabled();

        // Selecting files must not persist them prematurely.
        expect(mediaState().photos).toHaveLength(0);
        expect(mediaState().files).toHaveLength(0);

        // Submit an actual multipart upload.
        const uploadResponse = page.waitForResponse(
            (response) =>
                response.request().method() === 'POST' &&
                new URL(response.url()).pathname ===
                    `/admin/restaurants/${id}/photos`,
        );

        await uploadButton.click();

        expect([302, 303]).toContain((await uploadResponse).status());

        await expect(savedImages).toHaveCount(2);
        await expect(previews).toHaveCount(0);
        await expect(uploadButton).toBeDisabled();

        // Verify actual database and filesystem persistence.
        const uploaded = mediaState();

        expect(uploaded.photos).toHaveLength(2);
        expect(uploaded.files).toHaveLength(2);

        expect(uploaded.photos.map((photo) => photo.position)).toEqual([1, 2]);

        expect(uploaded.photos.map((photo) => photo.is_cover)).toEqual([
            true,
            false,
        ]);

        for (const photo of uploaded.photos) {
            expect(photo.exists).toBe(true);
            expect(photo.size).toBe(png.length);

            expect(photo.path).toMatch(new RegExp(`^restaurant-photos/${id}/`));

            expect(uploaded.files).toContain(photo.path);
        }

        expect(uploaded.photos[0].path).not.toBe(uploaded.photos[1].path);

        // Verify that a full browser reload preserves the photos.
        await page.reload();

        await expect(savedImages).toHaveCount(2);

        // Verify that the browser can actually decode both images.
        for (let index = 0; index < 2; index++) {
            await savedImages.nth(index).scrollIntoViewIfNeeded();

            await expect
                .poll(() =>
                    savedImages
                        .nth(index)
                        .evaluate(
                            (image: HTMLImageElement) =>
                                image.complete && image.naturalWidth > 0,
                        ),
                )
                .toBe(true);
        }

        expect(mediaState()).toEqual(uploaded);

        // Change the cover using the real Laravel endpoint.
        await gallery
            .getByRole('button', {
                name: 'Set photo 2 as cover',
                exact: true,
            })
            .click();

        await expect(
            gallery.getByRole('button', {
                name: 'Set photo 1 as cover',
                exact: true,
            }),
        ).toBeVisible();

        await expect(
            gallery.getByRole('button', {
                name: 'Set photo 2 as cover',
                exact: true,
            }),
        ).toHaveCount(0);

        const coverChanged = mediaState();

        expect(coverChanged.photos.map((photo) => photo.is_cover)).toEqual([
            false,
            true,
        ]);

        expect(coverChanged.files).toEqual(uploaded.files);

        // Reload to verify the new cover is persisted.
        await page.reload();

        await expect(
            gallery.getByRole('button', {
                name: 'Set photo 1 as cover',
                exact: true,
            }),
        ).toBeVisible();

        // Remove the current cover photo.
        // The remaining photo should become the new cover.
        await gallery
            .getByRole('button', {
                name: 'Remove photo 2',
                exact: true,
            })
            .click();

        const dialog = page.getByRole('dialog', {
            name: 'Remove restaurant photo?',
        });

        await expect(dialog).toBeVisible();

        await dialog
            .getByRole('button', {
                name: 'Remove photo',
                exact: true,
            })
            .click();

        await expect(dialog).toBeHidden();
        await expect(savedImages).toHaveCount(1);

        // Verify the deleted database record and file are gone.
        const remaining = mediaState();

        expect(remaining.photos).toEqual([
            {
                ...uploaded.photos[0],
                position: 1,
                is_cover: true,
            },
        ]);

        expect(remaining.files).toEqual([uploaded.photos[0].path]);

        expect(remaining.files).not.toContain(uploaded.photos[1].path);

        // Verify persistence after another full reload.
        await page.reload();

        await expect(savedImages).toHaveCount(1);

        await expect
            .poll(() =>
                savedImages
                    .first()
                    .evaluate(
                        (image: HTMLImageElement) =>
                            image.complete && image.naturalWidth > 0,
                    ),
            )
            .toBe(true);

        expect(mediaState()).toEqual(remaining);
    } finally {
        // Always clean up the dedicated test fixture.
        fixture('media-cleanup');
    }
});
