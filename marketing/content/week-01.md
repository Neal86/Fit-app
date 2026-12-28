# OkiFit Week 1 Content Pack (for review)

Drafts only — owner posts and replies from their own accounts. All claims true as of 2026-12-28; features on staging are marked "coming in the next update". Screenshot names refer to `supervise\okifit\shots\r9` (landing, onboarding, today, training, food, coach, progress, paywall, settings). Suggested attachment: mobile, light or dark to match the app theme.

## Post 1 — Build decision: no accounts, local-first

**X:**
Build decision: OkiFit has no sign-up. Your food log, workouts and plan live in your browser and work offline, so trying it takes one tap. The tradeoff: sync between devices isn't there yet. Free, no ads. https://okifit.okimonkey.com

**Bluesky:**
I spent a weekend deciding whether OkiFit should have accounts. I cut them. You open the site, answer 5 quick questions, and get a calorie target and a weekly workout plan. Everything stays on your device and works offline. Downside: no cross-device sync yet. https://okifit.okimonkey.com

**即刻 (Chinese):**
做 OkiFit 时最纠结的一个决定：要不要账号。最后砍了。打开网页，回答 5 个问题，就有每日热量和一周训练计划，数据留在本机，离线也能记。代价是暂时没有多设备同步。免费无广告：https://okifit.okimonkey.com

**Screenshot:** 设置 (Settings) or 落地 (Landing), mobile, light, English.

## Post 2 — User scenario: lunch rush

**X:**
12:40, back at your desk with a chicken rice bowl. Open OkiFit, tap the recent food, done. Then check today: calories, protein, and whether tonight's workout is still on the calendar. One app instead of two. https://okifit.okimonkey.com

**Bluesky:**
A small moment I built OkiFit for: it's 12:40, you're back at your desk with a chicken rice bowl, and you want to log it without opening three tabs. Two taps on a recent food and today's calories and protein update right next to your workout. https://okifit.okimonkey.com

**Screenshot:** 今日 (Today), mobile, light, English.

## Post 3 — Before/after: two apps vs one

**X:**
Before: MyFitnessPal for food, Fitbod for lifting, a notes app for weight. After: OkiFit does the three plus an AI coach that sees the same data. Not saying it replaces the giants — it's one tab, no ads, free or $59.99/year. https://okifit.okimonkey.com

**Bluesky:**
I used to juggle MyFitnessPal for calories and Fitbod for workouts. The annoying part wasn't either app — it was copying the same goal into both. OkiFit puts food, lifting, weight and an AI coach in one place. Free tier has no ads. https://okifit.okimonkey.com

**小红书 (Chinese):**
Title: 从两个 App 换成一个：我的健身记录整理

- 以前：MyFitnessPal 记饮食，Fitbod 看训练，体重记在备忘录
- 麻烦的是同一个目标要填两遍
- OkiFit：饮食、训练、体重和 AI 教练在一个页面
- 免费版无广告；Pro $9.99/月 或 $59.99/年
- 网页版直接用，不用等原生 App

**Screenshot:** 进度 (Progress) or 训练 (Training), mobile, light, English (for 小红书: 饮食 or 今日, Chinese UI).

## Post 4 — Honest limitation: AI estimates are guesses

**X:**
Lesson from building OkiFit: AI food estimates are a starting point, not the truth. Portions are guesses, so every AI-logged meal stays editable. And the coach isn't a doctor or dietitian — it does the math and suggests; you decide. https://okifit.okimonkey.com

**Bluesky:**
The thing I keep reminding myself while building OkiFit: an AI estimate is a guess with good manners. Portions are often off, so every meal it logs stays editable. The coach isn't a doctor or dietitian either — it just gives you the numbers and a suggestion. https://okifit.okimonkey.com

**Screenshot:** 教练 (Coach) or 饮食 (Food), mobile, dark, English.

## Reddit draft — r/loseit or r/Fitness weekly self-promo thread

**Title:** I'm the developer of OkiFit, a free calorie + workout tracker — looking for feedback

**Body:**
Hi, I'm the developer of OkiFit (https://okifit.okimonkey.com), a web app I built for myself and then kept working on.

I kept my calories in one app and my workouts in another, and the annoying part was maintaining the same goal in both. OkiFit puts food logging, workout logging, weight and an AI coach in one place. You answer 5 questions and get a daily calorie/macro target and a weekly workout plan. The free tier has no ads, works offline, and needs no account — your data stays in the browser.

It's a PWA in the browser (no native iOS/Android app yet). Food logging supports photo/text AI estimates, barcode and a food library; workouts log sets, weight, reps and RPE with a rest timer. The AI is not a doctor or dietitian, and estimates can be off.

I'd really value feedback from people actually tracking: what's missing for your routine, what feels clunky, and whether the onboarding numbers make sense to you. Happy to answer anything about how it works.

## Show HN draft

**Title:** Show HN: OkiFit – a web app that plans workouts and meals and tracks both

**First comment:**
Hi HN, I'm the developer. I built OkiFit because I was using one app for calories and another for lifting, and wanted a plan and a log in the same place. It's free to use at https://okifit.okimonkey.com.

How it's built: React + Vite PWA for the client (installable, offline-first, no account), a Node server for the API and sync, and an OpenAI-compatible AI endpoint for food estimates, photo estimates and the coach chat. Onboarding is 5 steps and produces daily calorie/macro targets and a weekly plan; the coach sees your goal, plan and this week's data.

Current limits: no native iOS/Android apps, Apple Health and Health Connect are not shipped yet, and there's no cross-device sync. Food estimates from photos/text are approximate and meant to be edited. The coach gives suggestions based on your numbers — it is not a doctor or dietitian. Coming in the next update: USDA food search, an exercise library with photos, nutrition-label photo reading, a 7-day meal plan with shopping list, a GLP-1 dose log (opt-in) and a full Spanish UI.

Feedback welcome, especially on onboarding clarity and food logging speed.

## This week's suggestion

Post the build-decision thread (Post 1) first with the Settings screenshot — it shows a real product choice with no hype. Then post the Reddit draft in the next weekly self-promo thread after reading that sub's rules.
