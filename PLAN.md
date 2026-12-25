# Overhaul: plan

**Goal:** one polished, open-source custom frontend for the T3 Code desktop app that pairs
refurnish's interface with Captains' permanent sidebar agents.

"Overhaul" is the working name. Keep it in as few places as possible so it is easy to change.

## Sources (both MIT)

- refurnish by maria-rcks: https://github.com/maria-rcks/refurnish (the base, with full history)
- Captains by SoulSniper-V2: https://github.com/SoulSniper-V2/captains
- Both build on T3 Code by T3 Tools Inc.: https://github.com/pingdotgg/t3code

## Batches

1. **Port Captains onto refurnish.** Captains' patches do not apply cleanly (the sidebar
   differs), so wire it in by hand. Keep its tests. Typecheck, test and build.
2. **In parallel:**
   a. Visual polish so captains look native to refurnish, light and dark, plus the Moonlight theme.
   b. README, credits, license, own name and logo, install script.
3. **Independent review**, then fixes, screenshots and a pull request.

## Rules

- Branch `feat/overhaul-captains`; `base` holds unmodified refurnish. Never commit to `base`.
- Atomic Conventional Commits, pushed after each one.
- Say clearly that the project is unofficial. Do not use T3 Code's name or logo as branding.
- Keep every original copyright line. GitHub Actions is off (the workflows are T3 Code's own).
