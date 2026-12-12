from sqlalchemy import CheckConstraint, ForeignKey, String, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import BIGINT_PK, TimestampedModel


class MediaSpeaker(TimestampedModel):
    """Speaker identity and Vietnamese preset voice assignment scoped to a media item."""

    __tablename__ = "media_speakers"
    __table_args__ = (
        UniqueConstraint("media_id", "label"),
        CheckConstraint("length(trim(label)) > 0", name="label_not_empty"),
    )

    media_id: Mapped[int] = mapped_column(
        BIGINT_PK,
        ForeignKey("media_items.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    label: Mapped[str] = mapped_column(String(100), nullable=False)
    display_name: Mapped[str | None] = mapped_column(String(200), nullable=True)
    voice_id: Mapped[str | None] = mapped_column(String(100), nullable=True)
