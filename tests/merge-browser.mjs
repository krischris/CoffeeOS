import {withCurrentBuild} from './current-build-browser.mjs';
import {checkDriveMergeChoice, checkEditTimes, checkMergeChoice, checkMergeRules, checkOldBackupMerges} from './merge-checks.mjs';

await withCurrentBuild(async context => {
  const before = await context.state();
  await checkMergeRules(context);
  await checkOldBackupMerges(context);
  await checkEditTimes(context);
  await checkMergeChoice(context);
  await checkDriveMergeChoice(context);
  // Every check restores the collection it started from.
  const after = await context.state();
  if (JSON.stringify(after) !== JSON.stringify(before)) throw new Error('Merge checks changed the fixture collection');
});
