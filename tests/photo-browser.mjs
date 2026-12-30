import {withCurrentBuild} from './current-build-browser.mjs';
import {photoChecks} from './photo-checks.mjs';
import {checkWebPMigration} from './webp-migration-checks.mjs';
import {checkCreationOrder, checkInterruptedFirstUse, checkUnreadablePhoto} from './storage-recovery-checks.mjs';

await withCurrentBuild(async context => {
  await checkWebPMigration(context);
  await checkUnreadablePhoto(context);
  await checkCreationOrder(context);
  await photoChecks(context);
  await checkInterruptedFirstUse(context);
});
