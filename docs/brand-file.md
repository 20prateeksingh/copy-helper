# The brand file

One YAML file describes your voice. Copy the example, edit it, rebuild:

```bash
cp data/example-brand.yaml data/brand.yaml
# edit
npm run build
```

Three keys have a shape the code depends on. Everything else in the file is serialised and handed to
the model as brand guidelines, so you can structure the rest however your brand already thinks.

---

## `brand` — who you are

```yaml
brand:
  name: "Lumen Notes"
  description: >
    A note-taking app for people who want to find things again.
```

Becomes the opening line of the system prompt: *"You are a copywriting assistant for Lumen Notes. A
note-taking app for…"*. `name` is the load-bearing half; omit it and the prompt says "the brand",
which works but wastes the one cheap piece of context you get for free.

## `personas` — the voices

```yaml
personas:
  pragmatist:                       # the id. Referenced by voice_mix; never shown to the user.
    name: "The Pragmatist"          # shown as a slider label. Keep it short — it has to fit.
    description: >                  # sent to the model as the definition of this voice.
      Someone who wants the answer and wants to get on with their day. Plain words,
      short sentences, no throat-clearing.
    tone_of_voice:                  # free-form below this point.
      core_traits:
        - id: "plain"
          label: "Plain"
          description: >
            Ordinary words in ordinary order. If a shorter word will do, it does.
    avoid:
      - "Exclamation marks in interface copy."
```

Only `name` and `description` are read by the code — `name` for the slider label, `description` for
the "Primary focus" line in the prompt. Everything nested under a persona is still sent to the model
as part of the guidelines, so `tone_of_voice`, `avoid`, examples and anything else you add all count.

**`description` is the highest-leverage field in the file.** It is quoted directly into the prompt
whenever the slider favours that persona. Write it as an instruction to a writer, not as a
personality sketch.

**An `avoid` list does more than an adjective.** "Plain" is interpretable; "no *simply*, no *just*,
no *easily*" is not. Bans are the most reliable thing you can give a model here.

## `voice_mix` — the slider

```yaml
voice_mix:
  pragmatist: 0.7
  enthusiast: 0.3
```

Two persona ids and their weights. The **larger weight goes on the right-hand end** of the slider,
and the slider opens at that weight — so the example above opens reading `70% The Pragmatist`.

Rules the build enforces, so you find out at `npm run build` rather than in Figma:

- every id must name a persona that exists — a typo is a build error, not a silent no-op;
- fewer than two usable ids and the slider is hidden, falling back to the first two personas
  declared, evenly balanced;
- weights are read as fractions of 1. `0.7 / 0.3` is the intended form.

Additional personas beyond the two in `voice_mix` are legal and are still sent as guidelines. They
are simply not blendable from the UI.

## Everything else

Free-form. The example ships `messaging` and `scenarios`:

```yaml
messaging:
  - value: "Find it again"
    keywords: ["search", "recall", "later"]
    description: >
      Capture is easy everywhere; retrieval is the hard part.
    example: >
      Every note is searchable the moment you save it.

scenarios:
  error_message:
    guidance: >
      Lead with what happened, then what the reader can do. Never blame them.
    example: "That note did not save — you are offline."
```

Rename, restructure or delete these. If your brand already has a voice document, mirroring its own
section names here is better than forcing it into the example's shape — the model reads the whole
file, and familiar structure costs nothing.

**Worked examples are worth more than adjectives.** A before/after pair, or a single sentence you
would actually ship, pins down a voice faster than several trait descriptions.

---

## Checking your file

`npm run build` validates as it goes and tells you what it used:

```
Brand file:  data/brand.yaml
Brand name:  Your Brand
Personas:    pragmatist, enthusiast
Wrote:       ui.html
```

It fails, with the reason, when the file cannot be parsed, defines no personas, or has a `voice_mix`
naming a persona that does not exist.

## Size

The whole file goes into every request's system prompt, so it is worth keeping tight — but the
budget is generous: a thorough voice document is a few thousand tokens against a 200K context
window. Prefer cutting repetition over cutting examples.
