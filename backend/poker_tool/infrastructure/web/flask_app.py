"""
Flask application composition (Elegant Objects).

This is the infrastructure layer — it only composes the HTTP controllers
and delegates every business operation to the injected use cases. No
business logic lives here.
"""

from typing import Protocol

from flask import Blueprint, Flask, jsonify
from sqlalchemy.exc import IntegrityError
from werkzeug.exceptions import BadRequest, NotFound

from ...interfaces.auth import Auth
from ...interfaces.equity_calculator import EquityCalculator
from ...interfaces.ranges import Ranges
from ...interfaces.training_sessions import TrainingSessions
from ...interfaces.users import Users
from ...use_cases.answer_question import AnswerQuestion
from ...use_cases.coloring import (
    GetColoringCells,
    GetColorSlots,
    SaveColoringCells,
    SaveColorSlots,
)
from ...use_cases.create_range import CreateRange
from ...use_cases.current_user import CurrentUser
from ...use_cases.end_training_session import EndTrainingSession
from ...use_cases.global_stats import GlobalStats
from ...use_cases.login_user import LoginUser
from ...use_cases.player_tracking import PlayerTracking
from ...use_cases.register_user import RegisterUser
from ...use_cases.start_training_session import StartTrainingSession
from ...use_cases.update_range import UpdateRange
from ...use_cases.user_stats import UserStats
from .controllers.auth import AuthController
from .controllers.coloring import ColoringController
from .controllers.equity import EquityController
from .controllers.ranges import RangeController
from .controllers.stats import StatsController
from .controllers.tracking import TrackingController
from .controllers.training import TrainingController


class Controller(Protocol):
    """Protocol for HTTP controllers that can register routes."""

    def register(self, api: Blueprint) -> None:
        """Register routes with the Flask Blueprint."""
        ...


class FlaskApp:
    """Flask application that composes thin HTTP controllers."""

    def __init__(
        self,
        flask_app: Flask,
        users: Users,
        ranges: Ranges,
        sessions: TrainingSessions,
        auth: Auth,
        register_user: RegisterUser,
        login_user: LoginUser,
        current_user: CurrentUser,
        create_range: CreateRange,
        update_range: UpdateRange,
        get_all_ranges,
        get_range_by_id,
        get_ranges_by_user,
        delete_range,
        start_training: StartTrainingSession,
        answer_question: AnswerQuestion,
        end_training: EndTrainingSession,
        global_stats: GlobalStats,
        user_stats: UserStats,
        player_tracking: PlayerTracking,
        get_color_slots: GetColorSlots,
        save_color_slots: SaveColorSlots,
        get_coloring_cells: GetColoringCells,
        save_coloring_cells: SaveColoringCells,
        table_equity: EquityCalculator,
        monte_carlo_equity: EquityCalculator,
    ):
        """Initialize the Flask app with its use cases (DI)."""
        self.app = flask_app

        # Build the controllers (each owns a resource's routes).
        self._controllers: list[Controller] = [
            RangeController(
                ranges,
                auth,
                create_range,
                update_range,
                get_all_ranges,
                get_range_by_id,
                get_ranges_by_user,
                delete_range,
            ),
            AuthController(register_user, login_user, current_user),
            TrainingController(sessions, start_training, answer_question, end_training),
            StatsController(global_stats, user_stats),
            TrackingController(player_tracking),
            EquityController(table_equity, monte_carlo_equity),
            ColoringController(
                get_color_slots,
                save_color_slots,
                get_coloring_cells,
                save_coloring_cells,
            ),
        ]
        self._register_routes()

    def _register_routes(self) -> None:
        """Register all routes via the controllers."""
        api = Blueprint("api", __name__, url_prefix="/api")

        @api.route("/health")
        def health():
            return jsonify({"status": "healthy", "version": "1.0.0"})

        for controller in self._controllers:
            controller.register(api)

        self.app.register_blueprint(api)

        # Return JSON for all HTTP exceptions (BadRequest, NotFound, etc.)
        # so the frontend can read error.message from response.data.error
        # instead of getting an HTML error page.
        @self.app.errorhandler(IntegrityError)
        def handle_integrity_error(e):
            # Check if this is a duplicate user constraint violation
            error_msg = str(e.orig) if hasattr(e, "orig") else str(e)
            if "UNIQUE constraint failed" in error_msg and "user.username" in error_msg:
                return jsonify({"error": "Username already exists"}), 400
            elif "UNIQUE constraint failed" in error_msg and "user.email" in error_msg:
                return jsonify({"error": "Email already exists"}), 400
            return jsonify({"error": "Database constraint violation"}), 400

        @self.app.errorhandler(BadRequest)
        @self.app.errorhandler(NotFound)
        def handle_http_error(e):
            return jsonify({"error": e.description}), e.code

        @self.app.errorhandler(500)
        def handle_internal_error(e):
            return jsonify({"error": "Internal server error"}), 500

        @self.app.route("/")
        def home():
            return jsonify(
                {
                    "message": "Welcome to Poker Tool API",
                    "version": "1.0.0",
                    "docs": "/api/health",
                }
            )
