# Game Event System 0.28

## Quick start

Studio → Game Event System → Original Game Event Lab (replaces current project after confirmation). The original geometric example contains a guard, hopper, energy token and switch. Select RIGHT and +30 ticks to activate the switch, observe the door, autonomous enemy transitions and shared variables. Reset restarts the chosen scene. Actor and door tables show live state. The full Game Engine Pro tab supports real-time play.

## Sensors

Author an enemy type and its FSM in Game Entity System first; select it here and add a transition from one state to another. Sensors are ordered per type and state. Age is the current state's saturated age before the current tick's transition. First matching sensor wins, otherwise the normal input/age FSM runs. Disabled and camera-sleeping actors do not advance. Hit is latched until the actor's next transition check, then cleared. The wall test uses the actor's next horizontal pixel; near/far compare absolute horizontal AND vertical distance to a threshold, not line of sight. The remaining conditions are grounded/airborne, contact with the player, low HP and elapsed age.

## Scene rules

The event table is ordered; multiple rules can match a single event. Enter occurs on its first tick, timer at every positive multiple of period (1–3600 ticks), switch on consumed trigger, collect on collected coin, hit on player pulse impact, death on a killed typed enemy, hurt on actual player damage, contact on active hostile overlap (even during protection). Event subjects are optional and role checked. Variables V0–V7 are shared with Visual Game Logic. Conditions: always, variable equality/at-least/less-than, score at least, door open/closed. Actions: open/close/toggle door, set/add variable (bounded ±32767), goal gate, sound. Once means successful execution once per scene entry. Door close is blocked if a live actor or the player overlaps it; a blocked once rule is not consumed. Timer retries on its next matching tick; other events retry only if triggered again.

Door coordinates are tile cells; base collision must be clear; initially closed doors cannot contain the authored start, goal or an object. Open/closed tile appearance is authored independently of collision. Multiple tiles can be controlled by separate doors/rules. Doors block both movement and projectiles. Switches use the existing consumable trigger object; not reusable pressure plates. Scene resets (including loss of a life) reset doors, variables, rules and timers. The editor saves only accepted references; object and door removal remap references.

## Native export

The optional project property eventSystem version 1 stores sensors (128), doors (32) and rules (96) with stable positional rule/door IDs. The generated game_events.h contains fixed C++ table data; game_engine.cpp implements the same order, actor sensing and collision; sketch overlays the map before drawing. Both ordinary and Runtime Loader raw/RLE exports have the same logic. Use PlatformGame.zip with Arduino IDE and VGA_esp32s3. This is an authored native game, not 6502 execution, automatic ROM decompilation or a guarantee of physical board performance. Host checks compare deterministic JS and C++ ticks using VGA API stubs. Hardware pinout, memory and timing need device validation.
