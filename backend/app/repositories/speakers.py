from app.models import MediaSpeaker
from app.repositories.base import BaseRepository


class SpeakerRepository(BaseRepository[MediaSpeaker]):
    """Data access repository for media-scoped speaker definitions."""

    model = MediaSpeaker

    async def list_for_media(self, media_id: int) -> list[MediaSpeaker]:
        """List speakers ordered stably by label and ID."""
        return await self.list(
            limit=None,
            order_by=(MediaSpeaker.label.asc(), MediaSpeaker.id.asc()),
            media_id=media_id,
        )

    async def get_in_media(
        self,
        media_id: int,
        speaker_id: int,
        *,
        for_update: bool = False,
    ) -> MediaSpeaker | None:
        """Fetch a speaker scoped strictly to media_id."""
        return await self.get_one_by(
            for_update=for_update,
            id=speaker_id,
            media_id=media_id,
        )
