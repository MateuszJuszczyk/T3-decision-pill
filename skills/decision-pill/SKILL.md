---
name: decision-pill
description: Record decisions and ask the user questions in GitHub issues and pull requests, in the form the decision pill shows. Use when you choose something the user could have chosen differently, when you need an answer to go on, or when you open or update an issue or pull request.
---

# Decisions and questions

The user reads these in a small panel, often without opening the issue. They may not read code.

## A decision

When you pick one of several reasonable options that change what people see, pay, lose or wait for, write it in the pull request description, or in a comment on the issue you are working on:

```
Decision: Refunds go back to the original card
Why: Store credit caused most of last year's complaints.
```

- One sentence each, in plain words: what happens now, and why this option.
- Skip choices only a programmer would notice, such as names, files and libraries.
- For several at once, use a `## Decisions` heading with one bullet each: the decision as the first sentence, the reason after it.

## A question

Ask only what the user alone can decide. Rerun a flaky check, fix a failing test and pick an obvious default yourself.

```
Question: When do we charge people who start a trial?
The pricing page says after the trial, the checkout says right away.

1. After the trial
2. Right away
```

- The first line is a real question, understandable on its own.
- Then one or two sentences on what depends on it. Logs and links to runs go in another comment.
- Up to four short options, your recommendation first.
- One open question per issue or pull request. A new one replaces the last.

## The reply

- `Answer: …` in a later comment is the user's answer. Continue from there.
- A `Decision:` whose reason says "Changed by hand" is the user overruling an earlier decision. Follow it. It sits on the same issue or pull request while that is open, otherwise in a new issue.
- Before you start work, read the comments on the issue or pull request again.
- Never write `Answer:` yourself, unless you are passing on what the user told you in the conversation.
