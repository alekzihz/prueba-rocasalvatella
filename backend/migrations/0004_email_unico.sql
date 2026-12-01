-- Si hay correos duplicados sin distinguir mayúsculas, corregirlos antes de aplicar.
CREATE UNIQUE INDEX usuarios_email_normalizado_unico ON usuarios (lower(email));
