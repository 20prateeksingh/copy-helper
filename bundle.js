/**
 * bundle.js — the build step.
 *
 * Figma plugins load their UI from a single HTML file, and that file cannot fetch anything at
 * runtime. So the brand guidelines have to be INLINED into ui.html at build time. This script does
 * exactly that: it reads the brand YAML, reads the compiled ui.js, and writes the pair into
 * ui.template.html in place of its <script src="ui.js"> tag.
 *
 * WHICH BRAND FILE IT USES, in order:
 *   1. data/brand.yaml          — yours, if it exists. Gitignored, so it never lands in a commit.
 *   2. data/example-brand.yaml  — the worked example, so a fresh clone builds and runs.
 *
 * That order is the whole reason `data/brand.yaml` is a separate filename rather than something you
 * edit in place: your real guidelines and the shipped example can coexist, and `git status` stays
 * clean whichever you are using.
 */
const fs = require('fs');
const path = require('path');
const yaml = require('js-yaml');

const here = __dirname;
const uiTemplatePath = path.join(here, 'ui.template.html');
const uiJsPath = path.join(here, 'ui.js');
const outputPath = path.join(here, 'ui.html');

const OWN_BRAND = path.join(here, 'data', 'brand.yaml');
const EXAMPLE_BRAND = path.join(here, 'data', 'example-brand.yaml');

function pickBrandFile() {
  if (fs.existsSync(OWN_BRAND)) return { file: OWN_BRAND, isExample: false };
  if (fs.existsSync(EXAMPLE_BRAND)) return { file: EXAMPLE_BRAND, isExample: true };
  return null;
}

try {
  const template = fs.readFileSync(uiTemplatePath, 'utf8');

  if (!fs.existsSync(uiJsPath)) {
    throw new Error(
      'ui.js is missing. `npm run build` runs `tsc` before this script; run `npx tsc` first ' +
      'if you are calling bundle.js directly.'
    );
  }
  const js = fs.readFileSync(uiJsPath, 'utf8');

  const picked = pickBrandFile();
  if (!picked) {
    // A hard failure, not a warning. The old version caught this and carried on with an empty
    // object, which produced a plugin that loaded fine and then gave voice-free suggestions with
    // no indication why. A build that cannot find any guidelines has not succeeded.
    throw new Error(
      'No brand file found. Expected data/brand.yaml or data/example-brand.yaml.\n' +
      'To start from the example:  cp data/example-brand.yaml data/brand.yaml'
    );
  }

  const parsed = yaml.load(fs.readFileSync(picked.file, 'utf8'));
  if (!parsed || typeof parsed !== 'object') {
    throw new Error(`${path.basename(picked.file)} did not parse to an object.`);
  }

  const brand = parsed.brand || {};
  const personas = parsed.personas || {};
  const voiceMix = parsed.voice_mix || {};

  if (!Object.keys(personas).length) {
    throw new Error(
      `${path.basename(picked.file)} defines no personas. The plugin needs at least one; the ` +
      'voice-mix slider needs two.'
    );
  }

  // voice_mix keys must name real personas or the slider silently does nothing. Caught here, at
  // build time, where the message can actually be read.
  const dangling = Object.keys(voiceMix).filter((k) => !personas[k]);
  if (dangling.length) {
    throw new Error(
      `voice_mix names personas that do not exist: ${dangling.join(', ')}. ` +
      `Defined personas are: ${Object.keys(personas).join(', ')}.`
    );
  }

  // The guidelines the model sees. Everything in the file, including any free-form sections, so a
  // brand can add its own structure without a code change.
  const rawGuidelines = JSON.stringify(parsed, null, 2);
  const brandName = brand.name || 'the brand';
  const brandDesc = brand.description ? ' ' + String(brand.description).trim() : '';

  const systemPrompt =
    `You are a copywriting assistant for ${brandName}.${brandDesc}\n` +
    "Your job is to make text match the brand's voice and tone guidelines below.\n\n" +
    `Brand guidelines:\n${rawGuidelines}`;

  // voice_mix is passed at the TOP LEVEL of this object, which is where the UI reads it.
  // It used to be looked for at `brand.voice_mix` while every brand file wrote it at the root, so
  // the slider never initialised from the file and always fell back to a hardcoded default.
  const guidelines = {
    system_prompt: systemPrompt,
    raw_guidelines: rawGuidelines,
    personas: personas,
    voice_mix: voiceMix,
    brand: brand
  };

  const scriptContent = 'const PRELOADED_GUIDELINES = ' + JSON.stringify(guidelines) + '; ' + js;
  const scriptTag = /<script\s+src=["']ui\.js["']\s*>\s*<\/script>/;

  if (!scriptTag.test(template)) {
    throw new Error(
      'ui.template.html no longer contains <script src="ui.js"></script>. bundle.js replaces that ' +
      'exact tag; restore it or update the pattern here.'
    );
  }

  fs.writeFileSync(outputPath, template.replace(scriptTag, '<script>' + scriptContent + '</script>'));

  const personaList = Object.keys(personas).join(', ');
  console.log(`Brand file:  ${path.relative(here, picked.file)}${picked.isExample ? '  (the shipped example)' : ''}`);
  console.log(`Brand name:  ${brandName}`);
  console.log(`Personas:    ${personaList}`);
  console.log(`Wrote:       ${path.relative(here, outputPath)}`);
  if (picked.isExample) {
    console.log('\nThis build uses the example brand. For your own voice:');
    console.log('  cp data/example-brand.yaml data/brand.yaml   # then edit it and rebuild');
  }
} catch (error) {
  console.error('\nBuild failed: ' + error.message + '\n');
  process.exit(1);
}
