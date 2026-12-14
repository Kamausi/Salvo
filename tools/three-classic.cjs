// Classic performs explicit sRGB conversion in lin() and in its painters.
// Match the browser bootstrap before building any materials in offline tests.
'use strict';
const assert=require('node:assert/strict');
const THREE=require('../src/vendor/three-r187.js');
assert.equal(THREE.REVISION,'187');
assert.equal(typeof THREE.GLTFLoader,'function');
THREE.ColorManagement.enabled=false;
module.exports=THREE;
