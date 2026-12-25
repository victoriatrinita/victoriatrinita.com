import type { docs_v1 } from 'googleapis/build/src/apis/docs/index.js';

export type Run = { text: string; bold?: boolean; href?: string };
export type Line = Run[];
export type Block = {
	kind: 'section' | 'entry' | 'project' | 'paragraph' | 'period' | 'bullet';
	line: Line;
	children?: Block[];
};
export interface CVData {
	name: Line;
	headline: Line;
	content: Block[];
}

export class InvalidCV extends Error {}
function requireCV(condition: unknown, message: string): asserts condition {
	if (!condition) throw new InvalidCV(message);
}
export function plain(line: Line) {
	return line
		.map((r) => r.text)
		.join('')
		.trim();
}
function validateLine(line: Line) {
	requireCV(
		Array.isArray(line) &&
			line.every(
				(r) =>
					typeof r?.text === 'string' &&
					(r.bold === undefined || typeof r.bold === 'boolean') &&
					(r.href === undefined ||
						(typeof r.href === 'string' && /^(https?:\/\/|mailto:|tel:)/i.test(r.href)))
			) &&
			plain(line),
		'Empty text or unsupported link'
	);
}
const experience = 'professional experience';
export function validate(cv: CVData) {
	requireCV(cv, 'Missing CV');
	requireCV(cv.name?.length && cv.headline?.length, 'Missing Title or Subtitle');
	validateLine(cv.name);
	validateLine(cv.headline);
	let found = false;
	function check(blocks: Block[], parent?: Block) {
		requireCV(Array.isArray(blocks) && blocks.length, 'Missing section or entry content');
		for (const block of blocks) {
			validateLine(block.line);
			const label = plain(block.line).toLowerCase();
			if (block.kind === 'section') {
				requireCV(!parent, 'Unexpected section');
				if (label === experience) {
					requireCV(
						!found && block.children?.some((b) => b.kind === 'entry'),
						'Use one Professional Experience section with Heading 2 employers'
					);
					found = true;
				}
			} else if (block.kind === 'entry')
				requireCV(parent?.kind === 'section', 'Heading 2 requires a section');
			else if (block.kind === 'project')
				requireCV(parent?.kind === 'entry', 'Heading 3 requires an entry');
			else requireCV(['paragraph', 'period', 'bullet'].includes(block.kind), 'Unknown block');
			if (parent?.kind === 'bullet') requireCV(block.kind === 'bullet', 'Invalid nested list');
			if (['section', 'entry', 'project'].includes(block.kind) || block.children) {
				requireCV(block.kind !== 'paragraph' && block.kind !== 'period', 'Unexpected children');
				check(block.children ?? [], block);
			}
		}
	}
	check(cv.content);
	requireCV(found, 'Missing Professional Experience heading');
	return cv;
}

function contactLinks(line: Line): Line {
	return line.flatMap((run) => {
		if (run.href) return [run];
		return run.text
			.split(/(\s+|\|)/)
			.filter(Boolean)
			.map((text) => {
				const part = { ...run, text };
				if (/^[^@]+@[^@]+\.[^@]+$/.test(text)) part.href = 'mailto:' + text;
				else if (/^https?:\/\//i.test(text)) part.href = text;
				else if (/^(?:www\.)?(?:linkedin\.com|github\.com)\//i.test(text))
					part.href = 'https://' + text;
				return part;
			});
	});
}

export function parseCV(doc: docs_v1.Schema$Document): CVData {
	requireCV(
		!doc.tabs || (doc.tabs.length === 1 && !doc.tabs[0].childTabs?.length),
		'Use a single document tab'
	);
	const body = doc.tabs?.[0].documentTab?.body ?? doc.body;
	const cv: CVData = { name: [], headline: [], content: [] };
	const levels: Block[][] = [cv.content];
	const bullets: { level: number; block: Block }[] = [];
	let section = '';
	let inferEntries = false;
	for (const item of body?.content ?? []) {
		if (item.sectionBreak) continue;
		const p = item.paragraph;
		requireCV(p, 'Use paragraphs instead of tables or other structural elements');
		let line: Line = [];
		for (const el of p.elements ?? []) {
			if (el.horizontalRule) continue;
			requireCV(el.textRun, 'Unsupported inline object');
			const { content, textStyle } = el.textRun;
			const text = content?.replace(/\n$/, '');
			if (!text) continue;
			const href = textStyle?.link?.url;
			requireCV(!textStyle?.link || href, 'Use external links only');
			line.push({ text, ...(textStyle?.bold && { bold: true }), ...(href && { href }) });
		}
		const label = plain(line);
		if (!label) continue;
		let style = p.paragraphStyle?.namedStyleType ?? 'NORMAL_TEXT';
		let bullet = p.bullet;
		// Also support visually formatted Docs with plain paragraphs and bold labels.
		if (style === 'NORMAL_TEXT' && cv.name.length) {
			const bold = line.find((run) => run.text.trim())?.bold;
			if (!bullet && bold && /^[A-Z][A-Z &-]+$/.test(label)) style = 'HEADING_1';
			else if (!bullet && !cv.headline.length) style = 'SUBTITLE';
			else if (!section && !bullet) line = contactLinks(line);
			else if (inferEntries && bold && !bullet?.nestingLevel) {
				const fields = label.split('|').length;
				if (!bullet && fields >= 4) style = 'HEADING_2';
				else if (!bullet || fields >= 3) {
					style = 'HEADING_3';
					bullet = undefined;
				}
			} else if (section === 'technical skills' && !bullet && line.length === 1 && !line[0].href) {
				const split = line[0].text.indexOf(':');
				if (split > 0)
					line = [
						{ text: line[0].text.slice(0, split + 1), bold: true },
						{ ...line[0], text: line[0].text.slice(split + 1) }
					];
			}
		}
		if (!cv.name.length) {
			requireCV(
				style === 'TITLE' || style === 'HEADING_1',
				'Start the document with a Title or Heading 1'
			);
		}
		if (!cv.headline.length && (style === 'HEADING_1' || style === 'HEADING_2')) {
			if (!cv.name.length) style = 'TITLE';
			else {
				requireCV(style === 'HEADING_2', 'Expected a Subtitle or Heading 2 headline');
				style = 'SUBTITLE';
			}
		}
		if (!bullet) bullets.length = 0;
		if (style === 'TITLE' || style === 'SUBTITLE') {
			requireCV(
				!cv.content.length &&
					!p.bullet &&
					(style === 'TITLE' ? !cv.name.length : cv.name.length && !cv.headline.length),
				'Start with one Title then one Subtitle'
			);
			if (style === 'TITLE') cv.name = line;
			else cv.headline = line;
			continue;
		}
		const depth = ['NORMAL_TEXT', 'HEADING_1', 'HEADING_2', 'HEADING_3'].indexOf(style);
		requireCV(depth >= 0 && depth <= levels.length, 'Unsupported or skipped heading level');
		if (depth) {
			requireCV(!bullet, 'Remove bullets from headings');
			if (depth === 1) {
				section = label.toLowerCase();
				inferEntries = section === experience && p.paragraphStyle?.namedStyleType !== 'HEADING_1';
			}
			const children: Block[] = [];
			levels[depth - 1].push({
				kind: depth === 1 ? 'section' : depth === 2 ? 'entry' : 'project',
				line,
				children
			});
			levels.length = depth;
			levels.push(children);
		} else if (bullet) {
			// Docs can resume at an indented level after a paragraph or project title.
			const level = bullet.nestingLevel ?? 0;
			while (bullets.length && bullets.at(-1)!.level >= level) bullets.pop();
			const block: Block = { kind: 'bullet', line };
			const parent = bullets.at(-1)?.block;
			const target = parent ? (parent.children ??= []) : levels.at(-1)!;
			target.push(block);
			bullets.push({ level, block });
		} else {
			const period = /^(?:[a-z]{3,9}\.?\s+)?(?:19|20)\d\d\b/i.test(plain(line));
			levels.at(-1)!.push({ kind: period ? 'period' : 'paragraph', line });
		}
	}
	return validate(cv);
}
