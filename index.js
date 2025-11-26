const fs = require('node:fs/promises');
const path = require('path');
const sharp = require('sharp');

const args = process.argv.slice(2);
let INPUT_DIR = null;

for (const arg of args) {
	if (arg.startsWith('--input')) {
		const p = arg.split('=');
		if (p[1]) INPUT_DIR = p[1];
	}
}

if (!INPUT_DIR) {
	console.error('Missing --input=PATH');
	process.exit(1);
}

const OUTPUT_DIR = path.join(INPUT_DIR, 'compressed');

(async () => {
	try {
		await fs.mkdir(OUTPUT_DIR, { recursive: true });

		const existing = await fs.readdir(OUTPUT_DIR);
		for (const f of existing) {
			await fs.rm(path.join(OUTPUT_DIR, f), { recursive: true, force: true });
		}

		const files = await fs.readdir(INPUT_DIR);
		const validFiles = files.filter(f => (/\.(jpe?g|png)$/i).test(f));
		console.log(`Found ${validFiles.length}/${files.length} valid files`);

		for (const file of validFiles) {
			const inputPath = path.join(INPUT_DIR, file);

			let stat;
			try {
				stat = await fs.stat(inputPath);
			} catch {
				continue;
			}

			if (!stat.isFile()) continue;

			const startSize = stat.size;
			const outputPath = path.join(OUTPUT_DIR, path.parse(file).name + '.jpg');

			process.stdout.write(`Processing ${file}...`);

			if (startSize <= 5 * 1024 * 1024) {
				try {
					await fs.copyFile(inputPath, outputPath);
					process.stdout.write(' Copied (<=5MB, no changes)\n');
				} catch (err) {
					process.stdout.write(` Error copying: ${err.message}\n`);
				}
				continue;
			}

			try {
				const img = sharp(inputPath);
				const meta = await img.metadata();
				let t = img;

				if (startSize > 5 * 1024 * 1024) {
					const w = Math.round(meta.width * 0.6);
					const h = Math.round(meta.height * 0.6);
					t = t.resize(w, h);
				}

				await t
					.jpeg({ quality: 95 })
					.toFile(outputPath);

				const outStat = await fs.stat(outputPath);
				const endSize = outStat.size;

				const savedMB = (startSize - endSize) / (1024 * 1024);
				const savedPct = ((startSize - endSize) / startSize) * 100;
				process.stdout.write(` Saved ${savedMB.toFixed(2)} MB (${savedPct.toFixed(1)}%)\n`);
			} catch (err) {
				process.stdout.write(` Error: ${err.message}\n`);
			}
		}

	} catch (err) {
		console.error('Fatal error:', err);
	}
})();
