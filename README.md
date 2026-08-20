# Copy Helper

A Figma plugin that rewrites selected text to match a brand voice you define yourself.

Select one or more text layers, and it returns two or three alternatives with a short label and the
reasoning behind each. Apply one with a click, or shorten and lengthen it first. There is a slider
for blending two voices, so a brand that is 70% plain and 30% playful can ask for exactly that.

Your voice lives in one YAML file. There is no hosted service, no account, and no shared
configuration — you bring your own Anthropic API key and your own guidelines.

---

## Quick start

```bash
git clone https://github.com/20prateeksingh/copy-helper.git
cd copy-helper
npm install
npm run build
```

Then in the Figma **desktop** app: **Plugins → Development → Import plugin from manifest…** and pick
`manifest.json` from this folder. Copy Helper now appears under your development plugins.

On first run it asks for an Anthropic API key ([console.anthropic.com](https://console.anthropic.com/)).
Select a text layer, click **Analyze Selected Text**, and you will get suggestions in the voice of
the example brand.

That example brand is a fiction called *Lumen Notes*, and it exists so a fresh clone does something
sensible. The next section replaces it with yours.

## Using your own brand voice

```bash
cp data/example-brand.yaml data/brand.yaml
# edit data/brand.yaml
npm run build
```

The build prefers `data/brand.yaml` and falls back to the example, and it prints which one it used:

```
Brand file:  data/brand.yaml
Brand name:  Your Brand
Personas:    pragmatist, enthusiast
Wrote:       ui.html
```

`data/brand.yaml` is gitignored. That is deliberate — your voice guidelines are yours, they often
quote unreleased positioning, and a fork of this repo should never carry them. The example stays
tracked so the repo keeps working for everyone else.

Reload the plugin in Figma after a rebuild (close and reopen it).

**The format is documented in [docs/brand-file.md](docs/brand-file.md).** The short version: three
keys have a shape the code depends on — `brand`, `personas` and `voice_mix` — and everything else in
the file is passed to the model as-is, so you can structure the rest however your brand already
thinks about itself.

## How it works

The brand file is **inlined into `ui.html` at build time**. A Figma plugin's UI cannot fetch anything
at runtime, so there is no way to load guidelines on demand — `npm run build` compiles
`src/*.ts` with `tsc`, then `bundle.js` reads the YAML and writes it into the HTML alongside the
compiled JavaScript. This is why editing the YAML requires a rebuild.

| File | What it is |
| --- | --- |
| `manifest.json` | Figma plugin manifest |
| `src/code.ts` | Runs in Figma's main thread: reads the selection, applies text, loads fonts |
| `src/ui.ts` | Runs in the plugin's iframe: the UI, and the Anthropic API calls |
| `ui.template.html` | Markup and styles for the panel |
| `bundle.js` | The build step described above |
| `data/example-brand.yaml` | The worked example, and the template for your own |
| `data/brand.yaml` | Yours. Gitignored, and preferred over the example when present |

`code.js`, `ui.js` and `ui.html` are build output and are gitignored — `ui.html` especially, since it
has your guidelines baked into it.

## Choosing a model

Settings has a model picker. The default is **Claude Haiku 4.5**, which suits this job: the
guidelines are already in the system prompt, so a rewrite is a short, well-specified task rather than
a reasoning problem, and the plugin should feel instant. If your guidelines are subtle and the
suggestions feel generic, try Sonnet 5 or Opus 5 — you are spending your own key, so the trade is
yours to make.

## What is sent where

- **Your API key** is stored with `figma.clientStorage`, which is local to your machine. It is never
  sent anywhere except to Anthropic as the request's auth header.
- **The text you select** and **your brand guidelines** are sent to `api.anthropic.com` to generate
  suggestions. That is the only network destination, and it is the only domain the manifest requests.
- Nothing else leaves Figma. There is no telemetry, no analytics and no server belonging to this
  project.

If sending copy to a third-party API is not acceptable for your work, this plugin is not the right
tool, and no configuration of it changes that.

## Behaviour worth knowing

- **Short strings are skipped.** Anything under the minimum word count (4 by default, configurable)
  is ignored, because a two-word label has no voice to correct.
- **Selecting a frame or group works.** It walks the tree for text layers, skipping hidden and locked
  ones.
- **Quick Apply** applies the first suggestion to every valid layer in the selection, one at a time,
  with an Undo button per layer. Changing the Figma selection cancels a run in progress.
- **It rewrites questions rather than answering them.** Asked to work on "How do I reset my
  password?", it returns rephrasings of the question, not the answer. The system prompt is explicit
  about this because the failure mode is otherwise common and confusing.

## Known limitations

- **Import from manifest only.** This is not on Figma Community, so it installs as a development
  plugin, which needs the desktop app.
- **Model responses are parsed defensively rather than constrained.** The plugin asks for a JSON
  array and then works through four fallbacks to recover one. Anthropic's structured outputs
  (`output_config.format`) would make this guaranteed rather than best-effort, and replacing the
  parser with it is the single clearest improvement available here.
- **Mixed-font text layers** load every font in the range before applying, which is slow on long
  layers with many style runs.
- **Two personas maximum** on the slider. A brand file may define more, and all of them are sent to
  the model as guidelines, but only the two named in `voice_mix` are blendable in the UI.

## Licence

MIT — see [LICENSE](LICENSE).
