import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'vite';

test('CV sources, document structure, cache expiry and protected refresh', async (t) => {
	const vite = await createServer({
		configFile: false,
		ssr: { noExternal: [/googleapis/] },
		optimizeDeps: { noDiscovery: true },
		server: { middlewareMode: true, ws: false, hmr: false, watch: null },
		plugins: [
			{
				enforce: 'pre',
				name: 'cv-test',
				resolveId(id) {
					if (id === '$env/dynamic/private' || id === 'googleapis/build/src/apis/docs/index.js')
						return '\0' + id;
				},
				load(id) {
					if (id === '\0$env/dynamic/private') return 'export const env={}';
					if (id === '\0googleapis/build/src/apis/docs/index.js')
						return `export const mock={calls:0};
 export const auth={JWT:class {constructor(options){mock.options=options}}};
 export function docs(){return {documents:{async get(params){
 mock.calls++;mock.params=params;
 if(mock.fail)throw new Error('Offline');
 return {data:mock.doc};
 }}}}`;
				}
			}
		]
	});
	t.after(() => vite.close());
	const { env } = await vite.ssrLoadModule('$env/dynamic/private');
	const { mock } = await vite.ssrLoadModule('googleapis/build/src/apis/docs/index.js');
	const { loadCV } = await vite.ssrLoadModule('/src/routes/cv/source.server.ts');
	const { POST } = await vite.ssrLoadModule('/src/routes/api/revalidate-cv/+server.ts');
	const post = (token) =>
		POST({
			request: new Request('http://localhost/', { headers: { authorization: 'Bearer ' + token } })
		});
	const p = (content, namedStyleType = 'NORMAL_TEXT', nestingLevel) => ({
		paragraph: {
			paragraphStyle: { namedStyleType },
			elements: [{ textRun: { content, textStyle: { bold: true } } }],
			bullet: nestingLevel === undefined ? undefined : { nestingLevel }
		}
	});
	const doc = (name) => ({
		tabs: [
			{
				documentTab: {
					body: {
						content: [
							p(name, 'TITLE'),
							p('Role', 'SUBTITLE'),
							p('Professional Experience', 'HEADING_1'),
							p('Employer', 'HEADING_2'),
							p('2020 – Present'),
							p('One', 'HEADING_3'),
							p('Details'),
							p('Task', undefined, 0),
							p('Nested', undefined, 1),
							p('Two', 'HEADING_3'),
							p('Jan 2025')
						]
					}
				}
			}
		]
	});
	env.CV_REVALIDATE_SECRET = 'test-only';
	const local = await loadCV();
	assert.ok(local);
	assert.equal((await post('test-only')).status, 409);
	assert.equal(mock.calls, 0);
	env.CV_SOURCE = 'google-docs';
	env.GOOGLE_DOC_ID = 'fixture';
	env.GOOGLE_SERVICE_ACCOUNT_EMAIL = 'test@example.org';
	env.GOOGLE_PRIVATE_KEY = 'test\\nkey';
	mock.doc = doc('First');
	t.mock.timers.enable({ apis: ['Date'], now: Date.now() });
	const first = await loadCV();
	assert.equal(mock.params.documentId, 'fixture');
	assert.equal(mock.options.key, 'test\nkey');
	assert.deepEqual(mock.options.scopes, ['https://www.googleapis.com/auth/documents.readonly']);
	const entry = first.content[0].children[0];
	assert.deepEqual(
		entry.children.map((b) => b.kind),
		['period', 'project', 'project']
	);
	assert.equal(entry.children[1].children[1].children[0].line[0].bold, true);
	t.mock.timers.tick(86400000 - 1);
	assert.deepEqual(await loadCV(), first);
	assert.equal((await post('wrong')).status, 401);
	assert.equal(mock.calls, 1);
	t.mock.timers.tick(1);
	mock.doc = {};
	assert.deepEqual(await loadCV(), first);
	assert.equal(mock.calls, 2);
	mock.doc = doc('Second');
	assert.equal((await post('test-only')).status, 200);
	mock.doc = {};
	assert.equal((await post('test-only')).status, 502);
	assert.equal((await loadCV()).name[0].text, 'Second');
	mock.fail = true;
	env.GOOGLE_DOC_ID = 'other';
	assert.equal(await loadCV(), null);
	env.CV_FALLBACK_ON_ERROR = 'true';
	assert.deepEqual(await loadCV(), local);
});

test('standalone CV accepts heading styles and rules but rejects preceding notes', async () => {
	const { parseCV } = await import('../src/routes/cv/parser.server.ts');
	const p = (namedStyleType, content) => ({
		paragraph: { paragraphStyle: { namedStyleType }, elements: [{ textRun: { content } }] }
	});
	const content = [
		p('HEADING_1', 'Name'),
		p('HEADING_2', 'Role'),
		{ paragraph: { elements: [{ horizontalRule: {} }] } },
		p('HEADING_1', 'Professional Experience'),
		p('HEADING_2', 'Employer'),
		p('NORMAL_TEXT', 'Details')
	];
	const doc = { body: { content } };
	assert.equal(parseCV(doc).headline[0].text, 'Role');
	content.unshift(p('NORMAL_TEXT', 'Draft'));
	assert.throws(() => parseCV(doc), /Start the document/);
});

test('bold section labels, project bullets and resumed indentation', async () => {
	const { parseCV, plain } = await import('../src/routes/cv/parser.server.ts');
	const paragraph = (content, bold = false, level = undefined, style = 'NORMAL_TEXT') => ({
		paragraph: {
			paragraphStyle: { namedStyleType: style },
			elements: [{ textRun: { content, textStyle: { bold } } }],
			bullet: level === undefined ? undefined : { nestingLevel: level }
		}
	});
	const cv = parseCV({
		body: {
			content: [
				paragraph('Name', false, undefined, 'TITLE'),
				paragraph('Role'),
				paragraph('City | test@example.org | github.com/example'),
				paragraph('PROFESSIONAL EXPERIENCE', true),
				paragraph('Company | Role | City | Period', true),
				paragraph('Project | Category | Period', true, 0),
				paragraph('Overview'),
				paragraph('Phase', true, 1),
				paragraph('Task', false, 2),
				paragraph('Result', false, 0),
				paragraph('TECHNICAL SKILLS', true),
				paragraph('Tools: Example')
			]
		}
	});
	const [contact, work, skills] = cv.content;
	assert.deepEqual(contact.line.map((r) => r.href).filter(Boolean), [
		'mailto:test@example.org',
		'https://github.com/example'
	]);
	const project = work.children[0].children[0];
	assert.equal(project.kind, 'project');
	assert.deepEqual(
		project.children.map((b) => plain(b.line)),
		['Overview', 'Phase', 'Result']
	);
	assert.equal(plain(project.children[1].children[0].line), 'Task');
	assert.equal(skills.children[0].line[0].bold, true);
});
