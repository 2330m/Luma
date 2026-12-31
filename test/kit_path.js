'use strict';
/* In the built app the kit stands beside the code (./kit/...); here it is in kit/runtime. For a module of the app that opens a part of it later on. */
const Module = require('module'), path = require('path'), real = Module._resolveFilename;
if (!real.luma) { Module._resolveFilename = function (r, a, b, c) { return real.call(this, r.indexOf('./kit/') === 0 ? path.join(__dirname, '..', 'kit', 'runtime', r.slice(6)) : r, a, b, c); }; Module._resolveFilename.luma = true; }
