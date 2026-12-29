# Overhaul: plan

**Goal:** one polished, open-source custom frontend for the T3 Code desktop app that pairs
refurnish's interface with Captains' permanent sidebar agents.

"Overhaul" is the working name. Keep it in as few places as possible so it is easy to change.

## Sources (all MIT)

- refurnish by maria-rcks: https://github.com/maria-rcks/refurnish (the base, with full history)
- Captains by SoulSniper-V2: https://github.com/SoulSniper-V2/captains
- Better T3 by Paolo Auletta: https://github.com/paolo-auletta/better-t3 (single features, since 2026-12-26)
- All build on T3 Code by T3 Tools Inc.: https://github.com/pingdotgg/t3code

## How the two fit together

Captains and their sections sit above refurnish's list. Where both had an answer, this is what we chose:

| Overlap                    | Choice                                                                                    | Why                                                                             |
| -------------------------- | ----------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------- |
| Thread groups and sections | Sections, with the actions groups had (settle, snooze, pick a project)                    | Both are the same thing on the server, so showing both would list threads twice |
| Two Working lists          | refurnish's one. "Gather working threads" in Customize also pulls threads out of sections | refurnish keeps a group whole while it works                                    |
| Inbox and Active views     | Kept, in one row with Calendar                                                            | They cover crews and sections, which Needs you does not                         |
| Header                     | refurnish's, with its artwork                                                             | Captains removed it only to save room                                           |
| Colors, headings, marks    | refurnish's theme tokens                                                                  | Captains then follow light, dark and custom themes                              |

Not carried over: refurnish's _pinned groups_ (move a section up instead).

## Compatibility (checked 2026-12-24)

- The code is based on T3 Code 0.1.16. It runs in a browser against a T3 Code 0.1.17 server.
- Compared with Nightly 0.1.18-nightly.20261224.6746: same protocol version, and every desktop
  function (93) and server call (254) that this build knows still exists.
- Runs in the desktop app on a Mac (2026-12-24). Linux and Windows desktop apps are untried.

## Status

- [x] Batch 1: Captains in the sidebar, with tests, typecheck and build passing
- [x] Batch 2a: native look in light, dark and Moonlight
- [x] Batch 2b: name, logo, README, credits, install script
- [x] Batch 3: review, fixes and screenshots, done by the same session (helpers never started)
- [x] Website in `site`, published from the branch `gh-pages`
- [x] Merged into `main`, the default branch
- [x] Released as 1.0.0
- [x] Runs in the desktop app on a Mac
- [x] T3 Code Wrapped 2026, merged on 2026-12-27: tried in a headless browser at desktop and phone
      size against 0.1.18-nightly.20261226.6805, not yet tried on a Mac

## Wrapped (2026-12-25)

Ported from T3 Code pull requests #56858, #65958 and #65982, web interface only. Choices:

- The server is not ported, since Overhaul ships only the interface. Its handler answers like an
  older server.
- The start slide and the share card show Overhaul's mark, not T3 Code's logo.
- The gift is always in the icon strip, after Usage (or in the sidebar's bottom row), as upstream
  always shows it. The dot needs a thread from 2026.

## Better T3 (2026-12-26)

Better T3 is a separate redesign on a newer T3 Code (0.1.18), so it is not merged. Single features
are cherry-picked, which keeps its author on the commits. The rule: take what lets you do something
new, leave what only restyles refurnish.

| Better T3 feature                          | Choice                                                             |
| ------------------------------------------ | ------------------------------------------------------------------ |
| Comment on a region                        | Taken, with Overhaul's own comment form                            |
| Drag anything into a message               | Taken; dropping on a captain still hands the thread over           |
| Ask in main thread                         | Taken                                                              |
| Icon rail, rounded page, sidebar rows      | Taken on 2026-12-27 at the user's request, see below               |
| Question before a long recording is lost   | Taken, and also asked for a recording that runs off screen         |
| Usage date range                           | Taken, in refurnish's Usage page                                   |
| Horizon and Horizon Planet                 | Taken as themes to pick. The default look stays                    |
| GitHub contribution calendar               | Left out: it needs a background service and the `gh` sign-in       |
| Limit cards, dithered bars and Usage chart | Taken on 2026-12-26 at the user's request, over refurnish's meters |
| New Settings, status pill                  | Left out: they replace refurnish's versions                        |
| Dot marks, image mosaic                    | Taken on 2026-12-27 at the user's request                          |
| Geist Mono as the default font             | Taken on 2026-12-27, then replaced by JetBrains Mono, see below    |
| Signed builds and automatic updates        | Left out: Overhaul promises that nothing updates by itself         |

The sidebar follows Better T3's redesign, with these differences:

- Captains, sections and refurnish's header with its artwork stay. The button that closes the list
  sits at the top of the rail and never moves; in Better T3 it moves with the list.
- Rows that wait for you still say what they ask, in place of the project's name.
- In dark mode the sidebar is a step lighter than the page, or the rounded page would not show.

Every new look can be turned off, since 2026-12-27. Settings > Appearance > Look holds the frame,
marks, squares and font (`apps/web/src/interfaceLook.ts`), and the sidebar's Customize panel holds
what a row shows and where Working lists. The look is saved on the device, because T3 Code's own
settings file drops fields it does not know. The font uses T3 Code's own setting.

The default font is JetBrains Mono, with its letters about 4% closer together in the interface and at
their own spacing in code. Tried before it on 2026-12-27: Geist Mono, Paper Mono (too wide, it cut
off names in the sidebar) and M PLUS Code (narrow, but its round letters looked childish).

## Several windows (2026-12-28)

**New window** opens another window with its own thread list. Choices:

- Overhaul cannot change the desktop app, which lets a page open only thread pop-outs. So a new
  window is a pop-out that can change threads. It shares the main window's connection and drafts.
- There is one kind of window. **New window** starts with the thread list and **Open in new window**
  with a thread; both can hide the list and change threads. The Labs setting is gone.
- It lists captains and open threads, not the whole sidebar, and other pages open in the main window.
- Windows come back at the next start with their thread, size and place, saved on the device.
- The button that shows the list is drawn after the chat. Drawn before it, the desktop app gave its
  clicks to the title bar, and a hidden list could not come back (fixed 2026-12-29).
- In a browser it opens the app again in a second window.
- Tested in headless Chromium. Size and place were tried in Electron 44.12.2 without a real screen.
- No shortcut opens a window yet: T3 Code's server rejects commands it does not know.

## Tabs, island and first look (2026-12-29)

- Several windows are merged. The user saw two windows come back after a restart.
- From pictures the user sent: thread tabs and framed tables. Not taken: the single-line sidebar tree
  and the message box with its controls below it.
- The chief of staff island follows https://islandcn.dev in behavior only. Its code states no
  license, so ours is written from scratch.
- It follows a video by Mateusz (@jooszczyk), measured frame by frame: same place, sizes, surface
  and motion. The first message starts below it. It answers questions and lists past answers as
  decisions. In place of Testing it counts threads with an open pull request.
- The first look asks after T3 Code's own setup, once on each device, also for people who already
  use Overhaul. "Keep what I have" changes nothing.

- On macOS with the sidebar closed, the icon rail widens past the window buttons, so the tabs
  share their row. With page links at the bottom there is no rail, and the card starts below the
  buttons as before. Checked in headless Chromium with stand-in buttons, not on a Mac.

## Batches

1. **Port Captains onto refurnish.** Captains' patches do not apply cleanly (the sidebar
   differs), so wire it in by hand. Keep its tests. Typecheck, test and build.
2. **In parallel:**
   a. Visual polish so captains look native to refurnish, light and dark, plus the Moonlight theme.
   b. README, credits, license, own name and logo, install script.
3. **Independent review**, then fixes, screenshots and a pull request.

## Rules

- `main` is the finished project. `base` holds unmodified refurnish: never commit to `base`.
- To publish the website after a change in `site`, commit it, then run `git fetch origin gh-pages` and `git push origin "$(git commit-tree HEAD:site -p origin/gh-pages -m "docs: publish the website from $(git rev-parse --short HEAD)"):refs/heads/gh-pages"`. Do not use `git subtree split`: it walks all of T3 Code's history and takes minutes.
- Atomic Conventional Commits, pushed after each one.
- Say clearly that the project is unofficial. Do not use T3 Code's name or logo as branding.
- Keep every original copyright line. GitHub Actions is off (the workflows are T3 Code's own).
