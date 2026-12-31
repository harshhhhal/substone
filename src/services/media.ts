import type { MediaInfo } from '../types';
import { probeMedia } from '../lib/media';
import { backend } from './api';
import { beginTask } from '../store/activity';
import { uid } from '../lib/util';

/**
 * Read a chosen file. If this browser can't play it (AVI, some MKV and MOV files) and a backend is
 * connected, work with a converted MP4 copy instead. The original file is not changed.
 */
export async function loadMedia(file: File): Promise<{ info: MediaInfo; blob: Blob }> {
  const task = beginTask({ id: uid('import'), name: file.name, kind: 'import', stage: 'Reading media' });
  try {
    const result = await readMedia(file, task.progress);
    task.done();
    return result;
  } catch (error) {
    task.fail(error);
    throw error;
  }
}

async function readMedia(file: File, progress: ReturnType<typeof beginTask>['progress']) {
  let info: MediaInfo | null = null;
  let problem: unknown;
  try {
    info = await probeMedia(file);
  } catch (e) {
    problem = e;
  }
  const noPicture = !!info && !info.width && /\.(mov|mkv|avi)$/i.test(file.name);
  if ((!info || noPicture) && backend.makePreview) {
    try {
      progress({ stage: 'Preparing preview', percent: 0 });
      const copy = await backend.makePreview(file, progress);
      const preview = new File([copy], file.name.replace(/\.[^.]+$/, '') + '.mp4', { type: 'video/mp4' });
      return { info: await probeMedia(preview), blob: preview };
    } catch (e) {
      if (!info) throw e;
    }
  }
  if (!info) throw problem;
  return { info, blob: file };
}
