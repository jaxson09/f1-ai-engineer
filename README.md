# Pitwall · F1 25 Race Engineer

**[Download Pitwall for Windows x64](https://github.com/jaxson09/f1-ai-engineer/releases/latest/download/Pitwall-Windows-x64.zip)** · [Release notes](https://github.com/jaxson09/f1-ai-engineer/releases/latest) · [Report an issue](https://github.com/jaxson09/f1-ai-engineer/issues)

Pitwall is a free, unofficial race engineer for F1 25. Run it beside the game or on a second PC. Ask for gaps, tyre checks and pit windows by voice or keyboard. No subscription, account or API key is required.

![Silverstone demo session with circuit map, timing tower and radio](docs/dashboard.png)

## First launch

1. Download the **Windows x64 ZIP**, extract the entire folder and open **Pitwall.exe**. Keep the DLLs and app folder next to the executable. This build is unsigned. The release includes a SHA-256 checksum.
2. Try the **Silverstone demo**. The top-right connection menu lets you preview practice, qualifying or a different circuit. Demo readings are illustrative.
3. For free-form questions, open **Settings → Radio & AI → Download model & runtime**. Allow about 1.15 GB and keep Pitwall open until installation finishes. Telemetry answers, the research guide and speech work without the model.
4. Press **F11** for full screen. Display settings include units, accent colour, tower side, map rotation, marker labels, and inner or surface tyre temperatures. Drag or zoom the map and use the target icon to reset it.

Designed for Windows 10/11 x64 with .NET Framework 4.8 and the [Microsoft Edge WebView2 Runtime](https://developer.microsoft.com/en-us/microsoft-edge/webview2/). Voice input requires an English Windows desktop speech recognizer. Local AI may also need the Microsoft Visual C++ x64 redistributable.

## Connect to F1 25

Open **F1 25 → Settings → Telemetry**. Use these settings based on the [EA F1 25 UDP specification](https://forums.ea.com/t5/s/tghpe58374/attachments/tghpe58374/f1-games-game-info-hub-en/61/4/Data%20Output%20from%20F1%2025%20v3.pdf) and [telemetry setup guide](https://www.simracingtelemetry.com/games/F12025/).

| Setting | Value |
| --- | --- |
| UDP Telemetry | On |
| UDP Broadcast Mode | Off |
| UDP IP Address | See the options below |
| UDP Port | 20777 by default, matching Pitwall |
| UDP Send Rate | 20 or 60 Hz |
| UDP Format | **2025** |

| Headset and display | Where to run Pitwall | Game destination |
| --- | --- | --- |
| Everything on one PC | Gaming PC | `127.0.0.1` |
| Headset and display on second PC | Second PC | Second PC’s LAN IPv4 shown under **Connection** |
| Headset on gaming PC, display on second PC | Both PCs | `127.0.0.1`. On the gaming PC set **Mirror to second PC** to the other PC’s LAN IPv4 and click **Apply connection**. Mute the second instance. |

Start driving and look for **Live UDP**. The receiver needs session, lap, telemetry and status packets. Driver histories may take several seconds to arrive. If core data stops for four seconds the dashboard clears until it returns.

For two PCs use a trusted private network and allow inbound UDP for Pitwall on the receiver. Avoid port forwarding. **Accept only from** restricts the receiver to a specific gaming PC. Mirroring accepts loopback input and forwards game packets, including driver names, to the same port on the display PC. Audio and radio history stay on each PC.

If you cannot connect, check the network adapter, IP, port and game format. Make sure Pitwall isn't in Demo only mode. If another telemetry app owns port 20777, choose another matching port. Formats 2024 and 2026 are unsupported. Online privacy settings can limit opponent information.

## Talk to your engineer

- Under **Radio & AI** choose a Windows voice, speed and volume. Use **Test voice** to check output. Pitwall uses that computer’s default microphone and audio output.
- Enable **Hey engineer**, say those words, pause for the listening indicator and ask one question. A headset helps prevent audio feedback.
- In your F1 25 wheel preset, assign a button to **UDP Action 1**. Pick the same action in Pitwall. You can choose actions 1–12. Tap once while telemetry is live to ask one question.
- You can also click the microphone, press Space when Pitwall has focus or type into the radio box. Wheel activation and wake listening are off initially. If speech fails, check Windows microphone privacy, the default input and the English speech pack.

| Ask | What Pitwall uses |
| --- | --- |
| “Gap ahead” or “Who’s behind?” | Intervals and last lap comparison |
| “Are we catching the car ahead?” | Up to three matching valid laps and the current interval |
| “Where am I losing time?” | Last completed splits versus personal best sectors |
| “Gap to pole?” | Fastest received lap and theoretical personal best |
| “Should I box?” | Game pit window, estimated rejoin, damage, wear and forecast |
| “Fuel”, “battery”, “tyre temperatures”, “damage”, “weather” | Direct readings |
| “How should I practice a new circuit?” | Optional local AI, session context and relevant guide notes |

![Strategy panel in a simulated race](docs/strategy.png)

**Strategy** shows pace, forecast and tyre inventory. **Telemetry** plots speed, throttle and braking. **Timing** includes lap history. **Research** searches offline driving and setup notes. For further reading see the [Traxion F1 25 setup guide](https://production.traxion.gg/f1-25-setup-guide/).

## Accuracy, privacy and limits

- This simulator companion cannot control the game. Automatic calls use thresholds. Pit, fuel and catch estimates can be affected by traffic, weather, stops and safety cars.
- Markers follow lap distance along approximate circuit outlines. They do not show lateral motion or a separate pit lane. Start points, sector boundaries and reverse layouts can differ from the game.
- Speech and optional AI run locally. AI can give incorrect advice and cannot search the web. Common calls use direct readings and calculations. Model replies are labelled **Local AI**.
- Preferences and the optional model live under `%LOCALAPPDATA%\Pitwall`. Pitwall does not save microphone audio. It keeps radio history in memory and writes temporary text prompts with session data during local inference. It attempts to remove these after each answer. To reclaim model space, close Pitwall and remove its Qwen model folder.
- Desktop tests use synthetic UDP and synthesized speech. This release has not been validated in an actual F1 25 session with a physical wheel, microphone or separate computers.

## Build and test

On Windows x64 open PowerShell in the project. The build uses the .NET Framework C# compiler and a pinned WebView2 SDK verified by SHA-256. Output goes to `dist`. Node 24 is used for unit tests only.

```powershell
.\build.ps1
node --test tests/telemetry.test.mjs
.\tests\desktop.ps1
.\tests\desktop.ps1 -WithAI
```

The desktop test uses an isolated WebView profile, synthetic audio and UDP port 31988. The optional last command installs and tests the same AI model used by the app.

## Credits

Pitwall code is available under the [MIT License](LICENSE). Third-party materials retain their own licences.

- [Circuit outlines by Tomislav Bacinger](https://github.com/bacinger/f1-circuits), projected to local coordinates. [Licence](app/CIRCUITS-LICENSE.md).
- [Lucide](https://lucide.dev/) icons and [licence](app/LUCIDE-LICENSE.txt). Inter, Barlow Condensed and IBM Plex Mono via Fontsource under the included [font licences](app/fonts).
- Microsoft WebView2 loader and managed bindings. The ZIP includes the SDK licence and notices.
- Optional [Qwen2.5 1.5B Instruct GGUF](https://huggingface.co/Qwen/Qwen2.5-1.5B-Instruct-GGUF) via [llama.cpp](https://github.com/ggml-org/llama.cpp/releases/tag/b13435). Both downloads are separate from the ZIP and verified using pinned SHA-256 digests.

Independent fan project. No affiliation with or endorsement by EA, Codemasters, Formula 1, the FIA or any team. All trademarks belong to their respective owners.
