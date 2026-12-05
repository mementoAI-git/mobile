# Memento product docs: instructions for agents

These docs describe Memento **as people use it**: what each feature is, how to use it, what it costs, and where it differs between the iOS/Android app and the web app. They exist for content work (social posts, articles, blog posts, help center articles) and are written to become a Mintlify knowledge base.

The engineering docs (`../../AGENTS.md`, `../`, the web repo's `docs/`) are for building the app. Do not quote them in content.

## Before writing any content

1. Read `index.md` (what Memento is), `internal/glossary.md` (the names people see) and `internal/brand-voice.md`.
2. Check `internal/status.md` for every feature you mention. Only **Live** features may be presented as available. **Beta** needs a "beta" note. **Paused** and **Coming soon** features must not be promoted as available.
3. Check the `plan` field: never describe a Pro feature as free.
4. Check `platforms`: if a feature differs between the app and web, say which one you mean.
5. Read the section in `internal/dont-say.md` for every page you use.
6. If something isn't in these docs, don't invent it. Ask the team, then add the answer here.

## Folder layout

| Path | What it holds |
|------|---------------|
| `index.md` | Home page: what Memento is, who it is for, the core ideas |
| `README.md` | Short pointer for people browsing the repo (Mintlify ignores it) |
| `internal/glossary.md` | Every user-facing name, and the names to avoid |
| `internal/status.md` | Every feature: status, platforms, plan |
| `plans-and-pricing.md` | Free vs Pro, prices, trials, how to upgrade or cancel |
| `internal/brand-voice.md` | Tone, words to use and avoid, privacy language |
| `whats-new.md` | What changed and when, in user terms |
| `features/` | One page per feature |
| `how-to/` | Short task guides, one task per page (help center articles) |
| `screenshots/` | Current screenshots, and `screenshots/README.md`, the shot list |
| `docs.json` | Mintlify navigation. Add every new page here |
| `internal/` | For the team and agents only, never published (`.mintignore`): status, glossary, brand voice, `dont-say.md` (claims to avoid, by page) and `review-notes.md` (open questions and app/web discrepancies) |

## Page format

Every page starts with this frontmatter. `title` and `description` are used by Mintlify; the rest is for agents.

```yaml
---
title: "Stories"
description: "Write, record and keep the stories of your life."
status: live            # live | beta | paused | coming-soon
platforms: [ios, android, web]
plan: free              # free | pro | mixed (explain in the page)
last_verified: 2026-12-02
---
```

Feature pages use these sections, in this order (leave out any that don't apply):

1. **What it is**: two or three sentences, in plain words.
2. **Why it matters**: the benefit to the person, not the mechanism.
3. **How to use it**: numbered steps naming the exact buttons and labels people see.
4. **App and web differences**: a table when the two differ.
5. **Plans and limits**: what Free and Pro get.
6. **Tips**
7. **FAQ**: real questions people will ask.
8. **Related**: links to other pages.

How-to pages: a title phrased as the task ("Record a story with your voice"), one sentence of context, numbered steps, then "If it doesn't work" when there are known pitfalls.

## Writing rules

- Write for the person using Memento, never about code. No component names, routes, flags or API terms.
- Use the exact labels the app shows, in bold: tap **Save**.
- "the app" means iOS and Android; "web" means the web app at app.mymemento.io.
- Keep facts checkable. When something can't be confirmed from the product, write `TODO: confirm` and don't guess.
- Mintlify parses pages as MDX: don't use bare `<` or `{` characters in prose, and don't use HTML comments. Write "less than" instead of `<`.
- Use relative links without the extension: `[Stories](/features/stories)`.

## Keeping it current

A change people can see updates the feature page, `internal/status.md` when status changes, `internal/dont-say.md` when a claim becomes wrong, and adds a line to `whats-new.md`. New pages go into `docs.json`; run `npx mint broken-links` in this folder before committing. Update `last_verified` whenever you check a page against the app.
