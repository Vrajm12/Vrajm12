# Profile Asset Scripts

| Script | Purpose | Run |
| :--- | :--- | :--- |
| `build_static_svgs.py` | Builds static identity, architecture, project, and tech-stack SVGs under `assets/`. | `python .github/scripts/build_static_svgs.py` |
| `generate_signals.py` | Pulls live GitHub contribution, streak, repo, and language data and renders telemetry SVGs in `assets/visuals/`. | `STATS_TOKEN=<token> python .github/scripts/generate_signals.py` |

`generate_signals.py` runs automatically every 6 hours via `.github/workflows/update-signals.yml` and commits as `github-actions[bot]`, so refreshes never add contributions to the profile owner.
