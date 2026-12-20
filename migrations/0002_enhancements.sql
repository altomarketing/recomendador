-- Recomendador - Migración 0002:
-- 1) Mensaje de éxito configurable por campaña (solo visible al alcanzar la meta)
-- 2) Regla configurable de "solo personas nuevas" entre campañas
-- 3) Registro de si un referido sumó punto (1) o ya había participado antes (0)

ALTER TABLE campaigns ADD COLUMN success_message TEXT NOT NULL DEFAULT '';
ALTER TABLE campaigns ADD COLUMN only_new_referrals INTEGER NOT NULL DEFAULT 1;
ALTER TABLE participants ADD COLUMN referral_counted INTEGER NOT NULL DEFAULT 1;

CREATE INDEX IF NOT EXISTS idx_participants_email_global ON participants(email_normalized);
CREATE INDEX IF NOT EXISTS idx_participants_whatsapp_global ON participants(whatsapp_normalized);
