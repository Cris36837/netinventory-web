import os
from uuid import uuid4

from passlib.context import CryptContext
from pydantic import EmailStr, TypeAdapter, ValidationError
from sqlalchemy import select, text

from .database import AsyncSessionLocal, Base, engine
from .models import Rol, TipoDispositivo, Usuario

INITIAL_ROLES = (
    (1, "Admin", "Administra usuarios, roles y todos los activos"),
    (2, "Técnico", "Consulta, registra y actualiza activos de red"),
    (3, "Auditor", "Consulta información sin modificarla"),
)

INITIAL_DEVICE_TYPES = (
    ("Servidor", "Genérico", "Servidor"),
    ("Switch", "Genérico", "Switch"),
    ("Router", "Genérico", "Router"),
    ("PC", "Genérico", "PC"),
    ("Impresora", "Genérico", "Impresora"),
)

LEGACY_DEFAULT_ADMIN_HASH = (
    "$2b$12$OI.7R4zF66lY.FtBmAKv/Ojy4D1syfIRf6Ujj49D8mvJfLF0Ot6X."
)
password_context = CryptContext(schemes=["bcrypt"], deprecated="auto")
email_adapter = TypeAdapter(EmailStr)


def initial_admin_config() -> tuple[str, str, str]:
    name = os.getenv("INITIAL_ADMIN_NAME", "Administrator").strip()
    email = os.getenv("INITIAL_ADMIN_EMAIL", "").strip()
    password = os.getenv("INITIAL_ADMIN_PASSWORD", "")

    try:
        email = str(email_adapter.validate_python(email)).lower()
    except ValidationError as exc:
        raise RuntimeError("INITIAL_ADMIN_EMAIL debe ser un correo válido") from exc

    if not 2 <= len(name) <= 100:
        raise RuntimeError("INITIAL_ADMIN_NAME debe tener entre 2 y 100 caracteres")
    password_bytes = len(password.encode("utf-8"))
    if not 16 <= password_bytes <= 72:
        raise RuntimeError(
            "INITIAL_ADMIN_PASSWORD debe tener entre 16 y 72 bytes UTF-8"
        )
    return name, email, password


async def initialize_database() -> None:
    async with engine.begin() as connection:
        await connection.run_sync(Base.metadata.create_all)
        await connection.execute(
            text("ALTER TABLE dispositivos ADD COLUMN IF NOT EXISTS mac_address VARCHAR(17)")
        )
        await connection.execute(
            text(
                "ALTER TABLE usuarios ADD COLUMN IF NOT EXISTS creado_por UUID "
                "REFERENCES usuarios(id_usuario) ON DELETE SET NULL"
            )
        )
        await connection.execute(
            text(
                "ALTER TABLE usuarios ADD COLUMN IF NOT EXISTS debe_cambiar_clave "
                "BOOLEAN NOT NULL DEFAULT FALSE"
            )
        )
        await connection.execute(
            text(
                "ALTER TABLE usuarios ADD COLUMN IF NOT EXISTS welcome_email_sent "
                "BOOLEAN NOT NULL DEFAULT TRUE"
            )
        )
        await connection.execute(
            text(
                "CREATE UNIQUE INDEX IF NOT EXISTS uq_dispositivos_mac_address "
                "ON dispositivos (mac_address)"
            )
        )

    async with AsyncSessionLocal() as session:
        for role_id, name, description in INITIAL_ROLES:
            role = await session.get(Rol, role_id)
            if role is None:
                role = Rol(id_rol=role_id, nombre=name, descripcion=description)
                session.add(role)
            else:
                role.nombre = name
                role.descripcion = description

        for category, manufacturer, model in INITIAL_DEVICE_TYPES:
            result = await session.execute(
                select(TipoDispositivo).where(
                    TipoDispositivo.categoria == category,
                    TipoDispositivo.fabricante == manufacturer,
                    TipoDispositivo.modelo == model,
                )
            )
            if result.scalar_one_or_none() is None:
                session.add(
                    TipoDispositivo(
                        categoria=category,
                        fabricante=manufacturer,
                        modelo=model,
                    )
                )

        admin_role = await session.execute(
            select(Rol).where(Rol.nombre == "Admin")
        )
        admin_role = admin_role.scalar_one()
        admins_result = await session.execute(
            select(Usuario).where(Usuario.id_rol == admin_role.id_rol)
        )
        admins = admins_result.scalars().all()
        legacy_admin = next(
            (
                user for user in admins
                if user.hash_clave == LEGACY_DEFAULT_ADMIN_HASH
            ),
            None,
        )

        if legacy_admin is not None or not admins:
            name, email, password = initial_admin_config()
            email_result = await session.execute(
                select(Usuario).where(Usuario.correo == email)
            )
            configured_email_user = email_result.scalar_one_or_none()

            if configured_email_user is not None and configured_email_user is not legacy_admin:
                raise RuntimeError(
                    "INITIAL_ADMIN_EMAIL ya pertenece a otro usuario; "
                    "configure otro correo"
                )

            if legacy_admin is not None:
                legacy_admin.nombre_usuario = name
                legacy_admin.correo = email
                legacy_admin.hash_clave = password_context.hash(password)
                legacy_admin.debe_cambiar_clave = True
            else:
                session.add(
                    Usuario(
                        id_usuario=uuid4(),
                        id_rol=admin_role.id_rol,
                        creado_por=None,
                        nombre_usuario=name,
                        correo=email,
                        hash_clave=password_context.hash(password),
                        debe_cambiar_clave=True,
                        welcome_email_sent=False,
                        activo=True,
                    )
                )
        await session.commit()
