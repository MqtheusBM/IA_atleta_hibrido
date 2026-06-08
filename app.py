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
# Recebe: { "hrv": float, "workout_type": str, "workout_minutes": float,
#           "stress": float (0-100), "alcohol": float (0-10 doses) }
# Simula cenários de sono de 4h a 10h (step 0.25h) e para cada um retorna:
#   - recovery_score : float [-1, 1]
#   - fatigue_risk   : float [0, 1]  (probabilidade de fadiga = Classe 0)
# O estresse e o álcool penalizam a eficiência e os estágios do sono.
# =============================================================================
@app.route("/api/prescribe", methods=["POST"])
def prescribe():
    data = request.get_json(force=True)

    hrv                  = float(data.get("hrv", 50))
    workouts_list        = data.get("workouts", [])       # [{type, minutes, period}]
    stress               = float(data.get("stress", 30))  # 0-100
    alcohol              = float(data.get("alcohol", 0))  # 0-10 doses
    historic_acute_load  = data.get("historic_acute_load")   # carga dos últimos 6 dias (minutos)
    historic_chronic_load= data.get("historic_chronic_load") # carga dos últimos 27 dias (minutos)

    # Processar lista de treinos → tipo dominante + total de minutos + penalidade noturna
    INTENSIVE_TYPES = {"run", "cycling", "strength", "mixed"}
    if workouts_list:
        type_minutes      = {}
        total_minutes_val = 0.0
        night_penalty_pct = 0.0
        for w in workouts_list:
            wt   = str(w.get("type",    "none")).lower()
            mins = float(w.get("minutes", 0))
            type_minutes[wt] = type_minutes.get(wt, 0) + mins
            total_minutes_val += mins
            if str(w.get("period", "")).lower() == "night" and wt in INTENSIVE_TYPES:
                night_penalty_pct += min(mins / 60.0 * 4.0, 8.0)
        workout_type    = max(type_minutes, key=type_minutes.get) if type_minutes else "none"
        workout_minutes = total_minutes_val
    else:
        workout_type      = "none"
        workout_minutes   = 0.0
        night_penalty_pct = 0.0

    # Cenários de sono a simular (4h a 10h, passo de 0.25h)
    sleep_values = np.arange(4.0, 10.25, 0.25).tolist()

    # ----------------------------------------------------------------
    # CÁLCULO DINÂMICO DO ACWR (independe da duração de sono simulada)
    # Se o atleta fornecer histórico de treino próprio, usamos. Caso
    # contrário, estimamos com base na mediana histórica do dataset.
    # ----------------------------------------------------------------
    workout_min_key = next(
        (k for k in MEDIANA_TREINO if 'workout' in k.lower() and 'min' in k.lower()),
        None
    )
    median_workout_m = float(MEDIANA_TREINO.get(workout_min_key, 30.0)) if workout_min_key else 30.0

    try:
        val_acute = max(0.0, float(historic_acute_load)) if (historic_acute_load is not None and str(historic_acute_load).strip() != "") else median_workout_m
    except (ValueError, TypeError):
        val_acute = median_workout_m

    try:
        val_chronic = max(0.0, float(historic_chronic_load)) if (historic_chronic_load is not None and str(historic_chronic_load).strip() != "") else median_workout_m
    except (ValueError, TypeError):
        val_chronic = median_workout_m

    acwr_acute   = (6.0 * val_acute + workout_minutes) / 7.0
    acwr_chronic = (27.0 * val_chronic + workout_minutes) / 28.0
    acwr_val     = acwr_acute / (acwr_chronic + 0.001)

    results = []
    for sleep_h in sleep_values:
        # --- Construir vetor de features baseado nas medianas do treino ---
        row = dict(MEDIANA_TREINO)

        # ----------------------------------------------------------------
        # PENALIDADES FISIOLÓGICAS DO ESTRESSE E ÁLCOOL NO SONO
        # ----------------------------------------------------------------
        # Eficiência base: cresç com mais horas de sono até 95%
        base_efficiency = min(95.0, 60.0 + sleep_h * 5.5)
        # Cada dose de álcool reduz a eficiência em 1.5%; estresse em 0.1%
        efficiency_penalty = alcohol * 1.5 + stress * 0.1
        sleep_efficiency   = max(50.0, base_efficiency - efficiency_penalty - night_penalty_pct)

        # Latência base: diminui com mais horas (cansaço natural); estresse aumenta
        base_latency = row.get("sleep_latency_min", 15)
        sleep_latency = max(5.0, base_latency + stress * 0.2)

        # Estágios: base pela mediana, penalizar REM e Profundo por álcool+estresse
        # Álcool suprime sono profundo; estresse suprime REM
        base_rem   = float(row.get("sleep_stage_rem_pct",   22))
        base_deep  = float(row.get("sleep_stage_deep_pct",  18))

        # Penalidades positivas e clamped: não podem levar abaixo do mínimo (5%)
        rem_penalty  = min(max(base_rem  - 5.0, 0.0), max(stress  * 0.05, 0.0))
        deep_penalty = min(max(base_deep - 5.0, 0.0), max(alcohol * 1.20, 0.0))

        sleep_rem   = max(5.0, base_rem  - rem_penalty)
        sleep_deep  = max(5.0, base_deep - deep_penalty)
        # Leve é o resíduo; garantimos entre 10 e 90%
        sleep_light = max(10.0, min(90.0, 100.0 - sleep_rem - sleep_deep))

        # Sobrescrever com os dados reais do atleta
        for col in COLUNAS_FEATURE:
            col_lower = col.lower()
            if "hrv" in col_lower or "rmssd" in col_lower:
                row[col] = hrv
            elif "sleep_duration" in col_lower:
                row[col] = sleep_h
            elif "sleep_efficiency" in col_lower:
                row[col] = sleep_efficiency
            elif "sleep_latency" in col_lower:
                row[col] = sleep_latency
            elif "sleep_stage_rem" in col_lower:
                row[col] = sleep_rem
            elif "sleep_stage_deep" in col_lower:
                row[col] = sleep_deep
            elif "sleep_stage_light" in col_lower:
                row[col] = sleep_light
            elif "workout_minutes" in col_lower:
                row[col] = workout_minutes
            elif "stress_score" in col_lower:
                row[col] = stress
            elif "alcohol_units" in col_lower:
                row[col] = alcohol
            elif col_lower == "acwr":
                # ACWR dinâmico estimado com base na carga atual e mediana histórica
                row[col] = acwr_val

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
            "sleep_hours"     : round(sleep_h, 2),
            "recovery_score"  : round(recovery_score, 4),
            "fatigue_risk"    : round(fatigue_risk, 4),
            "sleep_rem"       : round(sleep_rem, 1),
            "sleep_deep"      : round(sleep_deep, 1),
            "sleep_light"     : round(sleep_light, 1),
            "sleep_efficiency": round(sleep_efficiency, 1),
        })

    # --- Recomendações textuais automáticas ---
    # Sono mínimo: primeira hora em que fadiga < 30%
    sono_minimo = next(
        (r["sleep_hours"] for r in results if r["fatigue_risk"] < 0.30),
        sleep_values[-1]
    )
    # Sono ótimo: hora com maior recovery_score
    melhor = max(results, key=lambda r: r["recovery_score"])

    # --- Avisos contextuais ---
    avisos = []
    if alcohol >= 3:
        avisos.append(f"\u26a0\ufe0f Alto consumo de álcool ({alcohol:.0f} doses): espere redução de até {alcohol*1.2:.0f}% no sono profundo e maior latência. Hidrate-se bem.")
    elif alcohol > 0:
        avisos.append(f"\U0001f7e1 Consumo moderado de álcool ({alcohol:.0f} dose(s)): eficiência do sono reduzida em ∼{alcohol*1.5:.0f}%.")

    if stress >= 75:
        avisos.append(f"\U0001f534 Estresse elevado ({stress:.0f}/100): REM comprometido e latência aumentada. Considere técnicas de relaxamento antes de dormir.")
    elif stress >= 50:
        avisos.append(f"\U0001f7e1 Estresse moderado ({stress:.0f}/100): pode reduzir a qualidade do sono. Evite telas e café na última hora.")

    if night_penalty_pct > 0:
        avisos.append(f"\U0001f319 Treino noturno intenso detectado: eficiência do sono reduzida em ≈{night_penalty_pct:.0f}% por elevação de temperatura corporal e adrenalina. Prefira treinos intensos antes das 19h.")

    # Aviso de ACWR: carga acumulada da semana vs. capacidade basal do mês
    if acwr_val > 1.5:
        avisos.append(f"\U0001f534 ACWR elevado ({acwr_val:.2f}) — Zona de Perigo: sua carga de treino desta semana está {((acwr_val - 1) * 100):.0f}% acima da sua capacidade basal estimada. Risco elevado de lesão e overtraining. Reduza o volume nos próximos dias.")
    elif acwr_val > 1.3:
        avisos.append(f"\U0001f7e1 ACWR moderado ({acwr_val:.2f}): aumento de carga de treino detectado. Monitore sinais de fadiga excessiva nas próximas 48h e priorize o sono.")

    # --- Radar: perfil normalizado do atleta (para o frontend) ---
    # Cada eixo é normalizado [0,1]; estresse e álcool são invertidos
    # (maior estresse/álcool = menor prontidão no radar)
    radar_data = {
        "hrv"      : round(min(hrv / 120.0, 1.0), 3),
        "sleep"    : round((melhor["sleep_hours"] - 4.0) / 6.0, 3),
        "stress"   : round(1.0 - (stress / 100.0), 3),
        "alcohol"  : round(1.0 - min(alcohol / 10.0, 1.0), 3),
        "workout"  : round(min(workout_minutes / 120.0, 1.0), 3),
        # ACWR normalizado: 0.8 é "OK", 1.5 é "Perigo"; valor invertido pois menor = melhor
        "acwr"     : round(1.0 - min(max(acwr_val - 0.8, 0.0) / 0.7, 1.0), 3),
    }

    return jsonify({
        "scenarios"      : results,
        "sono_minimo"    : sono_minimo,
        "sono_otimo"     : melhor["sleep_hours"],
        "score_otimo"    : melhor["recovery_score"],
        "avisos"         : avisos,
        "radar_data"     : radar_data,
        "workout_summary": {
            "dominant_type"    : workout_type,
            "total_minutes"    : workout_minutes,
            "night_penalty_pct": round(night_penalty_pct, 1),
        },
    })


if __name__ == "__main__":
    app.run(debug=True, port=5000)
