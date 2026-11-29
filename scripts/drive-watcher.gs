// ─────────────────────────────────────────────────────────────
// BeniTia Drive watcher: a Google Apps Script (script.google.com).
// Runs inside your Google account every 5 minutes. When a new photo
// or video appears in "My Space", it asks GitHub to run the
// "Sync photos from Google Drive" workflow right away, so new uploads
// reach the site in a few minutes instead of waiting for GitHub's
// own (slow, irregular) schedule.
//
// Setup: paste this into a new Apps Script project, add a script
// property GITHUB_TOKEN (see README), then run setup() once.
// ─────────────────────────────────────────────────────────────
const FOLDER_ID = '1Y7G3LP3ac642vgqPizC5Wpf6OyiS9vl7'; // My Space
const REPO = 'Bumai-Benjamin/Myspace';
const WORKFLOW = 'sync-drive.yml';

// Run this once by hand: it creates the every-5-minutes timer.
function setup() {
  ScriptApp.getProjectTriggers().forEach((t) => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger('checkForNewFiles').timeBased().everyMinutes(5).create();
  checkForNewFiles(); // first run only remembers what is already there
}

// Called by the timer. Cheap: it only lists the folder.
function checkForNewFiles() {
  const props = PropertiesService.getScriptProperties();
  const lastNewest = Number(props.getProperty('newest') || 0);
  const lastCount = Number(props.getProperty('count') || -1);
  let newest = 0, count = 0;
  const files = DriveApp.getFolderById(FOLDER_ID).getFiles();
  while (files.hasNext()) {
    const f = files.next();
    if (!/^(image|video)\//.test(f.getMimeType())) continue;
    count++;
    newest = Math.max(newest, f.getDateCreated().getTime());
  }
  const changed = newest > lastNewest || count > lastCount;
  if (changed && lastCount >= 0) triggerSync(); // throws on failure, so it retries next time
  if (changed) {
    props.setProperty('newest', String(newest));
    props.setProperty('count', String(count));
  }
}

function triggerSync() {
  const token = PropertiesService.getScriptProperties().getProperty('GITHUB_TOKEN');
  if (!token) throw new Error('Add the GITHUB_TOKEN script property first.');
  const res = UrlFetchApp.fetch(`https://api.github.com/repos/${REPO}/actions/workflows/${WORKFLOW}/dispatches`, {
    method: 'post',
    contentType: 'application/json',
    headers: { Authorization: 'Bearer ' + token, Accept: 'application/vnd.github+json' },
    payload: JSON.stringify({ ref: 'main' }),
    muteHttpExceptions: true,
  });
  if (res.getResponseCode() !== 204) {
    throw new Error('GitHub answered ' + res.getResponseCode() + ': ' + res.getContentText());
  }
  console.log('New file in My Space: asked GitHub to sync.');
}
