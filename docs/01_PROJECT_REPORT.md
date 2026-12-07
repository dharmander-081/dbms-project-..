# eSports Tournament Management System — DBMS Design & Normalization Report

> **System Overview:** **ArenaDB** — a Third Normal Form (3NF) MySQL 8.0 relational database and operational dashboard for managing competitive gaming profiles, teams, tournaments, matches, leaderboards, and prize pools.

---

## 1. Project Description & Objectives

### 1.1 Problem Statement
Competitive online gaming platforms host multi-round tournaments across diverse game genres, requiring accurate management of individual players, team rosters, tournament registrations (both solo and team-based), match schedules, round-by-round scores, leaderboards, prize pool payouts, and historical performance records. Without a properly normalized relational database, platforms suffer from duplicate player/team data, inconsistent tournament standings, broken match histories when rosters change, and update anomalies during scoring and prize distribution.

### 1.2 Objectives
1. **Model Complete Tournament Lifecycle:** Track tournaments from registration and seeding through scheduled rounds, match scoring, final rankings, and prize pool payouts.
2. **Support Dual Participation Modes:** Allow both **individual players (`SOLO`)** and **formed squads (`TEAM`)** to compete across multiple games and tournaments without schema duplication.
3. **Preserve Historical Integrity:** Maintain roster membership history (`team_members` with `joined_on` / `left_on` / `is_active`) and full per-match performance records (`match_results`).
4. **Enforce 3NF Normalization & Data Integrity:** Eliminate transitive and partial dependencies, and enforce strict domain, entity, and referential integrity using Primary Keys, Foreign Keys, `UNIQUE`, `CHECK`, `ENUM`, and `NOT NULL` constraints in MySQL 8.0.
5. **Demonstrate Practical SQL & Transactions:** Provide 22 analytical and operational SQL queries plus ACID transactions for atomic match result recording and prize awarding.
6. **Deliver a Functional Database-Driven Web Application:** Provide a Node.js + Express + MySQL application implementing full CRUD, search/filtering, leaderboard reporting, and live transaction execution.

---

## 2. Entity Identification & Justified Table Design (10 Base Tables)

Every table in the schema has a distinct, non-redundant responsibility:

| # | Table Name | Purpose | Primary Key | Key Foreign Keys |
|---|---|---|---|---|
| 1 | `game_categories` | Classifies competitive genres (MOBA, Tactical FPS, Fighting, RTS, Battle Royale). Eliminates category-description repetition in `games`. | `category_id` | — |
| 2 | `games` | Stores supported competitive titles, publisher, release year, platform, and `team_size_required`. | `game_id` | `category_id` → `game_categories` |
| 3 | `players` | Stores individual player profiles, unique gamertag, email, country, primary role, and ELO `skill_rating`. | `player_id` | — |
| 4 | `teams` | Stores competitive squads, unique tag, region, founding date, and team captain. | `team_id` | `captain_id` → `players` |
| 5 | `team_members` | Junction table resolving the **M:N** relationship between `players` and `teams` with role, join/leave dates, and active flag. | `membership_id` | `team_id` → `teams`, `player_id` → `players` |
| 6 | `tournaments` | Defines tournament events, game, format (`SOLO`/`TEAM`), bracket type, dates, entry fee, prize pool, and lifecycle status. | `tournament_id` | `game_id` → `games` |
| 7 | `registrations` | Records entry of either a `team_id` OR a `player_id` into a `tournament_id`, along with seed, registration status, and payment status. | `registration_id` | `tournament_id` → `tournaments`, `team_id` → `teams`, `player_id` → `players` |
| 8 | `matches` | Schedules tournament matches by round (`round_number`, `round_name`), match order, timestamps, stream link, and status. | `match_id` | `tournament_id` → `tournaments` |
| 9 | `match_results` | Resolves the **M:N** relationship between `matches` and `registrations` (`SIDE_A` vs `SIDE_B`), storing scores, points/kills, bonuses, penalties, `is_winner`, and `performance_rating`. | `result_id` | `match_id` → `matches`, `registration_id` → `registrations` |
| 10 | `prize_rewards` | Defines prize tiers per tournament (`placement_rank`, `prize_amount`, `reward_title`) and tracks the winning `recipient_registration_id` and payout status. | `reward_id` | `tournament_id` → `tournaments`, `recipient_registration_id` → `registrations` |

### Derived Views for Rankings, Leaderboards & Performance History
To preserve strict 3NF (avoiding stored derived aggregates that could go out of sync), rankings, leaderboards, and performance histories are computed dynamically via **4 SQL Views**:
- `vw_player_leaderboard`: Ranks players by `skill_rating`, solo wins, total points, and match performance average.
- `vw_team_leaderboard`: Ranks teams by matches played, wins, win rate, cumulative score, and total prize earnings.
- `vw_tournament_standings`: Computes per-tournament participant standings (wins, losses, net score, and placement).
- `vw_performance_history`: Provides chronological match-by-match performance logs for both teams and solo players.

---

## 3. Relationship Cardinalities

| Relationship | Cardinality | Implementation |
|---|---|---|
| `game_categories` — `games` | **1 : N** | One category classifies many games (`games.category_id`). |
| `games` — `tournaments` | **1 : N** | One game hosts many tournaments (`tournaments.game_id`). |
| `players` — `teams` (Captaincy) | **1 : N** | One player can captain a team (`teams.captain_id`). |
| `players` — `teams` (Roster) | **M : N** | Resolved by `team_members` (`team_id`, `player_id`) preserving historical stints. |
| `tournaments` — `registrations` | **1 : N** | One tournament has many participant registrations. |
| `teams` / `players` — `registrations` | **1 : N** (Exclusive Arc) | Each registration belongs to either one `team_id` or one `player_id`, enforced via `CHECK` constraint. |
| `tournaments` — `matches` | **1 : N** | One tournament consists of many scheduled matches across rounds. |
| `matches` — `registrations` | **M : N** | Resolved by `match_results` (`SIDE_A`, `SIDE_B` per match; one registration plays multiple matches across rounds). |
| `tournaments` — `prize_rewards` | **1 : N** | One tournament defines multiple prize placement tiers (1st, 2nd, 3rd, etc.). |
| `registrations` — `prize_rewards` | **1 : 1 / 1 : N** | A winning registration receives at most one placement prize per tournament (`UNIQUE (tournament_id, placement_rank)`). |

---

## 4. Entity-Relationship (ER) Diagram

### 4.1 Conceptual / Physical ER Diagram (Mermaid)
```mermaid
erDiagram
    GAME_CATEGORIES ||--o{ GAMES : classifies
    GAMES ||--o{ TOURNAMENTS : hosts
    PLAYERS ||--o{ TEAMS : captains
    PLAYERS ||--o{ TEAM_MEMBERS : joins
    TEAMS ||--o{ TEAM_MEMBERS : includes
    TOURNAMENTS ||--o{ REGISTRATIONS : accepts
    TEAMS ||--o{ REGISTRATIONS : enters
    PLAYERS ||--o{ REGISTRATIONS : enters
    TOURNAMENTS ||--o{ MATCHES : schedules
    MATCHES ||--o{ MATCH_RESULTS : records
    REGISTRATIONS ||--o{ MATCH_RESULTS : competes_in
    TOURNAMENTS ||--o{ PRIZE_REWARDS : offers
    REGISTRATIONS ||--o{ PRIZE_REWARDS : wins

    GAME_CATEGORIES {
        int category_id PK
        varchar category_name UK
        varchar genre_focus
        text description
    }
    GAMES {
        int game_id PK
        int category_id FK
        varchar title UK
        varchar publisher
        smallint release_year
        tinyint team_size_required
        varchar platform
    }
    PLAYERS {
        int player_id PK
        varchar gamertag UK
        varchar full_name
        varchar email UK
        varchar country
        varchar primary_role
        int skill_rating
        date joined_at
        enum account_status
    }
    TEAMS {
        int team_id PK
        varchar team_name UK
        varchar team_tag UK
        int captain_id FK
        varchar region
        date founded_date
        enum team_status
    }
    TEAM_MEMBERS {
        int membership_id PK
        int team_id FK
        int player_id FK
        varchar member_role
        date joined_on
        date left_on
        boolean is_active
    }
    TOURNAMENTS {
        int tournament_id PK
        int game_id FK
        varchar tournament_name UK
        enum format_type
        enum bracket_type
        varchar venue_or_region
        datetime start_date
        datetime end_date
        int max_participants
        decimal entry_fee
        decimal total_prize_pool
        enum status
    }
    REGISTRATIONS {
        int registration_id PK
        int tournament_id FK
        int team_id FK
        int player_id FK
        datetime registered_at
        int seed_number
        enum registration_status
        enum payment_status
    }
    MATCHES {
        int match_id PK
        int tournament_id FK
        tinyint round_number
        varchar round_name
        int match_order
        datetime scheduled_time
        datetime actual_start_time
        datetime actual_end_time
        varchar stream_url
        enum match_status
    }
    MATCH_RESULTS {
        int result_id PK
        int match_id FK
        int registration_id FK
        enum slot_side
        int score
        int kills_or_points
        int assists_or_bonuses
        int deaths_or_penalties
        boolean is_winner
        decimal performance_rating
    }
    PRIZE_REWARDS {
        int reward_id PK
        int tournament_id FK
        tinyint placement_rank
        varchar placement_label
        decimal prize_amount
        varchar reward_title
        int recipient_registration_id FK
        enum payout_status
        datetime awarded_at
    }
```

### 4.2 Creating the `.mwb` Diagram in MySQL Workbench
To generate the official **MySQL Workbench EER Diagram** directly from the implemented schema:
1. Open **MySQL Workbench** and connect to your local MySQL 8.0 server.
2. Execute `sql/01_schema.sql` and `sql/02_seed_data.sql`.
3. Go to **Database → Reverse Engineer...** (`Ctrl + R`).
4. Select your MySQL connection, click **Next**, choose the `esports_db` schema, and complete the wizard.
5. Arrange the 10 tables neatly on the EER canvas (Crow's Foot notation is enabled by default) and export via **File → Export → Export as PNG / PDF** or save the `.mwb` file.

---

## 5. Normalization Analysis (Up to Third Normal Form — 3NF)

### 5.1 Unnormalized Form (UNF) Problem Example
If all tournament data were placed in one wide flat table:
`TournamentFlat(tournament_id, tournament_name, game_title, category_name, category_desc, team_id, team_name, player_ids, player_names, match_id, round_name, side_a_score, side_b_score, prize_rank, prize_amount)`
- **Repeating groups:** Multiple players per team, multiple matches per tournament, and multiple prize ranks violate 1NF.
- **Insertion anomaly:** Cannot add a new game or player unless they are already registered in a tournament.
- **Update anomaly:** Changing a team name or game category description requires updating every tournament and match row.
- **Deletion anomaly:** Deleting a tournament deletes the only record of a player, team, or game.

### 5.2 First Normal Form (1NF)
- Every column holds **atomic** single values (no comma-separated player lists or combined score strings).
- Every row is uniquely identified by a Primary Key (`player_id`, `team_id`, `match_id`, etc.).
- Multi-valued attributes (`team_members`, `match_results`, `prize_rewards`) are separated into their own tables.

### 5.3 Second Normal Form (2NF)
- Every table is in 1NF and has **no partial functional dependencies** on a composite key.
- In `team_members`, `registrations`, `match_results`, and `prize_rewards`, surrogate single-column PKs (`membership_id`, `registration_id`, `result_id`, `reward_id`) plus natural `UNIQUE` keys (`(match_id, registration_id)`, `(tournament_id, placement_rank)`) ensure all non-key attributes depend on the **entire** candidate key:
  - In `match_results`: `(match_id, registration_id) → {slot_side, score, kills_or_points, assists_or_bonuses, deaths_or_penalties, is_winner, performance_rating}`. Notice `round_number` and `scheduled_time` depend only on `match_id`, so they reside in `matches`, NOT in `match_results` (preventing partial dependency!).
  - In `registrations`: `(tournament_id, team_id)` / `(tournament_id, player_id)` determine `{registered_at, seed_number, registration_status, payment_status}`, whereas `tournament_name` depends only on `tournament_id` and stays in `tournaments`.

### 5.4 Third Normal Form (3NF)
A relation is in 3NF if it is in 2NF and contains **no transitive dependencies** (no non-key attribute determines another non-key attribute):

| Table | Functional Dependencies (FDs) | Transitive Dependency Eliminated |
|---|---|---|
| `game_categories` | `category_id → {category_name, genre_focus, description}`; `category_name → {category_id, genre_focus, description}` | Separated from `games` so `category_id → category_name, description` does not live transitively inside `games`. |
| `games` | `game_id → {category_id, title, publisher, release_year, team_size_required, platform}` | `game_id → category_id` only; category attributes reside in `game_categories`. |
| `players` | `player_id → {gamertag, full_name, email, country, primary_role, skill_rating, joined_at, account_status}` | Independent entity; `gamertag` and `email` are candidate keys. |
| `teams` | `team_id → {team_name, team_tag, captain_id, region, founded_date, team_status}` | Captain's personal info (`full_name`, `email`) stays in `players`, referenced via `captain_id`. |
| `team_members` | `membership_id → {team_id, player_id, member_role, joined_on, left_on, is_active}` | Player details stay in `players`; team details stay in `teams`. |
| `tournaments` | `tournament_id → {game_id, tournament_name, format_type, bracket_type, venue_or_region, start_date, end_date, max_participants, entry_fee, total_prize_pool, status}` | Game details stay in `games` (`game_id` FK). |
| `registrations` | `registration_id → {tournament_id, team_id, player_id, registered_at, seed_number, registration_status, payment_status}` | Tournament and participant metadata stay in their respective parent tables. |
| `matches` | `match_id → {tournament_id, round_number, round_name, match_order, scheduled_time, actual_start_time, actual_end_time, stream_url, match_status}` | Participant scores are separated into `match_results`. |
| `match_results` | `result_id → {match_id, registration_id, slot_side, score, kills_or_points, assists_or_bonuses, deaths_or_penalties, is_winner, performance_rating}` | Match timestamps stay in `matches`; team/player identities stay in `registrations`/`teams`/`players`. |
| `prize_rewards` | `reward_id → {tournament_id, placement_rank, placement_label, prize_amount, reward_title, recipient_registration_id, payout_status, awarded_at}` | Winner name/tag is retrieved via `recipient_registration_id` rather than stored redundantly. |

Because every non-key attribute in every table depends strictly on **"the key, the whole key, and nothing but the key"**, the schema satisfies **3NF** (and in fact **BCNF** for all single-key and candidate-key relations).
