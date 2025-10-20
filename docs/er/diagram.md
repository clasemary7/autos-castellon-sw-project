# Diagrama ER — Autos Castellón

```mermaid
erDiagram
  Role ||--o{ User : has
  VehicleStatus ||--o{ Vehicle : has
  SaleType ||--o{ Sale : has
  PaymentMethod ||--o{ Payment : has

  User ||--o{ AuditLog : writes
  User ||--o{ Sale : vende
  Client ||--o{ Sale : compra
  Vehicle ||--o{ Purchase : incluye
  Vehicle ||--o{ Sale : vende
  Vehicle ||--o{ Expense : tiene
  Sale ||--o{ Payment : recibe

  Role {
    int RoleId PK
    nvarchar Name
  }
  User {
    uniqueidentifier UserId PK
    nvarchar Username
    nvarchar PasswordHash
    int RoleId FK
    bit IsActive
    datetime2 CreatedAt
  }
  Client {
    uniqueidentifier ClientId PK
    nvarchar Name
    nvarchar DocId
    nvarchar Phone
    nvarchar Email
    datetime2 CreatedAt
  }
  VehicleStatus {
    smallint StatusId PK
    nvarchar Name
  }
  Vehicle {
    uniqueidentifier VehicleId PK
    nvarchar VIN
    nvarchar Placa
    nvarchar Marca
    nvarchar Modelo
    smallint Anio
    nvarchar Color
    decimal Costo
    decimal PrecioVenta
    decimal Impuestos
    smallint StatusId FK
    date FechaIngreso
  }
  Purchase {
    uniqueidentifier PurchaseId PK
    uniqueidentifier VehicleId FK
    date Fecha
    nvarchar Proveedor
    decimal CostoTotal
    nvarchar Notas
  }
  SaleType {
    smallint TypeId PK
    nvarchar Name
  }
  Sale {
    uniqueidentifier SaleId PK
    uniqueidentifier VehicleId FK
    datetime2 Fecha
    decimal Precio
    smallint TypeId FK
    uniqueidentifier ClientId FK
    uniqueidentifier VendedorId FK
    nvarchar Observaciones
  }
  PaymentMethod {
    smallint MethodId PK
    nvarchar Name
  }
  Payment {
    uniqueidentifier PaymentId PK
    uniqueidentifier SaleId FK
    datetime2 Fecha
    decimal Monto
    smallint MethodId FK
    nvarchar Nota
  }
  ExpenseCategory {
    smallint CategoryId PK
    nvarchar Name
  }
  Expense {
    uniqueidentifier ExpenseId PK
    uniqueidentifier VehicleId FK
    date Fecha
    decimal Monto
    smallint CategoryId FK
    nvarchar Nota
  }
  AuditLog {
    bigint AuditLogId PK
    uniqueidentifier UserId FK
    nvarchar Action
    nvarchar Entity
    uniqueidentifier EntityId
    nvarchar DataBefore
    nvarchar DataAfter
    nvarchar Ip
    datetime2 CreatedAt
  }
```

