# NES Preview (Studio 0.5)

1. In Studio 0.8.2, click **▶ Открыть и играть** and choose a local authorized .nes file: the original ROM opens in NES Preview and starts automatically. Or choose **NES Preview → ▶ Демо игры** to start the original homebrew fixture. You can still use **Открыть ROM** to analyze without running it. The analysis demo NROM is a counter program and does not display a game.
2. Select **ROM при открытии** for the snapshot taken when the ROM or embedded project was opened. Select **Рабочая ROM (CHR / HEX)** for edited bytes. The two copies are distinct, and switching sources reloads from the beginning.
3. Click **Play**. X=A, Z=B, arrows=D-pad, Enter=Start, right Shift=Select. A standard-mapped gamepad can operate player 1. Audio becomes available after user interaction. If the browser blocks audio after file selection, video still starts; use **Включить звук** to retry. Pause before changing tools; the preview also pauses automatically when switching away.
4. Use **Reset** for a power cycle, **+1 кадр** for one frame while paused, **PNG** for a local screenshot.
5. CHR painting and PRG/CHR HEX changes invalidate the edited preview so subsequent playback uses fresh bytes. Changes to separate Indexed8 VGA assets, levels or sound tracks are not automatically compiled into the ROM.

The [JSNES 3.1.0 core](https://github.com/bfirsh/jsnes/tree/v3.1.0) is vendored without dependency on an external CDN; original Apache-2.0 license and authors are retained separately from Studio's MIT license. The upstream mapper table contains 0, 1, 2, 3, 4, 5, 7, 9, 11, 34, 38, 66, 71, 79, 94, 118, 119, 140, 180, 240 and 241. This is not a guarantee that every board/submapper/game works. Preview uses NTSC timing (~60 Hz), and does not implement persistent battery saves; standard NES/Famicom ROMs only. The original interactive demo is tested in Node with the real core. Studio's static mapper support and native C++ export limits are unchanged.

No ROMs are sent to a server, and no commercial ROM is bundled. Use your own or authorized ROM files. Serve the project over HTTP/HTTPS (GitHub Pages or a local HTTP server).

## Local smoke test

From a local clone with Node.js, run `node tools/rom-smoke.mjs --demo 90` or `node tools/rom-smoke.mjs path/to/authorized.nes 600`. This invokes the same core and frame path as Preview, sends Start and Right at fixed frame numbers, and reports completed frames, sampled distinct colors, changes in sampled frames, audio peak and input SHA-256. It never exports the ROM or any frame/audio data. Successful execution only confirms this bounded session; it is not a compatibility certificate or a test of every controller path.
