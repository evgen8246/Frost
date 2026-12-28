# librqbit patches in Frost

The source is the official [librqbit 9.1.0 package](https://crates.io/crates/librqbit/9.1.0) from tag `v9.1.0` (`4309d38769ef93f6ee4f01a1ab147009a197fa8f`). The published archive SHA-256 is `4e35a06e481e854f69141928d067406397b3ad7a47bfdc095bc31325f44f5d13`. Cargo resolves the package through Frost's `src-tauri/Cargo.lock`. The Apache 2.0 license is included.

- The library portion of [rqbit PR #633](https://github.com/ikatson/rqbit/pull/633) at `9b7877cbd884f77c8923e81287b6ed4bf2b2c67f` adds Message Stream Encryption (MSE). The backport preserves the 9.1.0 request-window options. Frost enables MSE with plaintext fallback.
- Frost writes and syncs the current piece map before pause returns, including at graceful exit. A previously queued background write cannot overwrite the newer state. A failed write or sync invalidates the map so that the next start can recheck files.
- Updating the selected files reports persistence errors and restores the previous selection in the engine and persistence cache if the save fails.
- Deleting a torrent commits the session change before removing the engine entry or its downloaded files. A failed JSON write restores the persistence entry so the operation can be retried.
- Per-torrent download and upload estimates use 20 samples at 100 ms intervals (about two seconds). The default five samples covered only half a second. Session statistics keep their original sampling interval and window. The change affects reported speeds and ETA, leaving rate limits and peer scheduling unchanged.
- In session_persistence/json.rs, session state, torrent metadata, and initial bitfields are synced to temporary files and closed before rename. Failed writes and renames attempt to remove the temporary file and return the original error. Failed database flushes roll back in-memory changes. When upgrading, check restart recovery and failed writes separately.
- In torrent_state/mod.rs, summary_stats() skips per-file progress allocation for library snapshots. Keep stats() complete for file details. Compare totals and inspect file progress after pause and resume when upgrading.
- The separately vendored [librqbit-core 9.1.0](https://crates.io/crates/librqbit-core/9.1.0) preserves valid UTF-8 filename bytes during decoding and collision checks, including a leading BOM. The library uses the validated raw components for disk paths, so previously created filenames keep the same meaning. The official core archive SHA-256 is "af3d5c9eec46a17b87123cee6280126056590143dd1bda7743681297e27737eb" and its Apache 2.0 license is included.

Before replacing this copy with a published version, run the local MSE and restart scenarios on Windows. The MSE scenario uses aria2c as an independent seed.

```powershell
tests/integration/native-smoke.ps1 -Binary <frost.exe> -Edge <msedgedriver.exe> -UseEdgeDirect -Cases MSE,recovery -Aria2 <aria2c.exe>
```
