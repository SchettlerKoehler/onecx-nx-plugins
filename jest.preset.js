const nxPreset = require('@nx/jest/preset').default;

// All projects are Node libraries; the preset would default to jsdom.
module.exports = { ...nxPreset, testEnvironment: 'node' };
