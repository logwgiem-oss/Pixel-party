# Pixel Party (Minecraft Bedrock)

A behaviour-pack prototype for a flat-world classic colour-survival party game.

## Install
1. Download the repository as a ZIP from GitHub.
2. Extract the folder `PixelParty_BP`.
3. Copy that folder into Minecraft's `development_behavior_packs` directory (or package it as an MCPACK).
4. Enable **Pixel Party** in the world's Behaviour Packs.
5. Enable the Beta APIs / Script API experiment if your Bedrock version requires it.

## In-game controls
- **Set arena:** use a compass on the block at the centre of the intended arena. The generated floor is 31×31, with the clicked block's top face as its floor level.
- **Start:** use a clock. At least two players are required.
- The add-on generates concrete-colour tiles, calls a colour, removes unsafe tiles, checks for falling players, and runs repeated rounds.

## Notes
- This first repository build uses vanilla concrete blocks to avoid requiring custom resource-pack textures.
- The void shaft is bounded to 12 blocks below the arena; it does not attempt to clear the entire flat world.
- This is an initial implementation and has not been tested in a live Bedrock client. API/version compatibility and multiplayer edge cases may need fixes.
