import { memo, useEffect, useRef, useState } from 'react';
import { Pause, Play } from 'lucide-react';

const words = ['Every', 'word', 'matters.'];
const bars = Array.from({ length: 108 }, (_, i) => {
  const peak = Math.sin(Math.PI * (i % 36) / 36) ** 2;
  return 5 + peak * (32 + 56 * Math.abs(Math.sin(i * 6.77) * Math.cos(i * 1.19)));
});

export const StudioPreview = memo(function StudioPreview() {
  const [playing, setPlaying] = useState(() => !matchMedia('(prefers-reduced-motion: reduce)').matches);
  const [position, setPosition] = useState(0.48);
  const cursor = useRef(position);
  useEffect(() => {
    if (!playing) return;
    const timer = window.setInterval(() => {
      cursor.current = (cursor.current + 1 / 120) % 1;
      setPosition(cursor.current);
    }, 40);
    return () => clearInterval(timer);
  }, [playing]);
  return (
    <div className="studio-preview">
      <div className="preview-words" aria-label="Every word matters.">
        {words.map((word, i) => <span key={word} className={Math.floor(position * 3) === i ? 'speaking' : ''}>{word}</span>)}
      </div>
      <div className="preview-track">
        <button type="button" aria-label={playing ? 'Pause caption preview' : 'Play caption preview'}
          onClick={() => setPlaying(!playing)}>{playing ? <Pause size={14} fill="currentColor" /> : <Play size={14} fill="currentColor" />}</button>
        <div className="preview-wave">
          {bars.map((height, i) => <i key={i} style={{ height: height + '%', background: i / bars.length <= position ? '#ffe477' : '#ab9ada' }} />)}
          <b style={{ left: position * 100 + '%' }} />
          <input type="range" min={0} max={119} value={Math.floor(position * 120)} aria-label="Caption preview position"
            onChange={e => { cursor.current = +e.target.value / 120; setPosition(cursor.current); }} />
        </div>
      </div>
    </div>
  );
});
