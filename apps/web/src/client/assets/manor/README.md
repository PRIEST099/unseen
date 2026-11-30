# Manor imagery

## Provenance and licence

The paintings were generated for THE UNSEEN on 2026-11-25 with Figma AI image generation (model name recorded in the redesign commit `1a4a76f` as `gpt-image-2.5-flare`), from text prompts written for this project. They were then converted to WebP with `sharp`. In `gilt-frame.webp`, the near-black surround was turned into transparency so the frame can be used as a CSS `border-image`.

- This is what the commit record says. Kiro did not run the generation and cannot verify the model name, and the original prompts are not stored in the repository.
- No stock photos and no third-party artwork were used, according to the same record.
- The licence of AI-generated output is set by the generating tool's terms, which the project owner accepted. The repository's MIT licence applies to the code; the owner must confirm that those terms allow publishing the images before the repository goes public.
- A replacement must also be original or licensed, listed in the table below, decorative (`alt=""`), and free of text.

## Fonts

The fonts are not in this folder. They come from the `@fontsource` npm packages (self-hosted, imported in `src/client/main.tsx`; nothing is fetched from a third party at runtime). All four are under the SIL Open Font License 1.1.

| Package (5.3.0) | Used for |
|---|---|
| `@fontsource/atkinson-hyperlegible` | Body text and every control (Braille Institute) |
| `@fontsource/cinzel` | Headings |
| `@fontsource/cinzel-decorative` | The wordmark and the landing title |
| `@fontsource/im-fell-english` | Flavour lines, tagline and footer (regular and italic) |

## Images

| File | Used for |
|---|---|
| `hero-manor.webp`, `hero-manor-768.webp` | Landing painting: a candlelit manor hall prepared for a séance |
| `seance-table.webp` | Séance view: crystal ball, candles and cards |
| `corridor.webp`, `corridor-768.webp` | 404 view: a corridor that leads nowhere |
| `damask.webp` | The wallpaper around the content column (tiled) |
| `lens-spirit*.webp` | Spirit Sight banner: the manor in fog at night, spirits on the lawn |
| `lens-whisper*.webp` | Whisper walk banner: a gramophone whispering smoke in a dark parlour |
| `lens-daylight*.webp` | Daylight banner: the library at sunrise, the morning after (the Keyboard walk reuses the corridor) |
| `gilt-frame.webp` | The carved gilt frame (`border-image`) around paintings and audited screenshots |

Every image is decorative (`alt=""` or a CSS background), and no text is ever placed over one. Text sits only on solid panels, so the app's own accessibility self-audit can measure every contrast ratio.
