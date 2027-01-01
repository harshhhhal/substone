# Caption typography and motion

The library has 116 looks and 72 motion presets. A template sets the type, placement and motion together. Applying a motion by itself preserves the user's typography. Existing projects retain their saved styles. Reapply a template to get the revised lettering.

## Visual direction

| Reference | What to look for in Substone |
| --- | --- |
| Font pairing, around 0:34 and 1:18 | Print Edition uses Lora with a larger italic Playfair Display accent. The Byline pairs light, spaced Raleway capitals with Cormorant Garamond. Big Picture contrasts Roboto Condensed with Anton. |
| Text styles, around 0:16 | Morning Mirror puts a handwritten phrase over heavy pink capitals. Soft Serve uses a much smaller italic lead-in over a blue, rounded noun. Green Pencil puts one sloping serif word on a lime marker stroke. |
| Creator reels and VEED | A short phrase, one point of emphasis and room for a face. Tangerine keeps the orange outline treatment. Headroom puts a single pink label above the subject. |
| Jittr and the two Pinterest typography recordings | Chorus collapses repeated lines into a single caption. Snap Type closes the gaps between letters and settles. Boardwalk bends the baseline and Matinee builds raised cream and cobalt lettering. |
| React Bits and Text effects | In Frame follows the spoken word with corners and shallow blur. Last Call splits each tile at its hinge. Interference uses a repeatable scan-band displacement. |
| Premiere Gal and Unique fonts | Wide Release uses fine rules and widely spaced tall letters. Night Scan uses a pixel grid. Front Page pairs a short newspaper headline with a smaller serif lead-in. |

## Font choices

These are visual matches where the recording did not identify an available, redistributable face. The additions are bundled through Fontsource under the SIL Open Font License. The editor and export worker load the same local files through `src/fonts.ts`.

| Reference lettering | Free match |
| --- | --- |
| ID Grotesk, Glacial Indifference and Helvetica Now | Inter or DM Sans |
| Proxima Nova | Montserrat Bold |
| Tall Sailors lettering | Bebas Neue or Barlow Condensed |
| Times and Bodoni FLF | Libre Baskerville and Bodoni Moda respectively |
| Lemon Tuesday | Caveat or Kalam |
| Ornate calligraphy in the script pairings | Great Vibes |
| Unidentified rounded retro and pixel lettering | Lilita One and Press Start 2P |

For Hindi and Marathi, the renderer uses Khand for condensed lettering, Tiro Devanagari Marathi for serif, Kalam for handwriting and Baloo 2 for rounded faces. It keeps joined words intact, leaves tracking to the font and allows extra height for marks.

## Applying the five design skills

- [Hyperframes](https://github.com/heygen-com/hyperframes) informed word timing and grouping. Editorial captions read the current word's timestamps, including after pauses.
- [Typography Skills](https://github.com/jpoindexter/typography-skills) informed the contrast between supporting and display faces, independent keyword tracking and script-aware spacing.
- [Remotion](https://www.remotion.dev/docs/agents/skills) informed frame-based interpolation. Motion is a function of media time, including when seeking backwards.
- [Motion Design](https://github.com/lottiefiles/motion-design-skill) informed how entrances accelerate, overshoot and settle before the next word.
- [Taste Skill](https://github.com/leonxlnx/taste-skill) informed the side-by-side review at small sizes. The revised samples separate the circled word from adjacent lines and keep the script lead-in in mixed case.

## Checks for future edits

Compare the first visible frame, landing and final hold. Try a long pause followed by a short word. Check portrait and landscape frames with the same phrase in multiple styles, then repeat with **मेरी हिंदी कहानी** and **माझी मराठी गोष्ट**. Compare the preview with offline output from `render-frames.mjs`. Keep the IDs and motion assignments of existing templates stable.
