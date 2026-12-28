Status: draft, waiting for the owner's confirmation

# OkiFit Product Profile

Last updated: 2026-12-28 (OkiFit supervisor draft; promotion starts only after the owner confirms)

## Basic info
- Name: OkiFit
- Link: https://okifit.okimonkey.com (repo: https://github.com/Neal86/Fit-app)
- Platform: Web (PWA, installable, works offline); native iOS/Android packages not released
- Status: Web version is live, including the UI/UX redesign (landing page, goal-first onboarding, coach chat, food/workout/progress visuals). Additional features are on staging and ship with the next web release (see "Next update" below).
- Price: Free tier works forever; Pro $9.99/month or $59.99/year (7-day trial); Family 4 people $89.99/year; Pro AI has a fair-use limit

## One-liner
- English: An AI coach that builds your workout and meal plan, then keeps you on track.
- 中文：AI 教练帮你定训练和饮食计划，并每周跟进调整。

## Target user
- Who: office workers new to fitness or fat loss who don't know what to train or how much to eat; people who want to track workouts and food without opening two apps (to confirm)
- How they solve it now: MyFitnessPal for food + Fitbod/Strong for workouts, or following an online plan
- Where they talk: r/loseit, r/fitness, r/xxfitness, r/MyFitnessPal, r/caloriecounting, Hacker News (Show HN), V2EX (to confirm)

## Selling points

### Live now
1. Workouts + food + weight + AI coach in one app: no need to open both MyFitnessPal and Fitbod
2. Goal-first onboarding: 5 steps, about 10 seconds to get daily calories, macros and a weekly workout plan
3. AI coach sees your goal, plan and this week's data and answers in conversation; weekly review suggests calorie changes (one-tap apply)
4. Food logging: photo or text for AI estimates, barcode, food library, recent foods; common foods logged in under 3 taps
5. Workout logging: per-set weight/reps/RPE, rest timer, progressive overload suggestions, real start/end exercise photos
6. Free tier has no ads, works offline, no account needed to start (optional account for cross-device sync and the AI features); English and Chinese; metric/imperial
7. Accessibility: WCAG 2.1 AA automated scan 0 violations; Lighthouse mobile performance 96, desktop 100 (measured on staging)

### Next update (not live yet)
These are on staging and ship with the next web release. Say "coming in the next update", never "available now".
1. 7,200-food USDA database search inside Add food (also searchable in Chinese/Spanish for ~2,100 common foods)
2. 850-exercise library with photos in the swap dialog
3. Nutrition-label photo reading (AI)
4. 7-day meal plan + shopping list built from your calorie/protein targets
5. GLP-1 dose log for users who turn on GLP-1 mode
6. Full Spanish UI

### Not available
- Native iOS / Android apps — not available; never imply app-store availability
- Apple Health / Health Connect sync — code exists, not shipped
- In-app purchases — planned, not live

## Competitors and differences
| Competitor | Where they are strong | How we differ |
|---|---|---|
| MyFitnessPal | Huge food database, well-known brand | Workouts and food in one app; no ads on free tier; AI coach |
| Fitbod | Workout plan algorithm, video demos | Also handles food and calories; lower price ($59.99/year) |
| Cal AI | Very fast photo calorie logging | Also has a workout plan and coach chat |
| Noom | Psychology lessons, coach | No long questionnaire; actionable plan from your own data; much lower price |

## Tone
- Voice: "I" as the solo developer
- Style: direct, specific, no marketing speak; give numbers and real screenshots
- Language: English first (overseas first); Chinese channels in Chinese

## Banned claims
- No invented user counts, ratings, reviews or press coverage
- Never say AI replaces a doctor or dietitian; no medical promises
- Never say it is downloadable from the App Store / Google Play before native apps ship

## Chinese channels
中文渠道用中文（英文为主，海外优先）：
- 即刻：独立开发者圈，分享过程和阶段性进展，口吻随意
- 小红书：图片优先，口语化标题，正文用短点列出
- V2EX："分享创造"节点，说清楚是什么、怎么做的，请人反馈

## Search keywords
- Questions users search: best app to track workouts and calories together; MyFitnessPal alternative without ads; AI personal trainer app; how many calories should I eat to lose weight; free workout plan generator
- Competitor names: MyFitnessPal, Fitbod, Cal AI, Noom, Strong, Hevy, Lose It
- Industry terms: AI fitness coach, macro tracker, calorie counter, workout planner, progressive overload

## Assets
- Logo: icons in the repo's public/
- Screenshots: supervise\okifit\shots\r9 (landing, onboarding, today, training, food, coach, progress, paywall, settings; desktop/mobile, light/dark, Chinese/English); reshoot in production after deploy
- Demo video or GIF: to do (screen recording of 10-second onboarding to plan)

## Publishing accounts
| Platform | Account | Notes |
|---|---|---|
| To confirm with owner | | |
