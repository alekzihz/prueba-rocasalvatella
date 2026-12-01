-- Revisar el CHECK existente y las cuentas antes de aplicar.
ALTER TABLE usuarios DROP CONSTRAINT usuarios_rol_check;
ALTER TABLE usuarios ADD CONSTRAINT usuarios_rol_check
    CHECK (rol IN ('solicitante', 'comprador', 'legal', 'responsable'));
