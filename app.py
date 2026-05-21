# -*- coding: utf-8 -*-
# =============================================================================
# PROJETO: IA Atleta Híbrido — Servidor Backend (Flask)
# DESCRIÇÃO: Carrega os modelos treinados e expõe endpoints para a interface
#             prescritiva. O endpoint /api/prescribe simula diferentes cenários
#             de duração de sono e retorna o score de recuperação e risco de
#             fadiga esperados para o dia seguinte.
# EXECUÇÃO: python app.py
# =============================================================================

import pickle
import numpy as np
import pandas as pd
from flask import Flask, request, jsonify, render_template

app = Flask(__name__)

# =============================================================================
# CARREGAMENTO DOS MODELOS E METADADOS
# Os arquivos .pkl foram gerados pelo predict_readiness.py. Carregamos uma
# única vez na inicialização do servidor para eficiência.
# =============================================================================
print("[INFO] Carregando modelos e metadados...")
with open("regressor.pkl",  "rb") as f: regressor  = pickle.load(f)
with open("classifier.pkl", "rb") as f: classifier = pickle.load(f)
with open("scaler.pkl",     "rb") as f: scaler     = pickle.load(f)
with open("model_meta.pkl", "rb") as f: meta       = pickle.load(f)

MEDIANA_TREINO  = meta["mediana_treino"]
COLUNAS_FEATURE = meta["colunas_feature"]
WORKOUT_COLS    = meta["workout_cols"]   # ex: ['workout_walk','workout_run', ...]
COL_WORKOUT_T   = meta["col_workout_t"]  # nome original da coluna
print("[OK] Modelos prontos.")


# =============================================================================
# ROTA PRINCIPAL: Serve a interface HTML
# =============================================================================
@app.route("/")
def index():
    return render_template("index.html")


# =============================================================================
# ROTA DE PRESCRIÇÃO: POST /api/prescribe
# Recebe: { "hrv": float, "workout_type": str, "workout_minutes": float }
# Simula cenários de sono de 4h a 10h (step 0.25h) e para cada um retorna:
#   - recovery_score : float [-1, 1]
#   - fatigue_risk   : float [0, 1]  (probabilidade de fadiga = Classe 0)
# =============================================================================
@app.route("/api/prescribe", methods=["POST"])
def prescribe():
    data = request.get_json(force=True)

    hrv             = float(data.get("hrv", 50))
    workout_type    = str(data.get("workout_type", "none")).lower()
    workout_minutes = float(data.get("workout_minutes", 0))

    # Cenários de sono a simular (4h a 10h, passo de 0.25h)
    sleep_values = np.arange(4.0, 10.25, 0.25).tolist()

    results = []
    for sleep_h in sleep_values:
        # --- Construir vetor de features baseado nas medianas do treino ---
        # Iniciamos com as medianas (representando um "dia médio") e
        # substituímos pelas variáveis que o atleta forneceu na interface.
        row = dict(MEDIANA_TREINO)

        # Sobrescrever com os dados reais do atleta
        for col in COLUNAS_FEATURE:
            col_lower = col.lower()
            if "hrv" in col_lower or "rmssd" in col_lower:
                row[col] = hrv
            elif "sleep_duration" in col_lower:
                row[col] = sleep_h
            elif "sleep_efficiency" in col_lower:
                # Estimamos eficiência: 6h+ = eficiência alta, abaixo = penalidade
                row[col] = min(95.0, 60.0 + sleep_h * 5.5)
            elif "workout_minutes" in col_lower:
                row[col] = workout_minutes

        # Aplicar One-Hot Encoding do tipo de treino
        chosen_col = f"workout_{workout_type}"
        for wc in WORKOUT_COLS:
            row[wc] = 1.0 if wc == chosen_col else 0.0

        # Montar DataFrame na mesma ordem das features do modelo
        X = pd.DataFrame([row])[COLUNAS_FEATURE].fillna(
            pd.Series(MEDIANA_TREINO)
        )

        X_sc = scaler.transform(X)
        
        # Previsão do Recovery Score (regressão)
        recovery_score = float(np.clip(regressor.predict(X_sc)[0], -1.0, 1.0))
        
        # Probabilidade de fadiga (classificação — Classe 0 = Fadigado)
        fatigue_risk = float(classifier.predict_proba(X_sc)[0][0])
        
        results.append({
            "sleep_hours"   : round(sleep_h, 2),
            "recovery_score": round(recovery_score, 4),
            "fatigue_risk"  : round(fatigue_risk, 4),
        })

    # --- Recomendações textuais automáticas ---
    # Sono mínimo: primeira hora em que fadiga < 30%
    sono_minimo = next(
        (r["sleep_hours"] for r in results if r["fatigue_risk"] < 0.30),
        sleep_values[-1]
    )
    # Sono ótimo: hora com maior recovery_score
    melhor = max(results, key=lambda r: r["recovery_score"])

    return jsonify({
        "scenarios"   : results,
        "sono_minimo" : sono_minimo,
        "sono_otimo"  : melhor["sleep_hours"],
        "score_otimo" : melhor["recovery_score"],
    })


if __name__ == "__main__":
    app.run(debug=True, port=5000)
