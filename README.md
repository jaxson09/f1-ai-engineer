# Pitwall · F1 25 Race Engineer

**[Download Pitwall for Windows x64](https://github.com/jaxson09/f1-ai-engineer/releases/latest/download/Pitwall-Windows-x64.zip)** · [Release notes](https://github.com/jaxson09/f1-ai-engineer/releases/latest) · [Report an issue](https://github.com/jaxson09/f1-ai-engineer/issues)

Pitwall is a free, unofficial race engineer for F1 25. Run it beside the game or on a second PC. Ask for gaps, tyre checks and pit windows by voice or keyboard. No subscription, account or API key is required.

![Silverstone demo session with circuit map, timing tower and radio](docs/dashboard.png)

## First launch

1. Download the **Windows x64 ZIP**, extract the entire folder and open **Pitwall.exe**. Keep the DLLs, app and Voices folders next to the executable. This build is unsigned. The release includes a SHA-256 checksum.
2. Try the **Silverstone demo**. The top-right connection menu lets you preview practice, qualifying or a different circuit. Demo readings are illustrative.
3. [Listen to Charles](https://github.com/jaxson09/f1-ai-engineer/releases/download/v0.2.1/Charles-radio-sample.wav), the default engineer. The ZIP includes three offline voices, Charles, Mary and Alba. Open **Settings → Radio & AI** to preview or change them. The first launch of this update selects Charles at normal speed. Later choices are saved. Windows voices and the older optional Kokoro pack remain available.
4. For free-form questions, open **Settings → Radio & AI → Download model & runtime**. Allow about 1.15 GB and keep Pitwall open until installation finishes. Telemetry answers, the research guide and speech work without the model.
5. Press **F11** for full screen. Display settings include units, accent colour, tower side, map rotation, marker labels, and inner or surface tyre temperatures. Drag or zoom the map and use the target icon to reset it.

Designed for Windows 10/11 x64 with .NET Framework 4.8 and the [Microsoft Edge WebView2 Runtime](https://developer.microsoft.com/en-us/microsoft-edge/webview2/). Voice input requires an English Windows desktop speech recognizer. Local AI may also need the Microsoft Visual C++ x64 redistributable.

## Connect to F1 25

Open **F1 25 → Settings → Telemetry**. Use these settings based on the [EA F1 25 and 2026 Season Pack UDP specifications](https://forums.ea.com/blog/f1-games-game-info-hub-en/ea-sports%E2%84%A2-f1%C2%AE25-2026-season-pack-udp-specification/12187347) and [telemetry setup guide](https://www.simracingtelemetry.com/games/F12025/).

| Setting | Value |
| --- | --- |
| UDP Telemetry | On |
| UDP Broadcast Mode | Off |
| UDP IP Address | See the options below |
| UDP Port | 20777 by default, matching Pitwall |
| UDP Send Rate | 20 or 60 Hz |
| UDP Format | **2025** or **2026** for the Season Pack |

| Headset and display | Where to run Pitwall | Game destination |
| --- | --- | --- |
| Everything on one PC | Gaming PC | `127.0.0.1` |
| Headset and display on second PC | Second PC | Second PC’s LAN IPv4 shown under **Connection** |
| Headset on gaming PC, display on second PC | Both PCs | `127.0.0.1`. On the gaming PC set **Mirror to second PC** to the other PC’s LAN IPv4 and click **Apply connection**. Mute the second instance. |

Start driving and look for **Live UDP**. The receiver needs session, lap, telemetry and status packets. Driver histories may take several seconds to arrive. If core data stops for four seconds the dashboard clears until it returns.

For two PCs use a trusted private network and allow inbound UDP for Pitwall on the receiver. Avoid port forwarding. **Accept only from** restricts the receiver to a specific gaming PC. Mirroring accepts loopback input and forwards game packets, including driver names, to the same port on the display PC. Audio and radio history stay on each PC.

If you cannot connect, check the network adapter, IP, port and game format. Make sure Pitwall isn't in Demo only mode. If another telemetry app owns port 20777, choose another matching port. Older formats such as 2024 are unsupported. Online privacy settings can limit opponent information.

## Talk to your engineer

- Under **Radio & AI**, choose your engineer, speech rate and volume. Use **Test voice** to check output. Pitwall uses that computer’s default microphone and audio output. The built-in voices generate speech locally from recorded voice presets. Response time depends on your CPU. The timing screen keeps full precision even when a spoken gap is rounded.
- **Recorded calls** lets you play actual recordings for radio checks, yellow flags, safety cars, virtual safety cars, lap validity and DRS availability. Select a call and choose a 16-bit PCM WAV you have permission to use (mono or stereo, 8–48 kHz, up to 20 seconds and 8 MB). Use **Play recording** to check it. These files play as whole calls. Dynamic answers use the selected engineer. No voice cloning is involved. Switch off **Play my recordings** to disable all overrides.
- Enable **Hey engineer**, say those words, pause for the listening indicator and ask one question. A headset helps prevent audio feedback.
- **Wheel attached to this PC** — open **Settings → Wheel**, select the connected device, and click **Learn** next to F1 radio. Press the existing game engineer button. Then learn a different spare button for Pitwall. Your choices are remembered for this specific DirectInput device. Pressing a button in settings shows its number and driver label when available. The app rejects duplicate assignments. It cannot read or change the game's control preset, so leave that spare button unassigned in F1 25. Select **Off** for Game UDP Action to use direct buttons.
- **Wheel attached to the other PC** — assign a spare button to **UDP Action 1** in the F1 25 wheel preset. In Pitwall select the same UDP Action under **Settings → Wheel**. You can choose actions 1–12. Tap once while telemetry is live. An enabled UDP Action overrides local button input.
- You can also click the microphone, press Space when Pitwall has focus or type into the radio box. Wheel activation and wake listening are off initially. If speech fails, check Windows microphone privacy, the default input and the English speech pack.

| Ask | What Pitwall uses |
| --- | --- |
| “Gap ahead” or “Who’s behind?” | Intervals and last lap comparison |
| “Are we catching the car ahead?” | Up to three matching valid laps and the current interval |
| “What tyres is Norris on?” then “What about the driver behind?” | Driver name, position, compound and age where available |
| “Front right temperature” then “And the rear left?” | Inner temperatures by corner. Ask for surface, pressure, brake temperature or wear explicitly |
| “Best second sector” or “What was Leclerc’s last lap?” | Per-driver lap history |
| “Where am I losing time?” | Last completed splits versus personal best sectors |
| “Gap to pole?” | Fastest received lap and theoretical personal best |
| “Should I box?” | Game pit window, estimated rejoin, damage, wear and forecast |
| “How long will these tyres last?” or “Which compound should I use?” | The game's tyre set estimates, available compounds, weather and laps remaining |
| “Am I safe from elimination?” | Current time at the cutoff for Q1, Q2 or sprint qualifying, when available |
| “Fuel”, “battery”, “tyre temperatures”, “damage”, “weather” | Direct readings |
| “How should I practice a new circuit?” | Optional local AI, session context and relevant guide notes |

![Expanded Red Bull telemetry for the 2026 demo](docs/car.png)

![Qualifying timing and sector splits in the Silverstone demo](docs/qualifying.png)

![Strategy panel in a simulated race](docs/strategy.png)

**Strategy** shows pace, forecast and tyre inventory. **Telemetry** plots speed, throttle and braking. **Timing** includes lap history. **Research** searches offline driving and setup notes. For further reading see the [Traxion F1 25 setup guide](https://production.traxion.gg/f1-25-setup-guide/).

## Accuracy, privacy and limits

- This simulator companion cannot control the game. Automatic calls use thresholds. Pit, fuel and catch estimates can be affected by traffic, weather, stops and safety cars.
- Click the car for an expanded four-corner readout. The diagrams use original team colours and illustrations with the [FIA season width and wheelbase limits](https://www.fia.com/news/new-era-competition-fia-showcases-future-focused-formula-1-regulations-2026-and-beyond). Exact team CAD dimensions, sponsor marks and special liveries are outside the telemetry data. Live identities follow the game's participants. The selectable demo grids reflect [late 2025](https://www.fia.com/system/files/decision-document/2025_italian_grand_prix_-_entry_list.pdf) and [2026](https://www.formula1.com/en/latest/article/all-the-2026-f1-driver-numbers-confirmed-in-full.5rh7o9mPntG7NerzVk9onc).
- Before the app has a full game trace, markers follow lap distance on reference outlines. Pitwall samples the field's world coordinates in lap-distance order and saves a circuit trace locally once there is sufficient coverage and the geometry passes sanity checks. A game trace uses fresh world positions for the markers. The line represents the cars' path and may deviate from the centreline. The app does not draw a separate pit lane.
- Speech and optional AI run locally. AI can give incorrect advice and cannot search the web. Common calls use direct readings and calculations. Model replies are labelled **Local AI**.
- Preferences and the optional model live under `%LOCALAPPDATA%\Pitwall`. Pitwall does not save microphone audio. Imported WAVs stay under its `Recordings` folder. To remove them, close Pitwall and delete those copies. Radio history stays in memory. The app uses temporary files for local AI prompts and generated speech and tries to remove them after use. To reclaim model space, close Pitwall and remove its Qwen model folder.
- Desktop tests use synthetic UDP, simulated wheel events and synthesized speech. Additional packet tests replay short, publicly recorded game clips from [f1-game-telemetry](https://github.com/rdgonzaga/f1-game-telemetry/tree/main/tests/fixtures). This release has not been validated in an actual F1 25 session with a physical wheel, microphone or separate computers.

## Build and test

On Windows x64 open PowerShell in the project. The build uses the .NET Framework C# compiler and pinned WebView2, SharpDX and voice packages verified by SHA-256. The first build downloads about 245 MB for speech. Output goes to `dist`. Node 24 is used for unit tests only.

```powershell
.\build.ps1
node --test tests/telemetry.test.mjs tests/radio.test.mjs
.\tests\desktop.ps1
.\tests\desktop.ps1 -WithAI -WithVoice
```

The desktop test uses an isolated WebView profile, synthetic audio and UDP port 31988. The optional last command installs and tests local AI and tests the bundled voice, playback levels and a simulated WAV recording. To replay external fixtures, pass the local paths for race-2025-melbourne-lap.f1raw, race-2026-monza-finish.f1raw and race-2026-spa-wet-flashback.f1raw to `node tests/replay.mjs`.

## Credits

Pitwall code is available under the [MIT License](LICENSE). Third-party materials retain their own licences.

- [Circuit outlines by Tomislav Bacinger](https://github.com/bacinger/f1-circuits), projected to local coordinates. [Licence](app/CIRCUITS-LICENSE.md).
- [Kyutai Pocket TTS](https://github.com/kyutai-labs/pocket-tts/releases/tag/v4.0.1), English 2026-10 and prepared voice presets. See [voice credits and licences](native/Voice-credits.md) or `Voices/Voice-credits.md` in the download.
- [Lucide](https://lucide.dev/) icons and [licence](app/LUCIDE-LICENSE.txt). Inter, Barlow Condensed and IBM Plex Mono via Fontsource under the included [font licences](app/fonts).
- [SharpDX DirectInput](https://github.com/sharpdx/SharpDX) under the included [licence](native/SharpDX-LICENSE.txt). Optional [Sherpa-ONNX](https://github.com/k2-fsa/sherpa-onnx/releases/tag/v1.12.23) speech runtime with [Kokoro](https://huggingface.co/hexgrad/Kokoro-82M) voices. Both are downloaded separately from upstream.
- Microsoft WebView2 loader and managed bindings. The ZIP includes the SDK licence and notices.
- Optional [Qwen2.5 1.5B Instruct GGUF](https://huggingface.co/Qwen/Qwen2.5-1.5B-Instruct-GGUF) via [llama.cpp](https://github.com/ggml-org/llama.cpp/releases/tag/b13435). Both downloads are separate from the ZIP and verified using pinned SHA-256 digests.

Independent fan project. No affiliation with or endorsement by EA, Codemasters, Formula 1, the FIA or any team. All trademarks belong to their respective owners.
