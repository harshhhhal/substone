"""Pydantic mirror of the frontend's src/types.ts. Field names match the JSON. Times are seconds."""
from typing import Any, Literal

from pydantic import BaseModel, ConfigDict, Field, model_validator


class Word(BaseModel):
    id: str
    text: str
    nativeText: str | None = None
    nativeParts: list[dict[str, Any]] | None = None
    romanJoin: dict[str, Any] | None = None
    generatedRoman: str | None = None
    customRoman: str | None = None
    devanagari: str | None = None
    romanOverride: dict[str, str] | None = None
    start: float
    end: float
    confidence: float | None = None
    highlight: bool | None = None
    animationId: str | None = None


class Caption(BaseModel):
    id: str
    start: float
    end: float
    words: list[Word]
    styleId: str = ""
    animationId: str = ""
    speaker: str | None = None
    edited: bool | None = None
    styleOverride: dict[str, Any] | None = None


class TranscriptionSettings(BaseModel):
    engine: Literal["auto", "whisper", "core", "flex"] = "whisper"
    mode: Literal["native", "mixed", "romanized"] = "native"
    model: Literal["auto", "tiny", "base", "small", "medium", "large"] = "auto"
    language: str = Field("Auto", max_length=40)
    device: Literal["auto", "cuda", "cpu"] = "auto"
    computeType: Literal["auto", "float16", "int8_float16", "int8"] = "auto"
    wordTimestamps: bool = True
    vadFilter: bool = True
    diarization: bool = False
    initialPrompt: str = Field("", max_length=2000)
    align: bool = False  # refine word timing with WhisperX, if installed


class GroupingSettings(BaseModel):
    mode: Literal["words", "sentence"] = "sentence"
    wordsPerCaption: int = Field(3, ge=1, le=100)
    maxChars: int = Field(32, ge=1, le=500)
    maxWords: int = Field(7, ge=1, le=100)
    minDuration: float = Field(0.6, ge=0, le=60)
    maxDuration: float = Field(6, gt=0, le=600)
    gap: float = Field(0.04, ge=0, le=10)


class TranscribeRequest(BaseModel):
    media_id: str = Field(max_length=64)
    project_id: str | None = Field(None, pattern=r"^[A-Za-z0-9_\-]{1,64}$")
    settings: TranscriptionSettings = TranscriptionSettings()
    grouping: GroupingSettings = GroupingSettings()


class ExportSettings(BaseModel):
    kind: Literal["video", "overlay"] = "video"
    format: Literal["MP4", "MOV", "WebM"] = "MP4"
    codec: Literal["H.264", "H.265", "VP9", "ProRes 4444"] = "H.264"
    resolution: Literal["Original", "720p", "1080p", "4K", "Custom"] = "Original"
    customWidth: int = Field(1920, ge=16, le=7680)
    customHeight: int = Field(1080, ge=16, le=7680)
    frameRate: Literal["Original", "24", "25", "30", "50", "60"] = "Original"
    quality: int = Field(20, ge=0, le=51)
    burnIn: bool = True

    @model_validator(mode="after")
    def _combination(self):
        allowed = {
            ("video", "MP4"): {"H.264", "H.265"}, ("video", "MOV"): {"H.264", "H.265"}, ("video", "WebM"): {"VP9"},
            ("overlay", "MOV"): {"ProRes 4444"}, ("overlay", "WebM"): {"VP9"},
        }
        if self.codec not in allowed.get((self.kind, self.format), set()):
            raise ValueError(f"{self.codec} in {self.format} is not a supported {self.kind} export")
        return self


class Project(BaseModel):
    """Stored as the frontend sends it. Only the fields the backend relies on are checked."""
    model_config = ConfigDict(extra="allow")

    id: str = Field(pattern=r"^[A-Za-z0-9_\-]{1,64}$")
    name: str = Field(max_length=500)
    createdAt: int = Field(ge=0)
    updatedAt: int = Field(ge=0)
    duration: float = Field(0, ge=0)
    captions: list[Caption] = []
    styles: list[dict[str, Any]] = []


class ExportRequest(BaseModel):
    media_id: str | None = Field(None, max_length=64)
    project: Project
    settings: ExportSettings
    animations: list[dict[str, Any]] = []
