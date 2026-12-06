"""HTTP controllers for the player tracking resource."""

import logging

from flask import Blueprint, jsonify
from werkzeug.exceptions import NotFound

from ....use_cases.errors import PlayerNotFound
from ....use_cases.player_tracking import PlayerTracking

logger = logging.getLogger(__name__)


class TrackingController:
    """Thin HTTP controller for /api/tracking."""

    def __init__(self, player_tracking: PlayerTracking) -> None:
        self._player_tracking = player_tracking

    def register(self, api: Blueprint) -> None:
        @api.route("/tracking/players", methods=["GET"])
        def list_players():
            try:
                return jsonify({"players": self._player_tracking.players()})
            except Exception:
                logger.exception("Failed to list tracked players")
                return jsonify({"error": "Erreur lors du chargement des joueurs suivis"}), 500

        @api.route("/tracking/players/<path:name>", methods=["GET"])
        def player_stats(name: str):
            try:
                return jsonify(self._player_tracking.stats(name))
            except PlayerNotFound:
                raise NotFound(f"Player {name} not found")
            except Exception:
                logger.exception("Failed to compute tracking stats for player %s", name)
                return (
                    jsonify({"error": f"Erreur lors du chargement des statistiques du joueur {name}"}),
                    500,
                )
