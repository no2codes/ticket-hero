-- Table to store tickets
CREATE TABLE tickets (
  id               BIGSERIAL PRIMARY KEY,
  channel_id       BIGINT NOT NULL UNIQUE,        -- Discord ticket channel ID
  server_id        BIGINT NOT NULL,               -- Discord server (guild) ID
  user_id          BIGINT NOT NULL,               -- User who opened the ticket
  ign              CITEXT,                        -- In game username
  help_for         TEXT NOT NULL,                 -- What they need help with
  map_location     TEXT NOT NULL,                 -- Map name
  map_number       INTEGER,                       -- map instance number
  experience_level TEXT,                          -- Optional: beginner, novice, etc.
  server           CITEXT,                        -- Server name
  is_open          BOOLEAN NOT NULL DEFAULT TRUE, -- Ticket open or closed
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  closed_by        BIGINT,
  closed_at        TIMESTAMPTZ
);

-- Indexes for tickets
CREATE INDEX idx_tickets_server_id ON tickets(server_id);
CREATE INDEX idx_tickets_user_id ON tickets(user_id);
CREATE INDEX idx_tickets_is_open ON tickets(is_open);
CREATE INDEX idx_tickets_created_at ON tickets(created_at);
CREATE INDEX idx_tickets_ign ON tickets(ign);
CREATE INDEX idx_tickets_server_map ON tickets(server, map_location);

-- Table to track helpers who commit to help
CREATE TABLE ticket_helpers (
  ticket_id    BIGINT NOT NULL REFERENCES tickets(id) ON DELETE CASCADE,
  helper_id    BIGINT NOT NULL,                   -- Discord ID of the helper
  committed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (ticket_id, helper_id)
);

-- Indexes for ticket_helpers
CREATE INDEX idx_ticket_helpers_helper_id ON ticket_helpers(helper_id);
CREATE INDEX idx_ticket_helpers_committed_at ON ticket_helpers(committed_at);

-- Table for helper IGNs
CREATE TABLE helper_igns (
  helper_id   BIGINT NOT NULL,               -- Discord user ID
  ign         CITEXT NOT NULL UNIQUE,        -- In-game name (case-insensitive + must be unique across all)
  preferred   BOOLEAN NOT NULL DEFAULT FALSE,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  PRIMARY KEY (helper_id, ign)
);

-- Indexes for helper_igns
CREATE INDEX idx_helper_igns_helper_id ON helper_igns(helper_id);
CREATE INDEX idx_helper_igns_preferred ON helper_igns(preferred);

-- Table for ticket invalidations
CREATE TABLE ticket_invalidations (
  ticket_id BIGINT PRIMARY KEY REFERENCES tickets(id),
  invalidated_by BIGINT NOT NULL,
  reason TEXT NOT NULL,
  invalidated_at TIMESTAMP DEFAULT NOW()
);

-- Indexes for ticket_invalidations
CREATE INDEX idx_ticket_invalidations_invalidated_by ON ticket_invalidations(invalidated_by);
CREATE INDEX idx_ticket_invalidations_invalidated_at ON ticket_invalidations(invalidated_at);
