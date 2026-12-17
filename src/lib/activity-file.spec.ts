import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { parseFitActivity, parseGpxActivity, trackFingerprint, UploadError } from './activity-file';

const fitFixture = readFileSync(new URL('./__fixtures__/tiny.fit', import.meta.url));

const now = new Date('2027-03-10T00:00:00Z');

function gpx(points: { lat: number; lon: number; time?: string }[], name = 'Morning Run') {
	const pts = points
		.map(
			(p) =>
				`<trkpt lat="${p.lat}" lon="${p.lon}"><ele>10</ele>${p.time ? `<time>${p.time}</time>` : ''}</trkpt>`
		)
		.join('');
	return `<?xml version="1.0"?><gpx version="1.1" creator="test"><trk><name>${name}</name><trkseg>${pts}</trkseg></trk></gpx>`;
}

const run = Array.from({ length: 61 }, (_, i) => ({
	lat: -19.3 + i * 0.0001,
	lon: 146.75,
	time: new Date(Date.parse('2027-03-06T21:00:00Z') + i * 1000).toISOString()
}));

describe('parseGpxActivity', () => {
	it('parses a timed track', () => {
		const a = parseGpxActivity(gpx(run), now);
		expect(a.name).toBe('Morning Run');
		expect(a.startedAt.toISOString()).toBe('2027-03-06T21:00:00.000Z');
		expect(a.elapsedS).toBe(60);
		expect(a.distanceM).toBeGreaterThan(600);
		expect(a.distanceM).toBeLessThan(700);
		// downsampled to every 2 s, last point kept
		expect(a.timed.length).toBe(31);
		expect(a.timed.at(-1)?.t).toBe(60);
	});

	it('rejects a route without timestamps', () => {
		const route = run.map(({ lat, lon }) => ({ lat, lon }));
		expect(() => parseGpxActivity(gpx(route), now)).toThrow(/no timestamps/);
	});

	it('rejects non-GPX and empty tracks', () => {
		expect(() => parseGpxActivity('hello', now)).toThrow(UploadError);
		expect(() => parseGpxActivity(gpx([]), now)).toThrow(/recorded track/);
	});

	it('rejects tracks dated in the future', () => {
		expect(() => parseGpxActivity(gpx(run), new Date('2027-01-01T00:00:00Z'))).toThrow(/future/);
	});

	it('sorts out-of-order points', () => {
		const a = parseGpxActivity(gpx([...run].reverse()), now);
		expect(a.timed[0].t).toBe(0);
		expect(a.timed[0].point.lat).toBeCloseTo(-19.3);
	});

	it('falls back to metadata name when trk has no name', () => {
		const pts = run
			.map((p) => `<trkpt lat="${p.lat}" lon="${p.lon}"><time>${p.time}</time></trkpt>`)
			.join('');
		const xml = `<?xml version="1.0"?><gpx><metadata><name>Meta Run</name></metadata><trk><trkseg>${pts}</trkseg></trk></gpx>`;
		expect(parseGpxActivity(xml, now).name).toBe('Meta Run');
	});
});

describe('parseFitActivity', () => {
	it('parses positions, timestamps and compressed timestamp records', () => {
		const a = parseFitActivity(fitFixture, 'Tiny FIT', now);
		expect(a.name).toBe('Tiny FIT');
		expect(a.startedAt.toISOString()).toBe('2026-03-06T21:00:00.000Z');
		expect(a.elapsedS).toBe(120);
		// Fixture follows the short ingestion-test course (~220 m) at lng 146.75.
		expect(a.distanceM).toBeGreaterThan(200);
		expect(a.distanceM).toBeLessThan(500);
		expect(a.timed.length).toBe(61);
		expect(a.timed.at(-1)?.t).toBe(120);
		expect(a.timed[0].point.lat).toBeCloseTo(-19.3, 5);
		// Fixture uses a non-zero timestamp&0x1f base, developer fields on records,
		// and a prior event timestamp — all of which used to misalign the parser.
		expect(a.timed[1].t).toBe(2);
	});

	it('rejects non-FIT data', () => {
		expect(() => parseFitActivity(new Uint8Array([1, 2, 3]))).toThrow(UploadError);
		expect(() => parseFitActivity(new Uint8Array(20))).toThrow(/not a FIT file/);
	});

	it('rejects a track dated in the future', () => {
		expect(() =>
			parseFitActivity(fitFixture, 'Tiny FIT', new Date('2026-01-01T00:00:00Z'))
		).toThrow(/future/);
	});
});

describe('trackFingerprint', () => {
	it('is stable for the same track and differs for another', async () => {
		const a = await trackFingerprint(parseGpxActivity(gpx(run), now));
		const b = await trackFingerprint(parseGpxActivity(gpx(run, 'Renamed'), now));
		const c = await trackFingerprint(parseGpxActivity(gpx(run.slice(1)), now));
		expect(a).toBe(b);
		expect(a).not.toBe(c);
	});
});

describe('parseGpxActivity performance', () => {
	it('stays linear on self-closing track points', () => {
		const xml = '<gpx>' + '<trkpt lat="1" lon="1"/>'.repeat(150_000) + '</gpx>';
		const t = Date.now();
		expect(() => parseGpxActivity(xml)).toThrow();
		expect(Date.now() - t).toBeLessThan(2000);
	});

	it('stays linear on repeated trk, metadata, and unclosed name tags', () => {
		const pts = run
			.map((p) => `<trkpt lat="${p.lat}" lon="${p.lon}"><time>${p.time}</time></trkpt>`)
			.join('');

		const manyTrk = '<gpx>' + '<trk>'.repeat(200_000) + pts + '</gpx>';
		let t = Date.now();
		expect(parseGpxActivity(manyTrk, now).name).toBe('Uploaded run');
		expect(Date.now() - t).toBeLessThan(2000);

		const manyMeta = '<gpx>' + '<metadata>'.repeat(200_000) + pts + '</gpx>';
		t = Date.now();
		expect(parseGpxActivity(manyMeta, now).name).toBe('Uploaded run');
		expect(Date.now() - t).toBeLessThan(2000);

		const unclosedNames = '<gpx><trk>' + '<name>a<'.repeat(100_000) + '</name>' + pts + '</gpx>';
		t = Date.now();
		expect(parseGpxActivity(unclosedNames, now).name).toBe('Uploaded run');
		expect(Date.now() - t).toBeLessThan(2000);
	});
});
