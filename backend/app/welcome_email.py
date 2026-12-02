import asyncio
import logging
import os
import smtplib
from email.message import EmailMessage
from uuid import UUID

from sqlalchemy import update

from .database import AsyncSessionLocal
from .models import Usuario

logger = logging.getLogger(__name__)


class EmailConfigurationError(ValueError):
    pass


def send_welcome_email(name: str, recipient: str) -> None:
    host = os.getenv("SMTP_HOST", "").strip()
    sender = os.getenv("SMTP_FROM_EMAIL", "").strip()
    if not host or not sender:
        raise EmailConfigurationError(
            "SMTP_HOST y SMTP_FROM_EMAIL deben configurarse para enviar correo"
        )

    username = os.getenv("SMTP_USERNAME", "").strip()
    password = os.getenv("SMTP_PASSWORD", "")
    if bool(username) != bool(password):
        raise EmailConfigurationError(
            "SMTP_USERNAME y SMTP_PASSWORD deben configurarse juntos"
        )

    starttls_value = os.getenv("SMTP_STARTTLS", "true").strip().lower()
    if starttls_value not in {"true", "false"}:
        raise EmailConfigurationError("SMTP_STARTTLS debe ser true o false")
    use_starttls = starttls_value == "true"

    port = int(os.getenv("SMTP_PORT", "587"))
    timeout = float(os.getenv("SMTP_TIMEOUT_SECONDS", "10"))
    if timeout <= 0:
        raise EmailConfigurationError("SMTP_TIMEOUT_SECONDS debe ser mayor que cero")

    message = EmailMessage()
    message["Subject"] = "Te damos la bienvenida a NetInventory Web"
    message["From"] = sender
    message["To"] = recipient
    message.set_content(
        f"Hola {name},\n\n"
        "Tu cuenta de NetInventory Web ya está lista. "
        "Puedes iniciar sesión con las credenciales que te proporcionó "
        "el administrador de tu organización.\n\n"
        "Si es tu primer acceso, sigue las indicaciones de la aplicación "
        "para actualizar tu contraseña.\n\n"
        "Saludos,\n"
        "El equipo de NetInventory Web\n"
    )

    with smtplib.SMTP(host, port, timeout=timeout) as smtp:
        if use_starttls:
            smtp.starttls()
        if username:
            smtp.login(username, password)
        refused_recipients = smtp.send_message(message)
        if refused_recipients:
            raise smtplib.SMTPRecipientsRefused(refused_recipients)


async def deliver_welcome_email(user_id: UUID, name: str, recipient: str) -> None:
    try:
        await asyncio.to_thread(send_welcome_email, name, recipient)
    except EmailConfigurationError as exc:
        logger.warning("Correo de bienvenida no enviado: %s", exc)
        await _release_welcome_email_claim(user_id)
    except (OSError, smtplib.SMTPException, ValueError):
        logger.exception("No se pudo enviar el correo de bienvenida")
        await _release_welcome_email_claim(user_id)


async def _release_welcome_email_claim(user_id: UUID) -> None:
    async with AsyncSessionLocal() as db:
        await db.execute(
            update(Usuario)
            .where(Usuario.id_usuario == user_id)
            .values(welcome_email_sent=False)
        )
        await db.commit()
