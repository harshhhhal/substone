'''Interactive Hugging Face authorization. Credentials stay with the Hub client.'''
import tkinter as tk
from tkinter import ttk
import webbrowser
from threading import Thread

from huggingface_hub import get_token
from huggingface_hub._login import _save_oauth_token
from huggingface_hub.utils._oauth_device import request_device_code, poll_device_token


def main():
    root = tk.Tk()
    root.title("Substone • Indic-Transcribe access")
    panel = ttk.Frame(root, padding=24)
    panel.pack()
    message = tk.StringVar(value="Opening Hugging Face…")
    ttk.Label(panel, textvariable=message, wraplength=440).pack(pady=12)
    for model in ("core", "flex"):
        url = "https://huggingface.co/bodhan-ai/indic-transcribe-" + model
        ttk.Button(panel, text=f"Review terms and request {model.title()} access",
                   command=lambda link=url: webbrowser.open(link)).pack(fill="x", pady=4)

    def authorize():
        try:
            if not get_token():
                info = request_device_code()
                message.set("Authorize the Hugging Face CLI in your browser. Confirm the code " + info["user_code"]
                            + ". Then use both buttons below to request access.")
                webbrowser.open(info["verification_uri_complete"])
                _save_oauth_token(poll_device_token(info))
            message.set("Signed in. Review both model pages below. Close this window after requesting access.")
        except Exception:
            message.set("Sign-in did not complete. Reopen this helper to retry.")
    root.after(100, lambda: Thread(target=authorize, daemon=True).start())
    root.mainloop()


if __name__ == "__main__":
    main()
