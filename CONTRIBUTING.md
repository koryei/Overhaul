# Contributing to Overhaul

Bug reports, ideas and pull requests are welcome. Be kind, and assume the other person means well.

## Report a problem

[Open an issue](https://github.com/koryei/Overhaul/issues/new/choose). First choose **View > Restore Bundled Frontend** in T3 Code and try again:

- **The problem is gone:** it is ours. Tell us.
- **The problem is still there:** it belongs to [T3 Code](https://github.com/pingdotgg/t3code/issues).

Please do not send problems with Overhaul to refurnish, Captains or Better T3.

## Change something

1. Fork the repository and make a branch from `main`, such as `fix/calendar-time`.
2. Follow [Build it yourself](README.md#build-it-yourself). `vp build --watch` rebuilds while you edit, and T3 Code reloads the window.
3. Before you open a pull request, run these in `apps/web`:

   ```sh
   vp test run --project unit src/components/captains
   vp build
   ```

4. Open the pull request into `main`. Say what was wrong, what you changed and how you checked it. For anything you can see, add a picture from before and after.

Most of our own code is in [`apps/web/src/components/captains`](apps/web/src/components/captains) and [`Sidebar.tsx`](apps/web/src/components/Sidebar.tsx). The rest is T3 Code, so keep changes there small: they make it harder to follow new versions. [AGENTS.md](AGENTS.md) and [`docs/internals`](docs/internals) are T3 Code's own guides to that code.

### One problem

One pull request fixes one problem. If a change needs an "and" to describe it, split it.

### Names, faces and fonts

- Do not add T3 Code's logo or use its name as ours. See the [trademark policy](TRADEMARK.md).
- Only add images, fonts and code you may share under the MIT license, and add them to [THIRD-PARTY.md](THIRD-PARTY.md).
- Keep every copyright line.

By contributing, you agree that your work is shared under the [MIT license](LICENSE).
