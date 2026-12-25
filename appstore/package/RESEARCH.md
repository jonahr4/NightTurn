# What helps on the App Store, and what it means for NightTurn

Refreshed Dec 24, 2026 (first pass Dec 10, 2026). Apple's own pages were re-read on Dec 24 and are
quoted below. Numbers from vendors and blogs are marked **directional**: they come from ASO companies
selling tools, are rarely published with their method, and should be treated as hypotheses to test with
product page optimization, not as facts.

Each point has a tag (R1, R2...) so the recommendations in the PR can say which point they rest on.

## What changed since Dec 10

- **Specs: nothing.** Screenshot sizes, preview specs and the header, search and universal asset sizes
  and safe areas are the same as on Dec 10.
- **Correction: the "9% scroll" figure is not Appfigures'.** The Dec 10 file credited it to Appfigures.
  It traces to Phiture's work (portrait screenshots, about 9% scroll; 17% for games) and is repeated by
  AppsFlyer. SplitMetrics' older 2018 test data says 11% scroll a portrait set. Either way, it is a
  small minority, and the figures are old and directional (R4).
- **Apple's preview spec page no longer says "captured on device" in so many words.** The rule still
  stands elsewhere: guideline 2.3.4 says previews "may only use video screen captures of the app
  itself", and the product page guide still says previews "use footage captured on the device" (R9).
- **Guideline 2.3.14 now covers the header and search art by name.** Same rules as screenshots: no
  inappropriate content, no misleading references to other apps, no unverifiable claims, no prices (R10).
- **iOS 27 placement is live.** Apple's asset page: "Creative assets appear across the App Store in
  iOS 27 and iPadOS 27 and later including your product page, in search results, and when your app is
  featured." (R7)

## Exact sizes and formats (Apple, read 2026-12-24)

| Asset | Spec | In this package |
|---|---|---|
| iPhone screenshots, required set | "iPhone with Dynamic Island (medium display)": 1206 x 2622 or 1179 x 2556 portrait. At least 1, up to 10. | `screenshots/<set>/iphone-6.3/` at 1206 x 2622 |
| iPhone screenshots, large set | "Dynamic Island (large display)", optional: 1320 x 2868, 1290 x 2796 or 1260 x 2736. Scaled from another set if missing. | `screenshots/<set>/iphone-6.9/` at 1320 x 2868 |
| Screenshot format | .jpeg, .jpg or .png. "Images can't include alpha channels or transparencies." | PNG, RGB, no alpha (checked by the script) |
| App previews | Up to 3 per size and language. 15 to 30 s, up to 30 fps, H.264 (.mov/.m4v/.mp4, 10 to 12 Mbps, up to High Profile 4.0) or ProRes 422 HQ. 886 x 1920 portrait for current iPhones ("use the accepted resolution, not the device resolution"). Stereo audio, 256 kbps AAC; "all tracks should be enabled". Poster frame defaults to 5 s. | `preview/` (mockup only) |
| Product page header | 21:9, 3840 x 1646 PNG, art safe area 1646 x 661 at (1097, 493). Video version: 3840 x 1646, 30 or 60 fps, 5 to 30 s, loops, muted by default. | `header/header.png` |
| Search results asset | 3:2, 1920 x 1280 up to 3840 x 2560, JPEG or PNG, safe area up to 2168 x 1030 at (836, 765). Video version 5 to 30 s, always muted. | `header/search.png` |
| Universal asset | 16:9, 5244 x 2950 PNG only, safe area 1402 x 962 at (1921, 660). Used for both header and search. No video version. | `header/universal.png` |

## What makes a set convert

- **R1. The first frames carry the page.** Apple: "the first one to three images will appear in search
  results when no app preview is available, so make sure these highlight the essence of your app."
  (Apple, sourced)
- **R2. Lead with the best benefit, one benefit per frame, in an order that tells a story.** Apple:
  "Lead with your best features ... sequence them so they tell a cohesive story." "Focus each
  subsequent screenshot on a main benefit or feature." (Apple, sourced)
- **R3. Short captions that add to the picture.** Apple: "If using text, use a short phrase that
  enhances your visual rather than describes it." Vendors (AppTweak, Incipia's review of top apps)
  report benefit or use-case captions beating feature labels and branding lines. (Apple sourced;
  the uplift is directional)
- **R4. Few people scroll.** About 9% scroll a portrait set (Phiture, repeated by AppsFlyer); 11% in
  SplitMetrics' 2018 data. Blog claims that the first three frames carry "70%" of conversion have no
  clear source. (Directional, old)
- **R5. One coherent look.** Apple asks for assets that "tell a cohesive story and look good together".
  Dark mode: "consider including at least one screenshot" showing it. NightTurn is dark first. (Apple)
- **R6. Real UI, readable at thumbnail size.** Apple: "Stay focused on the core user experience" and,
  for previews, "Use real-UI". A large upright device or an edge-to-edge screen reads better in a
  three-across search row than a small tilted one. (Apple for the first part; the thumbnail point is
  practice, directional)
- **R7. Header and search art: one clear idea for a stranger.** Apple: "Focus on a single, clear idea."
  The search asset "is the first thing people experience when they find your app ... through the
  Search tab", and if you don't supply one, "your In-App Events, app previews, and screenshots will
  appear." (Apple)
- **R8. Test rather than guess.** Product page optimization (A/B tests of icon, screenshots, previews
  and header art on real traffic) and custom product pages (up to 70) settle what the research can't.
  One documented case (SplitMetrics, textPlus) saw a 59% rise in organic installs from one screenshot
  change: a single app, so directional. (Apple for the tools; the uplift is directional)

## First-frame rules (from the above)

- Frame 1 is seen by everyone who sees the app in search; most see nothing past frame 3 (R1, R4).
- It should say the single strongest benefit in a few words, at a size readable in a search thumbnail (R3, R6).
- It should show the app working, not a logo or splash (guideline 2.3.3, below).
- Frames 1 to 3 sit side by side in search, so they should look like one strip (R5).

## Headline and copy rules

- A benefit in two short lines, plus at most one line of support (R2, R3).
- Name what the reader gets (read faster, finish more), not the control (lap button, chart).
- No numbers in the headline that the screen does not show. Every figure in these frames is on the
  captured screen, worked out by the app.
- No "#1", "best", "most popular" or awards: unverifiable (guidelines 2.3.7, 2.3.14; Apple's asset page:
  "Avoid claims that can't be verified").

## What Apple rejects (App Review Guidelines, read 2026-12-24)

- **Misleading claims or content the app does not have.** 2.3: metadata must "accurately reflect the
  app's core experience". 2.3.1: no "promoting content or services that it does not actually offer".
  This is why a screen the app does not have can't be shown as a screenshot.
- **Screenshots that aren't the app in use.** 2.3.3: "Screenshots should show the app in use, and not
  merely the title art, login page, or splash screen." Text and image overlays are allowed.
- **Previews that aren't screen captures.** 2.3.4: "previews may only use video screen captures of the
  app itself." Narration and text overlays are allowed. (R9)
- **Wrong content for 4+.** 2.3.8: screenshots and previews must "adhere to a 4+ age rating even if your
  app is rated higher." This matters for Discover, whose "Popular right now" shelf is Open Library's live
  weekly list: adult titles must not be on screen. The demo library hides them with the app's Hide button.
- **Prices, other platforms, other apps.** 2.3.7 (no prices or terms in metadata), 2.3.10 (no names or
  imagery of other mobile platforms). Apple's asset page: no "specific pricing, discounts, website URLs,
  copyright symbols", no Apple recognitions. One of Open Library's popular covers was a photo with a
  shop's "30% off" sticker; it is hidden too.
- **Third-party material used wrongly.** 5.2.1: "Don't use protected third-party material such as
  trademarks, copyrighted works ... without permission" (quoted from the guidelines' extracted text; not
  re-read word for word). Book covers here appear as the app displays them, as content inside a reading
  app, which is common practice for reading and book apps; they are never used as the art itself (not
  in the icon, not as a stand-alone banner image). No quotes from the books are shown. This is a
  judgement call, not a ruling; R10 applies the same to the header art. (Sourced rule; the reading is ours)
- **R9. Previews must be real recordings.** See `preview/README.md`.
- **R10. Header and search art follow the same rules.** 2.3.14, quoted above.

## Sources

Apple (read 2026-12-24):
- Screenshot specifications: https://developer.apple.com/help/app-store-connect/reference/app-information/screenshot-specifications
- App preview specifications: https://developer.apple.com/help/app-store-connect/reference/app-information/app-preview-specifications
- Creative assets specifications (header, search, universal): https://developer.apple.com/help/app-store-connect/reference/app-information/creative-assets-specifications
- App Store asset best practices: https://developer.apple.com/app-store/asset-best-practices/
- Creating your product page: https://developer.apple.com/app-store/product-page/
- App Review Guidelines, sections 2.3 and 5.2: https://developer.apple.com/app-store/review/guidelines/
- Custom product pages: https://developer.apple.com/app-store/custom-product-pages/
- Product page optimization: https://developer.apple.com/app-store/product-page-optimization/

Vendors and blogs (directional, read 2026-12-24):
- Phiture, why 7 seconds could make or break your app: https://phiture.com/asostack/why-7-seconds-could-make-or-break-your-mobile-app-f41000fb2a17/
- AppsFlyer, app store screenshots: https://www.appsflyer.com/blog/tips-strategy/app-store-screenshots/
- SplitMetrics, screenshot scroll depth (2018): https://splitmetrics.com/blog/apple-screenshots-scroll-depth/
- AppTweak, how to optimize your app screenshots: https://www.apptweak.com/en/aso-blog/how-to-optimize-your-app-screenshots
- AppFollow, ASO screenshots in 2026: https://appfollow.io/blog/aso-screenshots-best-practices
