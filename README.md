# Precisify Influencer Calculator

Campaign pricing and browser based public reputation checks at https://spacepilot121.github.io/pricingmodel/docs/ .

## Public reputation check

The Brand Safety screen answers whether current public reporting reveals material controversies, serious allegations or misconduct connected to the exact creator. It does not assess video coverage, transcripts, campaign fit or commercial suitability.

Paste up to twenty YouTube channel URLs, handles or channel IDs. YouTube resolves identity with one channel list request. The app then runs three targeted Google searches in Quick mode or five in Standard mode, covering controversy, serious accusations, responses and outcomes. Channel title variants and handles are included to improve identity matching. Google Search is mandatory; the former optional checkbox is removed. Recent uploads are not collected.

GPT assesses the supplied current search results in one bounded request. It must distinguish the right creator from namesakes, serious matters from ordinary criticism, and allegations from proven findings. It cannot substitute model memory for the web searches. Clickbait, thumbnails, reaction faces, entertainment style, memes and ordinary negative sentiment are context, not material reputation concerns. Findings reference numbered source passages; the app inserts the original text.

The default assessment model is `gpt-6-luna` through Chat Completions with strict structured JSON and `reasoning_effort: none`, retaining the existing output limits. The previous default `gpt-4o-mini` and its dated snapshot are resolved to Luna at request time without rewriting credential storage. Other custom model selections are retained. Assessment, connection indicators and Settings tests use the same model resolver. A model change prevents reuse of previous assessment caches; historical reports retain their original model and usage. Automated provider tests use mocks and do not establish live account access or comparative model accuracy.

Credible, clearly attributed allegations or admissions of predatory conduct, grooming, sexual misconduct or inappropriate contact involving minors or younger fans escalate to High concern even when the model initially chooses the softer review label. The default search includes safeguarding terms. Lack of an arrest or conviction, an apology, a denial or an old story does not by itself establish exoneration. Bare mentions in a discussion/list, opinions and ambiguous identities are not sufficient. Claims remain allegations where unproven, and younger fans are not described as minors unless the cited text supports that age distinction. The criteria version is increased so old severity decisions are not reused on a fresh scan.

The headline verdict depends only on public reputation:

* No concerns found: all targeted searches completed and the AI assessment found no supported material concern. Empty, benign or style commentary results can qualify. Missing articles, uploads or transcripts do not prevent this verdict.
* Needs review: a material concern or a potentially adverse identity match needs review.
* High concern: evidence supports a serious public reputation matter. Allegations remain explicitly labelled as allegations. Credible, clearly attributed search reporting can support this screen without an automatic full article fetch.
* Check incomplete: search or evidence assessment did not complete reliably. This is a technical coverage state, not a negative judgement about the creator.

The screen never guarantees universal safety or hard codes a creator as safe. Failed searches cannot produce a green verdict. Historical assessments without a completed reputation search record require a fresh check. A new criteria version and cache key keep old video coverage decisions out of current results.

The quick results show creator, verdict, short reason, Download report and View details. The deep dive is closed by default. Reports contain source excerpts, links, search queries, completed query counts, findings, limitations and a separate human decision. Download report creates a readable printable HTML file; JSON data remains available inside the details. Neither includes API credentials.

## Usage controls

Quick mode uses up to five results per query, bounded source text and a GPT response capped at 1,800 tokens. Standard uses up to eight results per query and a 3,200 token cap. No automatic retries or broad YouTube search are used. Repeated identical assessments and public search data are reused for 24 hours; Force fresh review bypasses caches. Google query counts and GPT token usage are shown. Provider account access and arbitrary site CORS are separate from automated test results.

Connection indicators become green after successful provider responses. Initial checks use model access without generation tokens, one YouTube list request and one Google query. Connection check results are reused for ten minutes within the page session and are separate from scan usage counts.

## Settings and stored data

Existing saved keys are loaded through the unchanged client/src/api/apiKeyStorage.ts module. The YouTube key is used for channel identity, Google Search key and CX for public search, and OpenAI key/model for assessment. If the YouTube field is empty, the existing Google key is tried for identity, provided YouTube Data API is enabled. Keys remain local to each PC/browser and do not sync automatically. Influencers Club and hosted relays are not used.

Google has announced Custom Search closure on 1 January 2027; the search provider will need replacing before then. Without a working public search provider, this workflow returns no reputation verdict rather than relying on static model knowledge.

Campaign pricing formulas, storage keys and saved formats are unchanged. Pricing backup and restore are in Settings, using the existing JSON format. Restore retains current campaigns, imports conflicting versions as separate copies and excludes API keys.

## Development and checks

Run npm ci in client, then npm run dev or npm run build. From the repository root, node tests/run-tests.mjs checks saved key reuse, pricing preservation, search completion, benign/empty results, serious allegations, namesakes, quotation validation, caching and provider failure behaviour. GitHub also runs TypeScript checks, client/server builds and Chrome tests with isolated storage and mocked APIs. The review branch commits the built docs application for Pages.
