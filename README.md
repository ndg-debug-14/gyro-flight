# Gyro Flight

A 3D flight game in the browser. Fly with the keyboard, or with an Arduino Nano RP2040 Connect used as a tilt controller.

**Play:** open the GitHub Pages link in Microsoft Edge or Google Chrome.

## Keyboard
- Arrow keys: pitch and roll
- A / D: yaw
- W / S: throttle
- V: camera view
- N: sound on/off
- R: restart
- Esc: menu

## Flying with an Arduino Nano RP2040 Connect (optional)
1. Install the Arduino IDE. Add the board package **Arduino Mbed OS Nano Boards** and the library **Arduino_LSM6DSOX**.
2. Open `firmware/firmware.ino` and upload it to the board.
3. Close the Arduino IDE so it releases the USB port.
4. In the game, click **Connect board**, pick the board's port and follow the 3 calibration steps.

Uses [three.js](https://threejs.org) (MIT licence, see `lib/THREE-LICENSE`).
