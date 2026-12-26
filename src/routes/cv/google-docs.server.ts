import { env } from '$env/dynamic/private';
import { auth, docs } from 'googleapis/build/src/apis/docs/index.js';

export async function fetchDocument() {
	const {
		GOOGLE_DOC_ID: documentId,
		GOOGLE_SERVICE_ACCOUNT_EMAIL: email,
		GOOGLE_PRIVATE_KEY: key
	} = env;
	if (!documentId || !email || !key) {
		console.error('CV: missing document ID or service account credentials');
		throw new Error('Missing configuration');
	}
	const client = docs({
		version: 'v1',
		auth: new auth.JWT({
			email,
			key: key.replace(/\\n/g, '\n'),
			scopes: ['https://www.googleapis.com/auth/documents.readonly']
		})
	});
	try {
		return (
			await client.documents.get(
				{
					documentId,
					includeTabsContent: true,
					suggestionsViewMode: 'PREVIEW_WITHOUT_SUGGESTIONS'
				},
				{ timeout: 10000, retry: false }
			)
		).data;
	} catch (error) {
		const code = (error as { code?: unknown })?.code;
		console.error(
			'CV: documents.get failed',
			typeof code === 'number' ? code : 'check credentials and network'
		);
		throw error;
	}
}
