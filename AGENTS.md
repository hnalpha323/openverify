# Instructions for coding agents

This repository's instructions for coding agents live in [CLAUDE.md](CLAUDE.md): the layout, every command, the conventions and the non-negotiable rules. They apply to every agent, whatever tool runs it, and to people as well; [CONTRIBUTING.md](CONTRIBUTING.md) is the human-oriented version of the same rules.

The short form:

1. Test first: a failing test, then the least code that passes; record the evidence in `docs/tdd/<slice>.tdd.md`. Coverage stays at 80% or more per package.
2. Never commit real personal data or secrets. Test identities and documents are synthetic; test faces come only from public-domain sources.
3. Permissive licences only, pinned and at least 14 days old.
4. Honest checks: heuristics ship as `beta` with a confidence score and never fake a pass.
5. Conventional Commits, signed off (`git commit -s`); never force-push.
