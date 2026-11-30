"""
Campus Connect Administration CLI (FR-ADM, UC-1)

Provides secure command-line administration tasks without exposing credentials in the web UI.
Usage:
    python -m app.cli create-admin
    python -m app.cli create-admin --full-name "Campus Admin" --username admin01 --email admin@thapar.edu
"""
import argparse
from datetime import datetime
import getpass
import re
import sys
import warnings
from typing import Optional

from sqlalchemy import select

from app.core.security import hash_password
from app.db.database import SessionLocal
from app.models.moderation_log import ModerationLog
from app.models.user import User


def validate_username(username: str) -> None:
    username = username.strip()
    if len(username) < 3 or len(username) > 50:
        raise ValueError("Username must be between 3 and 50 characters.")
    if not re.match(r"^[a-zA-Z0-9_.-]+$", username):
        raise ValueError("Username can only contain letters, numbers, underscores, dots, and hyphens.")


def validate_email(email: str) -> str:
    email = email.strip().lower()
    if not re.match(r"^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$", email):
        raise ValueError("Invalid email format.")
    return email


def validate_password(password: str) -> None:
    if len(password) < 8:
        raise ValueError("Password must be at least 8 characters long.")
    if len(password) > 128:
        raise ValueError("Password must not exceed 128 characters.")


def create_admin_account(
    full_name: str,
    username: str,
    email: str,
    password: str,
    confirm_password: Optional[str] = None,
) -> User:
    full_name = full_name.strip()
    if len(full_name) < 2:
        raise ValueError("Full name must be at least 2 characters long.")

    validate_username(username)
    username = username.strip()

    email = validate_email(email)

    validate_password(password)
    if confirm_password is not None and password != confirm_password:
        raise ValueError("Passwords do not match.")

    db = SessionLocal()
    try:
        # Check for existing user by email or username
        existing_user = db.scalar(
            select(User).where((User.email == email) | (User.username == username))
        )

        if existing_user:
            if existing_user.role == "student":
                raise ValueError(
                    f"Account with username '{existing_user.username}' or email '{existing_user.email}' "
                    "already exists as a student account. CLI will not silently elevate existing student accounts."
                )
            else:
                raise ValueError(
                    f"Administrator account with username '{existing_user.username}' or email '{existing_user.email}' "
                    "already exists."
                )

        # Hash with Argon2id using existing security mechanism
        password_hash = hash_password(password)

        new_admin = User(
            full_name=full_name,
            username=username,
            email=email,
            password_hash=password_hash,
            role="admin",
            is_active=True,
            email_verified=True,
            token_version=1,
            created_at=datetime.utcnow(),
            updated_at=datetime.utcnow(),
        )
        db.add(new_admin)
        db.flush()

        # Audit log creation
        log = ModerationLog(
            admin_id=new_admin.id,
            action="cli_provision_admin",
            target_type="user",
            target_id=new_admin.id,
            notes=f"Initial administrator account '{username}' ({email}) provisioned via CLI.",
            created_at=datetime.utcnow(),
        )
        db.add(log)
        db.commit()
        db.refresh(new_admin)

        return new_admin

    finally:
        db.close()


def reset_admin_password(email: str, password: str, confirm_password: str) -> None:
    email = validate_email(email)
    validate_password(password)
    if password != confirm_password:
        raise ValueError("Passwords do not match.")

    with SessionLocal() as db:
        admin = db.scalar(select(User).where(User.email == email).with_for_update())
        if admin is None or admin.role not in ("admin", "administrator"):
            raise ValueError("No administrator account found for that email.")
        if not admin.is_active:
            raise ValueError("This administrator account is inactive.")

        admin.password_hash = hash_password(password)
        admin.token_version += 1
        db.add(
            ModerationLog(
                admin_id=admin.id,
                action="cli_reset_admin_password",
                target_type="user",
                target_id=admin.id,
                notes="Administrator password reset via CLI.",
            )
        )
        db.commit()


def handle_reset_admin_password(args: argparse.Namespace) -> int:
    try:
        with warnings.catch_warnings():
            warnings.simplefilter("error", getpass.GetPassWarning)
            password = getpass.getpass("New administrator password: ")
            confirm_password = getpass.getpass("Confirm new password: ")
        reset_admin_password(args.email, password, confirm_password)
    except (getpass.GetPassWarning, EOFError):
        print("[ERROR] Run this command in an interactive terminal.", file=sys.stderr)
        return 1
    except ValueError as exc:
        print(f"[ERROR] {exc}", file=sys.stderr)
        return 1

    print("[SUCCESS] Administrator password reset. Previous sessions were invalidated.")
    return 0


def handle_create_admin(args: argparse.Namespace) -> int:
    print("\n==========================================")
    print(" Campus Connect - Admin Provisioning CLI")
    print("==========================================\n")

    full_name = args.full_name
    username = args.username
    email = args.email
    password = args.password

    try:
        if not full_name:
            full_name = input("Enter Administrator Full Name: ").strip()

        if not username:
            username = input("Enter Administrator Username: ").strip()

        if not email:
            email = input("Enter Administrator Email: ").strip()

        if not password:
            password = getpass.getpass("Enter Password: ")
            confirm = getpass.getpass("Confirm Password: ")
        else:
            confirm = password

        admin = create_admin_account(
            full_name=full_name,
            username=username,
            email=email,
            password=password,
            confirm_password=confirm,
        )

        print(f"\n[SUCCESS] Administrator account provisioned successfully!")
        print(f"  ID:       {admin.id}")
        print(f"  Name:     {admin.full_name}")
        print(f"  Username: {admin.username}")
        print(f"  Email:    {admin.email}")
        print(f"  Role:     {admin.role}")
        print(f"  Active:   {admin.is_active}\n")
        return 0

    except (ValueError, Exception) as exc:
        print(f"\n[ERROR] Failed to provision administrator: {exc}\n", file=sys.stderr)
        return 1


def main() -> None:
    parser = argparse.ArgumentParser(
        prog="python -m app.cli",
        description="Campus Connect Administration CLI",
    )
    subparsers = parser.add_subparsers(dest="command", required=True)

    # create-admin subcommand
    create_parser = subparsers.add_parser(
        "create-admin",
        help="Securely provision a new administrator account",
    )
    create_parser.add_argument("--full-name", dest="full_name", help="Full name of the administrator")
    create_parser.add_argument("--username", dest="username", help="Unique username")
    create_parser.add_argument("--email", dest="email", help="Administrator email address")
    create_parser.add_argument("--password", dest="password", help="Account password (omit for secure prompt)")

    reset_parser = subparsers.add_parser(
        "reset-admin-password",
        help="Reset the password of an existing active administrator",
    )
    reset_parser.add_argument("--email", required=True, help="Administrator email address")

    args = parser.parse_args()

    if args.command == "create-admin":
        sys.exit(handle_create_admin(args))
    elif args.command == "reset-admin-password":
        sys.exit(handle_reset_admin_password(args))
    else:
        parser.print_help()
        sys.exit(1)


if __name__ == "__main__":
    main()
