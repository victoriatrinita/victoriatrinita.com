import type { CVData } from './parser.server';
const line = (text: string, href?: string) => [{ text, href }];

// Secondary copy from /experience. Edit independently of Google Docs.
export const fallback: CVData = {
	name: line('Victoria Trinita Pardede'),
	headline: line('Software Engineer'),
	content: [
		{
			kind: 'section',
			line: line('Professional Experience'),
			children: [
				{
					kind: 'entry',
					line: line('NetChart Japan', 'https://www.ncj.co.jp/index.html'),
					children: [
						{ kind: 'paragraph', line: line('Software Engineer') },
						{ kind: 'period', line: line('2024 — Present') }
					]
				},
				{
					kind: 'entry',
					line: line('TripodWorks Japan', 'https://www.tripodworks.co.jp/'),
					children: [
						{ kind: 'paragraph', line: line('Software Engineer') },
						{ kind: 'period', line: line('2023 — 2024') }
					]
				}
			]
		},
		{
			kind: 'section',
			line: line('Certifications'),
			children: [
				{
					kind: 'entry',
					line: line(
						'AWS Certified AI Practitioner',
						'https://www.credly.com/badges/00a6668f-c874-4d00-8797-8efba6d10435/public_url'
					),
					children: [{ kind: 'paragraph', line: line('Amazon Web Services · 2026') }]
				},
				{
					kind: 'entry',
					line: line('JLPT N2'),
					children: [{ kind: 'paragraph', line: line('Japanese Language Proficiency · 2026') }]
				}
			]
		}
	]
};
