<h1 align="center">T-Infinity</h1>

<p align="center"><strong>Multiplayer T3 Code. Everyone brings their own subscription.</strong></p>

<p align="center">
  <a href="#install-t-infinity">Install</a> ·
  <a href="./docs/user/multiplayer.md">Multiplayer guide</a> ·
  <a href="https://github.com/pingdotgg/t3code">Upstream T3 Code</a>
</p>

![You and a friend each use your own agent and subscription. Only the turns you choose to share appear in the room.](./docs/user/multiplayer.svg)

You ask Codex to find a bug. Your friend watches the answer stream in, quotes it, and asks Claude to write a regression test. **Your prompt uses your account. Theirs uses theirs.** Chatting in the room alone never calls a model.

## Install T-Infinity

Choose the same build as your teammates from [Releases](https://github.com/Gorskiz/T-Infinity/releases). If a build hasn't been published yet, sign in to GitHub, open a successful [installer run](https://github.com/Gorskiz/T-Infinity/actions/workflows/infinity-installers.yml), download your platform under **Artifacts**, and unzip it.

| Computer               | Download                     | Install                                                                                                                 |
| ---------------------- | ---------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| Windows x64            | `win-x64`                    | Run the `.exe` installer.                                                                                               |
| Mac with Apple silicon | `mac-arm64`                  | Open the `.dmg` and drag T-Infinity into Applications.                                                                  |
| Mac with Intel         | `mac-x64`                    | Open the `.dmg` and drag T-Infinity into Applications.                                                                  |
| Linux                  | `linux-x64` or `linux-arm64` | Open the `.deb` on Debian or Ubuntu. For the portable AppImage, allow execution in file properties and double-click it. |

These builds are unsigned. Windows or macOS may warn or block launch. Only open a build you trust. T-Infinity keeps its own profile alongside T3 Code. You can [copy chats and preferences](./docs/user/multiplayer.md#bring-over-your-t3-code-setup) later.

<details>
<summary>Run the web version from source instead</summary>
**Windows** · Install [Git](https://git-scm.com/download/win) and [Node.js with npm](https://nodejs.org/), then run in PowerShell.

```powershell
git clone -c core.longpaths=true https://github.com/Gorskiz/T-Infinity.git
cd T-Infinity
& ".\Start T-Infinity.cmd"
```

**macOS or Linux** · Follow the [development setup](./docs/operations/00_development.md), then run `vp run dev --no-seed --home-dir .t3/multiplayer-dev`.

Keep the terminal open. Open your own pairing URL in Chrome or Edge. **Keep that URL private.**

</details>

## Start a room

Sign in to your own agent on each computer. To invite a friend, open a project and a thread, then select **Multiplayer** in the chat header.

1. **You** select **Create invite** and send the code privately to your friend.
2. **Your friend** pastes it into **Paste invite**, selects **Join room**, and sends back the reply code.
3. **You** paste the reply and select **Connect**. Look for **Participants (2)**.

## Share your first turn

In **Shared conversation** above the composer, check **Share my next prompt and live reply with everyone**, then send a prompt. Sharing resets after one turn. **Stop sharing turn** lets your agent finish privately.

Your friend can select **Quote in draft**, add a question, and send it to their own agent. Sharing a turn includes the prompt and reply text. Attachments, tool events, and private thread history stay out.

[Import T3 chats and settings](./docs/user/multiplayer.md#bring-over-your-t3-code-setup) ? [Connection help](./docs/user/multiplayer.md#direct-invite) · [Share files](./docs/user/multiplayer.md#share-a-project-in-direct-chat) · [Edit video together](./docs/user/multiplayer.md#edit-a-shared-video-with-your-session-agent) · [Terminal rooms](./docs/user/multiplayer.md#join-from-the-terminal)

---

Unofficial fork of [T3 Code](https://github.com/pingdotgg/t3code). T3 Tools, Inc. does not maintain or endorse T-Infinity. [MIT license](./LICENSE) · [Trademarks](./TRADEMARK.md)
