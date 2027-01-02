# Caption typography and motion

The library has 110 built-in looks and 72 motion presets. A template sets the type, placement and motion together. Applying a motion by itself preserves the user's typography. Existing projects retain their saved styles. Reapply a template to get the revised lettering.

## Library consolidation

Comparing the same phrases across the catalogue revealed repeated designs with small differences in colour, size, alignment or timing. We consolidated 15 templates and three motions. The library keeps separate designs when they use different layouts or reading patterns, such as the centred tiers of Main Take and the inline trailer of Tight Stack.

Favorites follow the retained template. A saved project still renders its stored style, including any changes the user made. Custom presets are separate from the built-in counts.

| Retired templates | Retained template |
| --- | --- |
| Tangerine Sky | Tangerine |
| Big Picture | Headliner |
| Lemon Lines | Festival Yellow |
| Off Centre | Spark |
| Cherry Drop, Cover Line | Red Motion |
| Two Voice | The Byline |
| Signal | Interference |
| Blue Pencil | Annotate |
| Night Scan | Arcade |
| Point Card | Tangerine Plus |
| Staircase, Butter Hero | In My Words |
| Magenta Loud | Main Take |
| Gold Rush | Title Card |

| Retired motion | Retained motion |
| --- | --- |
| Lockup Pop | Rise and Pop |
| Lockup Settle | Spoken Rise |
| Mint Tracker | Highlight Box |

Existing captions and individual words retain their old motion settings. Templates that used those motions now specify their original timing, scale or colour on the style.

## Working with the templates

The Lockup panel in the inspector changes the lead, hero and trailer faces and colours independently. Hero width controls the share of the caption box used to fit the central word. A solid colour replaces a gradient on that tier. The first consecutive group of marked words forms the hero. Automatic emphasis picks a group if none is marked.

Lockups show up to five words at a time. The renderer groups long cues for display, preserving stored text, native readings, word IDs, edits and timestamps. Travel captions allow six words and the dialogue presets keep the whole cue. Scrubbing and export select the same words from the media clock. Solo captions hold one word through a pause. Quick Cuts uses cue order to alternate colours.

Template-specific timing is attached to the new style. Standalone presets and user motion overrides keep their settings. Speech-driven plates follow the bounds of words that have started. Numbered cards reserve the numeral column only when the cue starts with a list number.

## Visual direction

| Reference | What to look for in Substone |
| --- | --- |
| Font pairing, around 0:34 and 1:18 | Print Edition uses Lora with a larger italic Playfair Display accent. The Byline pairs spaced Raleway semibold capitals with gold Cormorant Garamond italics. |
| Text styles, around 0:16 | Morning Mirror puts a handwritten phrase over heavy pink capitals. Soft Serve uses a much smaller italic lead-in over a blue, rounded noun. Green Pencil puts one sloping serif word on a lime marker stroke. |
| Creator reels and VEED | A short phrase, one point of emphasis and room for a face. Tangerine uses orange capitals with a thin cream edge. Headroom puts a single pink label above the subject. |
| Jittr and the two Pinterest typography recordings | Chorus keeps four outline echoes around one solid word. Snap Type closes the gaps between letters and settles. Boardwalk bends the baseline and Matinee builds raised cream and cobalt lettering. |
| React Bits and Text effects | In Frame follows the spoken word with corners and shallow blur. Last Call splits each tile at its hinge. Interference uses a repeatable scan-band displacement. |
| Premiere Gal and Unique fonts | Wide Release uses gold corners and widely spaced tall letters. Arcade uses pixel lettering. Front Page pairs a short newspaper headline with a smaller serif lead-in. |

## Font choices

These are visual matches where the recording did not identify an available, redistributable face. The additions are bundled through Fontsource under the SIL Open Font License. The editor and export worker load the same local files through `src/fonts.ts`.

| Reference lettering | Free match |
| --- | --- |
| Helvetica Now, Helvetica Neue and SF Pro | Inter Tight |
| Glacial Indifference | Jost |
| Citadel and Sloop script | Pinyon Script |
| ID Grotesk | Inter or DM Sans |
| Condensed poster lettering | Anton or Barlow Condensed |
| High-contrast display serifs | Bodoni Moda or Instrument Serif |
| Proxima Nova | Montserrat Bold |
| Tall Sailors lettering | Bebas Neue or Barlow Condensed |
| Times and Bodoni FLF | Libre Baskerville and Bodoni Moda respectively |
| Lemon Tuesday | Caveat or Kalam |
| Ornate calligraphy in the script pairings | Great Vibes |
| Unidentified rounded retro and pixel lettering | Lilita One and Press Start 2P |

Inter Tight uses 700, 700 italic and 800. Jost uses 500 upright and italic. Pinyon Script uses 400. The library also loads Poppins 800 italic, Lora 600 and Libre Baskerville 700. Rush Hour uses browser-synthesised slant on Anton.

Hindi and Marathi use the following partners. Joined scripts keep whole words together, use natural tracking, remove tier overlap and allow at least 1.38 line spacing for marks.

| Latin faces | Devanagari partner |
| --- | --- |
| Anton, Bebas Neue, Barlow Condensed, Roboto Condensed | Khand |
| Instrument Serif, Playfair Display, Bodoni Moda, Cormorant Garamond, Abril Fatface, Lora, Libre Baskerville | Tiro Devanagari Marathi |
| Pinyon Script, Great Vibes, Caveat, Permanent Marker | Kalam |
| Lilita One, Quicksand, Nunito, Archivo Black | Baloo 2 |
| Other faces without Devanagari coverage, including Inter Tight and Jost | Noto Sans Devanagari |

## Applying the five design skills

- [Hyperframes](https://github.com/heygen-com/hyperframes) informed word timing and grouping. Editorial captions read the current word's timestamps, including after pauses.
- [Typography Skills](https://github.com/jpoindexter/typography-skills) informed the contrast between supporting and display faces, independent keyword tracking and script-aware spacing.
- [Remotion](https://www.remotion.dev/docs/agents/skills) informed frame-based interpolation. Motion is a function of media time, including when seeking backwards.
- [Motion Design](https://github.com/lottiefiles/motion-design-skill) informed how entrances accelerate, overshoot and settle before the next word.
- [Taste Skill](https://github.com/leonxlnx/taste-skill) informed the side-by-side review at small sizes. The revised samples separate the circled word from adjacent lines and keep the script lead-in in mixed case.

## Checks for future edits

Compare the first visible frame, landing and final hold. Try a long pause followed by a short word. Check portrait and landscape frames with the same phrase in multiple styles, then repeat with **मेरी हिंदी कहानी** and **माझी मराठी गोष्ट**. Compare the preview with offline output from `render-frames.mjs`. Keep the IDs and motion assignments of existing templates stable.

## Portrait review before consolidation

These measurements cover the original 125 renders, including the retired templates listed above.

All 116 names in the older brief matched the existing catalogue. The merge added nine more. The table compares the older figures with the merged build and the revised render. All 125 IDs match the merged build. The median peak type size rose from 85 px to 130 px. Median caption width changed from 47.4% to 67.2%.

- **Brief** and **Merged** show peak type size in pixels and cue width as a percentage of the frame. The merged baseline used a 540 × 960 viewport with sizes normalised to 1080 px wide.
- **Peak px** measures the largest effective CSS font size after fitting in a 1080 × 1920 composition. For a numbered card this is the numeral. It measures type size, so the ink height depends on the face.
- **Cue** measures the caption box, including padding, or the painted reveal plate. **Hero** measures the hero row alone where there are separate tiers. Shadows and decorations can extend beyond these bounds.
- Each build used its own preview phrase. A dagger (†) marks the 14 samples that changed. Width differences can reflect wording as well as styling. The hold frame is at 2.69 seconds in a three-second cue. Entrance frames were sampled on the spoken emphasis. Static subtitles and hard cuts may look identical at both times.
- The source was a portrait crop from tharun at 44.5 seconds. The recording includes a mouse pointer. The reference column names the recording and approximate time used for lettering, layout, artwork or motion. Some references show design collections. The closest visual relative in a collection guided the effect.
- The review also included **मेरी हिंदी कहानी**, **माझी मराठी गोष्ट**, **Believe** and **I saw everyone come together to make something truly incredible here last night**. The long cue was sampled at 1.45 seconds. The checks cover one speaker position. Positioning uses fixed safe areas without subject tracking or a foreground cut-out.

Fit takes priority when the available height, a descender or a wide word would cause a collision. All 21 sample lockups reached 150 px. In My Words and Gilt use narrower hero rows to protect the trailer and script flourishes. Tight Stack places its short trailer beside the hero. Headliner targets 86% as specified. Film Dialogue uses the requested 90% baseline. Other lower captions anchor at or above 65% with small extensions for rotated paper and decoration.

### Subtitles

| Template | Brief | Merged | Peak px | Cue | Hero | Reference | Change |
| --- | ---: | ---: | ---: | ---: | ---: | --- | --- |
| Talking Head | 74 / 46% | 74 / 47.8% | 104 | 56.3% | — | tharun 4.7s | Inter Tight and larger yellow Anton keywords replace the outline |
| Podcast Clip | 61 / 42% | 61 / 45.6% | 68 | 51.9% | — | ccbop 12s | Dark translucent pill with a mint word and soft backdrop blur |
| Screen Tutorial | 52 / 33% | 52 / 35.9% | 64 | 44.6% | — | veed, animations and styling 2.02s | Space Grotesk on a raised yellow label above the speaker |
| Day in My Life | 81 / 40% | 81 / 42.2% | 102 | 51.5% | — | ccbop 70s | Blush Quicksand with a larger Caveat accent |
| Follow Along | 75 / 58% | 75 / 60.7% | 96 | 75.4% | — | ccbop 12s | Tall uppercase Barlow with a cyan reading cue |
| Quick Tip | 56 / 42% | 56 / 45.6% | 64 | 57.2% | — | ccbop 12s | White pill and lavender chip behind the purple keyword |
| Field Interview | 54 / 34% | 54 / 38.7% | 62 | 45.7% | — | premiere gal 118.46s | Heavier Open Sans, navy panel and gold left margin |
| Print Edition | 64 / 41% | 64 / 45.6% | 89 | 60.9% | — | font pairing 69.15s | Lora with italic Playfair and rust hairlines |
| Video Essay | 79 / 43% | 79 / 44.8% | 99 | 55.4% | — | font pairing 78.37s | Raleway and larger peach Cormorant italics |
| News Desk | 57 / 44% | 57 / 46.7% | 68 | 53.7% | — | premiere gal 132.39s | Condensed white capitals on blue with one red margin |
| Reading Guide | 49 / 39% | 49 / 42.6% | 60 | 52% | — | ccbop 12s | Libre Baskerville with a yellow marker on the spoken word |
| Pull Quote | 55 / 39% | 55 / 43.1% | 66 | 63.6% | — | premiere gal 118.46s | Oversized gold opening quote on a charcoal panel |
| Film Dialogue | 49 / 36% | 49 / 38% | 58 | 44.6% | — | veed, animations and styling 26.2s | Undecorated Open Sans at the requested 90% baseline |
| Festival Yellow | 59 / 27% | 59 / 28.9% | 64 | 31.3% | — | munish 1.25s | Centred butter Jost with narrow spacing |
| Period Drama | 67 / 43% | 67 / 45.2% | 76 | 50.6% | — | font pairing 4.61s | Ivory Cormorant italics with a fine ornament underneath |
| Closed Captions | 49 / 36% | 49 / 39.6% | 56 | 44.6% | — | ccbop 52s | Plain white monospace on opaque black |
| Above Credits | 47 / 47% | 47 / 49.6% | 54 | 74.6% | — | premiere gal 34.84s | Spaced Raleway capitals between short rules |
| Midnight Blue | 50 / 38% | 50 / 41.5% | 62 | 88% | — | premiere gal 48.78s | Lora on a navy band with blue edges |

### Spoken looks

| Template | Brief | Merged | Peak px | Cue | Hero | Reference | Change |
| --- | ---: | ---: | ---: | ---: | ---: | --- | --- |
| Tangerine | 73 / 46% | 73 / 47.4% | 100 | 64.3% | — | roamico 11s | White Poppins settles above larger orange caps with a fine cream outline |
| Tangerine Sky † | 103 / 28% | 103 / 29.6% | 120 | 65.9% | — | roamico 8.85s | Left-aligned travel lettering with a heavier italic destination |
| Tangerine Plus † | 68 / 19% | 68 / 23.3% | 220 | 78% | — | tharun 70s | Frosted numbered card with a thin divider and two text rows |
| Main Take | 111 / 42% | 268 / 68.5% | 299 | 75.4% | 73.9% | tharun 6.8s | Centred heavy Inter Tight hero with upright supporting lines |
| Straight Talk † | 64 / 39% | 64 / 41.1% | 84 | 28.5% | — | tharun 14.3s | One to three words in tight upright Inter Tight |
| In My Words | 111 / 29% | 271 / 67% | 244 | 56.7% | 55.4% | munish 22.25s | Inter Tight 700 with bold italic asides on opposite edges |
| Lemon Cut † | 115 / 49% | 115 / 51.1% | 318 | 67.8% | — | munish 1.25s | One butter Jost word at a time with width fitting |
| Flash Frame | 94 / 37% | 94 / 40.7% | 200 | 81% | — | tharun 46.5s | Anton on a red slab that grows with speech |
| Name Slate | 102 / 32% | 102 / 36.7% | 206 | 70.7% | 69.3% | font pairing 4.61s | Small sans capitals above an italic Bodoni name without a box |
| Red Letter | 46 / 53% | 46 / 57.4% | 60 | 64.8% | — | tharun 50.7s | Square red message reveals words as they type |
| Big Picture | 120 / 39% | 120 / 40.7% | 245 | 79.8% | 78.3% | font pairing 50.71s | Cream Anton under tracked Roboto Condensed capitals |
| Lemon Lines | 57 / 42% | 57 / 43.7% | 66 | 46.6% | — | munish 12s | Short left-aligned butter phrases in the lower third |
| Off Centre | 107 / 30% | 107 / 31.5% | 184 | 63.9% | 62.4% | munish 24.25s | Asymmetric yellow tiers with italic corners and a capital hero |
| Headroom † | 56 / 52% | 56 / 54.1% | 96 | 52.6% | — | chaiyeahhhh 27.7s | Upper three-word caption with pink behind the keyword only |
| Quick Cuts | 81 / 22% | 81 / 23.3% | 210 | 68% | — | tharun 14.3s | Solo Poppins cuts alternate cream yellow and white by caption |
| Cherry Drop | 114 / 23% | 279 / 57% | 307 | 62.8% | 61.3% | ccbop 70s | Left-aligned cherry Anton with a delicate italic lead |
| Morning Mirror † | 114 / 43% | 114 / 44.8% | 170 | 47.4% | — | text styles 3.05s | Pinyon Script tucked over rounded pink Lilita One |
| Mint Pass | 57 / 41% | 57 / 43% | 72 | 53.1% | — | ccbop 12s | Black text inside a mint highlight following speech |
| Split Sprint † | 98 / 30% | 98 / 31.9% | 150 | 52% | — | ccbop 30s | Slanted two-word rows in alternating white and orange |
| Cover Line | 117 / 43% | 117 / 44.8% | 218 | 77% | 75.6% | ccbop 12s | Coral Bebas headline flanked by Instrument Serif italics |
| Side Column | 77 / 25% | 77 / 29.8% | 148 | 38% | — | font pairing 78.37s | Narrow left column of Cormorant with gold emphasis |
| Proof Sheet | 49 / 59% | 49 / 62.2% | 60 | 78.3% | — | ccbop 55.7s | Taped cream typewriter card with dark red ink and a caret. Switched from clean to typewriter |
| The Byline | 106 / 39% | 106 / 41.1% | 206 | 74.4% | 73% | font pairing 4.61s | Tracked Raleway lead and sloping gold Cormorant headline |
| Soft Focus | 54 / 46% | 54 / 47.8% | 80 | 55.9% | — | reactbits.dev 64.23s | Focused serif keyword and dimmed neighbouring italics |
| Wide Release | 61 / 31% | 61 / 34.4% | 110 | 63.3% | — | premiere gal 118.46s | Wide Barlow capitals, corner brackets and a tracking entrance |
| Last Light | 92 / 23% | 92 / 24.4% | 200 | 58.7% | — | text effects 2.94s | Single gold-gradient italic Bodoni word |
| Velour | 98 / 28% | 98 / 30% | 190 | 56.5% | — | font pairing 41.49s | Single flowing Great Vibes line with a pink glow |
| Postscript | 94 / 44% | 94 / 46.3% | 140 | 40.9% | — | ccbop 70s | Quicksand with a larger pink Caveat word and drawn underline |
| Sun Sketch | 91 / 35% | 91 / 36.3% | 160 | 62% | — | ccbop 55.7s | Caveat lead, yellow brush lettering and luminous underline |
| Laser Tape | 58 / 34% | 58 / 35.9% | 84 | 43.1% | — | ccbop 70s | Alternating tilted strips of lime tape |
| Bass Cut † | 129 / 22% | 129 / 23.7% | 300 | 68.9% | — | text effects 32.36s | Tall cyan Anton, violet depth and an impact entrance |
| Room to Breathe † | 48 / 65% | 48 / 84.1% | 72 | 85.9% | — | tharun 45.11s | Up to three widely separated Raleway words |
| Night Dispatch | 61 / 22% | 61 / 23.5% | 130 | 27.8% | — | ccbop 55.7s | Left-set typewriter text with warm italic emphasis and cursor |
| Sodium Lights | 61 / 47% | 61 / 48.5% | 100 | 73% | — | text effects 44.12s | Spaced upper-case Cormorant with two amber halos |

### Creator and effect looks

| Template | Brief | Merged | Peak px | Cue | Hero | Reference | Change |
| --- | ---: | ---: | ---: | ---: | ---: | --- | --- |
| Headliner | 138 / 56% | 138 / 59.6% | 216 | 88% | 86.5% | ccbop 12s | Oversized yellow Anton under a white condensed lead |
| Studio Pill | 70 / 72% | 70 / 75.9% | 80 | 88% | — | reactbits.dev 23.66s | Sliding violet pill against dimmed words |
| Tower † | 135 / 49% | 135 / 51.9% | 166 | 34.4% | — | ccbop 70s | Three condensed levels ending in lime |
| Block Party † | 76 / 64% | 76 / 80% | 110 | 77.4% | — | ccbop 52s | Two staggered colour bands in Archivo Black |
| Magazine | 112 / 30% | 112 / 33.7% | 150 | 38% | — | font pairing 69.15s | Bodoni emphasis between separated Baskerville lines |
| Two Voice | 94 / 31% | 94 / 30.4% | 246 | 66.5% | 65.2% | font pairing 59.93s | Italic Playfair headline and a right-aligned Inter trailer |
| Plate | 74 / 78% | 74 / 80% | 105 | 56.6% | — | ccbop 12s | Balanced cream plate with a red Anton accent and spoken sweep |
| Marker Notes | 93 / 74% | 93 / 76.3% | 90 | 42% | — | ccbop 55.7s | Kalam and a blue marker wipe on the keyword |
| Annotate | 84 / 36% | 85 / 39.6% | 148 | 66.5% | — | ccbop 55.7s | Oversized brush lettering inside an ellipse with ascender clearance |
| Journal | 105 / 81% | 105 / 80% | 101 | 58.1% | — | ccbop 55.7s | Two evenly grouped handwriting lines with a warm accent |
| Underlined | 93 / 76% | 93 / 80% | 100 | 57.8% | — | ccbop 70s | Condensed capitals and a thicker yellow stroke after landing |
| Title Card † | 92 / 77% | 92 / 80% | 196 | 84.3% | 82.8% | premiere gal 48.78s | Spaced Cormorant hero over a smaller centred line |
| Dream Haze | 98 / 54% | 98 / 57% | 170 | 82.6% | — | text effects 8.82s | Italic Bodoni with a halo and a blur-to-focus entrance |
| Afterimage | 146 / 49% | 146 / 51.9% | 146 | 54.1% | — | reactbits.dev 10.14s | Orange condensed type with outline-only entrance trails |
| Signal | 69 / 73% | 69 / 76.7% | 100 | 72.6% | — | reactbits.dev 23.66s | Two wide uppercase lines with a brief RGB separation |
| Bubblegum | 113 / 77% | 113 / 79.6% | 130 | 67.2% | — | text styles 9.15s | Rounded cream type, violet outline and pink offset |
| Arcade | 51 / 46% | 51 / 49.6% | 80 | 79.3% | — | reactbits.dev 37.19s | Two pixel rows with green glow and a decode entrance |
| Pop Up 3D | 99 / 70% | 99 / 80% | 130 | 80.6% | — | text styles 9.15s | Cream and orange block letters with blue extrusion |
| Neon Flood | 93 / 36% | 93 / 39.6% | 150 | 58.5% | — | text effects 44.12s | Lime outline filling upward with layered glow |
| In Frame | 69 / 61% | 69 / 62.6% | 84 | 76.5% | — | reactbits.dev 64.23s | Focus brackets on the current word and dimmed neighbours |
| Turnover | 69 / 58% | 69 / 60.7% | 110 | 52.4% | — | reactbits.dev 23.66s | Larger rotating purple word pill under a short lead |
| Green Pencil | 88 / 39% | 88 / 44.8% | 130 | 78% | — | ccbop 55.7s | Wide paper card with a lime marker and italic Playfair |
| Front Page | 97 / 28% | 97 / 33% | 150 | 78% | — | premiere gal 118.46s | Red Baskerville headline on cream with double rules |
| Gilt | 105 / 26% | 105 / 25.2% | 260 | 55% | 53.9% | font pairing 4.61s | Gold Great Vibes between tracked Raleway capitals |
| Daybook | 105 / 40% | 105 / 45.2% | 150 | 78% | — | ccbop 55.7s | Large Pinyon signature under bold Montserrat on paper |
| Blue Pencil | 72 / 29% | 72 / 30.4% | 130 | 37.6% | — | ccbop 55.7s | Marker lettering in two sizes with a cyan ellipse |
| Matinee | 123 / 64% | 123 / 65.6% | 140 | 83.9% | — | text styles 9.15s | Yellow highlight and raised navy shadows |
| Soft Serve | 134 / 30% | 134 / 32.2% | 170 | 40.6% | — | ccbop 12s | Italic serif lead and a much larger blue Lilita word |
| Boardwalk | 96 / 59% | 96 / 60.4% | 135 | 86.1% | — | jittr 22.38s | Cream retro lettering with a red offset and curved baseline |
| Rush Hour | 101 / 60% | 101 / 62.2% | 130 | 77.4% | — | premiere gal 6.97s | Sloped condensed type with streaks confined to the entrance |
| Interference | 69 / 52% | 69 / 56.3% | 100 | 47% | — | reactbits.dev 23.66s | Two Unbounded rows cut into timed glitch bands |
| Chorus † | 106 / 62% | 106 / 63.7% | 160 | 31.5% | — | premiere gal 6.97s | One solid word between four compressed outline echoes |
| Last Call | 75 / 43% | 75 / 45.6% | 120 | 35.2% | — | reactbits.dev 37.19s | One word per row in fitted split-flap tiles |
| Night Scan | 69 / 37% | 69 / 38.5% | 80 | 63% | — | reactbits.dev 37.19s | Coral pixel lettering resolving from dots |
| Loose Type | 82 / 53% | 82 / 54.8% | 130 | 85.9% | — | jittr 4.47s | Open tracking, no stroke and a crisp offset on falling letters |
| Acid Wash | 93 / 55% | 93 / 57.4% | 180 | 51.3% | — | text effects 32.36s | Lilac serif lines and an oversized white italic lens reveal |
| Concertina | 125 / 37% | 125 / 41.5% | 150 | 78% | — | pinterest typography 27.7s | Folded cream Anton on a wide orange poster |
| Snap Type | 77 / 64% | 77 / 85.9% | 130 | 85.9% | — | jittr 4.47s | Wide lime letters converge and settle |

### Artwork

| Template | Brief | Merged | Peak px | Cue | Hero | Reference | Change |
| --- | ---: | ---: | ---: | ---: | ---: | --- | --- |
| Cut & Paste | 87 / 64% | 87 / 70.7% | 118 | 52.8% | — | ccbop 55.7s | Jagged paper strips, alternating angles and a bent arrow |
| Study Break | 89 / 58% | 90 / 65.2% | 90 | 73% | — | ccbop 55.7s | Ruled notebook paper with tape and a yellow highlight |
| Love Letter | 102 / 54% | 102 / 60% | 160 | 80% | — | ccbop 55.7s | Heart stationery with a larger calligraphic word |
| Rubber Stamp | 100 / 53% | 102 / 59.6% | 120 | 81.3% | — | text effects 2.94s | Distressed seal with taller capitals and porous ink |
| Root Access | 57 / 40% | 57 / 45.7% | 72 | 80% | — | ccbop 55.7s | Wider terminal with a prompt and block cursor |
| Popup Window | 62 / 38% | 62 / 43.3% | 80 | 80% | — | reactbits.dev 37.19s | Enlarged retro window with a deep title bar |
| Blue Bubble | 63 / 29% | 63 / 35.7% | 72 | 42.2% | — | ccbop 55.7s | Larger chat type in a bounded bubble with a side tail |
| Camcorder | 55 / 41% | 55 / 46.7% | 80 | 90% | — | veed, animations and styling 18.14s | Frame-wide corners, a slow REC blink and a lower caption |
| Boarding Pass | 67 / 51% | 67 / 61.5% | 120 | 84.6% | — | roamico 8.85s | Wide ticket, barcode and enlarged condensed destination |
| Air Mail | 83 / 52% | 84 / 59.3% | 100 | 80.9% | — | ccbop 55.7s | Caveat handwriting inside an airmail border |
| Scenic Route | 70 / 45% | 70 / 56.5% | 92 | 80% | — | roamico 17.6s | Wider green direction sign and larger lettering |
| True North | 90 / 77% | 90 / 82.6% | 100 | 80% | — | premiere gal 48.78s | Gold compass star and rules over strong serif capitals |
| Photo Finish | 114 / 59% | 118 / 71.1% | 130 | 84.4% | — | ccbop 55.7s | Slanted checkered panel with large italic condensed type |
| Varsity | 86 / 50% | 86 / 55.2% | 140 | 80% | — | text styles 9.15s | Double-edged lettering separated from the two stripe pairs |
| Combo Meter | 85 / 66% | 85 / 71.9% | 120 | 80% | — | ccbop 55.7s | Chunky gaming lettering above a separate progress meter |
| Match Point | 72 / 31% | 72 / 38.5% | 110 | 80% | — | premiere gal 132.39s | Wider scoreboard with condensed mint emphasis |
| Soundcheck | 94 / 28% | 94 / 33.7% | 140 | 41.7% | — | ccbop 70s | Large lyric rows with animated bars below the words |
| Needle Drop | 76 / 27% | 76 / 41.9% | 96 | 80% | — | ccbop 70s | Wide record sleeve pill and larger spinning vinyl |
| Backstage | 84 / 45% | 85 / 51.1% | 110 | 80.7% | — | ccbop 70s | Oversized condensed wristband with striped ends |
| Cherry Ribbon | 76 / 42% | 76 / 47.4% | 110 | 80% | — | ccbop 70s | Red banner above the speaker with folded ends |
| Wishing Hour | 96 / 33% | 96 / 52.6% | 140 | 80% | — | ccbop 55.7s | Pinyon Script on a single line with flanking stars |
| Talk Back | 58 / 43% | 58 / 48.9% | 80 | 80% | — | ccbop 55.7s | Wide outlined dialogue balloon with larger Nunito |
| Point Card † | 94 / 31% | 93 / 35.9% | 240 | 82% | — | tharun 70s | Large real list numeral, divider and burgundy panel |
| Look It Up | 45 / 28% | 45 / 42.2% | 64 | 85.9% | — | ccbop 55.7s | Wider search bar with typed text and a moving caret. Switched from spoken fade to typewriter |
| Paste Up | 82 / 48% | 83 / 53.3% | 139 | 81.1% | — | ccbop 55.7s | Taped torn paper with bold condensed and brush lettering |
| Starfall | 85 / 49% | 85 / 54.8% | 132 | 75.4% | — | ccbop 55.7s | Orbit and star appear with the italic keyword and stay around it |

### Lockups added in the merge

| Template | Brief | Merged | Peak px | Cue | Hero | Reference | Change |
| --- | ---: | ---: | ---: | ---: | ---: | --- | --- |
| Staircase | — | 202 / 70.4% | 225 | 77% | 75.6% | munish 22.25s | Hard cuts with a heavy hero and diagonal italic asides |
| Butter Hero | — | 325 / 67.4% | 296 | 61.3% | 60% | munish 1.25s | Geometric butter-yellow tiers with larger side lines |
| Tight Stack | — | 307 / 45.6% | 317 | 66.9% | 44.4% | tharun 6.8s | Compact heavy stack with a short trailer beside the hero |
| Red Motion | — | 253 / 68.5% | 262 | 70.9% | 69.6% | ccbop 12s | Tall red Anton, centred italic sides and added top clearance |
| Spark | — | 177 / 58.9% | 193 | 64.4% | 63% | ccbop 30s | Wide yellow capitals between slanted serif voices |
| Magenta Loud | — | 179 / 71.9% | 196 | 78.9% | 77.4% | poorvayyy & chaiyeahhhh 52.5s | Magenta hero with extra space for dots and descenders |
| Marquee Script | — | 190 / 65.6% | 208 | 71.7% | 70.2% | kalakar 50s | Yellow condensed marquee with a white script signature |
| Lime Light | — | 117 / 57% | 154 | 74.4% | 73% | ccbop 30s | Lime glow confined to the central word |
| Gold Rush | — | 168 / 60.7% | 184 | 66.3% | 64.8% | text effects 2.94s | Gold Bodoni gradient with tracked small capitals |
