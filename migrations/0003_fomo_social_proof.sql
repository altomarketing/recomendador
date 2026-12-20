-- Recomendador - Migración 0003: FOMO y Prueba Social en la landing
-- social_proof_min: umbral mínimo de registrados para mostrar el contador público (0 = desactivado)
-- invitee_benefit: mensaje opcional de beneficio para el invitado en el banner superior de /r/:codigo

ALTER TABLE campaigns ADD COLUMN social_proof_min INTEGER NOT NULL DEFAULT 10;
ALTER TABLE campaigns ADD COLUMN invitee_benefit TEXT NOT NULL DEFAULT '';
