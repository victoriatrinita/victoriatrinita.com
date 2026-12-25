import type { PageServerLoad } from './$types';
import { loadCV } from './source.server';
export const prerender = false;
export const load: PageServerLoad = async ({ setHeaders }) => {
	setHeaders({ 'cache-control': 'private, no-store' });
	return { meta: { title: 'CV' }, cv: await loadCV() };
};
