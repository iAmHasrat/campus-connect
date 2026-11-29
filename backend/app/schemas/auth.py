from typing import Optional
from app.core.config import settings
from pydantic import BaseModel, EmailStr, Field, field_validator, model_validator


class RegisterRequest(BaseModel):
    full_name: str = Field(..., min_length=2, max_length=100, description="User's full name")
    username: str = Field(
        ...,
        min_length=3,
        max_length=50,
        pattern=r"^[a-zA-Z0-9_.-]+$",
        description="Unique username containing letters, numbers, underscores, dots or hyphens",
    )
    email: EmailStr = Field(..., description="Valid institutional Thapar email address (@thapar.edu)")
    password: str = Field(..., min_length=8, max_length=128, description="Password with minimum 8 characters")

    @field_validator("email")
    @classmethod
    def normalize_and_validate_email(cls, email: str) -> str:
        email = email.lower()
        allowed = ["thapar.edu"]
        if settings.environment != "production" and settings.allowed_email_domains:
            allowed = [domain.lower() for domain in settings.allowed_email_domains]
        if email.rsplit("@", 1)[1] not in allowed:
            raise ValueError(f"Registration is restricted to institutional email addresses (@{', @'.join(allowed)})")
        return email

class RegisterResponse(BaseModel):
    message: str
    user_id: int
    email: str
    verification_required: bool = False


class LoginRequest(BaseModel):
    email: EmailStr = Field(..., description="Registered email address")
    password: str = Field(..., min_length=1, description="Account password")

    @field_validator("email", mode="before")
    @classmethod
    def normalize_email(cls, v: str) -> str:
        if isinstance(v, str):
            return v.strip().lower()
        return v


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"


class AuthMeResponse(BaseModel):
    id: int
    full_name: str
    username: str
    email: EmailStr
    role: str


class ChangePasswordRequest(BaseModel):
    current_password: str = Field(..., min_length=1, description="Current account password")
    new_password: str = Field(..., min_length=8, max_length=128, description="New password with minimum 8 characters")
    confirm_password: Optional[str] = Field(None, min_length=8, max_length=128, description="Confirm new password")

    @model_validator(mode="after")
    def validate_password_confirmation(self):
        if self.confirm_password is not None and self.new_password != self.confirm_password:
            raise ValueError("New password and confirm password do not match")
        return self


class ChangePasswordResponse(BaseModel):
    message: str
    access_token: str
    token_type: str = "bearer"
