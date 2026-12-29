const nxPreset = require('@nx/jest/preset').default;

// Nx plugin workers fail to start on a loaded machine; generator tests run plugins in process.
process.env.NX_ISOLATE_PLUGINS = 'false';

// All projects are Node libraries; the preset would default to jsdom.
// Generator tests write whole applications and take minutes on a loaded CI runner.
module.exports = { ...nxPreset, testEnvironment: 'node', testTimeout: 300_000 };
