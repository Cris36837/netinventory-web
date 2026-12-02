import os
import unittest
from types import SimpleNamespace
from unittest.mock import AsyncMock, patch
from uuid import uuid4

from fastapi import BackgroundTasks

os.environ.setdefault("JWT_SECRET_KEY", "test-only-secret-key-with-at-least-32-bytes")

from app.routers.auth import LoginRequest, login


class UserQueryResult:
    def __init__(self, user):
        self.user = user

    def scalars(self):
        return self

    def first(self):
        return self.user


class WelcomeClaimResult:
    def __init__(self, user_id):
        self.user_id = user_id

    def scalar_one_or_none(self):
        return self.user_id


class LoginWelcomeEmailTests(unittest.IsolatedAsyncioTestCase):
    async def login_with_claim(self, claim_result):
        user = SimpleNamespace(
            id_usuario=uuid4(),
            nombre_usuario="Usuario de prueba",
            correo="user@example.com",
            hash_clave="hashed-password",
            activo=True,
            debe_cambiar_clave=False,
            ultimo_acceso=None,
            rol=SimpleNamespace(nombre="Admin"),
        )
        db = SimpleNamespace(
            execute=AsyncMock(
                side_effect=[
                    UserQueryResult(user),
                    WelcomeClaimResult(claim_result),
                ]
            ),
            commit=AsyncMock(),
        )
        background_tasks = BackgroundTasks()

        with (
            patch("app.routers.auth.pwd_context.verify", return_value=True),
            patch("app.routers.auth.jwt.encode", return_value="test-token"),
        ):
            response = await login(
                LoginRequest(correo=user.correo, password="valid-password"),
                background_tasks,
                db,
            )

        self.assertEqual(response["access_token"], "test-token")
        return background_tasks

    async def test_schedules_welcome_email_when_first_login_claim_succeeds(self):
        background_tasks = await self.login_with_claim(uuid4())

        self.assertEqual(len(background_tasks.tasks), 1)
        self.assertEqual(background_tasks.tasks[0].func.__name__, "deliver_welcome_email")

    async def test_does_not_schedule_another_welcome_email_after_first_login(self):
        background_tasks = await self.login_with_claim(None)

        self.assertEqual(background_tasks.tasks, [])


if __name__ == "__main__":
    unittest.main()
