"""
Optional auth — all endpoints work without login.
If a token is provided, it's validated. If not, a default context is used.
"""
from fastapi import Depends, Header
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.models.user import User


class AnonymousUser:
    id = 0
    email = "anonymous@clearpulse"
    username = "anonymous"
    is_active = True
    is_admin = False


async def get_optional_user(
    authorization: str | None = Header(None),
    db: AsyncSession = Depends(get_db),
):
    """Returns authenticated user if token provided, otherwise anonymous."""
    if not authorization or not authorization.startswith("Bearer "):
        return AnonymousUser()

    from app.core.security import settings
    from jose import JWTError, jwt

    token = authorization.replace("Bearer ", "")
    try:
        payload = jwt.decode(token, settings.SECRET_KEY, algorithms=[settings.ALGORITHM])
        user_id = payload.get("sub")
        if user_id:
            result = await db.execute(select(User).where(User.id == int(user_id)))
            user = result.scalar_one_or_none()
            if user:
                return user
    except (JWTError, Exception):
        pass

    return AnonymousUser()
