import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const directory = path.join(root, 'public/assets/vendor');
const manifestFile = path.join(directory, 'manifest.json');
const assets = [
    ['bootstrap.min.css', 'https://cdn.jsdelivr.net/npm/bootstrap@5.3.9/dist/css/bootstrap.min.css'],
    ['bootstrap.LICENSE', 'https://raw.githubusercontent.com/twbs/bootstrap/v5.3.9/LICENSE'],
    ['jquery.min.js', 'https://code.jquery.com/jquery-4.1.0.min.js'],
    ['jquery.LICENSE.txt', 'https://raw.githubusercontent.com/jquery/jquery/4.1.0/LICENSE.txt'],
];
const digest = (data) => createHash('sha384').update(data).digest('base64');
if (process.argv.includes('--verify')) {
    const manifest = JSON.parse(await readFile(manifestFile, 'utf8'));
    for (const asset of manifest.assets) {
        const data = await readFile(path.join(directory, asset.file));
        if (digest(data) !== asset.sha384) throw new Error('Asset checksum mismatch: ' + asset.file);
    }
    console.log('Verified ' + manifest.assets.length + ' local assets/licenses.');
} else {
    await mkdir(directory, { recursive: true });
    const records = [];
    for (const [file, source] of assets) {
        const response = await fetch(source);
        if (!response.ok) throw new Error(source + ': HTTP ' + response.status);
        const data = Buffer.from(await response.arrayBuffer());
        await writeFile(path.join(directory, file), data);
        records.push({ file, source, sha384: digest(data), bytes: data.length });
        console.log('Downloaded ' + file);
    }
    await writeFile(manifestFile, JSON.stringify({
        versions: { bootstrap: '5.3.9', jquery: '4.1.0' },
        assets: records,
    }, null, 2) + '\n');
}
