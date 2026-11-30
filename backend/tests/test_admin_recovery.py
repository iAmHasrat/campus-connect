from sqlalchemy import select
import pytest

from app.cli import create_admin_account, reset_admin_password
from app.models.moderation_log import ModerationLog
from app.models.user import User
from app.core.security import hash_password, verify_password


def test_reset_admin_password_replaces_credentials_and_revokes_old_token(client, db_session, monkeypatch):
    monkeypatch.setattr("app.cli.SessionLocal", lambda: db_session)
    email = "reset_admin@thapar.edu"
    original_password = "OriginalPass123!"
    new_password = "ReplacementPass123!"
    admin = create_admin_account("Test Administrator", "reset_admin", email, original_password)
    admin_id = admin.id

    def login(password):
        return client.post("/api/v1/auth/login", json={"email": email, "password": password})

    original = login(original_password)
    assert original.status_code == 200
    original_headers = {"Authorization": f"Bearer {original.json()['access_token']}"}
    assert client.get("/api/v1/admin/stats", headers=original_headers).status_code == 200

    reset_admin_password(email.upper(), new_password, new_password)
    assert login(original_password).status_code == 401
    assert client.get("/api/v1/admin/stats", headers=original_headers).status_code == 401
    current = login(new_password)
    assert current.status_code == 200
    current_headers = {"Authorization": f"Bearer {current.json()['access_token']}"}
    assert client.get("/api/v1/admin/stats", headers=current_headers).status_code == 200

    log = db_session.scalar(select(ModerationLog).where(
        ModerationLog.action == "cli_reset_admin_password",
        ModerationLog.target_id == admin_id,
    ))
    assert log is not None
    assert log.admin_id == admin_id


def test_reset_admin_password_rejects_student_without_changing_credentials(db_session, monkeypatch):
    monkeypatch.setattr("app.cli.SessionLocal", lambda: db_session)
    student = User(
        full_name="Student Account",
        username="reset_student",
        email="reset_student@thapar.edu",
        password_hash=hash_password("OriginalPass123!"),
        role="student",
    )
    db_session.add(student)
    db_session.commit()

    student_id = student.id
    email = student.email
    with pytest.raises(ValueError, match="No administrator account"):
        reset_admin_password(email, "ReplacementPass123!", "ReplacementPass123!")

    student = db_session.get(User, student_id)
    assert student.role == "student"
    assert verify_password("OriginalPass123!", student.password_hash)
