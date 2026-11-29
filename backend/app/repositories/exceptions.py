class RepositoryError(Exception):
    """Base exception for data-access repository errors."""


class EntityNotFoundError(RepositoryError):
    """Raised when a required record does not exist or is soft-deleted."""

    def __init__(self, model_name: str, identifier: object) -> None:
        self.model_name = model_name
        self.identifier = identifier
        super().__init__(f"{model_name} with identifier {identifier!r} was not found")


class SoftDeleteNotSupportedError(RepositoryError):
    """Raised when a soft-delete operation targets a model without SoftDeleteMixin."""

    def __init__(self, model_name: str) -> None:
        self.model_name = model_name
        super().__init__(f"{model_name} does not support soft delete")
