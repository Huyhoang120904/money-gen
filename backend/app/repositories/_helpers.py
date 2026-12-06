def escape_like(value: str) -> str:
    """Escape SQL LIKE wildcard characters using backslash."""
    return value.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")
