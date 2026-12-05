# AGENTS.md — poker_tool

Outil de gestion de ranges de poker (style GTO+ Wizard) : API Flask + UI React.

## Structure du dépôt

- `backend/` — API Flask, Python 3.13, dépendances via `uv` (package `poker_tool/`)
- `frontend/` — React + Vite, Node 24 (voir `frontend/ARCHITECTURE.md`)
- `vibe-bot/` — bot autonome (dépendances npm séparées)
- `ranges/`, `specs/`, `docs/` — données, specs et documentation
- `instance/` — base SQLite locale (ne pas committer)

## Commandes essentielles

Tout passe par [mise](https://mise.jdx.dev/) (`mise.toml` à la racine) :

```bash
mise trust && mise install   # une seule fois : Python 3.13, Node 24, uv
mise run setup               # installe les dépendances backend + frontend
mise run dev                 # backend (:5000) + frontend (:3000) en parallèle
mise run test                # ruff + pytest (backend) + eslint + vitest (frontend)
mise run test:e2e            # tests E2E Playwright
mise run lint                # lint complet
mise run pre-commit          # hooks pre-commit sur tout le dépôt
```

Voir `mise tasks` pour la liste complète. Ne pas lancer `uv`/`npm` en dehors des tâches mise sans avoir fait `mise run setup`.

## Conventions

- Backend : lint avec ruff (`backend/ruff.toml`) ; tests séparés en `poker_tool/tests/unit/` et `poker_tool/tests/integration/`
- Frontend : eslint + prettier (`npm run lint`), tests unitaires vitest, E2E Playwright
- Ne pas modifier à la main les lockfiles (`backend/uv.lock`, `frontend/package-lock.json`)

## Sécurité

La configuration (secrets, base de données, CORS) est lue depuis l'environnement via `poker_tool.config.Config` (voir `backend/.env.example`). Ne jamais committer de `.env`, de secrets ou de la base `instance/`.

## Où trouver la doc

- Démarrage et vue d'ensemble : `README.md`
- Architecture frontend : `frontend/ARCHITECTURE.md`
- Qualité de code : `docs/CODE_QUALITY_PLAN.md`
- Setup E2E : `E2E_SETUP_SUMMARY.md`
