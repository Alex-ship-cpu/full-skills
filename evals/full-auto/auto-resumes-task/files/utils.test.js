const assert = require('node:assert/strict');
const { slugify } = require('./utils');

assert.equal(slugify('Hello World'), 'hello-world');
assert.equal(slugify('  Café au lait!  '), 'cafe-au-lait');
assert.equal(slugify('---'), '');
console.log('3 tests passed');
