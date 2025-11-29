from sqlalchemy import create_engine, Column, Integer, Float, DateTime, String, Numeric, UUID, ForeignKey
from sqlalchemy.ext.declarative import declarative_base
from sqlalchemy.orm import sessionmaker
from sqlalchemy.schema import MetaData
Base = declarative_base(metadata=MetaData(schema='ac'))  # Esquema 'ac'
# Solo tabla relevante para regresión: Sale (ventas)
class Sale(Base):
    __tablename__ = 'Sale'
    SaleId = Column(UUID, primary_key=True)
    VehicleId = Column(UUID)
    Fecha = Column(DateTime)
    Precio = Column(Numeric(18, 2))
# Configuración de BD PostgreSQL
engine = create_engine('postgresql://autos_user:Quierocambiar123@localhost/autoscastellon')
Session = sessionmaker(bind=engine)
session = Session()