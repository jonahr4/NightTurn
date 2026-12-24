# What helps on the App Store, and what it means for NightTurn

Researched Dec 10, 2026. Apple's own pages were read directly; specs below are quoted from
them. Third-party conversion figures are vendor estimates, marked as such, and should be
treated as hypotheses to test, not facts.

## What Apple lets you put on the product page

| Asset | What it is | Spec (Apple) | In this package |
|---|---|---|---|
| Screenshots | Up to 10 per device size. The first one to three show in search results when there is no app preview. | Required: iPhone with Dynamic Island (medium display), e.g. 1206 x 2622. Large display (1320 x 2868) optional; it is scaled if missing. PNG or JPEG, no alpha. | `screenshots/` (both sizes) |
| App previews | Up to 3 videos, autoplay muted, poster frame shown when they don't. | 15 to 30 s, 30 fps max, H.264 or ProRes 422 HQ, 886 x 1920 portrait for current iPhones, stereo AAC audio track. Must be "footage captured on device" showing only the app; no hands or people. | `preview/` (mockup only) |
| Product page header | The "banner" at the top of the product page (iOS 27 and later). Video or image. | 21:9, 3840 x 1646 PNG, key art inside a 1646 x 661 safe area at (1097, 493). Video version 5 to 30 s, loops, muted by default. | `header/header.png` |
| Search results asset | Replaces screenshots in search results if you supply one. | 3:2, 1920 x 1280 to 3840 x 2560, safe area 2168 x 1030 at (836, 765). | `header/search.png` |
| Universal asset | One image used for both the header and search. | 16:9, 5244 x 2950 PNG, safe area 1402 x 962 at (1921, 660). | `header/universal.png` |
| In-App Events | Timely events (a challenge, a major update) with their own cards in search and on the page. | Card 16:9 (min 1920 x 1080), details 9:16 (min 1080 x 1920). | Not made. Worth it later, e.g. a "New year, new shelf" challenge in January. |
| Custom product pages | Up to 70 extra versions of the page with different screenshots, previews and promo text, each with its own URL, for ads or links. | | Not made. Useful later for different audiences (speed readers vs habit builders). |
| Product page optimization | A/B test icon, screenshots, previews and header visuals on real traffic. | | The way to settle the open decisions below once live. |

Rules that apply to all of it (Apple's asset best practices): no prices, URLs or copyright
symbols; no awards you don't have; no Apple recognitions; no other platforms' logos; 4+ content;
text should be "a short phrase that enhances your visual rather than describes it".

## What tends to help conversion

- **The first three frames do almost all the work.** On iPhone, search results show about
  three portrait screenshots. Appfigures reports only about 9% of people scroll through
  screenshots on a product page (vendor data). So frames 1 to 3 carry the pitch: timer, pace,
  finish date.
- **Lead with the core benefit, in the order someone would use it.** Apple: "Lead with your best
  features ... sequence them so they tell a cohesive story." Its product page guide: "Focus each
  subsequent screenshot on a main benefit or feature."
- **Captions that name a benefit, large enough for a thumbnail.** AppTweak and others report
  better results with bold, short benefit captions over feature labels (vendor claim, not a
  controlled study). Here: a big serif headline for the benefit, a small orange eyebrow for the
  feature name.
- **Show the real UI, and the dark mode if the app has it.** Apple suggests at least one Dark
  Mode screenshot when supported; NightTurn is dark-first, so all of them are.
- **One coherent look across the set.** Apple: assets should "tell a cohesive story and look good
  together" with a shared palette, type and tone.
- **Video: strong first seconds, no quick cuts, works muted, loops cleanly.** Previews autoplay
  without sound; the first few seconds matter most. Apple prefers a clear beginning, middle and end.
- **Header: a single clear idea for someone who has never heard of the app.**
- **Test rather than guess.** Nothing above is guaranteed. Product page optimization is the
  way to find out which first frame or header wins for NightTurn specifically.

## Sources

Apple (read 2026-12-10):
- Screenshot specifications: https://developer.apple.com/help/app-store-connect/reference/app-information/screenshot-specifications
- App preview specifications: https://developer.apple.com/help/app-store-connect/reference/app-information/app-preview-specifications
- Creative assets specifications (header, search, universal, events): https://developer.apple.com/help/app-store-connect/reference/app-information/creative-assets-specifications
- App Store asset best practices and resources: https://developer.apple.com/app-store/asset-best-practices/
- Creating your product page: https://developer.apple.com/app-store/product-page/
- Show more with app previews: https://developer.apple.com/app-store/app-previews/
- Custom product pages: https://developer.apple.com/app-store/custom-product-pages/

Third party (vendor research, treat as directional):
- Appfigures, how to improve App Store screenshots: https://appfigures.com/resources/videos/how-to-improve-app-store-screenshots
- AppTweak, how to optimize your app screenshots: https://www.apptweak.com/en/aso-blog/how-to-optimize-your-app-screenshots
- AppTweak, high-converting screenshots for a new app launch: https://www.apptweak.com/en/aso-blog/tips-to-create-high-converting-screenshots-for-your-new-app-launch
