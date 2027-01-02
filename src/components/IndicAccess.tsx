import { useEffect, useRef, useState } from 'react';
import { ArrowUpRight, Copy } from 'lucide-react';
import { backend, type AccessAction, type AccessResult, type IndicProfile } from '../services/api';
import { Button, Modal } from './ui';
import { Spinner } from './Activity';

type Props = { profile: IndicProfile; label: string; confirmReady?: boolean; onContinue: () => void; onClose: () => void };

export function IndicAccess({ profile, label, confirmReady, onContinue, onClose }: Props) {
  const name = profile === 'core' ? 'Core' : 'Flex';
  const [result, setResult] = useState<AccessResult>({ state: 'idle' });
  const [copy, setCopy] = useState('Copy');
  const code = useRef<HTMLElement>(null);
  const [busy, setBusy] = useState(false);
  const revision = useRef(0);
  const loginStarted = useRef(false);
  const proceed = useRef(onContinue);
  proceed.current = onContinue;

  async function run(action: AccessAction, initial = false) {
    const id = ++revision.current;
    if (action !== 'status') setBusy(true);
    if (action === 'login') {
      loginStarted.current = true;
      setCopy('Copy');
    }
    try {
      const call = backend.indicAccess!;
      let next = await call(action);
      if (id !== revision.current) return;
      if (initial && next.state === 'signed_out') {
        const existing = await call('status');
        if (existing.state === 'pending') next = existing;
      } else if (next.state === 'connected' || next.state === 'idle') {
        next = await call(profile);
      }
      if (id !== revision.current) return;
      loginStarted.current = next.state === 'pending';
      if (initial && !confirmReady && next.state === 'ready') proceed.current();
      else setResult(next);
    } catch {
      if (id === revision.current) setResult({ state: 'unavailable' });
    } finally {
      if (id === revision.current) setBusy(false);
    }
  }

  useEffect(() => {
    void run(profile, true);
    return () => { revision.current++; };
  }, [profile]);

  useEffect(() => {
    if (busy) return;
    if (result.state === 'pending') {
      const timer = window.setTimeout(() => void run('status'), 2000);
      return () => clearTimeout(timer);
    }
    if (result.state === 'restricted') {
      const refresh = () => { if (!document.hidden) void run(profile); };
      document.addEventListener('visibilitychange', refresh);
      return () => document.removeEventListener('visibilitychange', refresh);
    }
  }, [result, profile, busy]);

  const close = () => {
    revision.current++;
    if (loginStarted.current) void backend.indicAccess?.('cancel').catch(() => undefined);
    onClose();
  };
  const state = result.state;
  return <Modal title={'Indic-Transcribe ' + name} onClose={close}>
    <div className="space-y-3 text-sm" aria-live="polite">
      {busy || state === 'idle' ? <p className="flex items-center gap-2"><Spinner />Checking Hugging Face…</p>
        : result.state === 'pending' ? <>
          <p>Enter this code on Hugging Face and approve the sign-in. Keep this window open.</p>
          <div className="flex items-center justify-between rounded-lg bg-ground p-2">
            <code ref={code} className="select-all px-2 text-lg tracking-widest">{result.code}</code>
            <Button onClick={async () => {
              try { await navigator.clipboard.writeText(result.code); setCopy('Copied'); }
              catch {
                if (code.current) window.getSelection()?.selectAllChildren(code.current);
                setCopy('Press Ctrl+C');
              }
            }}><Copy size={14} />{copy}</Button>
          </div>
          <a className="inline-flex items-center gap-1 text-pick underline" href={result.url} target="_blank" rel="noreferrer">
            Open Hugging Face <ArrowUpRight size={15} />
          </a>
          <p className="flex items-center gap-2 text-mute"><Spinner />Waiting for approval…</p>
          <Button variant="quiet" onClick={close}>Cancel sign-in</Button>
        </> : state === 'restricted' ? <>
          <p>Signed in. Hugging Face hasn’t granted {name} access yet. Review the terms and submit the request using the same account.</p>
          <a className="inline-flex items-center gap-1 text-pick underline" target="_blank" rel="noreferrer"
            href={'https://huggingface.co/bodhan-ai/indic-transcribe-' + profile}>
            Review {name} terms <ArrowUpRight size={15} />
          </a>
          <p className="text-mute">Access is checked when you return. If approval is pending, close this window and try later.</p>
          <div className="flex flex-wrap gap-2">
            <Button variant="primary" onClick={() => void run(profile)}>Check again</Button>
            <Button variant="quiet" onClick={() => void run('login')}>Switch account</Button>
          </div>
        </> : state === 'ready' ? <>
          <p>Access confirmed. {name} will download once, then work offline on this PC.</p>
          <Button variant="primary" onClick={onContinue}>{label}</Button>
        </> : state === 'disabled' ? <p>Downloads are disabled. Choose an installed model or enable SS_ALLOW_MODEL_DOWNLOAD.</p>
        : state === 'unavailable' ? <>
          <p>Could not reach Hugging Face. Check your connection. Installed models still work offline.</p>
          <Button onClick={() => void run(profile)}>Try again</Button>
        </> : <>
          {state === 'expired' && <p>That code expired. Sign in again to get a new code.</p>}
          {state === 'denied' && <p>Sign-in was declined. Try again or keep using Faster-Whisper.</p>}
          <p>Use your own free Hugging Face account. The Hugging Face client saves your sign-in on this PC.</p>
          <Button variant="primary" onClick={() => void run('login')}>Sign in with Hugging Face</Button>
        </>}
    </div>
  </Modal>;
}
