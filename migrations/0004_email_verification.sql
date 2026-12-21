-- Recomendador - Migración 0004: Verificación de email vía Mailgun
-- require_email_verification: exige confirmar el email antes de activar el link y sumar el referido
-- email_verified: los participantes existentes quedan verificados (DEFAULT 1); los nuevos pendientes se insertan con 0

ALTER TABLE campaigns ADD COLUMN require_email_verification INTEGER NOT NULL DEFAULT 1;
ALTER TABLE participants ADD COLUMN email_verified INTEGER NOT NULL DEFAULT 1;
ALTER TABLE participants ADD COLUMN verify_token TEXT NULL;
ALTER TABLE participants ADD COLUMN email_verified_at TEXT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS idx_participants_verify_token
  ON participants(verify_token)
  WHERE verify_token IS NOT NULL;
