import pdfMake from 'pdfmake/build/pdfmake';
import type { Content, TDocumentDefinitions } from 'pdfmake/interfaces';
import type { Block, CVData, Line } from './parser.server';

pdfMake.setFonts({
	Lato: {
		normal: `${window.location.origin}/fonts/Lato-Regular.ttf`,
		bold: `${window.location.origin}/fonts/Lato-Bold.ttf`
	}
});

function inline(line: Line): Content[] {
	return line.map(({ text, bold, href }) => ({
		text,
		bold,
		...(href && { link: href, color: '#344f90' })
	}));
}

function blocks(items: Block[], depth = 0): Content[] {
	const content: Content[] = [];
	for (const { kind, line, children } of items) {
		const text = inline(line);
		if (kind === 'bullet') {
			content.push({
				columns: [
					{ width: 10, text: '•' },
					{ width: '*', text }
				],
				margin: [depth * 11, 1, 0, 0]
			});
		} else if (kind === 'section' || kind === 'entry' || kind === 'project') {
			const section = kind === 'section';
			content.push({
				text,
				bold: true,
				headlineLevel: section ? 1 : kind === 'entry' ? 2 : 3,
				color: kind === 'project' ? '#334b76' : '#17233c',
				fontSize: kind === 'project' ? 9.5 : 10.5,
				margin: [0, section ? 9 : 6, 0, 2]
			});
			if (section)
				content.push({
					canvas: [
						{ type: 'line', x1: 0, x2: 523, y1: 0, y2: 0, lineWidth: 0.6, lineColor: '#344058' }
					],
					margin: [0, 0, 0, 2]
				});
		} else content.push({ text, alignment: depth === 0 ? 'center' : 'left', margin: [0, 2, 0, 0] });
		if (children) content.push(...blocks(children, kind === 'bullet' ? depth + 1 : 1));
	}
	return content;
}

export async function downloadCV(cv: CVData) {
	const name = cv.name
		.map((run) => run.text)
		.join('')
		.trim();
	const document: TDocumentDefinitions = {
		info: { title: name + ' – CV' },
		pageSize: 'A4',
		pageMargins: [36, 32, 36, 32],
		defaultStyle: { font: 'Lato', fontSize: 9.3, lineHeight: 1.08, color: '#20232a' },
		content: [
			{ text: inline(cv.name), alignment: 'center', fontSize: 18, bold: true },
			{ text: inline(cv.headline), alignment: 'center', fontSize: 10.5, margin: [0, 2, 0, 0] },
			...blocks(cv.content)
		],
		pageBreakBefore: (node, queries) =>
			!!node.headlineLevel &&
			!queries.getFollowingNodesOnPage().some((next) => !next.headlineLevel && next.text)
	};
	await pdfMake.createPdf(document).download('CV.pdf');
}
