from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.exceptions import ConflictError, NotFoundError
from app.db.uow import AsyncUnitOfWork
from app.models import MediaSpeaker
from app.repositories import MediaRepository, ProjectRepository, SpeakerRepository
from app.schemas.speakers import SpeakerCreate, SpeakerPatch, SpeakerRead
from app.services.projects import advance_timestamp


class SpeakerService:
    """Coordinates speaker label & voice preset management per media item."""

    def __init__(self, session: AsyncSession) -> None:
        self.session = session
        self.project_repo = ProjectRepository(session)
        self.media_repo = MediaRepository(session)
        self.repo = SpeakerRepository(session)

    @staticmethod
    def to_read(speaker: MediaSpeaker) -> SpeakerRead:
        return SpeakerRead(
            id=str(speaker.id),
            media_id=str(speaker.media_id),
            label=speaker.label,
            display_name=speaker.display_name,
            voice_id=speaker.voice_id,
            created_at=speaker.created_at,
            updated_at=speaker.updated_at,
        )

    async def _require_media(
        self,
        project_id: int,
        media_id: int,
        *,
        for_update: bool = False,
    ) -> None:
        project = await self.project_repo.get_by_id(project_id, for_update=for_update)
        if project is None:
            raise NotFoundError("Không tìm thấy project.", code="PROJECT_NOT_FOUND")
        if for_update and project.archived_at is not None:
            raise ConflictError(
                "Project đã lưu trữ. Hãy mở lại project trước khi chỉnh sửa người nói.",
                code="PROJECT_ARCHIVED",
            )
        media = await self.media_repo.get_in_project(project_id, media_id, for_update=for_update)
        if media is None:
            raise NotFoundError("Không tìm thấy media trong project.", code="MEDIA_NOT_FOUND")

    async def list_speakers(self, project_id: int, media_id: int) -> list[SpeakerRead]:
        await self._require_media(project_id, media_id)
        speakers = await self.repo.list_for_media(media_id)
        return [self.to_read(item) for item in speakers]

    async def create_speaker(
        self,
        project_id: int,
        media_id: int,
        payload: SpeakerCreate,
    ) -> SpeakerRead:
        try:
            async with AsyncUnitOfWork(self.session).begin():
                await self._require_media(project_id, media_id, for_update=True)
                speaker = await self.repo.create(
                    refresh=True,
                    media_id=media_id,
                    label=payload.label,
                    display_name=payload.display_name,
                    voice_id=payload.voice_id,
                )
        except IntegrityError as exc:
            raise ConflictError(
                f"Nhãn người nói '{payload.label}' đã tồn tại trên video này.",
                code="SPEAKER_LABEL_EXISTS",
            ) from exc
        return self.to_read(speaker)

    async def update_speaker(
        self,
        project_id: int,
        media_id: int,
        speaker_id: int,
        payload: SpeakerPatch,
    ) -> SpeakerRead:
        changes = payload.to_patch_dict()

        try:
            async with AsyncUnitOfWork(self.session).begin():
                await self._require_media(project_id, media_id, for_update=True)
                speaker = await self.repo.get_in_media(media_id, speaker_id, for_update=True)
                if speaker is None:
                    raise NotFoundError(
                        "Không tìm thấy người nói trên video này.",
                        code="SPEAKER_NOT_FOUND",
                    )

                mutated = False
                for field_name, value in changes.items():
                    if getattr(speaker, field_name) != value:
                        setattr(speaker, field_name, value)
                        mutated = True
                if mutated:
                    speaker.updated_at = advance_timestamp(speaker.updated_at)
                    await self.session.flush()
                return self.to_read(speaker)
        except IntegrityError as exc:
            raise ConflictError(
                "Nhãn người nói bị trùng trong video này.",
                code="SPEAKER_LABEL_EXISTS",
            ) from exc

    async def delete_speaker(self, project_id: int, media_id: int, speaker_id: int) -> None:
        async with AsyncUnitOfWork(self.session).begin():
            await self._require_media(project_id, media_id, for_update=True)
            speaker = await self.repo.get_in_media(media_id, speaker_id, for_update=True)
            if speaker is None:
                raise NotFoundError(
                    "Không tìm thấy người nói trên video này.",
                    code="SPEAKER_NOT_FOUND",
                )
            await self.repo.hard_delete(speaker)
