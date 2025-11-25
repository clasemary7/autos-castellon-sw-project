from datetime import datetime
def validate_date(date_str):
    try:
        return datetime.strptime(date_str, '%Y-%m-%d').date()
    except ValueError:
        raise ValueError("Formato de fecha inválido. Usa YYYY-MM-DD.")
def validate_positive_int(value, name):
    if not isinstance(value, int) or value <= 0:
        raise ValueError(f"{name} debe ser un entero positivo.")
