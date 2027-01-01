# Google Play closed test plan (FIT-L10)

Why: the Play developer account is a new **personal** account (decision 2026-12-30). Google requires new personal accounts to run a closed test with at least 12 opted-in testers for at least 14 days in a row before the app can apply for production access. A later move to an organization account (after a company is registered) does not remove this for apps already in progress.

Package: com.okimonkey.okifit. Developer name: OkiMonkey.

## Before day 0 (blocked on)
- Play Console account verification finished (identity, Android device, phone).
- Signed release AAB from the native build (FIT-L06; native build needs the user's OK).
- Store listing draft, privacy policy URL (okifit.okimonkey.com/privacypolicy.html), data safety form (docs/store/DATA-SAFETY-1215.csv), content rating questionnaire.
- In-app purchases can stay off for the test; RevenueCat sandbox testing runs in parallel (FIT-L07).

## Day 0
1. Play Console -> Testing -> Closed testing -> create track "okifit-beta", countries: same as planned launch.
2. Testers: one Google Group (okifit-testers@googlegroups.com or similar) so people can join themselves; add the group to the track. Recruit 15-20 people so the count stays at 12+ even if some drop out.
3. Upload the AAB, release notes in en/zh/es, roll out to the track. Share the opt-in link plus the Play Store link.

## Recruiting (no paid tester services, no fake accounts)
- Personal contacts of the owner (friends, family, other developers).
- Existing OkiMonkey users who opted in to email (CRM list), with a short invite.
- Developer communities where mutual closed testing is allowed by the community's rules; testers must be real people who actually open the app.

## Days 1-14
- Testers must stay opted in for 14 continuous days and use the app; Google also looks at engagement and feedback.
- Ship at least one update during the test (fixes from feedback), keep a short changelog: this helps the production-access questionnaire.
- Track opted-in count every 2-3 days in the sheet (FIT-L10 note).

## Day 15+
- Play Console -> Apply for production: answer the questionnaire (who tested, how they were recruited, what feedback led to changes, why the app is ready). Google review usually takes a few days.
- After approval: production release (the user presses submit, FIT-L12).
