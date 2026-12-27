-- Índices que faltaban, de la revisión del 27-12-2026.
--
-- Se pueden pegar tal cual en el editor SQL de Neon (sobre la cadena
-- DIRECTA, no la del "-pooler"). No borran ni cambian ningún dato: solo
-- crean índices, y si ya existen no hacen nada.
--
-- Postgres no crea índices por su cuenta, ni siquiera para las claves
-- foráneas. Con pocos pedidos no se nota; con unos cientos, cada pestaña
-- del panel recorre la tabla entera.

CREATE INDEX IF NOT EXISTS "Pedido_estado_borradoEn_idx" ON "Pedido" ("estado", "borradoEn");
CREATE INDEX IF NOT EXISTS "Pedido_pagadoEn_idx"          ON "Pedido" ("pagadoEn");
CREATE INDEX IF NOT EXISTS "Pedido_usuarioId_idx"         ON "Pedido" ("usuarioId");
CREATE INDEX IF NOT EXISTS "Pliego_acabadoId_idx"         ON "Pliego" ("acabadoId");
CREATE INDEX IF NOT EXISTS "Envio_metodoId_idx"           ON "Envio"  ("metodoId");
CREATE INDEX IF NOT EXISTS "Envio_puntoId_idx"            ON "Envio"  ("puntoId");
