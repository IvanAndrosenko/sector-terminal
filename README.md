# Otherwise

A top-down puzzle. Pip is a floor robot whose joystick port was never wired. You program Pip by slotting floppy disks into a drive: if a condition is true, do one action, otherwise do another. The program runs on its own, one beat at a time.

The floppy-program idea is in honor of [Else Walker](https://supertry.itch.io/elsewalker). This game is an original top-down room set, not a port.

## Play

```bash
npm install
npm run dev
```

Then open the local URL Vite prints. `npm test` runs the room simulations. `npm run build` typechecks and builds.

## How a room works

- Coral-tabbed disks are conditions. Violet-tabbed disks are actions.
- Click a disk, then a slot. Or drag it. Click a disk that is already seated to eject it.
- **Power** starts off. Nothing moves until you switch it on. Switch it off to think.
- **Single beat** runs one instruction while the power is off.
- **Slow pace** stretches the beat.
- Falling in a pit or walking into a sweeper reboots Pip back to the start. The disks stay in the drive.
- **Hint** marks the disks that belong in the intended program. **Explain** states that program in words.

Arrow keys do nothing. Pip has no joystick.

Space toggles power. B is a single beat. R resets the room. H is the hint. M mutes the speaker.
