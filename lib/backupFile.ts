// The full backup: the library as JSON, handed to the share sheet, then marked as backed up.
// Tonight's reminder and Settings, Your data both call this, so the file name, the contents and
// what counts as "backed up" can't drift apart. Kept out of lib/backup.ts so that file stays free
// of the native file and share modules.
import { backupName, markBackedUp } from './backup';
import { readCoverData } from './covers';
import { dayOf } from './dates';
import { exportLibrary } from './db/import';
import { shareText } from './files';
import { act, useStore } from './store';

/** Throws, and marks nothing, if the file could not be written or shared. */
export async function backUpNow(today = dayOf()) {
  const json = JSON.stringify(exportLibrary(useStore.getState().lib, readCoverData), null, 2);
  await shareText(backupName(today), json, 'application/json', 'public.json');
  act((db) => markBackedUp(db));
}
