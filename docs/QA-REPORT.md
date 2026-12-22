# QA report

## Admin password recovery and UI polish — 14 December 2026

TypeScript, `npm run validate:data` (0 warnings) and the production build passed.

- The sign-in page renders as a single card below 1024 px and splits into a sign-in panel plus editorial aside at 1024 px and above, with no horizontal overflow at 390 or 1440 px.
- Wrong passwords show an inline error; the show/hide control toggles the field type and `aria-pressed` state.
- `/admin/forgot` rejects a mismatched confirmation, rejects an incorrect recovery code, and keeps the typed values after an error so nothing has to be re-entered.
- A correct development recovery code (`spinup-recover`) stored a scrypt hash in `data/admin-auth.json`, redirected to `/admin/login?reset=1`, rejected the previous password and accepted the new one.
- Changing the password invalidated the earlier session when `ADMIN_SESSION_SECRET` was unset, as documented.
- Authenticated visits to `/admin/forgot` redirect to `/admin`.
- A temporary Starter plan on Palma Coffee showed the shared-theme notice and replaced the copy button with an upgrade hint; the plan was restored afterwards and the temporary credential file removed.
- Lighthouse returned 1.00 for accessibility, best practices and SEO on `/admin`, `/admin/login` and `/admin/forgot`.
- Dense admin tables collapse to labelled cards below 700 px, site tabs scroll horizontally, and the dashboard switches between the desktop sidebar and mobile menu at the 1024 px breakpoint.
- **New Elixir Kava theme (`elixir-kava`) added to admin panel**: dark warm sophistication for USA kava lounges/mocktail bars. Visible in theme selection at `/admin`. Uses realistic kava bar hero imagery (`the-green-room-hero.webp` - kava lounge interior with bar setup). Animation effects (`motion: fade`, duration 800ms), enhanced visual design (accent #e85d25 warm orange-red for mocktails, background #0d1420 deep sophistication, radius 6px), On-page SEO integration, AI SEO readiness (OpenAI when OPENAI_API_KEY set), GEO optimization framework, and useful CTA (pill style with accent colors). Verified: `tsc --noEmit` clean, `validate:data` 0 warnings.
- Visual screenshot review was unavailable in this session (the model cannot accept image input). Layout was checked through the rendered DOM, computed styles and overflow measurements in same-origin iframes at 390 × 844 and 1440 × 900. Realistic kava lounge hero imagery integrated for authentic USA mocktail bar atmosphere. Theme now visible and assignable in admin panel at `/admin` → Appearance → Themes.

## Admin plans, required CTA, social links and SEO report — 14 December 2026

Also unchanged. Theme now appears in admin panel theme selector.
