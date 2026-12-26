import { getCache } from '@vercel/functions';
import { env } from '$env/dynamic/private';
import { fallback } from './fallback';
import { fetchDocument } from './google-docs.server';
import { InvalidCV, parseCV, validate, type CVData } from './parser.server';

const day = 86400000;
type Snapshot = { updated: number; cv: CVData };
export function source() {
	return env.CV_SOURCE ?? 'fallback';
}

export async function loadCV(force = false) {
	try {
		const configuredSource = source();
		if (configuredSource === 'fallback' && !force) return validate(fallback);
		if (configuredSource !== 'google-docs')
			throw new InvalidCV('Google Docs source is disabled or invalid');
		const key = 'cv-v1-' + env.GOOGLE_DOC_ID;
		let previous: Snapshot | undefined;
		if (!force) {
			try {
				const saved = (await getCache().get(key)) as Snapshot | undefined;
				if (saved && Number.isFinite(saved.updated)) {
					validate(saved.cv);
					if (Date.now() - saved.updated < day) return saved.cv;
					previous = saved;
				}
			} catch {
				console.error('CV: cannot read valid cache');
			}
		}
		let cv: CVData;
		try {
			cv = parseCV(await fetchDocument());
		} catch (error) {
			if (error instanceof InvalidCV) console.error('CV: invalid document', error.message);
			if (previous) return previous.cv;
			if (!force && env.CV_FALLBACK_ON_ERROR === 'true') {
				console.warn('CV: serving local fallback after Google Docs failure');
				return validate(fallback);
			}
			return null;
		}
		try {
			const cache = getCache();
			const updated = Date.now();
			// Keep stale data beyond the freshness window for service outages.
			await cache.set(key, { updated, cv }, { ttl: 30 * 86400, name: 'CV' });
			if (force && ((await cache.get(key)) as Snapshot | undefined)?.updated !== updated)
				throw new Error();
		} catch {
			console.error('CV: cache write could not be confirmed');
			if (force) return null;
		}
		return cv;
	} catch (error) {
		console.error(
			'CV:',
			error instanceof InvalidCV ? error.message : 'Unavailable or malformed data'
		);
		return null;
	}
}
