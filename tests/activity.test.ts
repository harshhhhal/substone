import { beforeEach, expect, it } from 'vitest';
import { active, beginTask, combineTasks, modelName, transferModel, taskProgress, useActivity } from '../src/store/activity';

beforeEach(() => { useActivity.setState({ tasks: [] }); });
const example = { name: 'Clip', id: 'a', kind: 'export', stage: 'Queued', queued: true } as const;

it('shows model transfer progress separately from the transcription percentage', () => {
  const transfer = taskProgress({ stage: 'Downloading the large-v3 model (first time only): 1612 of about 3090 MB', percent: 9 });
  expect(transfer).toEqual({ download: true, stage: 'large-v3 · 1612 / ~3090 MB', percent: 52 });
  expect(taskProgress({ stage: 'Transcribing', percent: 27 }).percent).toBe(27);
});

it('keeps a single entry when the backend reports the same job', () => {
  const job = beginTask(example);
  job.progress({ stage: 'Rendering', jobId: 'server1', percent: 43 });
  const remote = { ...example, id: 'server1', percent: 42, status: 'running' as const };
  const tasks = combineTasks(useActivity.getState().tasks, [remote, { ...remote, id: 'server2' }]);
  expect(tasks.map(t => t.id)).toEqual(['a', 'server2']);
  job.done('video.mp4');
  expect(combineTasks(useActivity.getState().tasks, [remote]).filter(active)).toHaveLength(0);
  expect(useActivity.getState().tasks[0].url).toBe('video.mp4');
});

it('never loses active work or reactivates a cancelled task on late progress', () => {
  const job = beginTask(example);
  for (let i = 0; i < 12; i++) beginTask({ ...example, id: String(i) }).done();
  expect(useActivity.getState().tasks.filter(active)).toHaveLength(1);
  job.fail(new DOMException('Cancelled', 'AbortError'));
  job.progress({ stage: 'Rendering', percent: 82 });
  expect(useActivity.getState().tasks[0].status).toBe('cancelled');
});

it('identifies queued model work and inline transfers without relabeling other jobs', () => {
  const queued = { ...example, kind: 'model', model: 'indic-flex', action: 'download', percent: 0, status: 'queued' } as const;
  expect(transferModel(queued)).toBe('indic-flex');
  expect(modelName(queued.model)).toBe('Indic-Transcribe Flex');
  const speech = { ...example, kind: 'transcription', status: 'running', percent: 9 } as const;
  expect(transferModel(speech)).toBeUndefined();
  expect(transferModel({ ...speech, stage: 'Downloading the large-v3 model: 102 of about 3090 MB' })).toBe('large-v3');
  expect(modelName('large-v3')).toBe('Whisper Large-v3');
});
