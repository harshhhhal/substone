import { createRoot } from 'react-dom/client';
import { flushSync } from 'react-dom';
import './fonts';
import './styles.css';
import { CaptionView } from './components/CaptionRenderer';
import { activeCaptions } from './lib/captions';
import { BUILT_IN_ANIMATIONS } from './lib/animation';
import { BUILT_IN_STYLES, styleOf } from './lib/styles';
import type { AnimationPreset, Project } from './types';

const root = createRoot(document.getElementById('root')!);
export function prepare({ project, animations }: { project: Project; animations: AnimationPreset[] }) {
  const presets = [...animations, ...BUILT_IN_ANIMATIONS];
  const styles = project.styles.length ? project.styles : BUILT_IN_STYLES;
  const k = Math.min(innerWidth, innerHeight) / 1080;
  return async (time: number) => {
    const visible = activeCaptions(project.captions, time);
    const draw = () => flushSync(() => root.render(visible.map(c =>
      <CaptionView key={c.id} caption={c} cueIndex={project.captions.indexOf(c)} style={styleOf(styles, c)} animations={presets}
        time={time} k={k} maxChars={project.grouping?.maxChars ?? 32} />
    )));
    draw();
    // Force layout so newly used font faces begin loading before capture.
    document.body.getBoundingClientRect();
    if (document.fonts.status === 'loading') {
      await document.fonts.ready;
      await new Promise(requestAnimationFrame);
      draw();
    }
    if (visible.length !== document.querySelectorAll('[data-caption]').length) {
      throw new Error('The caption style could not be rendered.');
    }
    return visible.length > 0;
  };
}
