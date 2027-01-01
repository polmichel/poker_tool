# Serveur MCP poker-tool

Serveur MCP (stdio) qui expose les use cases du backend `poker_tool` comme tools
pour un client MCP (Vibe, Claude Desktop, ...).

## Lancer

```bash
mise run mcp          # depuis la racine du dépôt
# ou, depuis backend/ :
uv run python -m mcp_server.server
```

## Brancher dans un client MCP

```toml
[[mcp_servers]]
name = "poker-tool"
transport = "stdio"
command = "/abs/path/to/poker_tool/backend/.venv/bin/python"
args = ["-m", "mcp_server.server"]
cwd = "/abs/path/to/poker_tool/backend"
```

Déjà configuré dans Vibe (`~/.vibe/config.toml`) — pris en compte à la prochaine session.

## Tools exposés

| Tool | Description |
|---|---|
| `parse_range` | Expanse une notation de range (`66+, A8s+, KTs-JTs`) en mains canoniques + combos |
| `evaluate_hand` | Force d'une main (treys) : `hole_cards` + `board` → rank, classe, nom |
| `simulate_equity` | Equity Monte-Carlo d'une main hero vs une range (win/tie/lose %, détail par main) |
| `build_range` | Construit une `Range` depuis des lignes `"mains: action"` (dict + stats + grille 13x13) |
| `export_range` | Sérialise une range en `json` / `text` / `csv` |
| `list_default_ranges` | Liste les fichiers du dossier `ranges/` du dépôt |
| `load_range_file` | Charge une range du dépôt (`.json` / `.txt`), grille 13x13 en option |
| `parse_hand_history` | Parse une hand history Winamax (texte brut) → mains, actions, gains |
| `player_stats` | Stats de tracking d'un joueur sur une HH Winamax (VPIP, PFR, AF, 3bet, cbet, WTSD, bb/100...) |
| `get_color_slots` / `save_color_slots` | Lire / remplacer la palette de couleurs `{id, color, label}` |
| `get_cells` / `paint_cells` / `clear_cells` | Lire / peindre / vider les cellules d'une grille (`range_key` → `{main: [slot_ids]}`) |
| `color_grid` | Grille 13x13 d'une range (fichier `source` ou `lines`) fusionnée avec les cellules peintes |

## Coloring

L'état coloring (palette + cellules peintes) est persisté localement dans
`backend/data/mcp_coloring.json` (gitignoré, recréé avec une palette par défaut
si absent). Chaque cellule de `color_grid` contient `painted: [{id, color, label}]`
en plus de l'action/couleur de la range.

```text
save_color_slots([{"id": "v", "color": "#FF0000", "label": "Value"}, ...])
paint_cells("ranges/preflop/btn-open.json", {"AA": ["v"], "AKs": ["v", "b"]})
color_grid("ranges/preflop/btn-open.json", source="ranges/preflop/btn-open.json")
```

## Tests

Un client MCP de test (stdio) peut valider le serveur :

```bash
cd backend && uv run python -c "
import asyncio
from mcp import ClientSession, StdioServerParameters
from mcp.client.stdio import stdio_client

async def main():
    p = StdioServerParameters(command='.venv/bin/python', args=['-m', 'mcp_server.server'], cwd='.')
    async with stdio_client(p) as (r, w):
        async with ClientSession(r, w) as s:
            await s.initialize()
            tools = await s.list_tools()
            print([t.name for t in tools.tools])
            res = await s.call_tool('parse_range', {'notation': '66+, A8s+'})
            print(res.content[0].text)

asyncio.run(main())
"
```
