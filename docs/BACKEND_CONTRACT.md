# Interface between the frontend and the backend

Data shapes are in `src/types.ts`, mirrored in `backend/app/schemas/models.py`. Times are in seconds.
The client is `httpBackend` in `src/services/api.ts`. Errors are `{ "detail": "readable message" }`.

## Calls

| Call | Request | Response |
|---|---|---|
| `GET /api/health` | | `{ status, version, ffmpeg }` |
| `GET /api/system/gpu` | | `{ name: string \| null, device, compute_type, processing_mode, cuda_available, gpu, cpu_threads, ram_gb, recommended, last_run, issues, models, alignment, rendering, ffmpeg }` |
| `POST /api/media/import` | multipart field `file` | `{ id, name, size, duration, width, height, fps, hasAudio, hasVideo, videoCodec, audioCodec, sampleRate, channels, ... }` |
| `GET /api/media/{id}` | | same as import |
| `POST /api/media/{id}/proxy` | | `{ job_id }` (make an MP4 preview copy) |
| `GET /api/media/{id}/proxy` | | the MP4 file |
| `POST /api/transcribe` | `{ media_id, project_id, settings: TranscriptionSettings, grouping: GroupingSettings }` | `{ job_id }` |
| `POST /api/romanize` | `{ language, words }` up to 1,000 strings | Readings in source order. Spaces within a reading retain the original interval. |
| `POST /api/system/models/{name}/{action}` | JSON `{}`, catalogue name and `download` or `delete` | `{ job_id }` in the transcription queue. Poll the usual job route. |
| `POST /api/system/indic-access/{action}` | JSON `{}` from an allowed loopback origin. Use `core` or `flex` to check access, `login` to start device authorization, `status` to poll or `cancel` to stop. | `{ state }`. Only pending responses include the user-facing `code` and Hugging Face `url`. Device credentials and tokens stay with the backend. |
| `GET /api/jobs/{id}` | | `{ job_id, kind, status, cancelled, stage, progress, error, result? }` |
| `POST /api/jobs/{id}/cancel` | | the job |
| `POST /api/export` | `{ media_id, project, settings: ExportSettings, animations }` | `{ job_id }` |
| `GET /api/jobs` | | Active and queued jobs with id, projectId, name, kind, status, stage and percent. No transcripts or file paths. |
| `GET /api/export/{id}` | | `{ status, stage, progress, error, url? }` |
| `POST /api/export/{id}/cancel` | | the job |
| `GET /api/export/{id}/file` | | the rendered file |
| `GET /api/projects` | | `[{ id, name, duration, captionCount, createdAt, updatedAt, deletedAt }]` |
| `GET` / `PUT` / `DELETE /api/projects/{id}` | `Project` for PUT | the project / `{ saved }` / `{ deleted }` |
| `GET /api/projects/{id}/media` | | the project's media file |

`status` is `queued`, `running`, `completed` or `failed`. A cancelled job reads `failed` with
`cancelled: true`, so a client that only knows the two end states still stops polling.

A transcription `result`:

    { captions: Caption[],                      // styleId and animationId are empty
      transcription: { language, languageName, languageProbability, languageDetected, duration, text,
                       segments: [{ id, start, end, text, words: [{ text, start, end, confidence? }] }] },
      engine: { model, device, computeType, timestamps: "faster-whisper" | "whisperx" | "indic-attention", processingSeconds },
      warnings: string[] }

## Changes from the original proposal, and why

All are additions; the six original calls keep their request and response fields.

| Change | Reason |
|---|---|
| Cancel endpoints, called by the client on abort | Cancel only stopped polling; the server would have carried on. |
| `settings.model` also accepts `auto` (now the default) | A sensible model per computer. Existing projects keep their choice. |
| `settings.engine` | `whisper` (default), `auto`, `core`, or `flex` |
| `settings.mode` | `native`, `mixed`, or `romanized` for Flex. |
| `settings.wordTimestamps` | Accepted for older clients. Speech recognition always requires actual word timings. |
| `settings.align` (optional) | Turns on WhisperX for Faster-Whisper. |
| `LANGUAGES` extended in the frontend | The requested Indian languages were missing from the menu. |
| `name` is null unless the GPU can actually be used | A detected GPU without cuBLAS runs on the CPU. |
| Project and media endpoints | Persistence in SQLite; preview copies. |
| `Word.confidence` (optional) | Model word probability. |

## Behaviour to know

- The frontend uploads the file again for each transcribe or export; identical content is stored once.
- Speaker identification is not implemented: `diarization: true` adds a warning.
- Imported fonts stay in the browser and are not sent with export requests.
- There is no WebSocket or `/api/align`; the client polls, and alignment is a step of transcription.
- Requests with a foreign `Origin` or `Host` are refused with 403.
