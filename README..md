# Dependencies
node_modules/
**/node_modules/

# Environment variables and secrets
.env
.env.*
!.env.example

# Expo
.expo/
dist/
web-build/

# Build outputs
build/
coverage/

# Logs
npm-debug.log*
yarn-debug.log*
pnpm-debug.log*

# OS and editor
.DS_Store
Thumbs.db
.vscode/

# Android and iOS generated files
android/
ios/

How the three modes work
Pass & Play: everyone shares one phone. You pick 2–4 players and their colours, and players take turns on the same screen. Each turn, the person shown in the turn banner rolls and moves.

With AI: you play one colour and 1–3 computer players get the others. A single opponent sits across the board from you. There's no AI key or internet; the computer is a simple set of rules in ludo-bot.ts:

Easy picks a random legal move.
Medium scores each possible move: captures, reaching home, getting a token out and moving forward are good.
Hard does the same but also avoids landing where an opponent could capture it and prefers safe cells.
It waits about 0.7 seconds before rolling and before moving, so you can follow what it does.

With Friends (online):

The host creates a room and gets a 6-character code; friends join with that code.
Colours are given out in join order.
When the host presses Start, the game is saved in the room in Supabase.
Only the player whose turn it is can roll or move. Their phone works out the result and saves it, and the other phones update straight away.
A version number on the room stops two phones overwriting each other.
How the game works
Goal: be the first to bring all 4 tokens home to the centre.
Leaving the yard: a token needs a 6 to come out onto its start cell.
Movement: tokens go clockwise round the 52-cell track, then up their own coloured lane to home. Home needs the exact number; if the roll is too big, that token can't move.
Captures: landing on an opponent sends their token back to its yard. Start cells and star cells are safe, so no captures happen there.
Extra roll: you roll again after a 6, a capture, or getting a token home.
Three 6s in a row: you lose the turn.
No possible move: the turn passes automatically.
How the dice work
You tap Roll Dice. The die tumbles for about 0.6 seconds, flicking through faces, then lands with a small pop.
The number is random (1–6), picked by the phone whose turn it is.
If you can move, the tokens you're allowed to move get a gold ring; tap one to move it.
If only one move is possible, you still tap it. If none are possible, the turn moves on.