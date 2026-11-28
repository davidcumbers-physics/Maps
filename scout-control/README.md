# Scout Control

Browser control deck for a [Moorebot Scout](https://www.moorebot.com/). Drive with WASD / on-screen pad, watch telemetry, and optionally stream a JPEG camera topic over rosbridge.

## Modes

- **Demo** — simulated mecanum robot, sensors, and camera (no hardware).
- **Live rosbridge** — publishes `geometry_msgs/Twist` to `/cmd_vel` and subscribes to Scout sensor topics over WebSocket.

## Live setup

1. Put your computer on the Scout’s Wi‑Fi (AP mode defaults to `10.42.0.1`) or the same LAN as the robot.
2. On the Scout (or a machine bridged into its ROS graph), run rosbridge, e.g.  
   `roslaunch rosbridge_server rosbridge_websocket.launch port:=9090`
3. Optional camera: run [`moorebot-scout camera-bridge`](https://github.com/cmontella/moorebot-scout) and keep the default CompressedImage topic, or point the UI at another JPEG CompressedImage topic.
4. Open this app on the same network, choose **Live rosbridge**, enter host/port, connect.

### Motion mapping

Public controls use `[vx, vy, vtheta]` (forward m/s, left strafe m/s, CCW rad/s). Those map to Scout `/cmd_vel` as:

| Intent | Twist field |
|--------|-------------|
| Forward | `linear.y` |
| Left strafe | `-linear.x` |
| Yaw CCW | `angular.z` |

Clamped to ~0.47 / 0.2 / 2.9. Commands republish at 20 Hz while held; release or **Space** / **STOP** sends zero velocity.

### Topics used

| Topic | Role |
|-------|------|
| `/cmd_vel` | Motion publish |
| `/SensorNode/tof` | Range |
| `/SensorNode/light` | Illuminance |
| `/SensorNode/imu` | IMU |
| `/SensorNode/simple_battery_status` | Battery |
| Configurable CompressedImage topic | Camera |

ROS 1 has no authentication — only use rosbridge on a trusted, isolated robot network.

## Develop

```bash
cd scout-control
npm install
npm run dev
```

```bash
npm run build
npm run preview
```
