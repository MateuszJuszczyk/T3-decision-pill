# Decision Pill

Your coding agents make decisions all day. This shows you which ones, and why.

It is a small pill above every [T3 Code](https://t3.codes) conversation. Closed, it tells you what is going on in the project. Open, it lists what your agents decided, what they need from you, and what is still in progress.

![An agent's question is answered with one click, then the pill opens to show and search decisions](docs/demo.gif)

> Unofficial. Not affiliated with, endorsed by, or maintained by T3 Tools, Inc.

## What you can do with it

- **Read decisions.** Each one is a sentence with its reason. You can search them.
- **Change a decision.** Click *Change*, write what you want instead, and it lands on GitHub for your agent to pick up.
- **Answer questions.** Click an option, or write your own answer.
- **See the work.** Running conversations, pull requests being tested, open pull requests and issues.

It finds the GitHub repository of the project you have open and changes with it.

## Install

You need the T3 Code desktop app, signed in to GitHub, and [Node.js](https://nodejs.org) 20 or newer.

```sh
git clone https://github.com/MateuszJuszczyk/T3-decision-pill
cd T3-decision-pill
node setup.mjs
```

Then in T3 Code, open **View → Use Custom Frontend…** and choose the folder the setup printed (`.decision-pill/frontend` in your home folder). In the macOS folder picker, press **⌘⇧G** and paste the path, because the folder is hidden.

**After T3 Code updates**, run `node setup.mjs` again, then **View → Reload**. Until you do, you stay on the older copy.

**To go back**, choose **View → Restore Bundled Frontend**.

## Teach your agents to write decisions

The pill can only show what your agents write down. They do that in GitHub issues and pull requests, in plain text:

```
Decision: Refunds go back to the original card
Why: Store credit caused most of last year's complaints.
```

```
Question: When do we charge people who start a trial?
The pricing page says after the trial, the checkout says right away.

1. After the trial
2. Right away
```

A `## Decisions` heading with a list under it works too.

To make it a habit, paste this into your project's `AGENTS.md` or `CLAUDE.md`:

```md
When you choose something I could have chosen differently, add it to the pull request or issue:
`Decision: <what happens now>` and on the next line `Why: <the reason>`. One plain sentence each.
When only I can decide, comment `Question: <question>`, one sentence of context, and a numbered
list of up to four short options. My reply is a comment starting with `Answer:`. A decision marked
"Changed by hand" is mine and replaces yours. Read the comments again before you start work.
```

Or copy the longer version, [`skills/decision-pill`](skills/decision-pill/SKILL.md), into your agent's skills folder.

**Your answer is a GitHub comment.** It does not wake an agent by itself. Your agent sees it the next time it reads the issue, or right away if you have something that watches for comments.

## Good to know

- **Only your own account counts.** The pill shows decisions and questions written by the GitHub account T3 Code is signed in with, so a stranger can't put a fake question in front of you. An agent that posts from a separate bot account won't show up.
- **Your app is not touched.** Setup copies the frontend out of your installed T3 Code and adds the pill to the copy. This repository contains none of T3 Code's own code.
- **No extra login or server.** Reading and writing go through the connection T3 Code already has. What it read is kept in the app's local storage.
- **It reads the 25 most recently changed** issues and pull requests, then remembers what it found. It checks again every minute while T3 Code is visible.
- **A T3 Code update can break it.** Setup then stops with a message and leaves your current copy as it was. Please open an issue with your version.

Tested on macOS with T3 Code 0.1.19 nightly and GitHub. Windows and Linux should work but have not been tried. If setup can't find the app, pass its `app.asar` file:

```sh
node setup.mjs --app "/path/to/resources/app.asar"
```

Already using another custom frontend? Add the pill to it:

```sh
node setup.mjs --from /path/to/that/frontend --out ~/.decision-pill/frontend
```

## Development

`node --test` runs the tests. No dependencies, no build step. The pill is in `src/pill.js`, reading decisions is in `src/github.js`, and everything that touches T3 Code's own files is in `src/patch.js` and `src/api.js`.

## License

[MIT](LICENSE). T3 Code is a product of T3 Tools, Inc.
