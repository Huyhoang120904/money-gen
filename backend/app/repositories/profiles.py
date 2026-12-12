from sqlalchemy import ColumnElement, update

from app.models import ProcessingProfile
from app.repositories.base import BaseRepository


class ProfileRepository(BaseRepository[ProcessingProfile]):
    """Data access repository for project processing profiles."""

    model = ProcessingProfile

    async def list_for_project(
        self,
        project_id: int,
        *,
        archived: bool | None = False,
    ) -> list[ProcessingProfile]:
        """List processing profiles belonging to a project."""
        criteria: list[ColumnElement[bool]] = []
        if archived is True:
            criteria.append(ProcessingProfile.archived_at.is_not(None))
        elif archived is False:
            criteria.append(ProcessingProfile.archived_at.is_(None))

        return await self.list(
            *criteria,
            limit=None,
            order_by=(
                ProcessingProfile.is_default.desc(),
                ProcessingProfile.updated_at.desc(),
                ProcessingProfile.id.desc(),
            ),
            project_id=project_id,
        )

    async def get_in_project(
        self,
        project_id: int,
        profile_id: int,
        *,
        for_update: bool = False,
    ) -> ProcessingProfile | None:
        """Fetch a processing profile scoped strictly to project_id."""
        return await self.get_one_by(
            for_update=for_update,
            id=profile_id,
            project_id=project_id,
        )

    async def get_default_for_project(
        self,
        project_id: int,
        *,
        for_update: bool = False,
    ) -> ProcessingProfile | None:
        """Fetch the active default processing profile for a project if configured."""
        return await self.get_one_by(
            ProcessingProfile.archived_at.is_(None),
            ProcessingProfile.is_default.is_(True),
            for_update=for_update,
            project_id=project_id,
        )

    async def clear_default_for_project(
        self,
        project_id: int,
        *,
        exclude_profile_id: int | None = None,
    ) -> None:
        """Unset is_default on all other profiles of a project inside current transaction."""
        stmt = (
            update(ProcessingProfile)
            .where(
                ProcessingProfile.project_id == project_id,
                ProcessingProfile.is_default.is_(True),
            )
            .values(is_default=False)
        )
        if exclude_profile_id is not None:
            stmt = stmt.where(ProcessingProfile.id != exclude_profile_id)
        await self.session.execute(stmt)
        await self.session.flush()
