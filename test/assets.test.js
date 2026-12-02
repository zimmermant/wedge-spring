import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ASSETS, inlineAssets } from '../build.js';

// Flat fills, as in Todd's figure: the page embeds no image.
test('no images: the asset list is empty and an asset placeholder is refused', () => {
  assert.deepEqual([...ASSETS], []);
  assert.equal(inlineAssets('plain text'), 'plain text');
  assert.throws(() => inlineAssets('{{asset:metal_block.webp}}'), /unknown asset/);
});
