// All entry points, including opt-in Firefox and extended profiling variants.
// The harness selects Safari by default. New *.test.mjs files need no registration.
// Keep execution serial: upgrade/offline suites share fixture paths and ports.
const node = (id, file, options = {}) => ({ id, file: `tests/${file}.mjs`, ...options });
const browsers = ['safari', 'firefox'];
const suites = [
  node('drive-helper', 'drive-auth-helper'),
  { id: 'python-fixture', file: 'tests/backup-interoperability.py', python: true },
  node('server-contracts', 'server-contracts', { resources: ['dev', 'preview'], depends: ['build'] }),
];
for (const browser of browsers) {
  const dev = { browser, resources: ['dev', browser] };
  const currentProduction = {browser, resources:[browser], port:5175};
  suites.push(node(`db-${browser}`, browser === 'safari' ? 'db-safari' : 'db-browser', dev));
  suites.push(node(`production-${browser}`, browser === 'safari' ? 'db-safari' : 'db-browser', {
    browser, resources: ['preview', browser], depends: ['build'], env: { TEST_PRODUCTION: '1' },
  }));
  if (browser === 'firefox') suites.push(node('db-firefox-mvp', 'db-browser', { ...dev, env: { TEST_MVP: '1' } }));
  for (const [id, file] of [
    ['review', 'review-browser'], ['photos', 'photo-browser'], ['merge', 'merge-browser'], ['backups', 'backups-browser'],
    ['drive', 'drive-browser'], ['authorization', 'drive-authorization'], ['diagnostics', 'drive-diagnostics'],
  ]) suites.push(node(`${id}-${browser}`, file, { ...(['review', 'photos', 'merge'].includes(id) ? currentProduction : dev),
    ...(id === 'drive' ? { includes: ['tests/driveChecks.ts'] } : {}),
    ...(id === 'backups' ? { depends: ['python-fixture'] } : {}),
  }));
  suites.push({ id: `python-roundtrip-${browser}`, browser, file: 'tests/backup-interoperability.py', python: true,
    args: ['$BACKUP_DIR/example-v6.coffeeos'], depends: [`backups-${browser}`] });
  suites.push(node(`isolation-${browser}`, 'drive-isolation', {
    browser, resources: ['preview', browser], depends: ['build'], port: 5176,
  }));
  // Keep schema-v1, pre-WebP photo conversion, the pre-archive schema-v3 release, the
  // released schema-v4 build without edit times and the preceding build covered.
  // `HEAD` can already contain the newest schema.
  for (const [baseline, ref] of [
    ['legacy', '2ccf66cbf840e9455d54f8b31d57b4df944e3bf6'],
    ['jpeg', '3046c70175be042f50d15facda44a4c9191b95f9'],
    ['archive', '1c1bfccc2a8de4e7a49a9b9669e5dd0a8971df2e'],
    ['edit-time', '3aab8951389db09f99f15ef59760f37aae226622'], ['recent', 'HEAD'],
  ]) {
    suites.push(node(`upgrade-${baseline}-${browser}`, 'bean-upgrade', {
      browser, resources: [browser], port: 5175, env: { TEST_PREVIOUS_REF: ref },
    }));
  }
  suites.push(node(`offline-${browser}`, 'offline-browser', {
    browser, resources: [browser], port: 5177, env: { TEST_PREVIOUS_REF: '6ec3ef8' },
  }));
}
// Safari 27.3 and later select OPFS for a new collection. The default Safari suites
// keep IndexedDB, the saved backend of existing collections; these cover OPFS.
for (const id of ['review', 'photos', 'merge', 'upgrade-legacy', 'upgrade-jpeg', 'upgrade-archive', 'upgrade-edit-time', 'upgrade-recent']) {
  const suite = suites.find(item => item.id === `${id}-safari`);
  suites.push({ ...suite, id: `${id}-opfs-safari`, env: { ...suite.env, TEST_STORAGE_MODE: 'opfs' } });
}
suites.push(node('offline-opfs-safari', 'offline-browser', {
  browser: 'safari', resources: ['safari'], port: 5177, env: { TEST_PREVIOUS_REF: '6ec3ef8', TEST_STORAGE_MODE: 'opfs' },
}));
suites.push(node('backup-memory-safari', 'measure-backup-memory', { browser: 'safari', resources: ['dev', 'safari'], extended:true }));
suites.push(node('motion-firefox', 'motion-browser', {
  browser: 'firefox', resources: ['firefox-reduced'], port: 5175,
  env: { TEST_REDUCED_MOTION: '1' },
}));

export const registeredSuites = suites;
// Harness infrastructure and Firefox launch preferences are not assertion entry points.
export const supportFiles = ['tests/suites.mjs', 'tests/firefox-user.js'];
