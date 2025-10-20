/*
 Usuarios de aplicación (login UI) — Autos Castellón
 Ejecutar en la base [AutosCastellon] después de schema.sql
 Crea/actualiza usuarios:
  - admin / AutosCastellon#2025 (Dueño)
  - contador1 / Contador#2025! (Contador)
  - vendedor1 / Vendedor#2025! (Vendedor)
  - dueno2 / Dueno#2025! (Dueño)
*/

USE [AutosCastellon];
GO

-- Asegurar roles requeridos
IF NOT EXISTS (SELECT 1 FROM ac.Role WHERE Name = N'Dueño')
  INSERT INTO ac.Role(Name) VALUES (N'Dueño');
IF NOT EXISTS (SELECT 1 FROM ac.Role WHERE Name = N'Contador')
  INSERT INTO ac.Role(Name) VALUES (N'Contador');
IF NOT EXISTS (SELECT 1 FROM ac.Role WHERE Name = N'Vendedor')
  INSERT INTO ac.Role(Name) VALUES (N'Vendedor');

DECLARE @RoleDueno INT  = (SELECT RoleId FROM ac.Role WHERE Name = N'Dueño');
DECLARE @RoleCont  INT  = (SELECT RoleId FROM ac.Role WHERE Name = N'Contador');
DECLARE @RoleVend  INT  = (SELECT RoleId FROM ac.Role WHERE Name = N'Vendedor');

-- admin / AutosCastellon#2025
MERGE ac.[User] AS T
USING (SELECT N'admin' AS Username, N'$2b$10$0jBvWea.CyM97YEMKIWBjuTp4Rivi7SU8OHaTIoq030uwijjiFF6.' AS PasswordHash, @RoleDueno AS RoleId) AS S
ON T.Username = S.Username
WHEN MATCHED THEN
  UPDATE SET T.PasswordHash = S.PasswordHash, T.RoleId = S.RoleId, T.IsActive = 1
WHEN NOT MATCHED THEN
  INSERT (UserId, Username, PasswordHash, RoleId, IsActive, CreatedAt)
  VALUES (NEWID(), S.Username, S.PasswordHash, S.RoleId, 1, SYSUTCDATETIME());

-- contador1 / Contador#2025!
MERGE ac.[User] AS T
USING (SELECT N'contador1' AS Username, N'$2b$10$FBJsXflnP10iEXiohkhK2O9LQZ4RJoATTAmkpTcNnfklTv3Cz1Ca6' AS PasswordHash, @RoleCont AS RoleId) AS S
ON T.Username = S.Username
WHEN MATCHED THEN
  UPDATE SET T.PasswordHash = S.PasswordHash, T.RoleId = S.RoleId, T.IsActive = 1
WHEN NOT MATCHED THEN
  INSERT (UserId, Username, PasswordHash, RoleId, IsActive, CreatedAt)
  VALUES (NEWID(), S.Username, S.PasswordHash, S.RoleId, 1, SYSUTCDATETIME());

-- vendedor1 / Vendedor#2025!
MERGE ac.[User] AS T
USING (SELECT N'vendedor1' AS Username, N'$2b$10$qgxFoNL8t6YUumM9HTmdzexKKnXNDn2V.hcWBW6oaSGAinvf7hOTm' AS PasswordHash, @RoleVend AS RoleId) AS S
ON T.Username = S.Username
WHEN MATCHED THEN
  UPDATE SET T.PasswordHash = S.PasswordHash, T.RoleId = S.RoleId, T.IsActive = 1
WHEN NOT MATCHED THEN
  INSERT (UserId, Username, PasswordHash, RoleId, IsActive, CreatedAt)
  VALUES (NEWID(), S.Username, S.PasswordHash, S.RoleId, 1, SYSUTCDATETIME());

-- dueno2 / Dueno#2025!
MERGE ac.[User] AS T
USING (SELECT N'dueno2' AS Username, N'$2b$10$HCYzW3CpwIvfGIZGmfOH5eU.GVVOUi092JIeByEp0EvAywSdhhbEe' AS PasswordHash, @RoleDueno AS RoleId) AS S
ON T.Username = S.Username
WHEN MATCHED THEN
  UPDATE SET T.PasswordHash = S.PasswordHash, T.RoleId = S.RoleId, T.IsActive = 1
WHEN NOT MATCHED THEN
  INSERT (UserId, Username, PasswordHash, RoleId, IsActive, CreatedAt)
  VALUES (NEWID(), S.Username, S.PasswordHash, S.RoleId, 1, SYSUTCDATETIME());

-- Verificación
SELECT u.Username, r.Name AS Rol, u.IsActive
FROM ac.[User] u
LEFT JOIN ac.Role r ON r.RoleId = u.RoleId
WHERE u.Username IN (N'admin', N'contador1', N'vendedor1', N'dueno2');

