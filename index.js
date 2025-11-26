const fs = require('node:fs/promises');
const path = require('node:path');
const sharp = require('sharp');

const INPUT_DIR = '';
const OUTPUT_DIR = path.join(INPUT_DIR, 'compressed');

(async () => {
	try {
		await fs.mkdir(OUTPUT_DIR, { recursive: true });

		const existing = await fs.readdir(OUTPUT_DIR);
		for (const f of existing) {
			await fs.rm(path.join(OUTPUT_DIR, f), { recursive: true, force: true });
		}
		console.log('Cleaned compressed folder:', OUTPUT_DIR);

		const files = await fs.readdir(INPUT_DIR);
		const validFiles = files.filter(f => (/\.(jpe?g|png)$/i).test(f));

		for (const file of validFiles) {
			const inputPath = path.join(INPUT_DIR, file);

			let stat;
			try {
				stat = await fs.stat(inputPath);
			} catch {
				continue;
			}

			if (!stat.isFile()) continue;

			if (stat.size < 5 * 1024 * 1024) {
				console.log('Skipped (under 5MB):', file);
				continue;
			}

			const outputPath = path.join(OUTPUT_DIR, path.parse(file).name + '.jpg');
			console.log('Processing:', file);

			try {
				await sharp(inputPath)
					.jpeg({ quality: 90 })
					.keepExif()
					.keepMetadata()
					.keepIccProfile()
					.keepXmp()
					.withMetadata()
					.toFile(outputPath);

				console.log('Saved:', outputPath);
			} catch {
				console.error('Skipped (unsupported format):', file);
			}
		}
	} catch (err) {
		console.error('Fatal error:', err);
	}
})();
