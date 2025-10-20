/*
 Crear login y usuario SQL para conexión desde el backend (TypeORM)
 Usuario: AutosCastellonSA
 Contraseña: Quierocambiar123

 NOTA: Asegúrate que el servidor permite SQL Server Authentication (Mixed Mode).
 En SQL Server Management Studio: Propiedades del servidor -> Security -> SQL Server and Windows Authentication mode.
 Reinicia el servicio SQL Server si cambias este ajuste.
*/

USE [master];
GO

IF NOT EXISTS (SELECT 1 FROM sys.sql_logins WHERE name = N'AutosCastellonSA')
BEGIN
    CREATE LOGIN [AutosCastellonSA] WITH PASSWORD=N'Quierocambiar123', CHECK_POLICY=ON, CHECK_EXPIRATION=OFF;
END
GO

USE [AutosCastellon];
GO

IF NOT EXISTS (SELECT 1 FROM sys.database_principals WHERE name = N'AutosCastellonSA')
BEGIN
    CREATE USER [AutosCastellonSA] FOR LOGIN [AutosCastellonSA];
END
GO

EXEC sp_addrolemember N'db_datareader', N'AutosCastellonSA';
EXEC sp_addrolemember N'db_datawriter', N'AutosCastellonSA';
GO

