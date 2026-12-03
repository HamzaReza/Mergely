# Store listing

One Markdown file per Google Play listing language, named with the Play Console language code:
`en-US.md` (English source) plus `es-419.md` (Spanish, Latin America), `es-ES.md` (Spanish,
Spain), `pt-BR.md`, `fr-FR.md`, `de-DE.md`, `it-IT.md`, `ru-RU.md`, `tr-TR.md`, `id.md`, `ar.md`,
`hi-IN.md`, `ja-JP.md` and `ko-KR.md` (spec §23). Play has no plain `es` locale, so the two Spanish
files are separate translations. `assets/` holds every image and the promo video.

App content and policy forms (privacy policy, Data safety, ads, content rating, target audience,
in-app products) are in [`docs/STORE_CHECKLIST.md`](../docs/STORE_CHECKLIST.md); this folder only
covers the listing itself.

## Format

Each file has:

1. A **draft banner** (blockquote) stating that the text needs review.
2. `# Mergely: Google Play store listing, <Language> (<tag>)`.
3. `## Title (n/30 characters)`: keeps "Mergely" and localizes the keyword part. The English title
   is exactly `Mergely: Fruit Merge Puzzle` (27 characters).
4. `## Short description (n/80 characters)`.
5. `## Full description (n/4000 characters)`: plain text; Play allows simple line breaks and
   bullet characters, no HTML or Markdown formatting.
6. `## Keyword suggestions (n)`: search terms to weave into the texts (Play has no keyword field).

Counts are Unicode code points, which is what the Play Console counts. After every edit run
`yarn listing:counts` (`scripts/listing-counts.mjs`): it rewrites the counts in the headings and
fails if a text is over Play's limit. `__tests__/logic/storeListing.test.ts` checks the format, the
limits, the "Mergely" brand in every title and that every stated count is right.

Play Console language codes: `en-US`, `es-419`, `es-ES`, `pt-BR`, `fr-FR`, `de-DE`, `it-IT`,
`ru-RU`, `tr-TR`, `id`, `ar`, `hi-IN`, `ja-JP`, `ko-KR`.

## Review requirement

The English listing is written against the app's real features; the other 13 files are
**machine-drafted translations** that use the app's own localized names for fruits, boosters,
themes and products. They are ready to paste, but before publishing:

- **Native-speaker review** of every language: natural phrasing, store-search terms people really
  use, number formats and RTL punctuation in Arabic.
- A **truthfulness check** against the current build: 11 fruits (blueberry to watermelon), two
  watermelons vanish for 500 × combo, boosters (Hammer, Shake, Reroll; 3 uses each per game, not
  in the daily challenge), daily challenge (one scored try, unlimited practice, top 50 of
  verified scores, sign-in to submit), streak chest every 7th day, 3 daily missions + chest, 7-day
  daily gift, collection (completing it unlocks Mint), 8 themes (Aurora from the Starter Pack,
  Gold for VIP), light and dark menus following the system, colour-blind symbols, reduced motion,
  performance setting, offline classic play, optional Google sign-in and reminders, 13 languages,
  ads (rewarded; interstitials only from the 6th game; none for Remove Ads or VIP), in-app
  purchases (coin packs, Remove Ads, Starter Pack, VIP weekly/monthly auto-renewing). Do not
  promise anything the build lacks ("no ads", "online multiplayer").
- A **policy check**: no ranking claims ("#1", "best"), no competitor or other games' names (also
  in keywords), no keyword stuffing, no emoji-heavy or all-caps titles, no prices or promotions in
  the title or the graphics.

## Asset checklist

Everything is generated from the repo and ready to upload.

| Asset                | Requirement                                                                          | Status                                                                                                                  |
| -------------------- | ------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------- |
| App icon             | 512 × 512 PNG, 32-bit, ≤ 1 MB (Play applies the rounded mask)                        | Done: `assets/play-icon-512.png` (`yarn gen:assets`)                                                                    |
| Feature graphic      | 1024 × 500 JPG or 24-bit PNG, no transparency; keep text away from the edges         | Done: `assets/feature-graphic.png` (RGB, `yarn gen:assets`)                                                             |
| Phone screenshots    | 2–8, 9:16 portrait, at least 1080 × 1920 (4+ for promotion eligibility)              | Done: 7 × 1080 × 1920 in `assets/screenshots/en/` (`yarn gen:screenshots`)                                              |
| 7-inch tablet shots  | Up to 8, 16:9 or 9:16, each side 320–3840 px                                         | Done: 7 × 1920 × 1080 landscape in `assets/screenshots/tablet-7/`, composed from the phone captures                    |
| 10-inch tablet shots | Up to 8, 16:9 or 9:16, at least 1080 px on the short side for promotion              | Done: 7 × 2560 × 1440 landscape in `assets/screenshots/tablet-10/`, composed from the phone captures                   |
| Promo video          | YouTube URL, landscape, not age-restricted, ads off, public or unlisted              | Done: `assets/mergely-promo.mp4` (1920 × 1080, 30 fps, ~35 s). Upload it to YouTube and paste the URL into Play Console |

Raw phone captures are in `assets/screenshots/raw/` (Xiaomi Redmi Note 12, 1080 × 2400, light
mode, real games). The promo video's raw screen recordings live in `scripts/promo/raw/`
(gitignored); `scripts/promo/build-promo.sh` rebuilds the video from them.

## Screenshot set

Seven portrait shots, the same set for phone and tablets, each with a short headline in the brand
fonts (Grandstander headline, DM Sans subline):

1. `01-drop-merge-grow`: a lively mid-game jar with many fruits and a combo badge.
2. `02-big-combos`: a big merge (a new pineapple) inside a combo chain.
3. `03-cute-fruits`: the Home screen with the bobbing-fruit hero.
4. `04-daily-challenge`: the daily challenge with the streak and today's top 50.
5. `05-collection`: the collection with most fruits discovered.
6. `06-themes`: the jar themes.
7. `07-vip`: the VIP card from the Shop (prices cropped away: the debug build shows test prices).

The captions are English. For a localized set, switch the app's language in Settings, recapture
the raw shots, translate the `SHOTS` headlines in `scripts/generate-screenshots.ts` and run it with
`SCREENSHOTS_OUT_DIR` pointing at a per-language folder.

## Release notes

`release-notes/<version>.txt` holds each release's "What's new" text for all 14 listing languages, already in the Play Console's paste format (`<en-US>…</en-US>` blocks). In the release, open **Release notes** and paste the whole file. Each language must stay within 500 characters, which `__tests__/logic/releaseNotes.test.ts` checks. For a new version, copy the file to the new version number and rewrite the text.
