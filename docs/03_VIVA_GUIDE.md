# ArenaDB — Project Demonstration & Viva Q&A Guide

Use this quick reference during your project demonstration and viva to explain every database design decision clearly and confidently.

---

## 1. Why These 10 Tables? (Table Justification)
1. **`game_categories`**: Stores genre metadata (`category_name`, `genre_focus`, `description`) separately from `games` so genre descriptions are never repeated across multiple games (prevents 3NF transitive dependency).
2. **`games`**: Stores competitive titles (`title`, `publisher`, `release_year`, `team_size_required`, `platform`) linked via `category_id`.
3. **`players`**: Stores individual player identities (`gamertag` unique, `email` unique, `country`, `primary_role`, `skill_rating`, `account_status`).
4. **`teams`**: Stores competitive organizations (`team_name` unique, `team_tag` unique, `captain_id` FK → `players`, `region`).
5. **`team_members`**: Junction table resolving **Many-to-Many (`M:N`)** between `players` and `teams`, keeping `joined_on`, `left_on`, and `is_active` so player transfers never erase historical rosters.
6. **`tournaments`**: Stores tournament metadata (`game_id`, `format_type` `SOLO`/`TEAM`, `bracket_type`, `max_participants`, `entry_fee`, `total_prize_pool`, `status`).
7. **`registrations`**: Enrolls either a `team_id` **XOR** a `player_id` into a `tournament_id` (`CHECK` constraint + `BEFORE INSERT` trigger `trg_registrations_before_insert`).
8. **`matches`**: Stores round schedule (`round_number`, `round_name`, `match_order`, `scheduled_time`, `actual_start_time`, `actual_end_time`, `match_status`).
9. **`match_results`**: Junction table resolving **Many-to-Many (`M:N`)** between `matches` and `registrations` (`SIDE_A` vs `SIDE_B`), recording per-match score, kills/points, bonuses, penalties, `is_winner`, and `performance_rating`.
10. **`prize_rewards`**: Stores prize tiers (`placement_rank`, `prize_amount`, `reward_title`) per tournament and links `recipient_registration_id` once awarded.

---

## 2. How Does the Schema Satisfy 3NF?
- **1NF (First Normal Form):** Every column is atomic (no comma-separated player lists inside `teams` or `matches`), and every table has a Primary Key.
- **2NF (Second Normal Form):** No non-key attribute depends on only *part* of a composite key. For example, `scheduled_time` and `round_name` depend only on `match_id`, so they stay in `matches`, not `match_results`.
- **3NF (Third Normal Form):** No transitive dependencies (`A → B → C`). For example:
  - Category description depends on `category_id` (not `game_id`), so it lives in `game_categories`.
  - Captain's email/country depends on `captain_id` (not `team_id`), so it stays in `players`.
  - Derived rankings and win totals are computed dynamically via **4 SQL Views** (`vw_player_leaderboard`, `vw_team_leaderboard`, `vw_tournament_standings`, `vw_performance_history`) instead of storing redundant counters that risk update anomalies.

---

## 3. How Are Anomalies Prevented?
- **Insertion Anomaly:** You can register a new `game` or `player` without forcing them into a `tournament` first.
- **Update Anomaly:** Updating a team name (`teams.team_name`) or player gamertag (`players.gamertag`) happens in one single row; every match, registration, and leaderboard reflects it automatically via Foreign Keys.
- **Deletion Anomaly:** Deleting a withdrawn registration (`registrations`) does not delete the `player`, `team`, or `tournament`; `ON DELETE RESTRICT` prevents accidentally deleting players/teams that have match history or captaincy.

---

## 4. Key Constraints, Triggers, Stored Procedures & Transactions
- **Exclusive Arc `CHECK` (`chk_reg_exclusive_participant`):** Ensures every registration has `(team_id IS NOT NULL AND player_id IS NULL)` OR `(team_id IS NULL AND player_id IS NOT NULL)`.
- **Trigger (`trg_registrations_before_insert`):** Blocks registering a team into a `SOLO` tournament (or vice versa) and blocks exceeding `tournaments.max_participants` at the database level using `SIGNAL SQLSTATE '45000'`.
- **Stored Procedure (`sp_record_match_result`) & ACID Transaction:** Atomically inserts both `SIDE_A` and `SIDE_B` rows into `match_results`, marks `matches.match_status = 'COMPLETED'`, and boosts winner `skill_rating`—rolling back completely on any error so half-recorded matches can never exist.

---

## 5. Common Viva Questions & Quick Answers
- **Q: Why not merge `matches` and `match_results`?**  
  *A:* Each match has 2 competing registrations (`SIDE_A` and `SIDE_B`). Putting both inside `matches` creates repeating columns (`side_a_score`, `side_b_score`, `side_a_kills`, `side_b_kills`), violating 1NF/3NF and making per-player/team aggregation messy.
- **Q: Why is `team_members` a separate table instead of `players.team_id`?**  
  *A:* Players transfer between teams over time (`TheoB` moved from `Nordic Pulse` to `Apex Syndicate`). A junction table preserves full historical stints (`joined_on`, `left_on`, `is_active`).
- **Q: Where is `INNER JOIN` vs `LEFT JOIN` used?**  
  *A:* `Q06` uses `INNER JOIN` for active team rosters; `Q07` uses `LEFT JOIN` from `games` to `tournaments` so games with `0` tournaments (like `Apex Legends`) still appear.
- **Q: Where are Subqueries and `HAVING` demonstrated?**  
  *A:* `Q05` (`GROUP BY` + `HAVING COUNT >= 2`), `Q09` (scalar subquery comparing against global average rating), `Q10` (correlated subquery for peak performance per tournament), and `Q11` (`NOT EXISTS` for unregistered active teams).
