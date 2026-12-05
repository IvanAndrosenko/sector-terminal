# Sector Terminal

A top-down, turn-based logic puzzle. You are the operator. The unit on the grid has no joystick. You load short command loops onto DISK A and DISK B, then compile.

Each turn runs one socket and advances that disk's pointer. Conditions can hand the turn to the other disk. Step back rewinds the chamber, because every tick resolves in the same order: condition, action, tile effects, then lasers and sentries.

## Play

```bash
npm install
npm run dev
```

Open the local address Vite prints.

```bash
npm test
```

That runs every chamber with its intended disks.

## Controls

- Click a socket, then an instruction, to write it. Click the same instruction again to clear the socket.
- **Compile & run** restarts the chamber and plays it. **Step +1** and **Step −1** move one turn. **Reset** returns to turn 0.
- Speeds are 1×, 2×, and Instant. Ghost draws the next tick before you commit it.
- Space compiles or stops. Right arrow steps forward. Left arrow steps back. R resets.

Empty sockets wait. A blocked MOVE, an open pit, an even laser, or a sentry on your tile faults the run. The readout uses the terminal lines from the spec: `BLOCKED`, `PIT`, `SLIP -> PIT`, `LASER HIT`, `ARMOR BROKEN`.

Chambers open in order, from basic loops through lasers, oil, caches, a rewrite pad, and a patrol.
