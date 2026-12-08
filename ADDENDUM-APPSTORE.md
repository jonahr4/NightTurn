# Addendum: App Store bundle (phase 2, after the main build)

Jonah asked for this to be part of the same bundle, as a second phase once the app itself is built and verified. Two deliverables, both produced locally in this project. Do NOT log into App Store Connect, do NOT upload anything, do NOT run an EAS submit: this phase prepares everything so submission becomes copy-paste later.

## 1. App Store screenshots

Produce a store-ready screenshot set in `appstore/screenshots/`:

- First verify the current App Store screenshot requirements from Apple's official documentation during this run (sizes and counts change; don't rely on memory). At minimum the required iPhone set at the largest current size; add the iPad set only if the app ships universal.
- Source the raw screens from the app's own preview pipeline (scripts/preview.mjs and the .preview captures) at proper device resolution — real UI only, showing the real seed library (Red Rising etc.), never mock data that misrepresents the app.
- Pick the 4–6 screens that sell the app in order: Tonight, the timer mid-lap, Book detail with "your time in this book", Progress (Speed or Year), Books shelf. First two screenshots matter most; order them accordingly.
- Style them to best practice and to this app's identity: a short benefit-led headline above each device shot in the app's own voice (cream serif on the warm dark ink, orange used sparingly), consistent framing and margins across the set. No prices, no "free", no fake awards, nothing Apple rejects for.
- Use a reproducible tool for the composition — check what skills are installed and what open-source options fit (fastlane frameit/snapshot are the usual ones; a small scripted compositor over the preview renderer is fine too if it's cleaner here). Whatever you choose, leave the script in `scripts/` so the set can be regenerated after UI changes, and note the tool and how to rerun it in the packet.

## 2. The App Store packet

Create an `appstore/` folder in the project root with the screenshots above plus:

- `LISTING.md` — every App Store Connect field, drafted and ready to paste, with the character limit noted next to each field and the current character count of the draft: app name, subtitle, promotional text, full description (lead with what the app does for the reader; plain, specific, no keyword stuffing), keywords field, support URL and marketing URL (use the app's own web counterpart pages), privacy policy URL (the /privacy page from the web export), primary and secondary categories with a one-line why, age-rating questionnaire answers worked out question by question, price (Free) and availability notes.
- `PRIVACY.md` — the App Privacy section answers filled in from how the app actually behaves (local-only, no accounts, no analytics: "Data Not Collected", with the reasoning), plus the privacy manifest / required-reason API notes from the build.
- `REVIEW-NOTES.md` — what App Review needs: no sign-in required, everything on device, a short walkthrough of the core loop (add a book, run a timed lap session, finish a book), and anything a reviewer might otherwise get stuck on.
- `CHECKLIST.md` — the steps only Jonah can do, in order, each with what it needs and roughly what it costs or how long it takes: Apple Developer Program enrollment, creating the app record in App Store Connect, the EAS build/submit commands from this project, pasting the packet in, submitting for review. Mark clearly which fields from LISTING.md go where.

Keep the app's voice in all copy: warm, plain, specific. When you're done, append a section to TO-MACKY.md (or write TO-MACKY-APPSTORE.md next to it if TO-MACKY.md is already written) summarizing the screenshot set, the packet contents, the tool used, and anything that still needs a decision from Jonah (for example the final app name or category call).
