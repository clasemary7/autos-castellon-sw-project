import pandas as pd
import numpy as np
from sklearn.tree import DecisionTreeRegressor
from sklearn.ensemble import RandomForestRegressor
from sklearn.metrics import mean_absolute_error, mean_squared_error, r2_score
from sklearn.model_selection import train_test_split
from datetime import datetime
from dateutil.relativedelta import relativedelta
from .models import session, Sale
import logging

logging.basicConfig(level=logging.INFO)

# IA de Regresión
class RegressionAI:
    def __init__(self, model_type='decision_tree', max_leaf_nodes=None):
        self.model_type = model_type
        self.max_leaf_nodes = max_leaf_nodes
        self.model_ingresos = None
        self.model_ventas = None

    def load_data(self):
        today = datetime.now().date()
        query = session.query(Sale).filter(Sale.Fecha <= today)
        df = pd.read_sql(query.statement, session.bind)

        if df.empty:
            raise ValueError("No hay datos de ventas hasta la fecha actual.")

        # Asegurarse de que la columna Precio no tenga NaN
        df['Precio'] = df['Precio'].fillna(0)

        # Convertir a datetime y agrupar por mes
        df['year_month'] = pd.to_datetime(df['Fecha']).dt.to_period('M')
        df_agg = df.groupby('year_month').agg(
            ingresos=('Precio', 'sum'),
            ventas=('Precio', 'count')
        ).reset_index()

        # Asignar número de mes para regresión
        df_agg['month_number'] = range(len(df_agg))

        logging.info(f"Cargados {len(df_agg)} meses de datos históricos.")
        return df_agg

    def _get_model(self):
        if self.model_type == 'decision_tree':
            return DecisionTreeRegressor(max_leaf_nodes=self.max_leaf_nodes, random_state=42)
        elif self.model_type == 'random_forest':
            return RandomForestRegressor(random_state=42)
        else:
            raise ValueError("Tipo de modelo no válido.")

    def _evaluate_model(self, y_true, y_pred):
        mae = mean_absolute_error(y_true, y_pred)
        rmse = np.sqrt(mean_squared_error(y_true, y_pred))
        r2 = r2_score(y_true, y_pred)
        return {'MAE': mae, 'RMSE': rmse, 'R2': r2}

    def train_models(self):
        df = self.load_data()
        resultados = {}
        X = df[['month_number']]

        # Modelo ingresos
        y_ingresos = df['ingresos']
        X_train, X_val, y_train, y_val = train_test_split(X, y_ingresos, test_size=0.2, random_state=42)
        self.model_ingresos = self._get_model()
        self.model_ingresos.fit(X_train, y_train)
        pred_ingresos = self.model_ingresos.predict(X_val)
        resultados['ingresos'] = self._evaluate_model(y_val, pred_ingresos)

        # Modelo ventas
        y_ventas = df['ventas']
        X_train, X_val, y_train, y_val = train_test_split(X, y_ventas, test_size=0.2, random_state=42)
        self.model_ventas = self._get_model()
        self.model_ventas.fit(X_train, y_train)
        pred_ventas = self.model_ventas.predict(X_val)
        resultados['ventas'] = self._evaluate_model(y_val, pred_ventas)

        logging.info("Modelos entrenados correctamente.")
        logging.info(f"Estadísticas INGRESOS: {resultados['ingresos']}")
        logging.info(f"Estadísticas VENTAS: {resultados['ventas']}")
        return resultados

    def predict_future_months(self, n_months=6):
        if not self.model_ingresos or not self.model_ventas:
            raise ValueError("Los modelos no están entrenados.")

        df = self.load_data()
        last_month_date = df['year_month'].max().to_timestamp()
        last_month_number = df['month_number'].max()

        predictions = []
        for i in range(1, n_months + 1):
            month_number = last_month_number + i
            X_future = pd.DataFrame({'month_number': [month_number]})
            pred_ingresos = self.model_ingresos.predict(X_future)[0]
            pred_ventas = self.model_ventas.predict(X_future)[0]
            pred_month_date = last_month_date + relativedelta(months=i)
            predictions.append({
                'month': pred_month_date.strftime('%Y-%m'),
                'pred_ingresos': pred_ingresos,
                'pred_ventas': pred_ventas
            })

        logging.info(f"Predicciones generadas para los próximos {n_months} meses.")
        return predictions


# IA de Recomendaciones Financieras
class FinancialRecommendationsAI:
    def generate_recommendation(self, metrics):
        try:
            # Extraer métricas clave
            revenue = metrics.get('revenue', 0)  # ingresos
            cogs = metrics.get('cogs', 0)  # costo de ventas
            gross_profit = metrics.get('grossProfit', revenue - cogs)  # margen bruto
            expenses = metrics.get('expenses', 0)
            net_income = metrics.get('netIncome', gross_profit - expenses)
            vehicles_sold = metrics.get('vehiclesSold', 0)
            avg_days_in_inventory = metrics.get('avgDaysInInventory', 0)
            cash_flow = metrics.get('cashFlow', 0)

            # Calcular porcentajes financieros
            gross_margin_pct = (gross_profit / revenue) * 100 if revenue > 0 else 0
            expense_ratio_pct = (expenses / revenue) * 100 if revenue > 0 else 0

            # Inicializar recomendación
            recommendation = ""

            # Lógica de decisión prioritaria
            if net_income < 0:
                recommendation = (
                    f"Prioridad ALTA: La empresa tiene pérdidas netas (C$ {net_income:,.0f}). "
                    "Se recomienda revisar costos, optimizar ventas y ajustar precios para lograr rentabilidad."
                )
            elif cash_flow < 0:
                recommendation = (
                    f"Prioridad ALTA: Flujo de caja negativo (C$ {cash_flow:,.0f}). "
                    "Gestionar cobros y pagos, mejorar liquidez para sostener operaciones."
                )
            elif gross_margin_pct < 15:
                recommendation = (
                    f"Prioridad MEDIA: Margen bruto bajo ({gross_margin_pct:.1f}%). "
                    "Considerar aumentar precios de venta o reducir COGS para mejorar rentabilidad."
                )
            elif expense_ratio_pct > 30:
                recommendation = (
                    f"Prioridad MEDIA: Gastos operativos altos ({expense_ratio_pct:.1f}% de ingresos). "
                    "Optimizar gastos para mejorar eficiencia financiera."
                )
            elif avg_days_in_inventory > 90:
                recommendation = (
                    f"Prioridad MEDIA: Inventario lento ({avg_days_in_inventory:.0f} días promedio). "
                    "Promocionar ventas, reducir stock o ajustar compras para liberar capital."
                )
            elif gross_margin_pct < 25:
                recommendation = (
                    f"Mejorar: Margen bruto moderado ({gross_margin_pct:.1f}%). "
                    "Optimizar precios y costos para aumentar rentabilidad."
                )
            elif expense_ratio_pct > 20:
                recommendation = (
                    f"Mejorar: Gastos un poco elevados ({expense_ratio_pct:.1f}%). "
                    "Revisar eficiencia operativa y control de costos."
                )
            elif avg_days_in_inventory > 60:
                recommendation = (
                    f"Mejorar: Inventario con salida relativamente lenta ({avg_days_in_inventory:.0f} días). "
                    "Evaluar promociones y rotación de stock para agilizar ventas."
                )
            else:
                recommendation = (
                    "Excelente: Todos los KPIs se encuentran en rangos optimos. "
                    "Mantener estrategias actuales y continuar crecimiento sostenido."
                )

            logging.info("Recomendación generada correctamente.")
            return recommendation

        except Exception as e:
            logging.error(f"Error generando recomendación financiera: {e}")
            raise