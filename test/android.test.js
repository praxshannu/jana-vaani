// The app keeps its own copy of three fixed sentences, for mock mode and for when the server cannot
// be reached. This fails when they drift from the backend's.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { ERROR, GREETING, OUT_OF_SCOPE } from '../lib/constants.js';

const app = new URL('../android/app/src/main/java/in/janavaani/app/', import.meta.url);

test('the Android fixed sentences are the backend\'s', () => {
  const kotlin = readFileSync(new URL('data/FixedSentences.kt', app), 'utf8');
  for (const [name, sentences] of [['greeting', GREETING], ['outOfScope', OUT_OF_SCOPE], ['error', ERROR]]) {
    const block = kotlin.split(`fun ${name}(`)[1].split('\n    }')[0];
    const found = Object.fromEntries([...block.matchAll(/AppLanguage\.(\w+) -> "(.*)"/g)].map(([, language, text]) => [language.toLowerCase(), text]));
    assert.deepEqual(found, sentences, name);
  }
});

// "in" is a Kotlin keyword, so the package name has to be quoted or nothing compiles.
test('every Kotlin file quotes the keyword in its package and imports', () => {
  const files = readdirSync(app, { recursive: true }).filter((name) => name.endsWith('.kt'));
  assert.ok(files.length > 5);
  for (const name of files) {
    assert.doesNotMatch(readFileSync(new URL(name, app), 'utf8'), /^(?:package|import) in\./m, name);
  }
});
