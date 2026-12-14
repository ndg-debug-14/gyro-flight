// Nano RP2040 Connect -> USB serial flight controller
// Output line (50 Hz): "P,<pitch>,<roll>,<yawRate>\n"  (degrees, degrees, deg/s)
// Pitch: nose-up positive. Roll: right-wing-down positive.
// Hold the board flat with the USB port pointing away from you ("forward").
#include <Arduino_LSM6DSOX.h>

const float ALPHA = 0.98f;     // gyro weight in complementary filter
const unsigned long PERIOD_US = 20000; // 50 Hz

float pitch = 0, roll = 0;
float gbx = 0, gby = 0, gbz = 0;  // gyro bias
unsigned long lastUs;
unsigned long lastOut;

void calibrateGyro() {
  float sx = 0, sy = 0, sz = 0; int n = 0;
  unsigned long t0 = millis();
  while (millis() - t0 < 1000) {
    float x, y, z;
    if (IMU.gyroscopeAvailable()) {
      IMU.readGyroscope(x, y, z);
      sx += x; sy += y; sz += z; n++;
    }
  }
  if (n) { gbx = sx / n; gby = sy / n; gbz = sz / n; }
}

void setup() {
  Serial.begin(115200);
  pinMode(LED_BUILTIN, OUTPUT);
  if (!IMU.begin()) {
    while (1) { digitalWrite(LED_BUILTIN, !digitalRead(LED_BUILTIN)); delay(100); }
  }
  delay(500);
  calibrateGyro();            // keep the board still for 1 s at power-up
  lastUs = micros();
  lastOut = lastUs;
  digitalWrite(LED_BUILTIN, HIGH);
}

void loop() {
  // Serial command 'z' = re-zero gyro bias (board must be still)
  if (Serial.available() && Serial.read() == 'z') calibrateGyro();

  static float gx = 0, gy = 0, gz = 0;
  float ax, ay, az;
  if (IMU.gyroscopeAvailable() && IMU.accelerationAvailable()) {
    IMU.readGyroscope(gx, gy, gz);
    IMU.readAcceleration(ax, ay, az);
    gx -= gbx; gy -= gby; gz -= gbz;

    unsigned long now = micros();
    float dt = (now - lastUs) * 1e-6f;
    lastUs = now;

    // Accelerometer angles (board axes: X right, Y forward, Z up on the Nano RP2040 Connect
    // as printed; signs may need flipping, see AXIS_* in the web app)
    float accPitch = atan2f(-ax, sqrtf(ay * ay + az * az)) * 57.2958f;
    float accRoll  = atan2f(ay, az) * 57.2958f;

    // Integrate gyro (deg/s) and blend
    pitch = ALPHA * (pitch + gy * dt) + (1 - ALPHA) * accPitch;
    roll  = ALPHA * (roll  + gx * dt) + (1 - ALPHA) * accRoll;
  }

  if (micros() - lastOut >= PERIOD_US) {
    lastOut += PERIOD_US;
    Serial.print("P,");
    Serial.print(pitch, 1); Serial.print(',');
    Serial.print(roll, 1);  Serial.print(',');
    Serial.println(gz, 1);
  }
}

