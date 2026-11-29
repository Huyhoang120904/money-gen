from datetime import UTC, datetime

from sqlalchemy import (
    JSON,
    BigInteger,
    DateTime,
    Identity,
    Integer,
    MetaData,
    func,
    inspect,
)
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column

DB_SCHEMA = "dubbing"

# Multi-column ("column_0_N_name") tokens prevent index/constraint collisions
# across tables in the dubbing schema and composite foreign keys.
NAMING_CONVENTION: dict[str, str] = {
    "ix": "ix_%(table_name)s_%(column_0_N_name)s",
    "uq": "uq_%(table_name)s_%(column_0_N_name)s",
    "ck": "ck_%(table_name)s_%(constraint_name)s",
    "fk": "fk_%(table_name)s_%(column_0_N_name)s_%(referred_table_name)s",
    "pk": "pk_%(table_name)s",
}

BIGINT_PK = BigInteger().with_variant(Integer(), "sqlite")
JSONB_COMPAT = JSONB().with_variant(JSON(), "sqlite")


def utc_now() -> datetime:
    """Return the current timezone-aware UTC datetime."""
    return datetime.now(UTC)


class Base(DeclarativeBase):
    """Shared declarative base scoped to the dubbing schema with deterministic naming."""

    metadata = MetaData(schema=DB_SCHEMA, naming_convention=NAMING_CONVENTION)
    # Populate server_default / onupdate values via RETURNING on flush so async
    # sessions with expire_on_commit=False do not trigger MissingGreenlet later.
    __mapper_args__ = {"eager_defaults": True}  # noqa: RUF012

    def __repr__(self) -> str:
        """Render model class and primary key(s) without triggering lazy loads."""
        state = inspect(self)
        mapper = state.mapper
        pk_parts: list[str] = []
        for idx, col in enumerate(mapper.primary_key):
            attr_key = mapper.get_property_by_column(col).key
            if attr_key in state.dict:
                value = state.dict[attr_key]
            elif state.identity is not None and idx < len(state.identity):
                value = state.identity[idx]
            else:
                value = None
            pk_parts.append(f"{attr_key}={value!r}")
        return f"{type(self).__name__}({', '.join(pk_parts)})"


class IdentityPKMixin:
    """Surrogate BIGINT GENERATED ALWAYS AS IDENTITY primary key mixin."""

    id: Mapped[int] = mapped_column(
        BIGINT_PK,
        Identity(always=True),
        primary_key=True,
        sort_order=-100,
    )


class TimestampMixin:
    """Reusable UTC timestamp columns managed by the database."""

    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        nullable=False,
        sort_order=100,
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        onupdate=func.now(),
        nullable=False,
        sort_order=101,
    )


class SoftDeleteMixin:
    """Reusable UTC soft-delete marker and lifecycle helpers."""

    deleted_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True),
        nullable=True,
        default=None,
        index=True,
        sort_order=102,
    )

    @property
    def is_deleted(self) -> bool:
        """Return True when the record has been soft-deleted."""
        return self.deleted_at is not None

    def soft_delete(self, *, at: datetime | None = None) -> None:
        """Mark the record as soft-deleted using the given or current UTC timestamp."""
        self.deleted_at = at if at is not None else utc_now()

    def restore(self) -> None:
        """Clear the soft-delete marker so the record is active again."""
        self.deleted_at = None


class TimestampedModel(Base, IdentityPKMixin, TimestampMixin):
    """Abstract ORM base with BIGINT identity PK and UTC timestamps."""

    __abstract__ = True


class BaseModel(Base, IdentityPKMixin, TimestampMixin, SoftDeleteMixin):
    """Standard abstract ORM base with identity PK, timestamps, and soft delete."""

    __abstract__ = True
