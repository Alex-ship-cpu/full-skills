const assert = require('node:assert');
const { slugify } = require('./utils');

assert.strictEqual(slugify('Hello World'), 'hello-world');
assert.strictEqual(slugify('Rock & Roll'), 'rock--roll');
console.log('all tests passed');
