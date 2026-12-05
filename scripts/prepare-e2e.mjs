import { execFileSync } from 'node:child_process';
import { lstatSync, mkdirSync, realpathSync, rmSync } from 'node:fs';
import { resolve } from 'node:path';

const projectRoot = realpathSync(process.cwd());
const playwrightDir = resolve(projectRoot, 'playwright');
const cacheDir = resolve(playwrightDir, '.cache');

const database = resolve(cacheDir, 'database.sqlite');
const configCache = resolve(cacheDir, 'config.php');
const privateStorage = resolve(cacheDir, 'private-storage');

function getPathStats(path) {
    try {
        return lstatSync(path);
    } catch (error) {
        if (error.code === 'ENOENT') {
            return null;
        }

        throw error;
    }
}

function ensureSafeDirectory(path) {
    const stats = getPathStats(path);

    if (stats && (!stats.isDirectory() || stats.isSymbolicLink())) {
        throw new Error(`Unsafe E2E directory: ${path}`);
    }

    mkdirSync(path, { recursive: true });

    if (realpathSync(path) !== path) {
        throw new Error(`Unexpected E2E directory location: ${path}`);
    }
}

ensureSafeDirectory(playwrightDir);
ensureSafeDirectory(cacheDir);

// Reset disposable database and configuration files.
for (const path of [database, configCache]) {
    const stats = getPathStats(path);

    if (stats) {
        if (!stats.isFile() || stats.isSymbolicLink()) {
            throw new Error(`Unsafe E2E file: ${path}`);
        }

        rmSync(path);
    }
}

// Reset only the dedicated Playwright media directory.
ensureSafeDirectory(privateStorage);

rmSync(privateStorage, {
    recursive: true,
    force: true,
});

ensureSafeDirectory(privateStorage);

const env = {
    ...process.env,
    APP_ENV: 'testing',
    DB_CONNECTION: 'sqlite',
    DB_DATABASE: database,
    DB_URL: '',
    APP_CONFIG_CACHE: configCache,
    FILESYSTEM_LOCAL_ROOT: privateStorage,
    SESSION_DRIVER: 'file',
    CACHE_STORE: 'array',
    QUEUE_CONNECTION: 'sync',
};

function artisan(args) {
    execFileSync('php', ['artisan', ...args], {
        cwd: projectRoot,
        env,
        stdio: 'inherit',
    });
}

console.log('Preparing isolated Playwright SQLite database...');
console.log(`Isolated private storage: ${privateStorage}`);

artisan(['migrate', '--force', '--no-interaction']);

artisan(['db:seed', '--class=E2ePlaceSeeder', '--force', '--no-interaction']);

artisan(['db:seed', '--class=E2eUserSeeder', '--force', '--no-interaction']);

artisan([
    'db:seed',
    '--class=E2eRestaurantAdministratorSeeder',
    '--force',
    '--no-interaction',
]);

console.log('E2E database and private storage prepared successfully.');
