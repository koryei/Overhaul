<picture>
  <source media="(prefers-color-scheme: dark)" srcset="logo/wordmark-dark.svg">
  <img src="logo/wordmark-light.svg" alt="Overhaul" height="56">
</picture>

**Agents that stay.** A calmer interface for the [T3 Code](https://t3.codes) desktop app, with permanent agents in the sidebar.

[**See it on the website**](https://koryei.github.io/Overhaul/) · [Install](#install) · [Where it works](#where-it-works)

It brings together the interface of [refurnish](https://github.com/maria-rcks/refurnish), the agents of [Captains](https://github.com/SoulSniper-V2/captains) and a set of features from [Better T3](https://github.com/paolo-auletta/better-t3). Your threads, agents and settings stay as they are.

> [!IMPORTANT]
> **Overhaul is unofficial.** It is based on T3 Code's source code, but it is not affiliated with, endorsed by or maintained by T3 Tools, Inc.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="site/img/overview.webp">
  <img src="site/img/light.webp" alt="Overhaul. Five pixel captains sit at the top of the sidebar, with sections of threads below them. The open chat is with the chief of staff, who sums up what the others did.">
</picture>

## What you get

**Captains, from Captains**

- **Agents that stay.** Give an agent one job and a face, and pin it at the top. The threads it starts stay under it.
- **A chief of staff.** Captains can hand each other work and send back the result.
- **Hand over a thread by dragging it.** Drop any thread on a captain, and it joins that captain's threads.
- **Sections.** Group threads yourself, with a name, an icon and a color.
- **Routines and a calendar.** Wake a captain on a schedule, and see the week ahead.
- **Your size.** Big faces, small faces, tiny faces or a list. Everything is under the sliders button.

| Point at one for its news                                                                                                                         | Give it a face                                                                                                                                      |
| ------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| <img src="site/img/captain.webp" alt="A card beside a captain called Bug fixer. It shows the last message and two threads, one of them running."> | <img src="site/img/edit.webp" alt="A window for editing a captain, with 18 pixel faces, 18 colors, a name, a subtitle and a place in the sidebar."> |
| **See the week ahead**                                                                                                                            | **Set it up your way**                                                                                                                              |
| <img src="site/img/calendar.webp" alt="The sidebar as a calendar, with every scheduled run of the week and the captain that does it.">            | <img src="site/img/customize.webp" alt="The Customize panel: row size, captain size, sorting and what the sidebar shows.">                          |

**A calmer app, from refurnish**

- Approvals and questions wait right above the message box.
- The sidebar shows what needs you first, and each row says what its thread is waiting for.
- A details card shows the branch, the changes and how much of your limits is left.
- Settings open beside your threads, not over them.

**Handy extras, from Better T3**

- **A sidebar that takes less room.** Each thread shows its project, its machine and its agent on one line, with its status as an icon. The app's pages sit in a slim strip of icons on the left, which stays when you close the list and counts the threads that need you.
- **One look for what the agent does.** Small marks made of squares show thinking, searching, running a command, editing or waiting. They move while the agent works.
- **Pictures that arrive in squares.** While an agent makes a picture, or one is slow to load, you see it come together.
- **A terminal font for the whole interface.** The app and its code blocks use JetBrains Mono.
- **Point at what you mean.** Open a picture, a PDF or an HTML preview, press `Cmd+Option+C` (`Ctrl+Alt+C` on Linux and Windows), draw a box and say what you want. The picture of the box and your note go into your message.
- **Drag things into your message.** Drop a thread, a subagent, a pull request, an issue or a file anywhere on the chat, and your message refers to it.
- **Ask in the main thread.** Select text in a side chat and quote it in the main thread's message.
- **Limits you can read at a glance.** The Usage page has a card for every limit of every provider: what is left, when it resets, and a line where an even pace would be. The bars and the chart are drawn in small squares, and so are the bars in the thread details card and under the message box.
- **Pick your own dates on the Usage page**, up to a year.
- **Keep long recordings.** Canceling a voice recording of 10 seconds or more asks first.
- **The Horizon themes.** Quiet black, white and gray, in light and dark, with or without a planet behind the chat.

**Make it yours**

- **Start simple.** The first time you open it, Overhaul asks how much you want to see: Simple, Balanced or Everything. Pick again any time in **Settings > Appearance > Look**.
- **Settings > Appearance > Look.** Turn the thread tabs and the chief of staff island on or off, put the page links on the left or at the bottom, make pages rounded or flat, choose dots or icons for what the agent does, turn the small squares off, and switch between the terminal font, your computer's own and refurnish's classic ones.
- **The sliders button beside Captains.** Choose what each thread's row shows, whether Working comes before Idle, and how big captains are.

**What Overhaul adds**

- **As many windows as you want.** **New window**, above Settings on the left, opens another window with its own threads, so you can work on two screens at once. Your windows come back when you reopen the app.
- **Tabs for your threads.** The threads you open stay along the top, up to eight. Close one with its button or a middle click; the one you left alone the longest makes room for a new one.
- **An island for your chief of staff.** A pill over the chat counts what your captains and their threads are doing. When a captain asks you something, answer it right there. Open it to search your past decisions, change one, or jump to any thread. It is off until you turn it on.
- Captains drawn with refurnish's own headings, icons and marks, in light, dark and custom themes.
- Sections that can do what thread groups could: settle or snooze everything, or pick the project for a new thread.
- Threads that wait for you come first in their section.
- Arrow keys that move through captains, sections and threads as one list.
- The Moonlight theme from Captains, ready to pick.

## Install

> [!WARNING]
> A custom frontend has full access to your T3 Code desktop app. It can read your conversations and projects, use your connected environments and run commands with your permissions. Only install it if you trust the people behind it. Everything it does is in this repository.

You need the Nightly version of [T3 Code](https://t3.codes/download) and [git](https://git-scm.com/downloads).

1. Download the installer and read it.

   ```sh
   curl -fsSL -o overhaul-install.sh https://raw.githubusercontent.com/koryei/Overhaul/main/install.sh
   less overhaul-install.sh
   ```

2. Run it. It builds the interface on your computer, which takes a few minutes and about 3 GB of space. Everything goes in `~/.local/share/overhaul`, and your shell settings stay as they are.

   ```sh
   bash overhaul-install.sh
   ```

3. In T3 Code, choose **View > Use Custom Frontend…**, paste the folder it printed and choose **Trust and Use**. On Linux and Windows, Alt shows the menu.
4. For the picture behind the chat, pick **Moonlight** in **Settings > Appearance**.

Or paste this to your coding agent:

```text
Install Overhaul for me: https://github.com/koryei/Overhaul

Read install.sh first and tell me in a few lines what it does. Ask me
before you run it. When it is done, give me the folder it printed and
the clicks that are left.
```

Creating your first captain turns on **Thread groups** (Settings > Labs) on that computer. T3 Code keeps captains and sections there.

## First steps

**Turn on Moonlight**

1. Open **Settings > Appearance**.
2. Set the color scheme to **Dark**.
3. Under **Themes**, choose **Moonlight**.

`Cmd+Option+A` (`Ctrl+Alt+A` on Linux and Windows) switches themes from anywhere.

**Make your first captain**

1. Press **+** beside **Captains** and choose **New captain…**
2. Pick a ready-made one at the top. **Chief of staff** is a good first: it runs the others and needs no project.
3. Change the face, name or job if you like, then choose **Create captain**. It opens, introduces itself and suggests a first thing to do.
4. Add **Bug fixer**, **Reviewer** or **Changelog** the same way. These look after one project, so pick it under **Project**.

Then talk to the chief. Ask for something, and it goes to the captain whose job it is.

**Good to know**

- Drag a thread onto a captain to hand it over. Right-click any thread and choose **Make this a captain…** to turn it into one.
- Right-click a captain to edit it, give it a routine or move it.
- The chief, reviewer and changelog captains come with a routine, which runs by itself and uses your plan. Set **Routine** to **No routine** if you do not want one.
- The sliders button beside **+** changes sizes and what the sidebar shows.

## Update, go back, remove

| To do this                         | Do this                                                                   |
| ---------------------------------- | ------------------------------------------------------------------------- |
| Update                             | Run the installer again. T3 Code reloads when the new version is ready    |
| Go back to the version before      | `bash overhaul-install.sh --rollback`                                     |
| Go back to T3 Code's own interface | **View > Restore Bundled Frontend**. It works even if this one is stuck   |
| Remove everything                  | Restore the bundled frontend, then `bash overhaul-install.sh --uninstall` |

If an update fails, the version you had keeps working. Nothing updates by itself. Overhaul adds no tracking of its own; what T3 Code itself collects is still up to your T3 Code settings.

## Where it works

|                     |                                                                                                        |
| ------------------- | ------------------------------------------------------------------------------------------------------ |
| **macOS**           | Runs in the desktop app                                                                                |
| **Linux**           | Runs in a browser against a T3 Code 0.1.17 server. The desktop app is untried                          |
| **Windows**         | Untried                                                                                                |
| **T3 Code Nightly** | Compared with 0.1.18-nightly.20261224.6746. Every app and server function Overhaul uses is still there |

The code is based on T3 Code 0.1.16, so features that came to T3 Code later are missing. T3 Code Wrapped 2026 is the exception: it was added from upstream, and the gift in the sidebar opens it.

Known limits:

- The text around captains and the extras from Better T3 is in English only.
- refurnish could pin a thread group. Here you move a section up instead.

## Build it yourself

Install [Vite+](https://viteplus.dev/guide/), then:

```sh
git clone --filter=blob:none https://github.com/koryei/Overhaul.git
cd Overhaul
vp i --filter '@t3tools/web...'
cd apps/web
vp build
```

Choose **View > Use Custom Frontend…** in T3 Code and pick the `apps/web/dist` folder.

Overhaul lives in [`apps/web`](apps/web), and captains in [`apps/web/src/components/captains`](apps/web/src/components/captains). The other folders are T3 Code, and their docs describe T3 Code. The name is in [`branding.ts`](apps/web/src/branding.ts), [`install.sh`](install.sh), [`logo`](logo) and this page. [PLAN.md](PLAN.md) explains how the two projects fit together.

If you publish your own version, give it its own name and logo. T3 Code's name and logo belong to T3 Tools, Inc. and are not covered by the MIT license. See the [trademark policy](TRADEMARK.md).

## Report a problem

[Report a bug](https://github.com/koryei/Overhaul/issues/new?template=bug.yml). If it is still there after **View > Restore Bundled Frontend**, it belongs to [T3 Code](https://github.com/pingdotgg/t3code/issues). Please do not send bugs in Overhaul to refurnish, Captains or Better T3.

Found a security problem? [Report it privately](https://github.com/koryei/Overhaul/security/advisories/new). Want to help? Read [CONTRIBUTING.md](CONTRIBUTING.md).

## Thanks

Almost everything good here was made by someone else:

- **[maria-rcks](https://github.com/maria-rcks)** made [refurnish](https://github.com/maria-rcks/refurnish), the interface this is built on.
- **[SoulSniper-V2](https://github.com/SoulSniper-V2)** made [Captains](https://github.com/SoulSniper-V2/captains), its faces and the Moonlight theme.
- **[Paolo Auletta](https://github.com/paolo-auletta)** made [Better T3](https://github.com/paolo-auletta/better-t3), where the extras above and the Horizon themes come from.
- **[T3 Tools](https://github.com/pingdotgg/t3code)** made T3 Code, keeps it open source and lets it load custom frontends.

They did not take part in Overhaul and do not endorse it.

## License

[MIT](LICENSE). Copyright 2026 T3 Tools Inc., maria-rcks, SoulSniper-V2 and Paolo Auletta. [THIRD-PARTY.md](THIRD-PARTY.md) says what comes from whom.
