# T-Infinity multiplayer guide

[Quick start](../../README.md) · [Direct invite](#direct-invite) · [Shared conversation](#strict-multiplayer) · [File sync](#two-way-sync) · [Terminal](#join-from-the-terminal)

## Windows desktop app

Run the unsigned `T-Infinity-<version>-x64.exe` installer. Open **T-Infinity** from the Start menu or desktop. The Electron app runs its own local server and uses `%USERPROFILE%\.t-infinity` for its data. Your existing T3 Code projects and browser launcher profile stay separate.

To build the desktop installer from a configured development checkout, run `vp run dist:desktop:win:x64`.

## Bring over your T3 Code setup

In the Windows app, open **Settings → Multiplayer → Review import**. Choose individual chats, expand **Projects** for folders, or select all. Use **Continue in T-Infinity** beside a conversation to open just that private copy. No prompt runs until you send one. Import again for new conversations. Existing copies keep their own history.

Both apps use the same project files. Conversations start at the project root and include completed user and assistant text. Attachments, worktrees, running agents, credentials, and sharing permissions stay behind. Review the folder and current branch before starting work.

You can import preferences without selecting any conversations. The optional groups cover display, general and chat settings, model preferences, published theme palettes, and keyboard shortcuts. Review these choices before applying them because they can replace your local preferences.

**Settings → Multiplayer** also sets the display name, viewer access, Google STUN preference, and reconnect relay for new rooms on this device. Existing connections retain their permissions.

## Optional browser launcher

Install Git for Windows and Node.js with npm. Run the unsigned T-Infinity installer, then start T-Infinity from the Start menu. The first launch needs internet access and can take several minutes. Keep the terminal open and use your own pairing URL in Chrome or Edge. Keep projects outside the app directory. Upgrades replace that directory. The profile in `%LOCALAPPDATA%\T-Infinity\profile` survives upgrades and uninstall.

To build the installer on Windows with 7-Zip on PATH, run `powershell.exe -NoProfile -File packaging/windows/build.ps1` in the checkout. The output is `.t3\winpkg\T-Infinity-Setup.exe`.

## Start the browser version from source

Everyone runs their own copy of T-Infinity. On Windows, install [Git](https://git-scm.com/download/win) and [Node.js with npm](https://nodejs.org/), then run this in PowerShell once.

```powershell
git clone -c core.longpaths=true https://github.com/Gorskiz/T-Infinity.git
cd T-Infinity
& ".\Start T-Infinity.cmd"
```

For later sessions, double-click **Start T-Infinity.cmd**. It installs the pinned tools locally and uses a separate profile under `.t3/multiplayer-dev`. Keep the terminal open. On other platforms, follow [development setup](../operations/00_development.md) in this fork and run `vp run dev --no-seed --home-dir .t3/multiplayer-dev`.

Open **your own** terminal's pairing URL in Chrome or Edge. Keep that URL private. Each person opens a local project and thread, then selects **Multiplayer** in the chat header. The projects can have different names and paths.

### Direct invite

Open **Multiplayer** on both computers. For different networks, both people can enable Google STUN before creating or joining. This contacts Google to discover public network addresses. No relay server is configured.

1. The host selects **Create invite** and privately sends the code to one teammate. For a read-only chat invite, check **Viewer** first.
2. The teammate pastes it into **Paste invite**, selects **Join room**, and sends the reply code back.
3. The host pastes the reply and selects **Connect**. Check the participant count. Host and editors can enter display names and post. Viewers can read new posts.
4. For each additional person, choose their role and select **Invite another person**. Repeat the exchange with a fresh code. The host can **Remove** one participant or **Leave room** to end the session for everyone.

The host relays new posts to everyone connected. Late arrivals receive no earlier messages. Names are self-reported. Use the participant number assigned during the exchange to distinguish people. Test with a short message before sharing any files. Removing someone stops future access and cannot recall anything they already received.

Use a trusted private channel for the exchange. Codes include network information. Pending invitations expire after five minutes. Direct rooms belong to the project and environment in this window. Switch threads freely. While you work in another project, the room stays connected in the background. Return to any thread in the original project to manage it, or use **Leave rooms in other projects**. Both computers need the updated fork. Brief network interruptions show **Reconnecting…**. If WebRTC recovers within 45 seconds, the room resumes automatically. Without a saved connection, a longer outage or reload requires a fresh invite. Direct chat keeps up to 80 posts in memory and never writes to a room folder. Some networks block peer connections. Try a shared private network or the folder option below.

### Remember a connection

Each browser creates a WebRTC certificate per project. The codes beside member numbers are abbreviated device fingerprints. Compare them over a trusted channel. They identify browser keys. Names are self-reported. An ellipsis signals typing in room chat. Draft text stays local.

For reconnection, run a private signaling relay reachable by both browsers. The relay exchanges network details. It never carries chat or footage and cannot bypass networks that block peer connections. After setup, run this in the checkout or installed app folder, substituting the machine’s private address.

```powershell
& ".\.t3\tools-26.14.0-12.26.0\node_modules\node\bin\node.exe" apps/server/scripts/room-relay.ts --host 100.64.0.10 --port 14567
```

After the first invite, select the participant. Both people open **Saved connections**, enter the same relay address such as `ws://100.64.0.10:14567`, and select **Save connection**. Use plain WebSockets only on trusted private networks. HTTPS clients need a private TLS proxy with `wss://`. Keep the relay and T3 server off the public internet.

With the relay running, dropped connections retry automatically. After leaving or restarting, both people select **Reconnect**. The original certificate and host-assigned role apply. Files and sync require fresh approval. **Forget** disconnects and removes the local pairing. Removing a member forgets their pairing on the host. If a certificate expires or you change browser or origin, forget the old connection and exchange fresh codes.

### Strict multiplayer

Both people must run a build with strict mode. Check for **Strict multiplayer** in the room before exchanging codes. Earlier releases can still publish AI turns. Use a new project outside your normal agent workspaces and keep two-way sync off until you trust the files.

The local server blocks all registered agent providers from startup, including after a provider settings change. Messages stay in the room. Review anything you choose to copy manually. For private work, use your separate T3 Code app. Developers can start a separate server with `T_INFINITY_MODE=private` and a different data directory. That server has no room controls. Never point private mode at a multiplayer profile with queued work.

This restriction does not disable shell commands, external tools or other servers. Never give teammates a T3 pairing link, terminal access or keys. Do not connect an agent-enabled environment for a chat-only test.

### Private Codex

Use the bundled desktop interface with the official Codex CLI installed on each machine. Connect two editors by direct invite. In **Multiplayer**, choose **Private Codex** and **Sign in with ChatGPT**. Each person authorizes their own plan in their own browser. Return and choose **Check connection**. Confirm the displayed account and model before sending. Never paste a login link into the room.

**Ask Codex privately** sends a single text prompt after confirmation. It uses a fresh Codex session in an empty directory. Room posts, project files and previous answers are never attached automatically. The request can consume ChatGPT plan usage or available credits. There is no fallback to API keys or another person's plan. Cancelling cannot undo usage already incurred.

To share a completed reply, clear the room draft first. Select **Review in room draft**, check the text (up to 8,192 characters), then **Post to room**. Nothing is posted automatically. Use **Check connection** for a new turn. **Close** hides the panel. **Sign out** disconnects the local account. You can also revoke access in ChatGPT settings. Leaving a room does not sign you out. No sign-in is required for regular room chat.

### Share a project in direct chat

The host selects an editor by number. Each editor connects only to the host. File sharing, sync and render requests use that individual connection. Switching the selected editor leaves other shares running. For a first test, have the person with the footage host the room and share a folder containing one expendable clip. Keep two-way sync off for the originals.

Either side of an editor connection can select **Share project folder** in Chrome or Edge. Choose a dedicated folder containing only material you want to share, check the name, then select **Share read-only**. Closing the dialog or changing projects leaves sharing active.

The other person selects **Browse files**. Opening a directory lists its contents. Clicking a file requests its first 32 KB for text preview. **Save as** streams the selected file to a locally chosen destination. Transfers request up to eight chunks at once. Select an MP4, WebM, M4V or MOV file to open the video player. It requests ranges from the other machine as you play or seek, without saving the whole file. Playback requires a supported browser codec and service workers on localhost or HTTPS. If the file changes, reopen it. Keep the dialog open while saving. **Refresh** requests the current directory again.

Open a thread on your own machine, connect to the room and check the files you trust. Selections carry across subfolders. Choose **Add as project**. T-Infinity creates a new project in your sidebar with the selected files under `shared/`. The room remains in the original project. Your project remains editable offline and changes stay on your machine. Each import creates a separate project. Both clients and your server need the updated fork. Imports support 100 files, 4 MiB each and 16 MiB total. Use **Save as** for larger footage.

**Stop sharing** revokes access for future reads. The peer may keep data already received. Hidden entries, dependencies and some common credential filenames are filtered, but ordinary files may contain secrets. Check all subfolders before sharing. Access does not include a remote shell, an agent, a writable mount or automatic project sync.

### Edit and render a shared video manually

Both computers need the updated fork. Open a shared video in Chrome or Edge, pause at each cut point and choose **Mark in** and **Mark out**, or enter seconds. Select a center crop and optionally mute the clip. **Request render** sends the edit settings to the computer sharing the original. When the footage owner renders, only the preview needs to stream to the editor.

T-Infinity prefers to render where the footage lives. If the owner cannot encode VP9, or that browser tab is busy exporting and the file is at most 128 MiB, it can suggest the editor’s browser when supported. The owner can also select **Render on the editor’s computer**. The owner approves, then the editor picks a local destination. Range reads can transfer the entire source depending on the clip and codec. Placement does not measure GPU speed.

For an owner-side export, the host opens **Multiplayer**, reviews the filename, time range, framing and audio choice, then selects **Render and save as…** and chooses a new file. Keep both windows connected. Either person can cancel. To share the finished clip, save it in the shared folder and have the editor refresh the listing.

Each request exports one continuous section up to an hour long. Output is WebM with VP9 video at 1280×720, 720×1280 or 720×720 and Opus audio when present and enabled. The rendering browser must support decoding the original and encoding the output. The original cannot be selected as the output.

### Two-way sync

In your connected room, select **Sync folder** on both machines. Choose a dedicated folder on each side, such as the originals and the imported project's `shared/` folder. Review the folder name and confirm **Start two-way sync**. Both people can add and overwrite files. Only choose folders where all existing and future eligible files are safe to share.

Sync includes TXT, MD, SRT, VTT and CSV files up to 4 MiB each, with at most 20 files across the two folders. It scans up to 1,000 entries and seven subfolder levels. Hidden and filtered names are skipped. Matching paths must have identical contents at startup. Files present on just one side are copied to the other, including when restarting after a deletion. New files and saved edits transfer automatically. A deletion, rename, conflict or exceeded limit can pause sync. No deletion is sent to the other machine.

### Sync individual files

In Chrome or Edge, both people select **Choose files to sync**. One selects the originals, the other selects their copies under `shared/`. Review the files and select **Start two-way sync** on each machine. Grant write access only for files you trust your teammate to replace. This permission is separate from read-only folder sharing.

Select up to 20 existing files with distinct filenames, each at most 4 MiB. Names and bytes must match on both sides to begin. Saved changes from either person or their local agent are checked about every 1.2 seconds. Closing the dialog keeps sync running. **Stop sync** or leaving the room ends it. New files, deletions, renames and unsaved editor changes do not propagate.

If sync pauses, keep both versions, compare and reconcile them manually, then select matching files again. Changes are checked before replacing each file, but an external editor can still save during the final replacement. Keep backups. There is no automatic merge or offline queue.

### Folder room

Choose the same private synced folder as your teammate. Enter a display name and post a message. The open room follows the latest 80 posts. Rejoin after changing threads or reloading.

## Join from the terminal

Open the T-Infinity checkout in your own T3 terminal. Both people need a local checkout, the Node version pinned in [package.json](../../package.json), and [Vite+](https://viteplus.dev/). Run `vp i` once in each checkout.

Create an empty, private folder outside the checkout and give only your teammate read and write access. A shared drive or synced folder works. You each use the path to that same folder on your own computer. Only conversation files need to sync.

```powershell
node scripts/multiplayer.ts join --room "Z:\Team\Edit" --author Alice
```

Your teammate runs the command with their own name and folder path. To try it alone, open two terminals and use the same folder with different names.

Type a message to post or `/quit` to leave. Agent commands are disabled.

To read without posting, substitute `watch` or `history` for `join` and omit `--author`. Watch refreshes every second. Folder sync adds its own delay.

## Trust and limitations

Folder rooms rely on folder permissions. Messages are plaintext. Everyone with write access can change history or impersonate a display name. Use only with trusted teammates. Revoke access through the folder owner. Copies already synced may remain.

Existing T3 remote controls are unchanged. Do not pair someone to your agent host for this feature. Room invites never grant access to another person’s provider session. Text edits sync on save. There is no character-by-character collaborative editor.
