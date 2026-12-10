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

# Rewards and achievements

Players earn coins and diamonds in six ways. Rewards never give XP or leaderboard points, except the place points a finished match earns.

| Source | When | Claimed |
|---|---|---|
| Welcome gift | First time a new player's stats are created | Automatically, once |
| Match rewards | Every finished match | Automatically |
| Daily login | Once per day | Claim button on the Rewards screen |
| Daily missions | Reset at midnight | Claim button on the Rewards screen |
| Weekly missions | Reset on Monday | Claim button on the Rewards screen |
| Achievements | Once per achievement, ever | Claim button on the Achievements screen |

Days and weeks follow the phone's local time: a day starts at midnight, a week starts on Monday at 00:00.

## Welcome gift

500 coins + 1 diamond, given once when a new player first opens a screen that loads their stats.

## Match rewards

Paid when a match finishes, by finishing place. Pass & Play pays the first seat (the phone's owner). Leaving a match early pays nothing.

| Place | Pass & Play | With AI | Online (With Friends) |
|---|---|---|---|
| 1st | 30 coins, 1 diamond, 10 pts | 50 coins, 2 diamonds, 25 pts | 100 coins, 3 diamonds, 100 pts |
| 2nd | 20 coins, 1 diamond, 5 pts | 30 coins, 1 diamond, 15 pts | 60 coins, 2 diamonds, 50 pts |
| 3rd | 10 coins, 1 diamond, 3 pts | 15 coins, 1 diamond, 8 pts | 35 coins, 1 diamond, 25 pts |
| 4th | 5 coins, 1 diamond, 1 pt | 5 coins, 1 diamond, 3 pts | 20 coins, 1 diamond, 10 pts |

## Daily login (Rewards screen)

A 7-day cycle. Claim once a day to move to the next day.

| Day | 1 | 2 | 3 | 4 | 5 | 6 | 7 |
|---|---|---|---|---|---|---|---|
| Reward | 50 | 75 | 100 | 125 | 150 | 200 | 250 + 1 diamond |

- Claiming on consecutive days moves through the cycle. After day 7 it starts again at day 1.
- Missing a day restarts the cycle at day 1.
- The Login Streak panel shows how many days in a row you have claimed.

## Daily and weekly missions (Rewards screen)

Progress comes from the matches you finish that day or week. Matches you left early don't count.

Daily missions (reset at midnight):

| Mission | Reward |
|---|---|
| Play 1 match | 30 coins |
| Play 3 matches | 50 coins |
| Win 1 match | 50 coins |
| Capture 3 opponent tokens | 40 coins |

Weekly missions (reset on Monday):

| Mission | Reward |
|---|---|
| Play 10 matches | 150 coins |
| Win 5 matches | 200 coins |
| Capture 15 opponent tokens | 150 coins |
| Complete all daily missions on 3 different days | 1 diamond |

- A finished mission shows a Claim button. A mission you don't claim before the reset is lost.
- Each mission can be claimed once per day (daily) or once per week (weekly).

## Achievements (Achievements screen)

30 lifetime milestones in three categories. Open the screen from the Achievements tile on Home or from Profile.

### Gameplay (12)

| # | Achievement | Requirement | Coins | Diamonds |
|---|---|---|---|---|
| 1 | First Victory | Win your first match | 500 | 0 |
| 2 | Rolling Master | Roll a six 50 times | 200 | 0 |
| 3 | Dice Expert | Roll a six 200 times | 400 | 1 |
| 4 | Lucky Dice | Roll three sixes in a row | 150 | 0 |
| 5 | First Capture | Capture your first opponent token | 100 | 0 |
| 6 | Token Hunter | Capture 25 opponent tokens | 250 | 1 |
| 7 | Predator | Capture 100 opponent tokens | 500 | 2 |
| 8 | Home Runner | Get 10 tokens safely home | 250 | 1 |
| 9 | Safe Master | Get 50 tokens safely home | 500 | 2 |
| 10 | Match Player | Complete 10 matches | 200 | 0 |
| 11 | Match Veteran | Complete 50 matches | 500 | 1 |
| 12 | Ludo Legend | Complete 100 matches | 1,000 | 2 |

### Win Streak (6)

| # | Achievement | Requirement | Coins | Diamonds |
|---|---|---|---|---|
| 13 | Winning Start | Win 2 matches in a row | 150 | 0 |
| 14 | Win Streak III | Win 3 matches in a row | 300 | 1 |
| 15 | Hot Streak | Win 5 matches in a row | 500 | 1 |
| 16 | Unstoppable | Win 7 matches in a row | 750 | 2 |
| 17 | Dominator | Win 10 matches in a row | 1,000 | 3 |
| 18 | Perfect Champion | Win 15 matches in a row | 1,500 | 5 |

### Special (12)

| # | Achievement | Requirement | Coins | Diamonds |
|---|---|---|---|---|
| 19 | Social Player | Play 10 matches with friends | 200 | 0 |
| 20 | Friendly Champion | Win 10 matches with friends | 400 | 1 |
| 21 | Home Champion | Win 10 Pass & Play matches | 300 | 1 |
| 22 | AI Slayer | Win 10 matches against AI | 400 | 1 |
| 23 | Online Warrior | Win 10 online matches | 500 | 2 |
| 24 | Online Champion | Win 50 online matches | 1,000 | 3 |
| 25 | All-Rounder | Win 5 matches in each of the 3 modes (shown as x/15) | 500 | 2 |
| 26 | Regular Player | Play on 3 different days | 150 | 0 |
| 27 | Dedicated Player | Play on 7 different days | 300 | 1 |
| 28 | Loyal Player | Play on 30 different days | 750 | 2 |
| 29 | Comeback King | Win a match after an opponent captured one of your tokens | 300 | 1 |
| 30 | Royal Champion | Win 100 online matches | 2,000 | 5 |

### How progress is counted

- Only completed matches count. A match you leave early counts as neither a win nor a loss, and it doesn't break a streak.
- A win means finishing 1st. In Pass & Play, it means the first seat (the phone's owner) finished 1st.
- A completed loss resets the win streak to 0. Win Streak achievements use your best streak, so they stay unlocked after a streak ends.
- "With friends" means human opponents: Pass & Play on one phone, or an online room. "Online" means online rooms only, so an online win counts towards both.
- Sixes, triple sixes, captures, tokens home and comebacks are counted for your own colour (the first seat in Pass & Play).
- A day counts as played when you complete at least one match that day.

### States on each card

| State | What the card shows |
|---|---|
| Locked (no progress yet) | Faded badge with a lock, the requirement, the reward and 0/target |
| In progress | Progress bar and count, e.g. 28/50 |
| Completed | Gold border and a Claim button |
| Claimed | Green tick and "Claimed" |

The summary at the top shows how many achievements are unlocked (completed or claimed) out of 30, the percentage, and how many rewards are ready to claim.

### Rules

1. Each achievement unlocks once. Progress only goes up, so an unlocked achievement can never lock again.
2. Each reward can be claimed once. The claim is saved in `reward_claims` with period `once` and key `achievement:<key>`. The table's primary key rejects a second claim, even from another phone, before any coins are added.
3. Only one claim runs at a time on the screen, so two claims never update the wallet together.
4. Claiming adds coins and diamonds only, never XP or leaderboard points.

## Where it is stored (Supabase)

| Table | Holds |
|---|---|
| `game_results` | One row per match (a duplicate save of the same game is rejected) |
| `player_stats` | Wallet (coins, diamonds) and lifetime totals |
| `reward_claims` | Every claim: welcome, login days, missions, achievements |
| `achievement_progress` | Lifetime achievement counters: matches and wins per mode, sixes, triple sixes, captures, tokens home, comeback wins, current and best win streak, days played |

Run `supabase/migrations/0007_create_achievement_progress_table.sql` before using the Achievements screen.

The `achievement_progress` row is updated after each saved match, only when that match was newly saved, so a match can't be counted twice. Players who played before achievements existed get their row filled from their match history the first time it is needed. Their wins, matches, captures, streaks and days carry over. Sixes and comebacks start from zero because older matches didn't record them.

## Code

- `mobile/src/services/player-service.ts`: match rewards, login rewards, missions, and the achievement list, counters and claims.
- `mobile/src/game/ludo-rules.ts`: counts each player's sixes, triple sixes and times captured during a match.
- `mobile/src/app/rewards.tsx`: daily login and missions screen.
- `mobile/src/app/achievements.tsx`: achievements screen.

Known limitation: there is no server or RLS yet, so each phone works out its own results and progress and writes them itself. These counts should move to the server when one exists.
