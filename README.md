# Gamepad Experiment v0.1.1

ChrisBot Labs — a standalone browser diagnostic workbench for USB and wireless gamepad controllers. This experiment is independent of Planet Experiment and the xArm1S robotics libraries.

It uses the browser's Gamepad API (not WebHID, WebUSB or Web Serial). No npm dependencies, CDN, back end, controller drivers supplied by the app, accounts or telemetry. The OS must recognize the receiver as a gamepad.

## Run on your Chromebook

Download and extract the ZIP. In the Linux terminal:

```sh
mkdir -p ~/code
unzip /mnt/chromeos/MyFiles/Downloads/gamepad-experiment-v0.1.1.zip -d ~/code
cd ~/code/gamepad-experiment
python3 -m http.server 8081 --bind 127.0.0.1
```

Open **http://localhost:8081** in Chrome. Plug the receiver into the Chromebook, power on the controller, and press a button while the browser tab is visible and focused. The browser may not expose devices until you interact with a controller. Do not pass the USB receiver through to the Linux container if you want to use it directly from ChromeOS Chrome.

Alternatively run `./start_server.sh` from the extracted directory. Stop the server with Ctrl+C.

### Windows

Extract the folder. If Python is installed, open PowerShell in the extracted gamepad-experiment directory and run:

```powershell
py -m http.server 8081 --bind 127.0.0.1
```

Open http://localhost:8081 in Chrome or Edge, plug in the USB dongle and press a gamepad button. If the receiver is not detected by Windows itself, try the controller tester dialog (`joy.cpl`) before diagnosing JavaScript.

### Publish

These are static files. Serve the root of the repository over HTTPS using GitHub Pages or another static web host, such as ChrisBot Labs hosting. No compilation or install step is required. Local testing uses localhost; an ordinary HTTP LAN IP is not reliably a secure context for the Gamepad API, so prefer HTTPS if accessing another host. Do not open index.html directly as a file: the JavaScript modules need an HTTP origin.

GitHub Pages: create a new repository, commit the extracted folder contents, push main and configure Pages to deploy from main / (root). The default repository name suggestion is gamepad-experiment. This tool can also live in its own subdirectory of ChrisBot Labs. 
The test files and README are not required at runtime.

## Inspect your xArm1S controller

1. Connect one wireless USB receiver and switch on its controller.
2. Press a face button so the browser detects it. Check its ID, index, mapping, axis count and button count. If mapping reads `standard`, the live diagram represents the browser's standard layout. If mapping reads Raw (or another nonstandard name), use the A0, A1, B0, B1... index tables instead. The diagram is intentionally inactive for unknown layouts.
3. Release all controls and choose **Capture idle**. Rotate both sticks through their full range and return them to center. The raw readings, min/max and captured idle readings help identify drift and noncentered axes.
4. Press all buttons and slowly squeeze both triggers. The button cards show pressed/touched state, current analog value and whether a press was observed. The report also contains button peak values.
5. Move the dead-zone slider to see the filtered axis values. Raw input is never changed. The default is 12%, applied independently per axis around zero with rescaling outside the dead zone. This is for comparing potential stick filtering, not correcting trigger/hat axes or calibrating hardware. Capture idle is a measurement, not an offset correction.
6. In Identify physical controls, select a control, release all other controls, then click **Arm capture**. Move only the chosen control substantially. For stick axes, move right/down as the label says so the reported direction records that polarity. The tool labels an input after detecting a sufficiently large change. If several candidates appear together, select the one you intend to label. The captured values are observations, not a complete controller driver. Release the control, then repeat. Use **Skip / not present** for absent controls (for example Home). Skipped controls are recorded separately from mapped controls; the next unfinished control follows the current position instead of returning to an earlier gap. Mode is listed last. Diagonal D-pad hats and unusual trigger modes may need additional manual inspection.
7. Select **Download JSON** (or **Copy report**) while the controller is still connected. The JSON includes the browser environment, controller identifier, mapping, raw/filtered axes, observed ranges, idle, button peaks, observed button presses, and physical labels. Share that report with ChatGPT for Planet Experiment's eventual controller integration.
8. Try a second receiver. Choose each controller from the device selector. Observed stats and labels are tracked independently while connected. Reloading or disconnecting discards that device's measurements and labels, so download each report first.

Poll rate is approximate browser animation-frame polling frequency, not measured USB latency or controller hardware sample rate. The gamepad ID and mapping can differ by OS, dongle and controller mode. This application reads controls only; it does not send commands to robots, change device firmware, or affect Planet Experiment.

## Analog and digital modes / different receiver firmware

Some generic gamepads have a Mode button which changes the meaning of stick, D-pad and button reports without changing the device identifier. A report from one mode cannot be assumed valid in another.

- Set **Controller mode (observed)** to Analog, Digital or Unspecified. The selection is a manual report label, not a hardware command or an automatic mode detector.
- Optionally use **Session note** to identify a particular physical receiver or robot kit.
- Download the current report before pressing the physical Mode button. Then switch the device mode, choose **New measurement**, set the changed mode label, and capture idle again. New measurement clears ranges, idle samples, button observations, physical labels and skipped controls for the selected controller after confirmation; it retains the editable mode label and note. This keeps distinct modes from contaminating one report.
- To capture the Mode button itself, use a separate exploratory measurement, because pressing Mode may alter multiple inputs at once. The app does not assume a fixed index for Mode. Explicitly choose among multiple detected candidates if necessary.
- The Gamepad API report can establish what the computer sees; it cannot establish whether a particular robot's receiver protocol or firmware is compatible.

## Troubleshooting

- Keep Chrome/Edge visible and focused and press a physical button.
- Check the controller's batteries, pairing and receiver. Verify that the OS recognizes it.
- Use localhost or HTTPS, and open the page directly rather than in an iframe.
- If a ChromeOS receiver has been assigned to Linux, release it from the VM to the host.
- Compare ChromeOS's report with Windows's report. The OS/browser can report the same physical controls differently.
- Never assume that a nonstandard receiver has analog triggers: some expose only digital values, or use shared axes.

## Source

- `index.html`: UI
- `style.css`: responsive lab dashboard
- `gamepad.mjs`: engine-independent snapshot, dead-zone, observation, capture and report functions (reusable by Planet Experiment)
- `diagram.js`: canvas visualization of the browser's standard layout
- `main.js`: poll Gamepad API, maintain device sessions, render data and export reports
- `test/gamepad.test.mjs`: dependency-free automated tests

Run the tests with Node.js (20+ recommended, no install needed):
```sh
npm test
```

## Reference

- [MDN — Using the Gamepad API](https://developer.mozilla.org/en-US/docs/Web/API/Gamepad_API/Using_the_Gamepad_API)
- [MDN — Navigator.getGamepads()](https://developer.mozilla.org/en-US/docs/Web/API/Navigator/getGamepads)
- [MDN — Gamepad.mapping](https://developer.mozilla.org/en-US/docs/Web/API/Gamepad/mapping)

## Validation

All seven automated tests passed on Node.js 24.24.0. A headless Chromium browser smoke test used injected **simulated** gamepad data to verify the waiting state, two independent connected indices, standard diagram, raw mapping, button and analog readings, adjustable dead zone, idle sample, capture and ambiguity choices, JSON download content, disconnect/fallback selection, skipping Home, capture of Mode, labeling separate measurements, reset with confirmation, and narrow viewport layout. No page errors. This environment did not have access to the physical wireless controllers; actual compatibility and mapping will be determined by the user's ChromeOS and Windows tests.
