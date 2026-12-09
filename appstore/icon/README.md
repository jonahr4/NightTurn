# App icon

Drawn by `scripts/make-icons.py` (Pillow only). Change `CHOSEN` there and run it again to
switch the shipped icon; it rewrites `assets/icon.png`, `assets/splash-icon.png` and
`assets/favicon.png`.

| Variant | Idea |
|---|---|
| `moon-over-book` (shipped) | An open book with an orange crescent above it. The most literal: reading, at night. Holds up at home-screen size. |
| `moonrise` | Book and light: a full orange moon, or a lamp, rising behind the open pages. Warmer, but the half disc can read as a sunrise. |
| `night-cover` | A book face on with a crescent cut into the cover and an orange ribbon bookmark. Distinctive, but can read as a journal or notes app. |

All three stay in the app's palette: warm dark ink `#151310`, cream `#F6F0E2`, one orange
accent `#E9912D`. `sheet.png` shows them at large and home-screen sizes with the iOS mask.
The `.svg` files are the same geometry, for any later vector work (Icon Composer, the website).
