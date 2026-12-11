# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project goal

A simple shared calendar where everybody can read and write. The brief mentions no sign-in or per-user permissions, so every visitor can view and change every event.

## Current state

The repository is empty: no code, no git history, no README. The stack, the build, lint and test commands, and the architecture are all undecided. When the first code lands, replace this section with the chosen stack, how to run, build and test it (including a single test), and the big-picture architecture, meaning where events are stored and how reads and writes reach that store.

## Open design points

Because anyone can write, decide early how to handle two people editing the same event at once and how to limit abuse, for example last write wins or rate limits. The brief does not say, so this is unchecked.

<!-- jois-init:docs begin -->
## Where the docs are

- The docs live in `wiki/` as nested pages. They are the source of truth.
- The GitHub wiki is a one-way copy. Never edit it; the next publish overwrites it.
- Read the page for your topic before you change the code it describes. Update it in the same change.
- Run `python scripts/check_docs.py` after any docs or path change.
- Add one row per topic folder as `wiki/` grows.
<!-- jois-init:docs end -->

| If you work on | Read first |
| --- | --- |
| Anything (start here) | [Home](wiki/Home.md) |
