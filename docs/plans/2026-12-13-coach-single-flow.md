# Coach: one flow at a time

Spec: the issue as reported (no separate spec file). The Missions / Free build / Tour
switcher sits inside the Coach card while the learner is following a lesson scene, a
mission or the tour. It looks like tabs and invites a jump to a different flow mid task.
Rule of thumb: keep the learner in a single flow; introduce the next flow naturally, at the
moment the current one ends, without interfering with it.

## Global Constraints

UX only. Do not change any colour, theme token, font, border, shadow or other visual style.
Reuse existing elements and classes (`.row`, `button`, `button.go`, `.hint`); add no new CSS
except deleting rules that become dead. Never hard-code colours.
Every new user-facing string is short and plain (Explore audience). No em dashes in copy.
No new dependencies. `npm run build` must pass (it runs `tsc --noEmit` then `vite build`).
Keep all existing accessibility: real `<button>` elements, visible labels, `aria-live` line.
Do not stage `.gitignore` or anything under `.claude/` or `docs/plans/`; commit only the
files this task changes.

UX guidance applied (ui-ux-pro-max): `escape-routes` (a multi-step flow keeps a clear way
out), `primary-action` (one primary CTA per state, others subordinate),
`progressive-disclosure` (offer the next thing when it becomes relevant), `nav-hierarchy`
(flow switching is not primary navigation inside a task card).

## Task 1: Remove the guide switcher and offer next flows at natural points

Files: `src/playground/Coach.tsx`, `src/styles/app.css`.

Current state: `Coach.tsx` builds a `switcher` element (`.coach-switch`, three
`aria-pressed` buttons: Missions, Free build, Tour) and renders it twice: at the bottom of
the Free build card (`if (!g)` branch) and at the bottom of the active guide card. This is
the only in-canvas way to reach Missions and Free build, so removing it must not strand
those flows.

Required behaviour:

1. Delete the `switcher` constant and both places it renders. Delete the now-dead
   `.coach-switch` rules from `src/styles/app.css` (the block starting `.coach-switch {`
   through `.coach-switch button:hover { ... }`). Change nothing else in the CSS.

2. Free build card (no active guide, the `!g` branch). This is the idle state, so offering
   a guide here does not interrupt anything. Change the paragraph's last sentence to:
   `Want a guide? Open a lesson and press Try it on the canvas, or start one below.`
   Below it render `<div className="row">` with two buttons:
   `Start a mission` (calls `onGuide({ t: 'mission', i: firstOpen(done) })`) and
   `Take the tour` (calls `onGuide({ t: 'tour' })`). Neither gets the `go` class.

3. Active guide card, bottom action row (the `.row` holding `Start again`): add one quiet
   escape route as the last button in that row, label `Build freely`, with
   `title="Leave this guide and build your own canvas"`, calling `onGuide({ t: 'free' })`.
   It is a plain button (no `go` class). Keep `Start again`, `Open the lesson` and
   `Read the lesson` exactly as they are. Keep the mission `‹ n of N ›` nav and the
   locked-mission hint unchanged: they belong to the missions flow itself.

4. Completion box (`coach-done`), next-flow offers. Exactly one `go` (primary) button per
   case:
   a. Lesson scene: unchanged.
   b. Tour: keep `Start lesson 1 →` as the `go` button; add a plain secondary button
      `Try a mission` calling `onGuide({ t: 'mission', i: firstOpen(done) })`.
   c. Mission that is not the last: unchanged (`Next mission →`).
   d. Last mission complete: the message already says `Every mission complete.`; append
      ` Now try your own design.` to it, and render a `go` button `Build freely →` calling
      `onGuide({ t: 'free' })`.

5. `firstOpen` stays exported and is now also used inside the component. The `Guide` type,
   `unlocked`, props interface and `Playground.tsx` do not change.

Verification: `npm run build` passes. Then reason through each state (free, scene in
progress, scene done, tour in progress, tour done, mission in progress, mission done,
last mission done) and confirm every state has a way to reach the next flow and no state
shows the old three-way switcher. Record that walkthrough in the report.

Commit message: `ux(coach): keep learners in one flow, offer next flows at natural points`
