#pragma once

// A coordinate along an 80-pixel route. No display driver is needed.
struct PlatformModel {
    int position = 0;
    int direction = 1;
    unsigned tick = 0;
    bool active = true;
    bool rider = true;
    int robot = 0;
};

inline int routeCoordinate(int origin, int target, int current, int direction, int speed) {
    const int end = direction > 0 ? target : origin;
    const int distance = end - current;
    const int magnitude = distance < 0 ? -distance : distance;
    const int delta = magnitude < speed ? magnitude : speed;
    return current + (distance < 0 ? -delta : delta);
}

inline void stepPlatform(PlatformModel& s, int speed, bool enabled, bool blink) {
    ++s.tick;
    const bool active = !blink || (s.tick - 1) % 105 < 60;
    const bool rider = s.rider && s.active && active;
    s.active = active;
    if (!active) {
        s.rider = false;
    }
    if (!enabled) {
        return;
    }
    const int next = routeCoordinate(0, 80, s.position, s.direction, speed);
    if (rider) {
        s.robot += next - s.position;
    }
    s.position = next;
    if (s.position == (s.direction > 0 ? 80 : 0)) {
        s.direction = -s.direction;
    }
}
