import logging
import os
from datetime import datetime, timedelta, timezone
from typing import Annotated, Callable
from uuid import UUID

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, Request, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from jose import JWTError, jwt
from passlib.context import CryptContext
from passlib.exc import UnknownHashError
from pydantic import BaseModel, EmailStr
from sqlalchemy import select, update
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from ..database import get_db
from ..models import Usuario
from ..schemas import PasswordChangeRequest
from ..welcome_email import deliver_welcome_email

router = APIRouter(prefix="/api/v1/auth", tags=["Autenticación"])
logger = logging.getLogger(__name__)

SECRET_KEY = os.getenv("JWT_SECRET_KEY", "")
if len(SECRET_KEY.encode("utf-8")) < 32:
    raise RuntimeError("JWT_SECRET_KEY debe configurarse con al menos 32 bytes aleatorios")
ALGORITHM = os.getenv("JWT_ALGORITHM", "HS256")
pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")
bearer_scheme = HTTPBearer(auto_error=False)


class LoginRequest(BaseModel):
    correo: EmailStr
    password: str


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    requiere_cambio_clave: bool


@router.post("/login", response_model=TokenResponse)
async def login(
    credentials: LoginRequest,
    background_tasks: BackgroundTasks,
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(Usuario)
        .options(selectinload(Usuario.rol))
        .where(Usuario.correo == credentials.correo.lower())
    )
    user = result.scalars().first()

    try:
        password_matches = bool(user and pwd_context.verify(credentials.password, user.hash_clave))
    except (UnknownHashError, ValueError):
        password_matches = False

    if not user or not user.activo or not password_matches:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Credenciales inválidas",
        )

    user.ultimo_acceso = datetime.now(timezone.utc)
    welcome_claim = await db.execute(
        update(Usuario)
        .where(
            Usuario.id_usuario == user.id_usuario,
            Usuario.welcome_email_sent.is_(False),
        )
        .values(welcome_email_sent=True)
        .returning(Usuario.id_usuario)
    )
    send_welcome_email = welcome_claim.scalar_one_or_none() is not None
    await db.commit()

    if send_welcome_email:
        background_tasks.add_task(
            deliver_welcome_email,
            user.id_usuario,
            user.nombre_usuario,
            user.correo,
        )

    expires_at = datetime.now(timezone.utc) + timedelta(minutes=60)
    access_token = jwt.encode(
        {
            "sub": str(user.id_usuario),
            "role": user.rol.nombre,
            "exp": expires_at,
        },
        SECRET_KEY,
        algorithm=ALGORITHM,
    )
    return {
        "access_token": access_token,
        "token_type": "bearer",
        "requiere_cambio_clave": user.debe_cambiar_clave,
    }


async def get_current_user(
    credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(bearer_scheme)],
    db: AsyncSession = Depends(get_db),
) -> Usuario:
    if credentials is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Token de autenticación requerido",
            headers={"WWW-Authenticate": "Bearer"},
        )

    try:
        payload = jwt.decode(credentials.credentials, SECRET_KEY, algorithms=[ALGORITHM])
        user_id = payload.get("sub")
    except JWTError as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Token inválido o expirado",
            headers={"WWW-Authenticate": "Bearer"},
        ) from exc

    try:
        parsed_user_id = UUID(user_id) if user_id else None
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Token sin usuario válido",
            headers={"WWW-Authenticate": "Bearer"},
        ) from exc

    if not parsed_user_id:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Token sin usuario asociado",
            headers={"WWW-Authenticate": "Bearer"},
        )

    result = await db.execute(
        select(Usuario)
        .options(selectinload(Usuario.rol))
        .where(Usuario.id_usuario == parsed_user_id)
    )
    user = result.scalars().first()
    if not user or not user.activo:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="La cuenta no existe o está desactivada",
            headers={"WWW-Authenticate": "Bearer"},
        )
    return user


@router.post("/change-password")
async def change_password(
    body: PasswordChangeRequest,
    request: Request,
    user: Annotated[Usuario, Depends(get_current_user)],
    db: AsyncSession = Depends(get_db),
):
    from .audit import record_audit

    user.hash_clave = pwd_context.hash(body.password)
    user.debe_cambiar_clave = False
    await record_audit(
        db, user, "user.password_changed",
        f"Usuario '{user.nombre_usuario}' actualizó su contraseña", request,
    )
    await db.commit()
    return {"password_changed": True}


def require_roles(*allowed_roles: str) -> Callable:
    async def role_dependency(
        current_user: Annotated[Usuario, Depends(get_current_user)],
    ) -> Usuario:
        if current_user.rol.nombre not in allowed_roles:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Tu rol no tiene permiso para realizar esta operación",
            )
        return current_user

    return role_dependency


@router.get("/me")
async def get_me(current_user: Annotated[Usuario, Depends(get_current_user)]):
    return {
        "id_usuario": str(current_user.id_usuario),
        "creado_por": str(current_user.creado_por) if current_user.creado_por else None,
        "nombre_usuario": current_user.nombre_usuario,
        "correo": current_user.correo,
        "id_rol": current_user.id_rol,
        "rol": current_user.rol.nombre,
        "activo": current_user.activo,
        "debe_cambiar_clave": current_user.debe_cambiar_clave,
    }
