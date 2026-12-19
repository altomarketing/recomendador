-- Recomendador - Esquema inicial para Cloudflare D1 (SQLite)

CREATE TABLE IF NOT EXISTS campaigns (
  id TEXT PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  subtitle TEXT NOT NULL DEFAULT '',
  html_content TEXT NOT NULL,
  cover_image_url TEXT NOT NULL DEFAULT '',
  share_subject TEXT NOT NULL DEFAULT '',
  share_message TEXT NOT NULL,
  referral_goal INTEGER NOT NULL DEFAULT 3,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'paused')),
  expires_at TEXT NULL,
  strict_ip INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS participants (
  id TEXT PRIMARY KEY,
  campaign_id TEXT NOT NULL,
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  email_normalized TEXT NOT NULL,
  whatsapp TEXT NOT NULL,
  whatsapp_normalized TEXT NOT NULL,
  short_code TEXT NOT NULL UNIQUE,
  status_token TEXT NOT NULL UNIQUE,
  referred_by_id TEXT NULL,
  ip_hash TEXT NOT NULL,
  clicks_count INTEGER NOT NULL DEFAULT 0,
  referrals_count INTEGER NOT NULL DEFAULT 0,
  prize_delivered INTEGER NOT NULL DEFAULT 0,
  prize_delivered_at TEXT NULL,
  created_at TEXT NOT NULL,
  FOREIGN KEY (campaign_id) REFERENCES campaigns(id) ON DELETE CASCADE,
  FOREIGN KEY (referred_by_id) REFERENCES participants(id) ON DELETE SET NULL,
  UNIQUE (campaign_id, email_normalized),
  UNIQUE (campaign_id, whatsapp_normalized)
);

CREATE INDEX IF NOT EXISTS idx_participants_campaign ON participants(campaign_id);
CREATE INDEX IF NOT EXISTS idx_participants_campaign_ip ON participants(campaign_id, ip_hash);
CREATE INDEX IF NOT EXISTS idx_participants_referred_by ON participants(referred_by_id);
CREATE INDEX IF NOT EXISTS idx_participants_short_code ON participants(short_code);
CREATE INDEX IF NOT EXISTS idx_participants_status_token ON participants(status_token);

CREATE TABLE IF NOT EXISTS link_clicks (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  participant_id TEXT NOT NULL,
  campaign_id TEXT NOT NULL,
  ip_hash TEXT NOT NULL,
  user_agent TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  FOREIGN KEY (participant_id) REFERENCES participants(id) ON DELETE CASCADE,
  FOREIGN KEY (campaign_id) REFERENCES campaigns(id) ON DELETE CASCADE,
  UNIQUE (participant_id, ip_hash)
);

CREATE INDEX IF NOT EXISTS idx_link_clicks_campaign ON link_clicks(campaign_id);
