import { useState } from 'react';
import { create } from 'zustand';
import { Button, Modal } from './ui';

interface Prompt {
  title: string;
  message: string;
  action: string;
  initial?: string;
  resolve: (value: string | null) => void;
}

const usePrompt = create<{ current?: Prompt }>(() => ({}));

function ask(title: string, message: string, action: string, initial?: string) {
  return new Promise<string | null>(resolve => {
    usePrompt.getState().current?.resolve(null);
    usePrompt.setState({ current: { title, message, action, initial, resolve } });
  });
}

export async function confirmAction(title: string, message: string, action: string) {
  return (await ask(title, message, action)) !== null;
}

export const nameStyle = (initial: string) => ask('Save style preset', 'Style name', 'Save', initial);

export function PromptHost() {
  const prompt = usePrompt(s => s.current);
  return prompt ? <PromptDialog prompt={prompt} /> : null;
}

function PromptDialog({ prompt }: { prompt: Prompt }) {
  const [value, setValue] = useState(prompt.initial ?? '');
  const naming = prompt.initial !== undefined;
  function finish(result: string | null) {
    usePrompt.setState({ current: undefined });
    prompt.resolve(result);
  }
  return <Modal title={prompt.title} onClose={() => finish(null)}>
    <form className="space-y-5" onSubmit={e => { e.preventDefault(); finish(value.trim()); }}>
      {naming ? <label className="block text-mute">{prompt.message}
        <input autoFocus className="mt-2 w-full text-ink" value={value} onFocus={e => e.target.select()}
          onChange={e => setValue(e.target.value)} />
      </label> : <p className="text-mute wrap-anywhere">{prompt.message}</p>}
      <div className="flex justify-end gap-2">
        <Button onClick={() => finish(null)}>Cancel</Button>
        <Button type="submit" disabled={naming && !value.trim()} variant={naming ? 'primary' : 'danger'}>{prompt.action}</Button>
      </div>
    </form>
  </Modal>;
}
