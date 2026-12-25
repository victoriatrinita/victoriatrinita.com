import { createHash, timingSafeEqual } from 'node:crypto';
import { json } from '@sveltejs/kit';
import { env } from '$env/dynamic/private';
import { loadCV, source } from '../../cv/source.server';
import type { RequestHandler } from './$types';

const digest = (value: string) => createHash('sha256').update(value).digest();
export const POST: RequestHandler = async ({ request }) => {
	const secret = env.CV_REVALIDATE_SECRET;
	if (
		!secret ||
		!timingSafeEqual(digest(request.headers.get('authorization') ?? ''), digest('Bearer ' + secret))
	) {
		return json({ error: 'Unauthorized' }, { status: 401 });
	}
	if (source() !== 'google-docs')
		return json({ error: 'Google Docs is disabled' }, { status: 409 });
	return (await loadCV(true))
		? json({ refreshed: true })
		: json({ error: 'Could not confirm CV refresh. Check server logs.' }, { status: 502 });
};
