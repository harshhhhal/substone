"""Hugging Face device authorization for this local Substone instance."""
from threading import Lock, Thread
from urllib.parse import urlsplit

from huggingface_hub import HfApi, get_token
from huggingface_hub._login import _save_oauth_token
from huggingface_hub.errors import DeviceCodeError, OAuthErrorCode
from huggingface_hub.utils._oauth_device import poll_device_token, request_device_code

from .transcription.models import CATALOG


def check_access(profile):
    try:
        if not get_token():
            return {"state": "signed_out"}
        HfApi().auth_check(CATALOG["indic-" + profile][0], token=True)
        return {"state": "ready"}
    except Exception as exc:
        status = getattr(getattr(exc, "response", None), "status_code", None)
        if status == 401:
            return {"state": "signed_out"}
        if status == 403:
            return {"state": "restricted"}
        return {"state": "unavailable"}


class DeviceLogin:
    """Share one pending login across local tabs. Only the Hub client handles tokens."""

    def __init__(self):
        self.lock = Lock()
        self.pending = None
        self.public = {"state": "idle"}

    def status(self):
        with self.lock:
            return self.public.copy()

    def cancel(self):
        with self.lock:
            self.pending = None
            self.public = {"state": "idle"}
            return self.public.copy()

    def start(self):
        with self.lock:
            if self.pending is None:
                try:
                    info = request_device_code()
                    url = info["verification_uri_complete"]
                    if urlsplit(url).scheme != "https" or urlsplit(url).netloc != "huggingface.co":
                        return {"state": "unavailable"}
                    self.public = {"state": "pending", "code": info["user_code"], "url": url}
                except Exception:
                    return {"state": "unavailable"}
                self.pending = info
                Thread(target=self._wait, args=(info,), daemon=True).start()
            return self.public.copy()

    def _wait(self, info):
        def active():
            with self.lock:
                if self.pending is not info:
                    raise InterruptedError

        state = "unavailable"
        try:
            response = poll_device_token(info, on_pending=active)
            with self.lock:
                if self.pending is not info:
                    return
                _save_oauth_token(response)
                state = "connected"
        except DeviceCodeError as exc:
            if exc.error_code == OAuthErrorCode.ACCESS_DENIED:
                state = "denied"
            elif exc.error_code == OAuthErrorCode.EXPIRED_TOKEN:
                state = "expired"
        except Exception:
            # Hub exceptions can contain authorization details. Never forward them.
            pass
        finally:
            with self.lock:
                if self.pending is info:
                    self.pending = None
                    self.public = {"state": state}
