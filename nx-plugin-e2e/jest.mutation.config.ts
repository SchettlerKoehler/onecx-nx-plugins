// The mutation gate on generated applications, run by .github/workflows/mutation-apps.yml.
// It takes hours, so it is not part of the e2e tests of `npm run test`.
module.exports = {
  ...require('./jest.config'),
  displayName: 'nx-plugin-mutation',
  roots: ['<rootDir>/mutation'],
  // a run of the gate on a whole application takes hours
  testTimeout: 6 * 60 * 60 * 1000,
};
