"""Errors whose message is safe and useful to show to the person using the app."""


class AppError(Exception):
    status = 400


class MediaError(AppError):
    status = 415


class TooLarge(AppError):
    status = 413


class NotFound(AppError):
    status = 404


class JobError(AppError):
    """A background job failed for a reason we can explain."""


class Cancelled(Exception):
    """Raised inside a job when the person cancels it."""
