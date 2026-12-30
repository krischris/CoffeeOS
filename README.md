# CoffeeOS

A personal coffee journal for keeping track of your beans, recipes, and how each
cup turned out. Designed for iPhone and iPad, it runs in your browser and can be
added to your Home Screen.

[Open CoffeeOS](https://krischris.github.io/CoffeeOS/)

## Your daily workflow

1. **Add your beans** in Bean Manager, with optional roast and freeze dates and a
   photo of the bag.
   Swipe a bean right for Edit and Archive, or left for Delete; the three-dot menu
   offers all three. Edit uses the same form, with Save and Cancel.
   **Archive** a bean once you have finished it: it and its brew sessions leave
   your daily lists, but nothing is deleted. Tap **Archived** beside Your beans to
   see archived beans and their brew history; tap it again to return. Swipe an
   archived bean right to **Unarchive** it.
2. **Log a brew** in Brew Controller. Choose your beans, record your recipe and
   results, and leave tasting notes. Measurements are optional; adding dose, yield,
   and TDS gives you a live extraction calculation and brewing control chart.
3. **Look back and adjust.** Browse your sessions or a bean's brew history to find
   what worked. Tap the filter icon beside Your brew sessions to choose a bean;
   tap it again to clear the filter. You can edit past sessions as you refine your notes.
   Sessions of archived beans appear only in that bean's history in Bean Manager.
4. **Keep a backup** from the IO tab. Save or share a single `.coffeeos` file with
   your beans (including archived ones), sessions, and photos. Review a backup before importing. Where your
   device and the backup differ, choose **Keep latest changes** (the version edited
   last stays) or **Override with backup** (the backup wins, and newer changes and
   photos on this device can be lost). Unrelated records stay either way. Older CSV
   and Parquet backups can still be imported.

## Your data and privacy

Your collection is stored in your browser on your device and normally survives
closing and reopening the app. No account is needed. CoffeeOS has no ads,
analytics, or developer-operated server receiving your coffee records.

Browser storage is not a backup: clearing site data, private browsing, or device
storage cleanup can remove it. Data does not automatically follow you to another
browser or device. Keep regular backup files, especially before switching devices.
If saved storage cannot be opened safely, CoffeeOS shows a recoverable error and
keeps the original data rather than opening an empty replacement.

## Use CoffeeOS offline

Open CoffeeOS while connected and check **IO → Offline use**. Keep it open until
it says **Ready for offline use**; the first preparation downloads the app and its
local database runtime, about 10 MB. You can then close and reopen CoffeeOS without a network
connection, log brews, manage beans, and prepare or import local backups. Google
Drive still needs an internet connection. Native sharing and cloud-backed Files
locations depend on your device and the destination's availability.

App updates download while you are online and take effect after all CoffeeOS
windows are closed and reopened. An update downloads only the files that changed.
A failed download keeps the previous complete offline version, and the next try
continues with the files still missing. Browser cleanup or storage eviction can remove offline files;
reopen online to prepare them again and keep regular backups of your collection.

**Google Drive backups are optional.** Connecting uploads a snapshot of a nonempty
collection, or restores the latest uploaded backup into an empty collection.
**Sync now** repeats this once; there is no background sync. Drive history offers
validated previews, merge or explicitly confirmed replacement with a retained
recovery copy. Transfers use resumable chunks with progress and cancellation. Earlier Drive backups
are kept. Disconnecting keeps your local records and cloud files. Backup files
are not password-protected or encrypted by CoffeeOS.

See **About & privacy** in the app for the full privacy policy.

Bean photos are prepared on the device as WebP at or below 100 kB. On the first
upgrade, existing readable JPEG photos convert automatically after CoffeeOS keeps
an internal recovery copy. The app has no button to open such copies, so keep your own
backups. The next Drive sync after this conversion uploads one new backup. Later launches keep the converted bytes.
Historical damaged photo bytes remain preserved with an IO notice, and old
JPEG backups remain importable. New backups record which beans are archived; keep
your original backups when updating. A backup from before archiving leaves your archived
beans archived when you import it. A newer one also records which beans were active, so
overriding with it can un-archive a bean. Replacing your collection with a backup restores
it exactly as it was saved.

CoffeeOS remembers when you last edited each bean and brew session, so an import can
keep the latest version. It cannot know this for records from before this feature or in
older backups: if only one version has a known edit time, that one is kept, and if
neither has, your device's version stays. A bean without a photo then still takes the
backup's photo, if it can be shown. New backups include edit times and need a CoffeeOS version that supports
backup format 6.
