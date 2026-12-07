-- ============================================================================
-- eSports Tournament Management System (esports_db)
-- Step 1: 3NF Relational Schema, Constraints, Indexes, and Analytical Views
-- Target RDBMS: MySQL 8.0+
-- ============================================================================

DROP DATABASE IF EXISTS esports_db;
CREATE DATABASE esports_db
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE esports_db;

-- ----------------------------------------------------------------------------
-- 1. GAME_CATEGORIES
-- Purpose: Normalizes genre metadata out of games (eliminates 3NF transitive FD)
-- ----------------------------------------------------------------------------
CREATE TABLE game_categories (
  category_id   INT AUTO_INCREMENT PRIMARY KEY,
  category_name VARCHAR(60)  NOT NULL,
  genre_focus   VARCHAR(100) NOT NULL,
  description   TEXT         NOT NULL,
  CONSTRAINT uq_category_name UNIQUE (category_name)
) ENGINE=InnoDB;

-- ----------------------------------------------------------------------------
-- 2. GAMES
-- Purpose: Catalog of supported competitive games
-- ----------------------------------------------------------------------------
CREATE TABLE games (
  game_id            INT AUTO_INCREMENT PRIMARY KEY,
  category_id        INT          NOT NULL,
  title              VARCHAR(100) NOT NULL,
  publisher          VARCHAR(100) NOT NULL,
  release_year       SMALLINT     NOT NULL,
  team_size_required TINYINT      NOT NULL,
  platform           VARCHAR(50)  NOT NULL DEFAULT 'PC',
  CONSTRAINT uq_game_title UNIQUE (title),
  CONSTRAINT chk_game_release_year CHECK (release_year BETWEEN 1990 AND 2035),
  CONSTRAINT chk_game_team_size CHECK (team_size_required BETWEEN 1 AND 10),
  CONSTRAINT fk_games_category
    FOREIGN KEY (category_id) REFERENCES game_categories (category_id)
    ON UPDATE CASCADE
    ON DELETE RESTRICT
) ENGINE=InnoDB;

-- ----------------------------------------------------------------------------
-- 3. PLAYERS
-- Purpose: Individual player identities and competitive gaming profiles
-- ----------------------------------------------------------------------------
CREATE TABLE players (
  player_id      INT AUTO_INCREMENT PRIMARY KEY,
  gamertag       VARCHAR(50)  NOT NULL,
  full_name      VARCHAR(100) NOT NULL,
  email          VARCHAR(120) NOT NULL,
  country        VARCHAR(60)  NOT NULL,
  primary_role   VARCHAR(50)  NOT NULL,
  skill_rating   INT          NOT NULL DEFAULT 1200,
  joined_at      DATE         NOT NULL,
  account_status ENUM('ACTIVE', 'SUSPENDED', 'RETIRED') NOT NULL DEFAULT 'ACTIVE',
  CONSTRAINT uq_player_gamertag UNIQUE (gamertag),
  CONSTRAINT uq_player_email UNIQUE (email),
  CONSTRAINT chk_player_rating CHECK (skill_rating BETWEEN 100 AND 5000)
) ENGINE=InnoDB;

-- ----------------------------------------------------------------------------
-- 4. TEAMS
-- Purpose: Competitive squads / guilds with a designated captain
-- ----------------------------------------------------------------------------
CREATE TABLE teams (
  team_id      INT AUTO_INCREMENT PRIMARY KEY,
  team_name    VARCHAR(80) NOT NULL,
  team_tag     VARCHAR(12) NOT NULL,
  captain_id   INT         NOT NULL,
  region       VARCHAR(60) NOT NULL,
  founded_date DATE        NOT NULL,
  team_status  ENUM('ACTIVE', 'INACTIVE', 'DISBANDED') NOT NULL DEFAULT 'ACTIVE',
  CONSTRAINT uq_team_name UNIQUE (team_name),
  CONSTRAINT uq_team_tag UNIQUE (team_tag),
  CONSTRAINT fk_teams_captain
    FOREIGN KEY (captain_id) REFERENCES players (player_id)
    ON UPDATE CASCADE
    ON DELETE RESTRICT
) ENGINE=InnoDB;

-- ----------------------------------------------------------------------------
-- 5. TEAM_MEMBERS
-- Purpose: Resolves M:N relationship between players and teams with roster history
-- ----------------------------------------------------------------------------
CREATE TABLE team_members (
  membership_id INT AUTO_INCREMENT PRIMARY KEY,
  team_id       INT         NOT NULL,
  player_id     INT         NOT NULL,
  member_role   VARCHAR(50) NOT NULL,
  joined_on     DATE        NOT NULL,
  left_on       DATE        NULL,
  is_active     BOOLEAN     NOT NULL DEFAULT TRUE,
  CONSTRAINT uq_team_player_stint UNIQUE (team_id, player_id, joined_on),
  CONSTRAINT chk_membership_dates CHECK (left_on IS NULL OR left_on >= joined_on),
  CONSTRAINT fk_tm_team
    FOREIGN KEY (team_id) REFERENCES teams (team_id)
    ON UPDATE CASCADE
    ON DELETE CASCADE,
  CONSTRAINT fk_tm_player
    FOREIGN KEY (player_id) REFERENCES players (player_id)
    ON UPDATE CASCADE
    ON DELETE CASCADE
) ENGINE=InnoDB;

-- ----------------------------------------------------------------------------
-- 6. TOURNAMENTS
-- Purpose: Tournament events across games, formats, schedules, and prize pools
-- ----------------------------------------------------------------------------
CREATE TABLE tournaments (
  tournament_id    INT AUTO_INCREMENT PRIMARY KEY,
  game_id          INT           NOT NULL,
  tournament_name  VARCHAR(120)  NOT NULL,
  format_type      ENUM('SOLO', 'TEAM') NOT NULL,
  bracket_type     ENUM('SINGLE_ELIMINATION', 'ROUND_ROBIN', 'SWISS') NOT NULL DEFAULT 'SINGLE_ELIMINATION',
  venue_or_region  VARCHAR(100)  NOT NULL,
  start_date       DATETIME      NOT NULL,
  end_date         DATETIME      NOT NULL,
  max_participants INT           NOT NULL,
  entry_fee        DECIMAL(10,2) NOT NULL DEFAULT 0.00,
  total_prize_pool DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  status           ENUM('UPCOMING', 'REGISTRATION_OPEN', 'ONGOING', 'COMPLETED', 'CANCELLED') NOT NULL DEFAULT 'REGISTRATION_OPEN',
  CONSTRAINT uq_tournament_name UNIQUE (tournament_name),
  CONSTRAINT chk_tournament_dates CHECK (end_date >= start_date),
  CONSTRAINT chk_tournament_max_part CHECK (max_participants >= 2),
  CONSTRAINT chk_tournament_fees CHECK (entry_fee >= 0 AND total_prize_pool >= 0),
  CONSTRAINT fk_tournaments_game
    FOREIGN KEY (game_id) REFERENCES games (game_id)
    ON UPDATE CASCADE
    ON DELETE RESTRICT
) ENGINE=InnoDB;

-- ----------------------------------------------------------------------------
-- 7. REGISTRATIONS
-- Purpose: Enrolls either a TEAM or a SOLO PLAYER into a tournament
-- ----------------------------------------------------------------------------
CREATE TABLE registrations (
  registration_id     INT AUTO_INCREMENT PRIMARY KEY,
  tournament_id       INT      NOT NULL,
  team_id             INT      NULL,
  player_id           INT      NULL,
  registered_at       DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  seed_number         INT      NULL,
  registration_status ENUM('PENDING', 'CONFIRMED', 'WITHDRAWN', 'DISQUALIFIED') NOT NULL DEFAULT 'CONFIRMED',
  payment_status      ENUM('UNPAID', 'PAID', 'WAIVED') NOT NULL DEFAULT 'PAID',
  CONSTRAINT uq_reg_tournament_team UNIQUE (tournament_id, team_id),
  CONSTRAINT uq_reg_tournament_player UNIQUE (tournament_id, player_id),
  CONSTRAINT chk_reg_exclusive_participant CHECK (
    (team_id IS NOT NULL AND player_id IS NULL) OR
    (team_id IS NULL AND player_id IS NOT NULL)
  ),
  CONSTRAINT chk_reg_seed CHECK (seed_number IS NULL OR seed_number >= 1),
  CONSTRAINT fk_reg_tournament
    FOREIGN KEY (tournament_id) REFERENCES tournaments (tournament_id)
    ON UPDATE CASCADE
    ON DELETE CASCADE,
  CONSTRAINT fk_reg_team
    FOREIGN KEY (team_id) REFERENCES teams (team_id)
    ON DELETE RESTRICT,
  CONSTRAINT fk_reg_player
    FOREIGN KEY (player_id) REFERENCES players (player_id)
    ON DELETE RESTRICT
) ENGINE=InnoDB;

-- ----------------------------------------------------------------------------
-- 8. MATCHES
-- Purpose: Scheduled bracket/round matches inside a tournament
-- ----------------------------------------------------------------------------
CREATE TABLE matches (
  match_id          INT AUTO_INCREMENT PRIMARY KEY,
  tournament_id     INT          NOT NULL,
  round_number      TINYINT      NOT NULL,
  round_name        VARCHAR(60)  NOT NULL,
  match_order       INT          NOT NULL,
  scheduled_time    DATETIME     NOT NULL,
  actual_start_time DATETIME     NULL,
  actual_end_time   DATETIME     NULL,
  stream_url        VARCHAR(255) NULL,
  match_status      ENUM('SCHEDULED', 'LIVE', 'COMPLETED', 'FORFEIT', 'CANCELLED') NOT NULL DEFAULT 'SCHEDULED',
  CONSTRAINT uq_match_slot UNIQUE (tournament_id, round_number, match_order),
  CONSTRAINT chk_match_round CHECK (round_number >= 1 AND match_order >= 1),
  CONSTRAINT chk_match_times CHECK (actual_end_time IS NULL OR actual_start_time IS NULL OR actual_end_time >= actual_start_time),
  CONSTRAINT fk_matches_tournament
    FOREIGN KEY (tournament_id) REFERENCES tournaments (tournament_id)
    ON UPDATE CASCADE
    ON DELETE CASCADE
) ENGINE=InnoDB;

-- ----------------------------------------------------------------------------
-- 9. MATCH_RESULTS
-- Purpose: Resolves M:N between matches and registrations (SIDE_A vs SIDE_B)
-- ----------------------------------------------------------------------------
CREATE TABLE match_results (
  result_id           INT AUTO_INCREMENT PRIMARY KEY,
  match_id            INT           NOT NULL,
  registration_id     INT           NOT NULL,
  slot_side           ENUM('SIDE_A', 'SIDE_B') NOT NULL,
  score               INT           NOT NULL DEFAULT 0,
  kills_or_points     INT           NOT NULL DEFAULT 0,
  assists_or_bonuses  INT           NOT NULL DEFAULT 0,
  deaths_or_penalties INT           NOT NULL DEFAULT 0,
  is_winner           BOOLEAN       NOT NULL DEFAULT FALSE,
  performance_rating  DECIMAL(5,2)  NOT NULL DEFAULT 0.00,
  CONSTRAINT uq_mr_match_reg UNIQUE (match_id, registration_id),
  CONSTRAINT uq_mr_match_side UNIQUE (match_id, slot_side),
  CONSTRAINT chk_mr_non_negative CHECK (
    score >= 0 AND kills_or_points >= 0 AND assists_or_bonuses >= 0 AND deaths_or_penalties >= 0
  ),
  CONSTRAINT chk_mr_perf CHECK (performance_rating BETWEEN 0.00 AND 100.00),
  CONSTRAINT fk_mr_match
    FOREIGN KEY (match_id) REFERENCES matches (match_id)
    ON UPDATE CASCADE
    ON DELETE CASCADE,
  CONSTRAINT fk_mr_registration
    FOREIGN KEY (registration_id) REFERENCES registrations (registration_id)
    ON UPDATE CASCADE
    ON DELETE RESTRICT
) ENGINE=InnoDB;

-- ----------------------------------------------------------------------------
-- 10. PRIZE_REWARDS
-- Purpose: Prize tiers per tournament, winning registration, and payout state
-- ----------------------------------------------------------------------------
CREATE TABLE prize_rewards (
  reward_id                 INT AUTO_INCREMENT PRIMARY KEY,
  tournament_id             INT           NOT NULL,
  placement_rank            TINYINT       NOT NULL,
  placement_label           VARCHAR(40)   NOT NULL,
  prize_amount              DECIMAL(12,2) NOT NULL,
  reward_title              VARCHAR(100)  NOT NULL,
  recipient_registration_id INT           NULL,
  payout_status             ENUM('UNAWARDED', 'PENDING_PAYOUT', 'AWARDED') NOT NULL DEFAULT 'UNAWARDED',
  awarded_at                DATETIME      NULL,
  CONSTRAINT uq_prize_tournament_rank UNIQUE (tournament_id, placement_rank),
  CONSTRAINT chk_prize_rank CHECK (placement_rank >= 1),
  CONSTRAINT chk_prize_amount CHECK (prize_amount >= 0),
  CONSTRAINT fk_prize_tournament
    FOREIGN KEY (tournament_id) REFERENCES tournaments (tournament_id)
    ON UPDATE CASCADE
    ON DELETE CASCADE,
  CONSTRAINT fk_prize_recipient
    FOREIGN KEY (recipient_registration_id) REFERENCES registrations (registration_id)
    ON UPDATE CASCADE
    ON DELETE RESTRICT
) ENGINE=InnoDB;

-- ----------------------------------------------------------------------------
-- INDEXES for analytical queries & joins
-- ----------------------------------------------------------------------------
CREATE INDEX idx_players_rating ON players (skill_rating DESC);
CREATE INDEX idx_tournaments_status ON tournaments (status, start_date);
CREATE INDEX idx_matches_schedule ON matches (tournament_id, scheduled_time);
CREATE INDEX idx_mr_registration ON match_results (registration_id, is_winner);

-- ----------------------------------------------------------------------------
-- ANALYTICAL VIEWS (Leaderboards, Standings, Performance History)
-- Derived dynamically to maintain strict 3NF with zero update anomalies
-- ----------------------------------------------------------------------------

-- View 1: Player Leaderboard (combines solo matches + active team affiliation)
CREATE OR REPLACE VIEW vw_player_leaderboard AS
SELECT
  DENSE_RANK() OVER (ORDER BY p.skill_rating DESC, COALESCE(SUM(CASE WHEN mr.is_winner THEN 1 ELSE 0 END), 0) DESC) AS global_rank,
  p.player_id,
  p.gamertag,
  p.full_name,
  p.country,
  p.primary_role,
  p.skill_rating,
  p.account_status,
  COUNT(DISTINCT r.registration_id) AS solo_tournaments_entered,
  COUNT(mr.result_id) AS solo_matches_played,
  COALESCE(SUM(CASE WHEN mr.is_winner THEN 1 ELSE 0 END), 0) AS solo_wins,
  COALESCE(SUM(mr.kills_or_points), 0) AS total_solo_points,
  ROUND(COALESCE(AVG(mr.performance_rating), 0), 2) AS avg_performance_rating,
  COALESCE((
    SELECT SUM(pr.prize_amount)
    FROM prize_rewards pr
    JOIN registrations r2 ON pr.recipient_registration_id = r2.registration_id
    WHERE r2.player_id = p.player_id AND pr.payout_status = 'AWARDED'
  ), 0.00) AS total_solo_prizes
FROM players p
LEFT JOIN registrations r
  ON r.player_id = p.player_id AND r.registration_status = 'CONFIRMED'
LEFT JOIN match_results mr
  ON mr.registration_id = r.registration_id
GROUP BY
  p.player_id, p.gamertag, p.full_name, p.country, p.primary_role, p.skill_rating, p.account_status;

-- View 2: Team Leaderboard
CREATE OR REPLACE VIEW vw_team_leaderboard AS
SELECT
  DENSE_RANK() OVER (
    ORDER BY
      COALESCE(SUM(CASE WHEN mr.is_winner THEN 1 ELSE 0 END), 0) DESC,
      COALESCE(SUM(mr.score), 0) DESC
  ) AS team_rank,
  t.team_id,
  t.team_name,
  t.team_tag,
  t.region,
  t.team_status,
  cap.gamertag AS captain_gamertag,
  COUNT(DISTINCT r.tournament_id) AS tournaments_entered,
  COUNT(mr.result_id) AS matches_played,
  COALESCE(SUM(CASE WHEN mr.is_winner THEN 1 ELSE 0 END), 0) AS matches_won,
  ROUND(
    CASE
      WHEN COUNT(mr.result_id) = 0 THEN 0
      ELSE (SUM(CASE WHEN mr.is_winner THEN 1 ELSE 0 END) * 100.0) / COUNT(mr.result_id)
    END, 2
  ) AS win_rate_pct,
  COALESCE(SUM(mr.score), 0) AS total_score,
  ROUND(COALESCE(AVG(mr.performance_rating), 0), 2) AS avg_performance_rating,
  COALESCE((
    SELECT SUM(pr.prize_amount)
    FROM prize_rewards pr
    JOIN registrations r2 ON pr.recipient_registration_id = r2.registration_id
    WHERE r2.team_id = t.team_id AND pr.payout_status = 'AWARDED'
  ), 0.00) AS total_prize_won
FROM teams t
JOIN players cap ON cap.player_id = t.captain_id
LEFT JOIN registrations r
  ON r.team_id = t.team_id AND r.registration_status = 'CONFIRMED'
LEFT JOIN match_results mr
  ON mr.registration_id = r.registration_id
GROUP BY
  t.team_id, t.team_name, t.team_tag, t.region, t.team_status, cap.gamertag;

-- View 3: Tournament Standings
CREATE OR REPLACE VIEW vw_tournament_standings AS
SELECT
  tr.tournament_id,
  tr.tournament_name,
  tr.format_type,
  tr.status AS tournament_status,
  r.registration_id,
  COALESCE(t.team_name, p.gamertag) AS participant_name,
  COALESCE(t.team_tag, 'SOLO') AS participant_tag,
  r.seed_number,
  COUNT(mr.result_id) AS matches_played,
  COALESCE(SUM(CASE WHEN mr.is_winner THEN 1 ELSE 0 END), 0) AS wins,
  COALESCE(SUM(CASE WHEN mr.is_winner = FALSE THEN 1 ELSE 0 END), 0) AS losses,
  COALESCE(SUM(mr.score), 0) AS cumulative_score,
  COALESCE(SUM(mr.kills_or_points), 0) AS cumulative_points,
  ROUND(COALESCE(AVG(mr.performance_rating), 0), 2) AS avg_rating,
  MAX(pr.placement_rank) AS final_placement,
  COALESCE(MAX(pr.prize_amount), 0.00) AS prize_awarded
FROM tournaments tr
JOIN registrations r
  ON r.tournament_id = tr.tournament_id AND r.registration_status = 'CONFIRMED'
LEFT JOIN teams t ON r.team_id = t.team_id
LEFT JOIN players p ON r.player_id = p.player_id
LEFT JOIN match_results mr ON mr.registration_id = r.registration_id
LEFT JOIN prize_rewards pr ON pr.recipient_registration_id = r.registration_id AND pr.tournament_id = tr.tournament_id
GROUP BY
  tr.tournament_id, tr.tournament_name, tr.format_type, tr.status,
  r.registration_id, COALESCE(t.team_name, p.gamertag), COALESCE(t.team_tag, 'SOLO'), r.seed_number;

-- View 4: Chronological Performance History
CREATE OR REPLACE VIEW vw_performance_history AS
SELECT
  mr.result_id,
  m.match_id,
  m.scheduled_time,
  tr.tournament_id,
  tr.tournament_name,
  g.title AS game_title,
  m.round_number,
  m.round_name,
  m.match_status,
  r.registration_id,
  CASE WHEN r.team_id IS NOT NULL THEN 'TEAM' ELSE 'SOLO' END AS entry_type,
  COALESCE(t.team_name, p.gamertag) AS participant_name,
  mr.slot_side,
  mr.score,
  mr.kills_or_points,
  mr.assists_or_bonuses,
  mr.deaths_or_penalties,
  mr.is_winner,
  mr.performance_rating
FROM match_results mr
JOIN matches m ON mr.match_id = m.match_id
JOIN tournaments tr ON m.tournament_id = tr.tournament_id
JOIN games g ON tr.game_id = g.game_id
JOIN registrations r ON mr.registration_id = r.registration_id
LEFT JOIN teams t ON r.team_id = t.team_id
LEFT JOIN players p ON r.player_id = p.player_id;

-- ----------------------------------------------------------------------------
-- DATABASE TRIGGER & STORED PROCEDURE (Business Rule Enforcement + Atomic Txn)
-- ----------------------------------------------------------------------------
DELIMITER $$

-- Trigger: Enforce tournament format (TEAM vs SOLO) and max_participants capacity
CREATE TRIGGER trg_registrations_before_insert
BEFORE INSERT ON registrations
FOR EACH ROW
BEGIN
  DECLARE v_format VARCHAR(10);
  DECLARE v_max INT;
  DECLARE v_confirmed INT;

  SELECT format_type, max_participants
    INTO v_format, v_max
  FROM tournaments
  WHERE tournament_id = NEW.tournament_id;

  IF v_format = 'TEAM' AND (NEW.team_id IS NULL OR NEW.player_id IS NOT NULL) THEN
    SIGNAL SQLSTATE '45000'
      SET MESSAGE_TEXT = 'TEAM tournament registrations must specify team_id only.';
  END IF;

  IF v_format = 'SOLO' AND (NEW.player_id IS NULL OR NEW.team_id IS NOT NULL) THEN
    SIGNAL SQLSTATE '45000'
      SET MESSAGE_TEXT = 'SOLO tournament registrations must specify player_id only.';
  END IF;

  IF NEW.registration_status = 'CONFIRMED' THEN
    SELECT COUNT(*)
      INTO v_confirmed
    FROM registrations
    WHERE tournament_id = NEW.tournament_id
      AND registration_status = 'CONFIRMED';

    IF v_confirmed >= v_max THEN
      SIGNAL SQLSTATE '45000'
        SET MESSAGE_TEXT = 'Tournament has reached maximum participant capacity.';
    END IF;
  END IF;
END$$

-- Stored Procedure: Atomically record both sides of a match and update winner rating
CREATE PROCEDURE sp_record_match_result (
  IN p_match_id INT,
  IN p_side_a_reg INT,
  IN p_side_a_score INT,
  IN p_side_a_pts INT,
  IN p_side_a_rating DECIMAL(5,2),
  IN p_side_b_reg INT,
  IN p_side_b_score INT,
  IN p_side_b_pts INT,
  IN p_side_b_rating DECIMAL(5,2),
  IN p_winner_side VARCHAR(10)
)
BEGIN
  DECLARE v_status VARCHAR(20);
  DECLARE v_win_reg INT;
  DECLARE v_player_id INT;
  DECLARE v_team_id INT;

  DECLARE EXIT HANDLER FOR SQLEXCEPTION
  BEGIN
    ROLLBACK;
    RESIGNAL;
  END;

  START TRANSACTION;

  SELECT match_status INTO v_status
  FROM matches
  WHERE match_id = p_match_id
  FOR UPDATE;

  IF v_status IS NULL THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Match not found.';
  END IF;

  IF v_status = 'COMPLETED' THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Match is already completed.';
  END IF;

  INSERT INTO match_results (
    match_id, registration_id, slot_side, score,
    kills_or_points, assists_or_bonuses, deaths_or_penalties,
    is_winner, performance_rating
  ) VALUES
    (p_match_id, p_side_a_reg, 'SIDE_A', p_side_a_score, p_side_a_pts, 0, 0, p_winner_side = 'SIDE_A', p_side_a_rating),
    (p_match_id, p_side_b_reg, 'SIDE_B', p_side_b_score, p_side_b_pts, 0, 0, p_winner_side = 'SIDE_B', p_side_b_rating);

  UPDATE matches
  SET match_status = 'COMPLETED',
      actual_start_time = COALESCE(actual_start_time, LEAST(scheduled_time, NOW())),
      actual_end_time = GREATEST(NOW(), COALESCE(actual_start_time, LEAST(scheduled_time, NOW())))
  WHERE match_id = p_match_id;

  SET v_win_reg = IF(p_winner_side = 'SIDE_A', p_side_a_reg, p_side_b_reg);
  SELECT player_id, team_id INTO v_player_id, v_team_id
  FROM registrations
  WHERE registration_id = v_win_reg;

  IF v_player_id IS NOT NULL THEN
    UPDATE players SET skill_rating = LEAST(5000, skill_rating + 25) WHERE player_id = v_player_id;
  ELSEIF v_team_id IS NOT NULL THEN
    UPDATE players p
    JOIN team_members tm ON tm.player_id = p.player_id
    SET p.skill_rating = LEAST(5000, p.skill_rating + 15)
    WHERE tm.team_id = v_team_id AND tm.is_active = TRUE;
  END IF;

  COMMIT;
END$$

DELIMITER ;
