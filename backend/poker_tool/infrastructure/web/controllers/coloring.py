"""HTTP controller for the coloring resource (server-side persistence)."""

from flask import Blueprint, jsonify, request
from flask_jwt_extended import jwt_required
from werkzeug.exceptions import BadRequest, Unauthorized

from ....use_cases.coloring import (
    GetColoringCells,
    GetColorSlots,
    SaveColoringCells,
    SaveColorSlots,
)
from ....use_cases.errors import UserRequired


def _valid_slot(slot) -> bool:
    return (
        isinstance(slot, dict)
        and isinstance(slot.get("id"), str)
        and isinstance(slot.get("color"), str)
        and isinstance(slot.get("label"), str)
    )


def _valid_cells(cells) -> bool:
    return isinstance(cells, dict) and all(
        isinstance(hand, str) and isinstance(slot_ids, list) and all(isinstance(s, str) for s in slot_ids)
        for hand, slot_ids in cells.items()
    )


class ColoringController:
    """Thin HTTP controller for /api/coloring (slots + painted cells)."""

    def __init__(
        self,
        get_color_slots: GetColorSlots,
        save_color_slots: SaveColorSlots,
        get_coloring_cells: GetColoringCells,
        save_coloring_cells: SaveColoringCells,
    ) -> None:
        self._get_color_slots = get_color_slots
        self._save_color_slots = save_color_slots
        self._get_coloring_cells = get_coloring_cells
        self._save_coloring_cells = save_coloring_cells

    def register(self, api: Blueprint) -> None:
        @api.route("/coloring/slots", methods=["GET"])
        @jwt_required()
        def get_slots():
            try:
                slots = self._get_color_slots.get()
            except UserRequired:
                raise Unauthorized("Authentication required")
            return jsonify({"slots": slots})

        @api.route("/coloring/slots", methods=["PUT"])
        @jwt_required()
        def put_slots():
            data = request.get_json()
            if not data or not isinstance(data.get("slots"), list) or not all(_valid_slot(s) for s in data["slots"]):
                raise BadRequest("Body must be {slots: [{id, color, label}, ...]}")
            try:
                slots = self._save_color_slots.save(data["slots"])
            except UserRequired:
                raise Unauthorized("Authentication required")
            return jsonify({"slots": slots})

        @api.route("/coloring/cells", methods=["GET"])
        @jwt_required()
        def get_cells():
            range_key = request.args.get("range", "")
            if not range_key:
                raise BadRequest("Missing 'range' query parameter")
            try:
                cells = self._get_coloring_cells.get(range_key)
            except UserRequired:
                raise Unauthorized("Authentication required")
            return jsonify({"cells": cells})

        @api.route("/coloring/cells", methods=["PUT"])
        @jwt_required()
        def put_cells():
            range_key = request.args.get("range", "")
            if not range_key:
                raise BadRequest("Missing 'range' query parameter")
            data = request.get_json()
            if not data or not _valid_cells(data.get("cells")):
                raise BadRequest("Body must be {cells: {hand: [slotId, ...], ...}}")
            try:
                cells = self._save_coloring_cells.save(range_key, data["cells"])
            except UserRequired:
                raise Unauthorized("Authentication required")
            return jsonify({"cells": cells})
