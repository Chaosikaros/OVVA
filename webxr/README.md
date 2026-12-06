# OVVA WebXR

Open the browser edition at [https://chaosikaros.github.io/OVVA/webxr/](https://chaosikaros.github.io/OVVA/webxr/).

This folder is a standalone, bilingual browser implementation of the OVVA recognition task. The default language is English. The language switch also updates headset instructions, result interpretation, figures and the PNG export. All application assets and aggregated study data are local. There is no account, analytics, backend or public score upload.

## Run on a computer

With Node.js 22 or newer, run the following from this folder. No npm packages or build step are required.

```powershell
npm start
```

Open [the local app](http://127.0.0.1:4173/). It checks for a native immersive VR session first. With an active headset, choose **Enter VR**. On a desktop with a mouse or trackpad, hover support and WebGL, choose **Start desktop simulation** for a stereo Quest 3 preview. OVVA loads the bundled IWER runtime only when you start this mode. Connect a headset and reload the page to check again. **2D practice** uses enlarged targets and on-screen controls on a monitor or phone. Its numbers do not measure headset acuity. **Paper reference** works before starting a test. If the browser blocks XR access, the page offers 2D practice. Completed runs, including raw answers, are saved in IndexedDB. Open **History** to revisit a report, delete a run or import a previous OVVA raw JSON. Each browser profile and origin (scheme, host and port) has separate storage. There is no automatic upload or expiry. Private browsing, browser storage eviction or clearing site data can remove records. Keep JSON backups. The app reports write failures and still offers downloads. Unfinished sessions and bundled demo views are not saved.

### Manage saved results

Open **History** and check the tests you want, or choose **Select all**. The selection count shows how many records each action will affect.

| Export format | Contents |
| --- | --- |
| Complete archive (ZIP) | A 1920 × 1080 PNG result card per test in `cards/`, plus `history.json`, `summary.csv` and `trials.csv`. The cards use the language displayed when you start the export. |
| Raw backup (JSON) | The selected complete records, including metadata and raw answers. Choose **Import OVVA JSON** on this or another device to restore them. For a ZIP, extract and import `history.json`. Sessions already saved with the same start timestamp are skipped. |
| One row per test (CSV) | Start and end times, test mode, viewing eye, headset, central logMAR, search limit and peripheral correct/valid counts. |
| One row per answer (CSV) | Individual trial responses, validity and recorded rendering dimensions. Join this table to the summary by the UTC `started` timestamp. |

**Delete selected** shows the number of tests to be removed. Confirming permanently deletes those reports and raw answers from this browser at this address. A previously downloaded backup stays on disk. Export it before deleting any results you need to keep.

## Deploy to GitHub Pages

1. In the GitHub repository, open **Settings → Pages → Build and deployment → Source** and select **GitHub Actions**.
2. Push the WebXR files and [Pages workflow](../.github/workflows/pages.yml) to `main`, or run **Deploy OVVA WebXR to Pages** manually from the Actions tab on `main`.
3. Open the HTTPS URL shown in the completed deployment. All three modes use the same address. An immersive session starts when the user clicks **Enter VR**.

The workflow tests the app and publishes only the [listed public files](tools/public-files.mjs), including the recording and its synthetic exports. Unity assets, developer tools, local test outputs and certificates are excluded. To create the same static site locally, run `npm run build:pages` in this folder. The command prints its output directory. Serve its contents over HTTPS on any static host. Storage is per origin, so switching from a LAN address to Pages starts a separate history. To bring an earlier run across, export its JSON and import it from **History**.

## Run on a headset

* For a supported PC VR browser, connect the headset, start the XR runtime, open the local app, and choose **Enter VR**.
* For a standalone headset, serve the output of `npm run build:pages` on trusted HTTPS and open that URL in the headset browser. Relative URLs support hosting under a subdirectory.
* On an Android headset with USB debugging already enabled and authorized, another development option is `adb reverse tcp:4173 tcp:4173`. Keep the local server running, then open `http://localhost:4173/` in the headset browser. After testing, remove the mapping with `adb reverse --remove tcp:4173`.
* Opening the HTML from disk or using the PC’s ordinary LAN HTTP address will not provide a working remote immersive session. Use a browser with `immersive-vr` support. See [MDN’s XR session documentation](https://developer.mozilla.org/en-US/docs/Web/API/XRSystem/requestSession).

### Share this Windows PC on Wi-Fi

Connect both devices to the same trusted LAN. From the `webxr` directory, run the command below with the PC's current private Wi-Fi IPv4 address. This mode uses Node and Python with the `cryptography` package (version 42 or newer).

```powershell
node tools/serve.mjs --lan 192.168.8.111
```

Port 8080 serves HTTP for desktop practice. Port 8443 serves HTTPS for standalone headsets. Both listeners bind only to that adapter address and accept clients on its IPv4 subnet. The app and bundled demo are shared. Development files and private keys are excluded. Press Ctrl+C to stop both listeners.

For headset HTTPS, transfer the public `ovva-lan-ca.cer` from `%LOCALAPPDATA%\OVVA\lan\<IP>\` to the test device. It is also available at `http://<IP>:8080/ovva-lan-ca.cer`. Before manually trusting it, compare its SHA-256 fingerprint with the one printed on this PC at startup. Open `https://<IP>:8443/` in a WebXR-capable headset browser after the device trusts the certificate. Remove the test CA after use. The server key stays on this PC and the CA signing key is discarded. The certificate lasts 30 days. A changed IP or a renewal requires trusting the new CA. If the headset does not allow user-installed CAs, use the authorized USB option above. If even the HTTP page fails to load, check Wi-Fi client isolation and the inbound firewall rule for Node.

| Action | Headset controller | Keyboard / desktop |
| --- | --- | --- |
| Continue, start a ring, accept a central round, leave the final XR summary | Trigger | Space or on-screen button |
| Answer the side toward which E opens | Deflect thumbstick or touchpad, then release to center | Arrow keys or four direction buttons |
| Repeat a central round after an accidental press | Grip or stick left at the review prompt | Backspace or Repeat round |
| Finish before an outer ring with an unseen position | Grip or stick left at ring preview | Backspace or Outside view |

A controller with directional axes or a keyboard is required for the four-way responses. Eyes are rendered separately. In a single-eye condition the other viewport is cleared to black. Gaze-only input is not implemented.

## Inspect or repeat the Quest 3 simulation

[Watch the full walkthrough](examples/recorded-demo/walkthrough.mp4) or use the [local video player](http://127.0.0.1:4173/examples/recorded-demo/). This continuous, silent screen recording has Chinese action captions. It starts at setup and shows the headset fit, instructions, central threshold, peripheral rings, in-headset result card, exports and paper comparisons. The [interactive report for this recording](http://127.0.0.1:4173/?example=video#body), [1920 × 1080 card](examples/recorded-demo/result-card.png), [stereo view](examples/recorded-demo/stereo-result.png), [detailed report](examples/recorded-demo/report.png), [JSON](examples/recorded-demo/session.json) and [CSV](examples/recorded-demo/trials.csv) all use the same run.

To make a new recording, start the IWER server below, make the Node module `playwright` available to the recorder, install its FFmpeg helper with `playwright install ffmpeg`, and put Chrome and a system `ffmpeg` with libx264 on the machine. Run `node tools/record-demo.cjs D:\AI\OVVA-WebXR\recordings`. The intermediate WebM stays in that directory. The script replaces the bundled recording and its matching exports in `examples/recorded-demo/`. Target directions and locations are randomized each run.

[Open the recorded interactive report](http://127.0.0.1:4173/?example=iwer#body) with the regular local server running. The [raw JSON](examples/iwer-quest3/session.json), [trial CSV](examples/iwer-quest3/trials.csv), [report PNG](examples/iwer-quest3/report.png) and [stereo capture](examples/iwer-quest3/stereo-finish.png) are from the same scripted run. No simulator is needed to inspect them.

The desktop simulation uses Meta’s [Immersive Web Emulation Runtime](https://github.com/meta-quest/immersive-web-emulation-runtime) with the stereo Quest 3 preset. The same simulator works on Pages and localhost without an extension or a CDN. Developers can force this mode on a separate loopback port for automated replay by running the following command in this folder.

```powershell
node tools/serve.mjs --iwer 'D:\AI\OVVA-WebXR\iwer-2.9.2\package'
```

Open [the simulator](http://127.0.0.1:4174/), choose **Start desktop simulation** and use the keyboard shortcuts in the table above. To reproduce on another machine, unpack the official `iwer@2.9.2` npm tarball and pass its extracted `package` directory to the same command. For automated replay, use Playwright CLI in the output directory as described below, with `run-code --filename ../../tests/iwer.browser.cjs`. This script reads the generated target orientations and drives IWER’s virtual right trigger, thumbstick and grip. It leaves the target generator and scoring rules unchanged.

The scripted central response switches from correct to incorrect above 1.5 m. The three outer rings receive 7/8, 6/8 and 5/8 correct answers, then the scripted grip stops before 45°. The resulting 0.299 logMAR and 75% describe the scripted inputs. The example is labeled as simulated in both languages and has no benchmark rank. OVVA sets this label whenever it starts its built-in simulator. When using a third-party extension on the regular app, the standard does not reliably distinguish emulated hardware.

### What the runtime reports

**Comparing WebXR with the Unity PC version.** Even on the same headset, the browser or XR runtime can cap the render resolution below what the native Unity PC version can achieve. Selecting 500% requests the highest scale offered by this app. Check the actual per-eye pixel dimensions on the result card when comparing the two versions.

**XR render scale** in Test setup accepts integer percentages from 10% to 500%. Dragging within four percentage points of a multiple of 50 snaps to that mark. The numeric input and keyboard allow exact settings. The default is 100% of the runtime's recommended framebuffer width and height. Each new immersive session passes the selected factor to [XRWebGLLayerInit.framebufferScaleFactor](https://www.w3.org/TR/webxr/#dom-xrwebgllayerinit-framebufferscalefactor). At 500% the request covers 25 times as many pixels. This can exceed GPU memory or impair frame rate. A runtime may round or clamp the request. If it refuses to allocate a layer, the app asks the user to choose a lower setting. The request stays fixed during the run. Start a new session to compare settings. Desktop practice and the paper reference filters do not use it.

Check the measured per-eye pixels during fitting or on the result card. The detailed report and its PNG include both the request and measured sizes. JSON records the request as `meta.rendering.framebufferScaleFactor` and its implementation as `scaleMethod`. For new XR sessions, each answer also stores the last observed framebuffer and viewports in `trials[].renderPixels`. The CSV includes those per-answer dimensions and the requested scale. Previously recorded videos and exports remain as captured.

**Desktop IWER preview.** The browser-only backend in IWER 2.9.2 uses the window size and ignores the layer scale argument. The desktop simulator therefore resizes the WebGL canvas backing buffer, keeping its on-screen size fixed. This is labeled `iwer-canvas` in exports. Headset sessions use `webxr-layer`. In the same 1600 × 900 browser window, the measured pixels per eye were:

| Requested width and height | Each eye in the adapted IWER preview |
| --- | --- |
| 50% | 400 × 450 |
| 75% | 600 × 675 |
| 100% | 800 × 900 |
| 125% | 1000 × 1125 |
| 150% | 1200 × 1350 |
| 200% | 1600 × 1800 |

The control runs with the preview adapter disabled both measured 800 × 900 per eye at 50% and 150%. To reproduce the comparison, run `tests/scale.browser.cjs` using the Playwright workflow below against the IWER server on port 4174. Physical headset results depend on the browser and runtime.

During each visible XR frame with a pose, OVVA reads [the XR layer framebuffer dimensions](https://developer.mozilla.org/en-US/docs/Web/API/XRWebGLLayer/framebufferWidth) and the [viewport for each view](https://developer.mozilla.org/en-US/docs/Web/API/XRWebGLLayer/getViewport). The latest observed sizes go to `meta.rendering.framebuffer` and `meta.views`. These are render-target pixels. They can differ from physical panel resolution, and a viewport can be smaller than the layer. IWER returned a 1600 × 900 framebuffer and two 800 × 900 viewports in one session. With the same preset and a 1280 × 720 window, a second session returned 640 × 720 per eye.

The [WebXR Device API](https://www.w3.org/TR/webxr/#xrsession-interface) does not expose a reliable headset make/model field. A native headset session records a user-selected, user-entered or unspecified model in `meta.deviceSource`. The desktop simulation exports `emulator-preset` and the explicitly configured preset. The [input source profiles](https://developer.mozilla.org/en-US/docs/Web/API/XRInputSource/profiles) are recorded separately in `meta.inputSources` for controller diagnostics.

## Protocol and interpretation

The port follows `Assets/OVVA/Scripts/OVVATestController.cs`, `OVVAGenerator.cs`, `InstructionManager.cs`, and the published Study 3 method. The calibration field, ring preview, randomized target order and orientations, retry after an input mistake, and field-of-view stopping prompt are available inside the headset.

* In the central stage, eight E positions surround fixation at 2.5° eccentricity. Bisection begins at 3 m with bounds of 0 and 6 m. A perfect round moves the lower bound. One error ends the round and moves the upper bound upon acceptance. A retry retains the previous bracket and archives the superseded responses as invalid.
* The central stage stops when the bracket width is below 0.01 m. The last tested distance is held throughout the peripheral stage, as in the Unity test. Central logMAR is the base-10 logarithm of the gap’s visual angle in arcminutes. The gap is 0.0008726646 m and the E is five gaps wide. The web implementation uses standard arcminute conversion instead of copying the minute/second arithmetic in Unity’s `DegreeToVisualAngleFloat`. At 3 m the result is approximately 0 logMAR. A boundary-limited central result is labeled and excluded from ranking.
* Peripheral rings begin at 15° full angular diameter and increase in steps of 10° through 175° unless the participant ends earlier. The eight positions lie on a circle in azimuth/elevation coordinates. Additional repetitions are extra complete eight-answer passes at each diameter. A new ring is previewed before accepting answers. Exiting because a letter is out of view adds no guesses or zeros to the report.
* The immersive renderer uses head-relative metre-scale, camera-facing, mipmapped tumbling E textures with the stereo eye transforms and projection matrices supplied by WebXR. The 2D practice mode uses enlarged targets on a flat illustration. The Unity and browser rendering pipelines have not been cross-calibrated. Fit, runtime, resolution, optics and eyesight affect the result.
* The spatial map displays the **fraction of incorrect responses** at each sampled position. Empty cells are unmeasured. The curves display correct responses divided by attempts on each ring. The reference paper’s eight-answer outer rounds give the same ratio as its mean round accuracy. Both charts offer expandable numerical tables. With few repetitions, an individual spatial cell can easily be 0% or 100%.

## Study reference and ranking

[Wang et al., IEEE TVCG 2024](https://doi.org/10.1109/TVCG.2024.3372127), Study 3. The bundled `data/study3.json` contains 36 device × resolution × eye groups, based on 360 sessions from 30 participants. The source devices are Pimax Crystal, Quest 2 and Quest Pro. Conditions A–D represent device-specific per-eye render resolutions. The paper reference tab starts with all resolutions and eye conditions pooled. Opening a finished report initially matches the chart eye to the test and selects the test headset when it is a paper device. You may change chart filters independently.

The plot bundle contains aggregated correct/total counts for each diameter and azimuth/elevation direction, per-condition render dimensions, and sorted anonymous central logMAR scores. No participant IDs, names or source recordings are included. All-device curves use the three headset groups separately. The selected reference headset controls the side-by-side heatmap. For a selected resolution the curves use each headset’s own condition A, B, C or D.

The center-vision boxplot uses the Study 3 analysis folder’s A–D resolution grouping across all headsets and eye conditions, with 90 values per box. The published Fig. 7 uses scatterplots with regressions. This boxplot is an alternative view of the same central scores. The median and linear-interpolated quartiles follow the ggplot2 convention. Whiskers end at the most extreme observations within 1.5 interquartile ranges. Local headset tests use a separate column on the same scale, since a WebXR percentage does not establish one of the paper's nominal resolution conditions. The highlighted diamond and guide mark the open report.

Overall rank is **1 + the number of sessions with strictly lower central logMAR**, rounded to 0.001 for ties. It pools all 360 paper sessions and eligible local headset runs across devices, resolutions and eye conditions. It includes each local run once by its start timestamp. Practice, simulator, unfinished and search-limit sessions do not enter the rank or overlay. Chart filters do not change these comparisons. This is a session ranking, not a population estimate. No other device's private results are fetched.

In immersive mode the full Unity-style card and its return prompt are fit as a unit inside the central 64% of each eye's reported viewport. The binocular fit accounts for asymmetric and canted projections. The card spans at most 40° horizontally and the downloadable card retains its original 1920 × 1080 pixels.

### Reproduce the bundled data

```powershell
python tools/import_reference.py "D:\大学文档\VR passthrough\正式实验3"
```

The generator uses the Python standard library. It reads `rawData.csv` (peripheral answers, 3D coordinates, device, resolution and eye), projects each answer back to its horizontal/vertical angular slot, and extracts one central value per participant/device/resolution/eye. The historical raw `va` field is decimal acuity and is converted using `-log10(va)`. The similarly named summary `OVVA.csv` field is already logMAR. The importer verifies its score multiset against that summary and checks every pooled curve point against `all_devices_accuracy.csv`, the input to `fovAccuracy.m`. The source column called `halfFOV` in these files records full ring diameter. Participant recordings and the external data folder are unnecessary at runtime.

## Downloads

* **Card PNG** saves the 1920 × 1080 result card shown inside both eyes on completion and at the top of the web results. It follows the [original panel](../attachments/ReadMe/media/image3.png), [single-session processor](../Assets/OVVA/Scripts/OVVADatasetBatchProcessing.cs) and [heatmap renderer](../Assets/OVVA/Scripts/OVVAHeatMapGenerator.cs). It shows a −1 to +1 logMAR scale, the numeric score to four decimals, headset, measured per-eye viewport, viewing eye and configured extra outer-ring repetitions. The headset field keeps its manual or emulator-preset provenance in the raw data. Unity's vision labels describe the scale and have no diagnostic use.
* The card uses a fixed ±90° angular map. Only accepted peripheral answers are plotted. At each tested location the number of incorrect answers is divided by the largest count in this run. Green means zero, white half the maximum, red the maximum, and black unsampled. An all-correct field stays green. With no peripheral responses, the browser keeps the central measurement and labels the empty field. In the paper comparison below the card, colors show errors divided by attempts.
* **Report PNG** renders a portable detailed sheet with the selected language, active reference settings, visible charts and optional interpretation.
* **JSON** retains the run mode, eye, device, repetitions, timestamps, per-eye viewport sizes when available, final search bracket, boundary flag, per-round bounds, trial records, response latency, and invalidated attempts.
* **CSV** contains one row per answer including the expected and reported direction, correctness, trial position in metres, ring diameter, angles, timing and validity. Positions use WebXR coordinates, with +X right, +Y up and −Z forward. Stage 1 is central. Stage 2 is peripheral. Durations are browser input intervals and include display/input latency. Session and calibration metadata are available in JSON.

## Verification

Run `npm test` for deterministic protocol, ranking, geometry, export and source-data checks. Run the desktop and synthetic XR checks below against the regular server from `output/playwright/`. They export temporary files there. The XR check installs a **synthetic stereo runtime** in the test browser only. The additional IWER check described above uses the official runtime on port 4174.

```powershell
New-Item -ItemType Directory -Force output/playwright | Out-Null
Set-Location output/playwright
npx --package @playwright/cli playwright-cli -s=ovva open http://127.0.0.1:4173/ --browser chrome
npx --package @playwright/cli playwright-cli -s=ovva run-code --filename ../../tests/desktop.browser.cjs
npx --package @playwright/cli playwright-cli -s=ovva run-code --filename ../../tests/xr.browser.cjs
npx --package @playwright/cli playwright-cli -s=ovva close
```

To check the Pages layout locally, build into a new directory named `OVVA` with `npm run build:pages -- <parent>/OVVA`. Serve the parent directory with a static HTTP server on localhost. Open its `/OVVA/` URL in a fresh desktop Chrome session with Playwright CLI and run `tests/pages.browser.cjs` using `run-code --filename`. This check completes a stereo simulation, opens the recorded report and verifies native XR selection, touch controls and fallback when XR access is blocked.

In a separate fresh Playwright session at the same URL, run `tests/history-bulk.browser.cjs` to check the mobile repository link, selection in both languages, all four bulk export formats, ZIP contents, deletion and JSON restoration. The test imports three synthetic records in that temporary profile.

Before research use, verify on each target headset that the central E is visible at appropriate distances, openings match controller directions, the selected eye is masked correctly, all letters remain stationary relative to the head, the eight-letter preview allows a reliable field-limit decision, and the exported viewport sizes are recorded. Compare repeated measurements on the same participant, headset and resolution against Unity before pooling results across implementations.

