import builtins
from collections.abc import Mapping, Sequence
from dataclasses import dataclass
from datetime import datetime
from typing import Any, cast

from sqlalchemy import ColumnElement, Select, func, inspect, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm.interfaces import ORMOption

from app.db.base import Base, SoftDeleteMixin
from app.repositories.exceptions import (
    EntityNotFoundError,
    SoftDeleteNotSupportedError,
)


@dataclass(frozen=True, slots=True)
class PageResult[ItemT]:
    """Paginated query result container with derived page metadata."""

    items: builtins.list[ItemT]
    total: int
    page: int
    page_size: int

    @property
    def total_pages(self) -> int:
        """Return total number of pages for the current page_size."""
        if self.total == 0:
            return 0
        return (self.total + self.page_size - 1) // self.page_size

    @property
    def has_next(self) -> bool:
        """Return True if a subsequent page exists."""
        return self.page < self.total_pages

    @property
    def has_prev(self) -> bool:
        """Return True if a preceding page exists."""
        return self.page > 1 and self.total > 0


class BaseRepository[ModelT: Base]:
    """Generic async SQLAlchemy repository without implicit transaction commits.

    Services own transaction boundaries (`commit()` / `rollback()`). Repository
    write methods only stage and `flush()` changes against the injected session.
    """

    model: type[ModelT]

    def __init__(
        self,
        session: AsyncSession,
        model: type[ModelT] | None = None,
    ) -> None:
        self.session = session
        resolved_model = model if model is not None else getattr(type(self), "model", None)
        if (
            resolved_model is None
            or not isinstance(resolved_model, type)
            or not issubclass(resolved_model, Base)
        ):
            raise TypeError(
                f"{type(self).__name__} requires a SQLAlchemy Base subclass via 'model' "
                "attribute or constructor argument"
            )
        self.model = cast(type[ModelT], resolved_model)

    @property
    def supports_soft_delete(self) -> bool:
        """Return True when the bound ORM model inherits SoftDeleteMixin."""
        return issubclass(self.model, SoftDeleteMixin)

    def _require_soft_delete(self) -> None:
        if not self.supports_soft_delete:
            raise SoftDeleteNotSupportedError(self.model.__name__)

    def _validate_field(self, field_name: str) -> Any:
        mapper = inspect(self.model).mapper
        if field_name not in mapper.all_orm_descriptors:
            raise ValueError(f"Unknown field '{field_name}' for model {self.model.__name__}")
        return getattr(self.model, field_name)

    def _pk_criteria(self, entity_id: Any) -> builtins.list[ColumnElement[bool]]:
        """Build equality predicates for either scalar or composite primary keys."""
        mapper = inspect(self.model).mapper
        pk_cols = mapper.primary_key
        if not pk_cols:
            raise ValueError(f"Model {self.model.__name__} defines no primary key")

        if len(pk_cols) == 1:
            value = (
                entity_id[0] if isinstance(entity_id, tuple) and len(entity_id) == 1 else entity_id
            )
            return [pk_cols[0] == value]

        if isinstance(entity_id, Mapping):
            criteria: builtins.list[ColumnElement[bool]] = []
            for col in pk_cols:
                attr_key = mapper.get_property_by_column(col).key
                if attr_key in entity_id:
                    val = entity_id[attr_key]
                elif col.name in entity_id:
                    val = entity_id[col.name]
                else:
                    raise ValueError(
                        f"Missing composite primary key field '{attr_key}' "
                        f"for {self.model.__name__}"
                    )
                criteria.append(col == val)
            return criteria

        if isinstance(entity_id, Sequence) and not isinstance(entity_id, (str, bytes)):
            if len(entity_id) != len(pk_cols):
                raise ValueError(
                    f"Expected {len(pk_cols)} primary key values for {self.model.__name__}, "
                    f"got {len(entity_id)}"
                )
            return [col == val for col, val in zip(pk_cols, entity_id, strict=True)]

        raise ValueError(
            f"Composite primary key for {self.model.__name__} requires a tuple/sequence or mapping"
        )

    def _filter_predicates(
        self,
        *criteria: ColumnElement[bool],
        include_deleted: bool = False,
        **filters: Any,
    ) -> builtins.list[ColumnElement[bool]]:
        predicates: builtins.list[ColumnElement[bool]] = []
        if not include_deleted and self.supports_soft_delete:
            predicates.append(self.model.deleted_at.is_(None))  # type: ignore[attr-defined]
        predicates.extend(criteria)
        for field_name, value in filters.items():
            column = self._validate_field(field_name)
            predicates.append(column.is_(None) if value is None else column == value)
        return predicates

    def _build_select(
        self,
        *criteria: ColumnElement[bool],
        include_deleted: bool = False,
        for_update: bool = False,
        skip_locked: bool = False,
        options: Sequence[ORMOption] | None = None,
        **filters: Any,
    ) -> Select[ModelT]:
        if skip_locked and not for_update:
            raise ValueError("skip_locked=True requires for_update=True")

        stmt = select(self.model)
        predicates = self._filter_predicates(
            *criteria,
            include_deleted=include_deleted,
            **filters,
        )
        if predicates:
            stmt = stmt.where(*predicates)
        if options:
            stmt = stmt.options(*options)
        if for_update:
            stmt = stmt.with_for_update(skip_locked=skip_locked)
        return stmt

    async def get_by_id(
        self,
        entity_id: Any,
        *,
        include_deleted: bool = False,
        for_update: bool = False,
        skip_locked: bool = False,
        options: Sequence[ORMOption] | None = None,
    ) -> ModelT | None:
        """Fetch a single entity by scalar or composite primary key."""
        stmt = self._build_select(
            *self._pk_criteria(entity_id),
            include_deleted=include_deleted,
            for_update=for_update,
            skip_locked=skip_locked,
            options=options,
        )
        result = await self.session.execute(stmt)
        return result.scalars().one_or_none()

    async def get_or_raise(
        self,
        entity_id: Any,
        *,
        include_deleted: bool = False,
        for_update: bool = False,
        skip_locked: bool = False,
        options: Sequence[ORMOption] | None = None,
    ) -> ModelT:
        """Fetch an entity by primary key or raise EntityNotFoundError."""
        instance = await self.get_by_id(
            entity_id,
            include_deleted=include_deleted,
            for_update=for_update,
            skip_locked=skip_locked,
            options=options,
        )
        if instance is None:
            raise EntityNotFoundError(self.model.__name__, entity_id)
        return instance

    async def get_one_by(
        self,
        *criteria: ColumnElement[bool],
        include_deleted: bool = False,
        for_update: bool = False,
        skip_locked: bool = False,
        options: Sequence[ORMOption] | None = None,
        **filters: Any,
    ) -> ModelT | None:
        """Fetch at most one entity matching criteria/filters.

        Raises MultipleResultsFound if more than one record matches.
        """
        stmt = self._build_select(
            *criteria,
            include_deleted=include_deleted,
            for_update=for_update,
            skip_locked=skip_locked,
            options=options,
            **filters,
        )
        result = await self.session.execute(stmt)
        return result.scalars().one_or_none()

    def _normalize_order_by(
        self,
        order_by: ColumnElement[Any] | Sequence[ColumnElement[Any]] | None,
    ) -> tuple[ColumnElement[Any], ...]:
        if order_by is None:
            return ()
        if isinstance(order_by, ColumnElement):
            return (order_by,)
        return tuple(order_by)

    async def list(
        self,
        *criteria: ColumnElement[bool],
        offset: int = 0,
        limit: int | None = 100,
        order_by: ColumnElement[Any] | Sequence[ColumnElement[Any]] | None = None,
        include_deleted: bool = False,
        for_update: bool = False,
        skip_locked: bool = False,
        options: Sequence[ORMOption] | None = None,
        **filters: Any,
    ) -> builtins.list[ModelT]:
        """List entities matching criteria/filters with optional ordering and bounds."""
        if offset < 0:
            raise ValueError("offset must be greater than or equal to 0")
        if limit is not None and limit <= 0:
            raise ValueError("limit must be greater than 0")

        stmt = self._build_select(
            *criteria,
            include_deleted=include_deleted,
            for_update=for_update,
            skip_locked=skip_locked,
            options=options,
            **filters,
        )
        normalized_order = self._normalize_order_by(order_by)
        if normalized_order:
            stmt = stmt.order_by(*normalized_order)
        if offset:
            stmt = stmt.offset(offset)
        if limit is not None:
            stmt = stmt.limit(limit)

        result = await self.session.execute(stmt)
        return builtins.list(result.scalars().all())

    async def list_paginated(
        self,
        *criteria: ColumnElement[bool],
        page: int = 1,
        page_size: int = 20,
        order_by: ColumnElement[Any] | Sequence[ColumnElement[Any]] | None = None,
        include_deleted: bool = False,
        options: Sequence[ORMOption] | None = None,
        **filters: Any,
    ) -> PageResult[ModelT]:
        """Return a paginated slice and total count matching criteria/filters."""
        if page < 1:
            raise ValueError("page must be greater than or equal to 1")
        if page_size < 1:
            raise ValueError("page_size must be greater than or equal to 1")

        total = await self.count(
            *criteria,
            include_deleted=include_deleted,
            **filters,
        )
        offset = (page - 1) * page_size
        if total == 0 or offset >= total:
            return PageResult(items=[], total=total, page=page, page_size=page_size)

        items = await self.list(
            *criteria,
            offset=offset,
            limit=page_size,
            order_by=order_by,
            include_deleted=include_deleted,
            options=options,
            **filters,
        )
        return PageResult(items=items, total=total, page=page, page_size=page_size)

    async def count(
        self,
        *criteria: ColumnElement[bool],
        include_deleted: bool = False,
        **filters: Any,
    ) -> int:
        """Count entities matching criteria/filters."""
        predicates = self._filter_predicates(
            *criteria,
            include_deleted=include_deleted,
            **filters,
        )
        stmt = select(func.count()).select_from(self.model)
        if predicates:
            stmt = stmt.where(*predicates)
        result = await self.session.execute(stmt)
        return int(result.scalar_one())

    async def exists(
        self,
        *criteria: ColumnElement[bool],
        include_deleted: bool = False,
        **filters: Any,
    ) -> bool:
        """Return True if at least one matching entity exists."""
        inner = self._build_select(
            *criteria,
            include_deleted=include_deleted,
            **filters,
        ).limit(1)
        result = await self.session.execute(select(inner.exists()))
        return bool(result.scalar_one())

    async def _finalize_write(
        self,
        instance: ModelT,
        *,
        flush: bool,
        refresh: bool,
    ) -> ModelT:
        if flush:
            await self.session.flush()
        if refresh:
            await self.session.refresh(instance)
        return instance

    async def add(
        self,
        instance: ModelT,
        *,
        flush: bool = True,
        refresh: bool = False,
    ) -> ModelT:
        """Stage an existing model instance in the session."""
        self.session.add(instance)
        return await self._finalize_write(instance, flush=flush, refresh=refresh)

    async def add_many(
        self,
        instances: Sequence[ModelT],
        *,
        flush: bool = True,
    ) -> builtins.list[ModelT]:
        """Stage multiple model instances in the session."""
        items = builtins.list(instances)
        self.session.add_all(items)
        if flush and items:
            await self.session.flush()
        return items

    async def create(
        self,
        *,
        flush: bool = True,
        refresh: bool = False,
        **data: Any,
    ) -> ModelT:
        """Instantiate and stage a new entity with validated field names."""
        for field_name in data:
            self._validate_field(field_name)
        instance = self.model(**data)
        return await self.add(instance, flush=flush, refresh=refresh)

    async def update(
        self,
        instance: ModelT,
        *,
        flush: bool = True,
        refresh: bool = False,
        **data: Any,
    ) -> ModelT:
        """Update attributes on a tracked model instance and optionally flush."""
        for field_name, value in data.items():
            self._validate_field(field_name)
            setattr(instance, field_name, value)
        return await self._finalize_write(instance, flush=flush, refresh=refresh)

    async def update_by_id(
        self,
        entity_id: Any,
        *,
        include_deleted: bool = False,
        flush: bool = True,
        refresh: bool = False,
        **data: Any,
    ) -> ModelT | None:
        """Fetch an entity by primary key and apply updates if found."""
        instance = await self.get_by_id(entity_id, include_deleted=include_deleted)
        if instance is None:
            return None
        return await self.update(instance, flush=flush, refresh=refresh, **data)

    async def soft_delete(
        self,
        instance: ModelT,
        *,
        deleted_at: datetime | None = None,
        flush: bool = True,
    ) -> ModelT:
        """Soft-delete an instance by setting its deleted_at timestamp."""
        self._require_soft_delete()
        soft_deletable = cast(SoftDeleteMixin, instance)
        if not soft_deletable.is_deleted or deleted_at is not None:
            soft_deletable.soft_delete(at=deleted_at)
        return await self._finalize_write(instance, flush=flush, refresh=False)

    async def soft_delete_by_id(
        self,
        entity_id: Any,
        *,
        deleted_at: datetime | None = None,
        flush: bool = True,
    ) -> ModelT | None:
        """Soft-delete an active entity by primary key, returning None if not found."""
        self._require_soft_delete()
        instance = await self.get_by_id(entity_id, include_deleted=False)
        if instance is None:
            return None
        return await self.soft_delete(instance, deleted_at=deleted_at, flush=flush)

    async def restore(
        self,
        instance: ModelT,
        *,
        flush: bool = True,
    ) -> ModelT:
        """Clear deleted_at on a soft-deleted model instance."""
        self._require_soft_delete()
        cast(SoftDeleteMixin, instance).restore()
        return await self._finalize_write(instance, flush=flush, refresh=False)

    async def restore_by_id(
        self,
        entity_id: Any,
        *,
        flush: bool = True,
    ) -> ModelT | None:
        """Restore a soft-deleted entity by primary key, returning None if missing."""
        self._require_soft_delete()
        instance = await self.get_by_id(entity_id, include_deleted=True)
        if instance is None:
            return None
        return await self.restore(instance, flush=flush)

    async def hard_delete(
        self,
        instance: ModelT,
        *,
        flush: bool = True,
    ) -> None:
        """Permanently delete an entity from the database."""
        await self.session.delete(instance)
        if flush:
            await self.session.flush()

    async def hard_delete_by_id(
        self,
        entity_id: Any,
        *,
        include_deleted: bool = True,
        flush: bool = True,
    ) -> bool:
        """Permanently delete an entity by primary key, returning True if deleted."""
        instance = await self.get_by_id(entity_id, include_deleted=include_deleted)
        if instance is None:
            return False
        await self.hard_delete(instance, flush=flush)
        return True
