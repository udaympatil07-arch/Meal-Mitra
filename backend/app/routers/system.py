import secrets
from datetime import datetime, timezone
from typing import Literal

from fastapi import APIRouter, Header, HTTPException
from pydantic import BaseModel, Field

from ..config import get_settings
from ..db import get_store, hash_password, verify_password

router = APIRouter()
settings = get_settings()

PORTAL_ROLES = {
    "kitchen": "Restaurant / Kitchen User",
    "ngo": "NGO / Community Partner",
    "event_coordinator": "Event Coordinator",
    "volunteer": "Volunteer / Driver",
    "admin": "Administrator",
}


class LoginRequest(BaseModel):
    email: str = Field(min_length=3, max_length=200)
    password: str = Field(min_length=1, max_length=200)
    role: str | None = None


class RegisterRequest(BaseModel):
    name: str = Field(min_length=2, max_length=120)
    email: str = Field(min_length=3, max_length=200)
    password: str = Field(min_length=6, max_length=200)
    role: Literal["kitchen", "ngo", "event_coordinator", "volunteer", "admin"]
    orgName: str = Field(min_length=2, max_length=160)
    defaultSiteId: str | None = "all"


def _public_user(user: dict) -> dict:
    return {
        "id": user.get("id"),
        "name": user.get("name"),
        "email": user.get("email"),
        "role": user.get("role"),
        "roleLabel": PORTAL_ROLES.get(user.get("role", ""), user.get("role", "")),
        "orgName": user.get("orgName", ""),
        "siteIds": user.get("siteIds", []),
        "defaultSiteId": user.get("defaultSiteId", "all"),
        "isDemoUser": bool(user.get("isDemoUser", False)),
    }


def _extract_token(authorization: str | None) -> str | None:
    if not authorization:
        return None
    parts = authorization.strip().split(" ", 1)
    if len(parts) == 2 and parts[0].lower() == "bearer":
        return parts[1].strip() or None
    return None


@router.get("/api/health")
def health():
    store = get_store()
    return {
        "status": "ok",
        "version": settings.version,
        "data_store": store.mode,
        "gemini_enabled": settings.gemini_enabled,
        "predictor_mode": settings.predictor_mode,
    }


@router.post("/api/auth/login")
def login(payload: LoginRequest):
    store = get_store()
    email = payload.email.strip().lower()
    users = store.list("users")
    user = next((u for u in users if (u.get("email") or "").strip().lower() == email), None)
    if user is None or not verify_password(payload.password, user.get("passwordHash", "")):
        raise HTTPException(status_code=401, detail="Invalid email or password.")

    if payload.role and user.get("role") != payload.role:
        expected_label = PORTAL_ROLES.get(user.get("role", ""), user.get("role", ""))
        selected_label = PORTAL_ROLES.get(payload.role, payload.role)
        raise HTTPException(
            status_code=403,
            detail=f"This account belongs to '{expected_label}', not the '{selected_label}' login portal. Please switch to the {expected_label} tab.",
        )

    token = secrets.token_urlsafe(32)
    store.add(
        "sessions",
        {
            "id": token,
            "userId": user["id"],
            "role": user["role"],
            "createdAt": datetime.now(timezone.utc).isoformat(),
        },
    )
    return {
        "token": token,
        "authMode": "session-token",
        "user": _public_user(user),
    }


@router.post("/api/auth/register")
def register(payload: RegisterRequest):
    store = get_store()
    email = payload.email.strip().lower()
    if "@" not in email:
        raise HTTPException(status_code=400, detail="Please enter a valid email address.")

    existing = next(
        (u for u in store.list("users") if (u.get("email") or "").strip().lower() == email),
        None,
    )
    if existing is not None:
        raise HTTPException(status_code=409, detail="An account with this email already exists. Please sign in instead.")

    sites_list = store.list("sites")
    site_ids = [s["id"] for s in sites_list]
    default_site = payload.defaultSiteId if payload.defaultSiteId in site_ids else "all"

    # When a Restaurant/Kitchen or Event Coordinator registers, create a site for their organisation if not yet present
    if payload.role in ("kitchen", "event_coordinator") and payload.orgName.strip():
        org_clean = payload.orgName.strip()
        existing_site = next(
            (s for s in sites_list if (s.get("name") or "").strip().lower() == org_clean.lower()),
            None,
        )
        if existing_site is None:
            new_site = store.add(
                "sites",
                {
                    "name": org_clean,
                    "area": "Registered Location",
                    "type": "Event Venue" if payload.role == "event_coordinator" else "Restaurant / Kitchen",
                    "dailyMealsAvg": 0,
                },
            )
            site_ids.append(new_site["id"])
            default_site = new_site["id"]
        else:
            default_site = existing_site["id"]
    user = store.add(
        "users",
        {
            "name": payload.name.strip(),
            "email": email,
            "passwordHash": hash_password(payload.password),
            "role": payload.role,
            "orgName": payload.orgName.strip(),
            "siteIds": site_ids,
            "defaultSiteId": default_site,
            "isDemoUser": False,
            "createdAt": datetime.now(timezone.utc).isoformat(),
        },
    )

    token = secrets.token_urlsafe(32)
    store.add(
        "sessions",
        {
            "id": token,
            "userId": user["id"],
            "role": user["role"],
            "createdAt": datetime.now(timezone.utc).isoformat(),
        },
    )
    return {
        "token": token,
        "authMode": "session-token",
        "user": _public_user(user),
    }


@router.post("/api/auth/logout")
def logout(authorization: str | None = Header(default=None)):
    token = _extract_token(authorization)
    if token:
        get_store().delete("sessions", token)
    return {"loggedOut": True}


@router.get("/api/auth/me")
def me(authorization: str | None = Header(default=None)):
    """Returns the authenticated user for a valid Bearer token, or demo fallback."""
    store = get_store()
    token = _extract_token(authorization)
    if token:
        session = store.get("sessions", token)
        if session:
            user = store.get("users", session.get("userId", ""))
            if user:
                return {
                    **_public_user(user),
                    "authMode": "session-token",
                }
        raise HTTPException(status_code=401, detail="Session expired or invalid. Please sign in again.")

    site_ids = [s["id"] for s in store.list("sites")]
    return {
        "id": "demo-admin",
        "name": "Demo Workspace Guest",
        "role": "kitchen",
        "siteIds": site_ids,
        "authMode": "demo-no-token",
        "note": "Sign in at #/login for role-specific portal access.",
    }


@router.get("/api/sites")
def sites():
    return {"items": get_store().list("sites")}
