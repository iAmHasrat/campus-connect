from sqlalchemy import select

from app.core.config import settings
from app.core.security import hash_password, verify_password
from app.models.email_otp import EmailVerificationOTP
from app.models.user import User


REGISTRATION = {
    "full_name": "New Student",
    "username": "new_student",
    "email": "New.Student@THAPAR.EDU",
    "password": "CampusTestPassword123!",
}


def test_production_registration_allows_immediate_sign_in(client, db_session, monkeypatch):
    monkeypatch.setattr(settings, "environment", "production")
    response = client.post("/api/v1/auth/register", json=REGISTRATION)
    assert response.status_code == 201
    assert response.json()["verification_required"] is False
    assert response.json()["email"] == "new.student@thapar.edu"

    user = db_session.get(User, response.json()["user_id"])
    assert user.role == "student"
    assert user.email_verified is False
    assert verify_password(REGISTRATION["password"], user.password_hash)
    assert db_session.scalar(select(EmailVerificationOTP).where(EmailVerificationOTP.user_id == user.id)) is None

    login = client.post("/api/v1/auth/login", json={
        "email": REGISTRATION["email"],
        "password": REGISTRATION["password"],
    })
    assert login.status_code == 200
    headers = {"Authorization": f"Bearer {login.json()['access_token']}"}
    assert client.get("/api/v1/users/me", headers=headers).status_code == 200


def test_production_registration_requires_exact_thapar_domain(client, monkeypatch):
    monkeypatch.setattr(settings, "environment", "production")
    for email in ("student@example.com", "student@sub.thapar.edu", "student@thapar.edu.example.com"):
        response = client.post("/api/v1/auth/register", json={**REGISTRATION, "email": email})
        assert response.status_code == 422


def test_existing_pending_account_keeps_credentials_and_can_sign_in(client, db_session):
    email = "pending@thapar.edu"
    password = "ExistingPassword123!"
    user = User(
        full_name="Pending Student",
        username="pending_student",
        email=email,
        password_hash=hash_password(password),
        email_verified=False,
    )
    db_session.add(user)
    db_session.commit()
    old_hash = user.password_hash

    response = client.post("/api/v1/auth/register", json={**REGISTRATION, "email": email})
    assert response.status_code == 409
    db_session.refresh(user)
    assert user.password_hash == old_hash

    assert client.post("/api/v1/auth/login", json={
        "email": email, "password": REGISTRATION["password"],
    }).status_code == 401
    assert client.post("/api/v1/auth/login", json={
        "email": email, "password": password,
    }).status_code == 200

    user.is_active = False
    db_session.commit()
    assert client.post("/api/v1/auth/login", json={
        "email": email, "password": password,
    }).status_code == 403
