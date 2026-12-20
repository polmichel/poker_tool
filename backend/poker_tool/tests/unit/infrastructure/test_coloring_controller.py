"""
HTTP endpoint tests for /api/coloring (slots + cells) with a real JWT.

Uses the real JwtAuth adapter (in-memory Flask app) and in-memory fakes for
the other ports, so the @jwt_required() routes are exercised end-to-end.
"""

import unittest

from flask import Flask

from poker_tool.adapters.jwt.auth import JwtAuth
from poker_tool.infrastructure.web.flask_app import FlaskApp
from poker_tool.use_cases.answer_question import AnswerQuestion
from poker_tool.use_cases.coloring import (
    GetColoringCells,
    GetColorSlots,
    SaveColoringCells,
    SaveColorSlots,
)
from poker_tool.use_cases.create_range import CreateRange
from poker_tool.use_cases.current_user import CurrentUser
from poker_tool.use_cases.delete_range import DeleteRange
from poker_tool.use_cases.end_training_session import EndTrainingSession
from poker_tool.use_cases.get_all_ranges import GetAllRanges
from poker_tool.use_cases.get_range_by_id import GetRangeById
from poker_tool.use_cases.get_ranges_by_user import GetRangesByUser
from poker_tool.use_cases.global_stats import GlobalStats
from poker_tool.use_cases.login_user import LoginUser
from poker_tool.use_cases.player_tracking import PlayerTracking
from poker_tool.use_cases.register_user import RegisterUser
from poker_tool.use_cases.resolve_user import ResolveUser
from poker_tool.use_cases.start_training_session import StartTrainingSession
from poker_tool.use_cases.update_range import UpdateRange
from poker_tool.use_cases.user_stats import UserStats

from ...unit.use_cases.fakes import (
    FakeColoringStorage,
    FakeEquityCalculator,
    FakeHandHistorySource,
    FakeRanges,
    FakeSessions,
    FakeUsers,
)

SLOTS = [{"id": "c1", "color": "#f43f5e", "label": "À revoir"}]
CELLS = {"AA": ["c1"]}


class TestColoringEndpoints(unittest.TestCase):
    def setUp(self):
        self.app = Flask(__name__)
        self.app.config["TESTING"] = True
        self.app.config["SECRET_KEY"] = "test-secret"
        self.users = FakeUsers()
        self.ranges = FakeRanges()
        self.sessions = FakeSessions()
        self.auth = JwtAuth(self.app)
        self.resolve_user = ResolveUser(self.users, self.auth)
        self.coloring = FakeColoringStorage()

        register_user = RegisterUser(self.users, self.auth)
        with self.app.app_context():
            register_user.register("alice", "a@t.com", "p")
            alice = self.users.user_by_username("alice")
            self.token = self.auth.generate_token(alice)
        self.headers = {"Authorization": f"Bearer {self.token}"}

        FlaskApp(
            flask_app=self.app,
            users=self.users,
            ranges=self.ranges,
            sessions=self.sessions,
            auth=self.auth,
            register_user=register_user,
            login_user=LoginUser(self.users, self.auth),
            current_user=CurrentUser(self.users, self.auth),
            create_range=CreateRange(self.ranges, self.resolve_user),
            update_range=UpdateRange(self.ranges),
            get_all_ranges=GetAllRanges(self.ranges),
            get_range_by_id=GetRangeById(self.ranges),
            get_ranges_by_user=GetRangesByUser(self.ranges),
            delete_range=DeleteRange(self.ranges),
            start_training=StartTrainingSession(self.ranges, self.sessions, self.resolve_user),
            answer_question=AnswerQuestion(self.sessions),
            end_training=EndTrainingSession(self.sessions),
            global_stats=GlobalStats(self.ranges, self.users, self.sessions),
            user_stats=UserStats(self.users, self.ranges, self.sessions),
            player_tracking=PlayerTracking(FakeHandHistorySource()),
            get_color_slots=GetColorSlots(self.coloring, self.resolve_user),
            save_color_slots=SaveColorSlots(self.coloring, self.resolve_user),
            get_coloring_cells=GetColoringCells(self.coloring, self.resolve_user),
            save_coloring_cells=SaveColoringCells(self.coloring, self.resolve_user),
            table_equity=FakeEquityCalculator(),
            monte_carlo_equity=FakeEquityCalculator(),
        )
        self.client = self.app.test_client()

    def test_slots_require_auth(self):
        response = self.client.get("/api/coloring/slots")
        self.assertEqual(response.status_code, 401)

    def test_slots_roundtrip(self):
        response = self.client.get("/api/coloring/slots", headers=self.headers)
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.get_json(), {"slots": []})

        response = self.client.put("/api/coloring/slots", json={"slots": SLOTS}, headers=self.headers)
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.get_json(), {"slots": SLOTS})

        response = self.client.get("/api/coloring/slots", headers=self.headers)
        self.assertEqual(response.get_json(), {"slots": SLOTS})

    def test_put_slots_rejects_bad_payload(self):
        response = self.client.put("/api/coloring/slots", json={"slots": [{"id": 1}]}, headers=self.headers)
        self.assertEqual(response.status_code, 400)
        response = self.client.put("/api/coloring/slots", json={}, headers=self.headers)
        self.assertEqual(response.status_code, 400)

    def test_cells_roundtrip(self):
        response = self.client.get("/api/coloring/cells?range=1", headers=self.headers)
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.get_json(), {"cells": {}})

        response = self.client.put("/api/coloring/cells?range=1", json={"cells": CELLS}, headers=self.headers)
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.get_json(), {"cells": CELLS})

        response = self.client.get("/api/coloring/cells?range=1", headers=self.headers)
        self.assertEqual(response.get_json(), {"cells": CELLS})
        # Other range keys are unaffected.
        response = self.client.get("/api/coloring/cells?range=-1", headers=self.headers)
        self.assertEqual(response.get_json(), {"cells": {}})

    def test_cells_require_range_param(self):
        response = self.client.get("/api/coloring/cells", headers=self.headers)
        self.assertEqual(response.status_code, 400)
        response = self.client.put("/api/coloring/cells", json={"cells": CELLS}, headers=self.headers)
        self.assertEqual(response.status_code, 400)

    def test_cells_require_auth(self):
        response = self.client.get("/api/coloring/cells?range=1")
        self.assertEqual(response.status_code, 401)
        response = self.client.put("/api/coloring/cells?range=1", json={"cells": CELLS})
        self.assertEqual(response.status_code, 401)


if __name__ == "__main__":
    unittest.main()
