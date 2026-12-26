# Maintaining /cv

The existing SvelteKit page loads structured content on the server. The document body becomes public on the website. Keep private notes out of it.

## Local setup and deployment

1. Run `pnpm install`. Merge the entries in [.env.example](../../../.env.example) into your local `.env`. Preserve existing settings. Start with `CV_SOURCE=fallback` and run `pnpm dev`. Visit `/cv`.
2. In Google Cloud, create a project, enable **Google Docs API**, and create a service account. Under its Keys tab, generate a JSON key. Keep the file outside this repository. Share the CV document with its `client_email` as **Viewer**.
3. Set `GOOGLE_DOC_ID` to the part between `/d/` and `/edit` in the Docs URL. Set `GOOGLE_SERVICE_ACCOUNT_EMAIL` to `client_email` and `GOOGLE_PRIVATE_KEY` to the complete `private_key` including PEM delimiters. A quoted value with literal `\n` escapes works in .env. Vercel accepts the multiline key or escaped newlines without enclosing quotes.
4. Generate a private refresh token with `openssl rand -hex 32` and set `CV_REVALIDATE_SECRET`. Set `CV_SOURCE=google-docs` and explicitly choose `CV_FALLBACK_ON_ERROR=true` or `false` (default). Restart the dev server. Check the rendered content and test the refresh command against localhost.
5. In the existing Vercel project's environment variables, add the same settings for production. Keep secrets private. Deploy through the existing Git integration with the updated lockfile. Use a single function region for both routes. Check the deployed page and refresh once. Changes to environment settings or fallback code require redeployment. Document edits do not.

## Document format

Use a dedicated document with one tab and no draft notes. Copying a Heading 1 name followed by a Heading 2 headline also works. Horizontal rules are ignored. Start with **Title** for the name and **Subtitle** for the headline. Put contact and location paragraphs next. Use explicit hyperlinks for email and profiles (HTTP, HTTPS, mailto or tel).

The parser also accepts a Title followed by a plain headline and bold uppercase section names. In Professional Experience, use bold employer lines with four pipe-separated fields (company, role, location, dates). A bold project can be a paragraph or a top-level bullet with three pipe-separated fields. Indented lists can resume after paragraphs. Keep each skills category on its own line with a colon before the skills.

Use **Heading 1** for each section. **Professional Experience** is required with at least one **Heading 2** employer. Put the role, location and date range in normal paragraphs. Use **Heading 3** for each project under its employer, followed by dates and details. Put dates on their own lines starting with a year or month and year for date styling. Other formats remain visible as text.

Professional Summary, Technical Skills, Education, Certifications, Languages and custom sections are optional. Use bold category labels with normal text for skills and proficiency levels. Use Heading 2 for institutions or credentials with details underneath. Give each heading content. Bullets can nest. Numbering renders as bullets. Empty paragraphs are skipped. Tables, inline objects, skipped heading levels and unsupported links can fail validation. Only body content is imported.

## Updates and outages

The first request after 24 hours fetches and validates a new copy. The [Vercel Runtime Cache](https://vercel.com/docs/functions/functions-api-reference/vercel-functions-package) stores parsed data per document with a 30-day retention request so stale data can cover outages. Entries can be evicted, and regions can have different copies. Local development uses the SDK's process memory. Concurrent requests can refresh together.

To refresh immediately, load the secret into your shell privately and run

```sh
curl --fail-with-body -X POST https://victoriatrinita.com/api/revalidate-cv \
  -H "Authorization: Bearer $CV_REVALIDATE_SECRET"
```

Expect HTTP 200 and `{"refreshed":true}`. Reload the page. A 401 indicates missing or incorrect authorization, 409 means the Google source is disabled, and 502 means the fetch, validation or cache confirmation failed. Check server logs. Invalid documents never replace a valid snapshot.

When Google fails, the server prefers a valid stale snapshot. With no usable snapshot, it displays the local copy only if explicitly enabled, otherwise an unavailable message. To bypass Google entirely, set `CV_SOURCE=fallback` (also the default if unset). Edit [fallback.ts](./fallback.ts) using the existing ordered sections, entries and lines. Use `line('Label', 'https://example.org')` for links or an array of text runs such as `[{ text: 'Category', bold: true }]`. Both sources use the same validation and rendering. Use **Download PDF** to save the displayed CV. The browser loads pdfmake on demand and creates the file locally.

## Verification

Run `node --test tests/cv.mjs` on Node 24 for simulated Google responses and local cache tests. Run `pnpm check`, `pnpm lint` and `pnpm build`. To verify real synchronization, edit a line in Google Docs, refresh with the command above and reload /cv. Confirm the change and restore the original line if needed.
