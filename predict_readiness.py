
# -*- coding: utf-8 -*-
# =============================================================================
# PROJETO: Classificador e Prescritor de Prontidão de Atletas (v2)
# DESCRIÇÃO: Pipeline de ML evoluído para Análise Prescritiva. O modelo aprende
#             o "Score de Recuperação" do dia seguinte e simula cenários de sono.
# DATASET: wearables_health_6mo_daily.csv (~55.000 registros, 300 indivíduos)
# =============================================================================

import sys
import io
import pickle
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8', errors='replace')

# =============================================================================
# SEÇÃO 1: IMPORTAÇÕES
# Utilizamos estritamente as bibliotecas padrão do ecossistema de Ciência de
# Dados em Python, conforme exigido pelas regras do projeto.
# =============================================================================
import pandas as pd
import numpy as np
import matplotlib.pyplot as plt
import seaborn as sns

from sklearn.ensemble import RandomForestClassifier, RandomForestRegressor
from sklearn.neighbors import KNeighborsClassifier
from sklearn.preprocessing import StandardScaler
from sklearn.metrics import (
    classification_report, confusion_matrix,
    accuracy_score, recall_score,
    mean_squared_error, mean_absolute_error, r2_score
)

sns.set_theme(style="darkgrid", palette="muted")
plt.rcParams['figure.dpi'] = 120
plt.rcParams['font.size'] = 11


# =============================================================================
# SEÇÃO 2: CARREGAMENTO E EXPLORAÇÃO INICIAL DOS DADOS (EDA)
# A exploração inicial é obrigatória. Ela nos permite entender a estrutura,
# a qualidade e as distribuições dos dados antes de qualquer transformação.
# =============================================================================
print("=" * 65)
print("FASE 1: CARREGAMENTO E EXPLORAÇÃO INICIAL DOS DADOS")
print("=" * 65)

df = pd.read_csv("wearables_health_6mo_daily.csv")
print(f"\n[INFO] Dataset carregado: {df.shape[0]} linhas x {df.shape[1]} colunas")

# --- 2.1 info() e describe() ---
# info() revela tipos de dados e nulos; describe() exibe estatísticas descritivas
print("\n--- Informações Gerais (df.info()) ---")
df.info()
print("\n--- Estatísticas Descritivas (df.describe()) ---")
print(df.describe().to_string())

print("\n--- Valores Nulos por Coluna ---")
nulos = df.isnull().sum()
nulos_pct = (nulos / len(df) * 100).round(2)
resumo = pd.DataFrame({'Nulos': nulos, 'Percentual (%)': nulos_pct})
print(resumo[resumo['Nulos'] > 0].to_string())

# --- 2.2 Identificar colunas-chave ---
col_stress    = [c for c in df.columns if 'stress' in c.lower()][0]
col_hrv       = [c for c in df.columns if 'hrv' in c.lower() or 'rmssd' in c.lower()][0]
col_sleep_dur = [c for c in df.columns if 'sleep' in c.lower() and 'dur' in c.lower()][0]
col_sleep_eff = [c for c in df.columns if 'sleep' in c.lower() and 'eff' in c.lower()][0]
col_alcohol   = [c for c in df.columns if 'alcohol' in c.lower()][0]
col_user      = [c for c in df.columns if 'user' in c.lower() or 'id' in c.lower()][0]
col_date      = [c for c in df.columns if 'date' in c.lower() or 'day' in c.lower()][0]
col_steps     = [c for c in df.columns if 'steps' in c.lower()][0]
col_calories  = [c for c in df.columns if 'calori' in c.lower()][0]
col_workout_t = [c for c in df.columns if 'workout' in c.lower() and 'type' in c.lower()][0]
col_workout_m = [c for c in df.columns if 'workout' in c.lower() and 'min' in c.lower()][0]

print(f"\n[INFO] Colunas identificadas automaticamente:")
for nome, col in [("Estresse", col_stress), ("HRV", col_hrv),
                  ("Sono Duração", col_sleep_dur), ("Sono Eficiência", col_sleep_eff),
                  ("Álcool", col_alcohol), ("Steps", col_steps),
                  ("Calorias", col_calories), ("Tipo Treino", col_workout_t),
                  ("Min. Treino", col_workout_m)]:
    print(f"       {nome}: '{col}'")

# --- 2.3 Gráficos Exploratórios (OBRIGATÓRIOS pelas regras do projeto) ---
print("\n[INFO] Gerando gráficos exploratórios...")

# Gráfico 1: Histograma do Estresse
# Visualiza a distribuição do estresse para justificar o limiar crítico de 75.
fig, ax = plt.subplots(figsize=(9, 5))
ax.hist(df[col_stress].dropna(), bins=40, color='#E05C5C', edgecolor='white', alpha=0.85)
ax.set_title("Distribuição da Pontuação de Estresse dos Atletas", fontsize=14, fontweight='bold')
ax.set_xlabel("Pontuação de Estresse (0-100)")
ax.set_ylabel("Frequência")
ax.axvline(75, color='#333', linestyle='--', linewidth=1.5, label='Limiar crítico (75)')
ax.legend()
plt.tight_layout()
plt.savefig("grafico_1_histograma_estresse.png")
plt.close()
print("       [OK] grafico_1_histograma_estresse.png")

# Gráfico 2: Scatterplot VFC vs Estresse
# Esperamos correlação negativa: maior VFC → menor estresse fisiológico.
fig, ax = plt.subplots(figsize=(9, 5))
sample_idx = df[col_hrv].notna()
sample = df[sample_idx].sample(min(3000, sample_idx.sum()), random_state=42)
ax.scatter(sample[col_hrv], sample[col_stress], alpha=0.3, color='#5C9BE0', s=12)
ax.set_title("VFC (RMSSD) vs. Pontuação de Estresse", fontsize=14, fontweight='bold')
ax.set_xlabel(f"VFC — {col_hrv} (ms)")
ax.set_ylabel("Pontuação de Estresse")
plt.tight_layout()
plt.savefig("grafico_2_dispersao_hrv_estresse.png")
plt.close()
print("       [OK] grafico_2_dispersao_hrv_estresse.png")

# Gráfico 3: Matriz de Correlação
# Mostra o grau de relação linear entre variáveis, orientando a seleção de features.
colunas_num = df.select_dtypes(include=np.number).columns.tolist()
colunas_heatmap = [c for c in colunas_num if df[c].nunique() > 5][:18]
fig, ax = plt.subplots(figsize=(14, 10))
corr = df[colunas_heatmap].corr()
mask = np.triu(np.ones_like(corr, dtype=bool))
sns.heatmap(corr, mask=mask, annot=True, fmt=".2f", cmap="coolwarm",
            center=0, linewidths=0.5, ax=ax, annot_kws={"size": 7})
ax.set_title("Matriz de Correlação — Principais Variáveis Numéricas", fontsize=14, fontweight='bold')
plt.tight_layout()
plt.savefig("grafico_3_matriz_correlacao.png")
plt.close()
print("       [OK] grafico_3_matriz_correlacao.png")


# =============================================================================
# SEÇÃO 3: ENGENHARIA DE ATRIBUTOS
# A. Limpeza temporal e One-Hot Encoding do tipo de treino
# B. Criação do Recovery Score contínuo (fórmula de recompensa t+1)
# C. Criação do alvo de classificação (Fadigado / Pronto) para o dia seguinte
# =============================================================================
print("\n" + "=" * 65)
print("FASE 2: ENGENHARIA DE ATRIBUTOS")
print("=" * 65)

# --- 3.1 Ordenar cronologicamente por usuário ---
df[col_date] = pd.to_datetime(df[col_date])
df = df.sort_values([col_user, col_date]).reset_index(drop=True)

# --- 3.2 Consumo de álcool do dia anterior (shift temporal por usuário) ---
# O shift(1) dentro de cada grupo garante que só usamos dados passados,
# evitando vazamento de dados futuros (data leakage).
df['alcohol_dia_anterior'] = (
    df.groupby(col_user)[col_alcohol].shift(1).fillna(0)
)

# --- 3.3 One-Hot Encoding do tipo de treino ---
# Convertemos a variável categórica workout_type em colunas binárias (0/1),
# para que o modelo de ML possa aprender o impacto de cada modalidade.
df_workout_ohe = pd.get_dummies(df[col_workout_t], prefix='workout')
df = pd.concat([df, df_workout_ohe], axis=1)
workout_cols = df_workout_ohe.columns.tolist()
print(f"\n[INFO] One-Hot Encoding de '{col_workout_t}': {workout_cols}")

# --- 3.4 Normalização interna para cálculo do Recovery Score ---
# Normalizamos HRV, Steps e Calorias para o intervalo [0,1] usando min-max
# global, a fim de que a fórmula de recompensa seja equilibrada.
def minmax_norm(series):
    mn, mx = series.min(), series.max()
    return (series - mn) / (mx - mn + 1e-9)

df['hrv_norm']      = minmax_norm(df[col_hrv])
df['steps_norm']    = minmax_norm(df[col_steps])
df['calories_norm'] = minmax_norm(df[col_calories])

# Performance do dia: média entre steps e calorias normalizados
df['perf_norm'] = (df['steps_norm'] + df['calories_norm']) / 2.0

# --- 3.5 Calcular o Recovery Score do dia (t) ---
# Recompensa Positiva: alta VFC + boa performance
# Penalidade: estresse excessivo (>85) e sono insuficiente
cond_stress_alto = (df[col_stress] > 85).astype(float)
cond_sono_ruim   = ((df[col_sleep_dur] < 6.0) | (df[col_sleep_eff] < 75)).astype(float)

df['recovery_score_raw'] = (
    0.4 * df['hrv_norm'] +
    0.4 * df['perf_norm'] -
    0.3 * cond_stress_alto -
    0.2 * cond_sono_ruim
)
# Reescalar para [-1, 1]
rs_min = df['recovery_score_raw'].min()
rs_max = df['recovery_score_raw'].max()
df['recovery_score'] = 2 * (df['recovery_score_raw'] - rs_min) / (rs_max - rs_min + 1e-9) - 1

# --- 3.6 Criar targets do DIA SEGUINTE (t+1) via shift(-1) por usuário ---
# O modelo aprende: "Dado o estado fisiológico de hoje (t), qual será a
# recuperação e o risco de fadiga amanhã (t+1)?"
df['target_recovery_score'] = df.groupby(col_user)['recovery_score'].shift(-1)

# Variável alvo de classificação: 0=Fadigado, 1=Pronto (baseada no score t+1)
# Fadigado se recovery_score do dia seguinte < 0 (abaixo da linha neutra)
df['target_status_treino'] = np.where(df['target_recovery_score'] < 0, 0, 1)

# Remover últimas linhas de cada usuário (onde t+1 não existe → NaN)
df = df.dropna(subset=['target_recovery_score']).reset_index(drop=True)

print(f"\n[INFO] Balanceamento das classes (target do dia seguinte):")
contagem = df['target_status_treino'].value_counts()
pct = (contagem / len(df) * 100).round(2)
print(f"       Classe 0 (Fadigado): {contagem.get(0,0):>6} ({pct.get(0,0):.2f}%)")
print(f"       Classe 1 (Pronto):   {contagem.get(1,0):>6} ({pct.get(1,0):.2f}%)")


# =============================================================================
# SEÇÃO 4: PRÉ-PROCESSAMENTO — OUTLIERS E SELEÇÃO DE FEATURES
# Tratamos outliers fisiológicos impossíveis por capping IQR antes da divisão.
# A imputação e escalonamento serão feitos DEPOIS da divisão (anti data leakage).
# =============================================================================
print("\n" + "=" * 65)
print("FASE 3: PRÉ-PROCESSAMENTO DE DADOS")
print("=" * 65)

# Colunas que NÃO são features do modelo
excluir = [col_user, col_date, col_alcohol, col_workout_t,
           'Status_Treino', 'alcohol_dia_anterior',
           'hrv_norm', 'steps_norm', 'calories_norm', 'perf_norm',
           'recovery_score_raw', 'recovery_score',
           'target_recovery_score', 'target_status_treino']

colunas_feature = [
    c for c in df.columns
    if c not in excluir and df[c].dtype in [np.float64, np.int64, float, int, bool]
]
# Adicionar colunas OHE (são bool/uint8, precisam ser incluídas explicitamente)
colunas_feature = list(dict.fromkeys(
    [c for c in colunas_feature if c not in workout_cols] + workout_cols
))
print(f"\n[INFO] Total de features selecionadas: {len(colunas_feature)}")

# Capping IQR nas colunas fisiológicas críticas (artefatos de sensor)
print("\n[INFO] Tratando outliers via capping IQR (3× IQR)...")
colunas_iqr = [c for c in colunas_feature if any(
    kw in c.lower() for kw in ['spo2', 'hr', 'resting', 'hrv', 'rmssd']
)]
for col in colunas_iqr:
    Q1, Q3 = df[col].quantile(0.25), df[col].quantile(0.75)
    IQR = Q3 - Q1
    df[col] = df[col].clip(lower=Q1 - 3*IQR, upper=Q3 + 3*IQR)
print(f"       [OK] Capping aplicado em {len(colunas_iqr)} colunas fisiológicas.")


# =============================================================================
# SEÇÃO 5: DIVISÃO TEMPORAL ESTRITA (STRICT HOLDOUT)
# Dividimos os dados CRONOLOGICAMENTE, sem aleatoriedade. Isso garante que o
# modelo nunca "vê" dados futuros durante o treino — princípio fundamental
# para séries temporais fisiológicas.
#   Treino    : Meses 1-4 (< 2025-09-10)   → ~36.600 amostras
#   Validação : Mês 5    (09/2025)          → ~9.000  amostras
#   Teste     : Mês 6    (≥ 2025-10-10)     → ~9.600  amostras
# =============================================================================
print("\n" + "=" * 65)
print("FASE 4: DIVISÃO TEMPORAL ESTRITA")
print("=" * 65)

CUTOFF_VAL  = pd.Timestamp("2025-09-10")
CUTOFF_TEST = pd.Timestamp("2025-10-10")

mask_train = df[col_date] < CUTOFF_VAL
mask_val   = (df[col_date] >= CUTOFF_VAL) & (df[col_date] < CUTOFF_TEST)
mask_test  = df[col_date] >= CUTOFF_TEST

X_train = df.loc[mask_train, colunas_feature]
X_val   = df.loc[mask_val,   colunas_feature]
X_test  = df.loc[mask_test,  colunas_feature]

y_reg_train = df.loc[mask_train, 'target_recovery_score']
y_reg_val   = df.loc[mask_val,   'target_recovery_score']
y_reg_test  = df.loc[mask_test,  'target_recovery_score']

y_clf_train = df.loc[mask_train, 'target_status_treino']
y_clf_val   = df.loc[mask_val,   'target_status_treino']
y_clf_test  = df.loc[mask_test,  'target_status_treino']

print(f"\n[OK] Divisão concluída:")
print(f"     Treino    : {len(X_train):>6} amostras (até {CUTOFF_VAL.date()})")
print(f"     Validação : {len(X_val):>6} amostras ({CUTOFF_VAL.date()} – {CUTOFF_TEST.date()})")
print(f"     Teste     : {len(X_test):>6} amostras (a partir de {CUTOFF_TEST.date()})")


# =============================================================================
# SEÇÃO 6: IMPUTAÇÃO E ESCALONAMENTO
# A imputação usa a MEDIANA do treino para preencher valores ausentes (~2%).
# O StandardScaler é ajustado APENAS no treino e aplicado no val/teste.
# Isso evita que informação dos conjuntos futuros contamine o treinamento.
# =============================================================================
print("\n" + "=" * 65)
print("FASE 5: IMPUTAÇÃO (MEDIANA) E ESCALONAMENTO (StandardScaler)")
print("=" * 65)

mediana_treino = X_train.median()
X_train = X_train.fillna(mediana_treino)
X_val   = X_val.fillna(mediana_treino)
X_test  = X_test.fillna(mediana_treino)
print(f"[INFO] Nulos após imputação — Treino: {X_train.isnull().sum().sum()}")

scaler = StandardScaler()
X_train_sc = scaler.fit_transform(X_train)
X_val_sc   = scaler.transform(X_val)
X_test_sc  = scaler.transform(X_test)
print("[OK] Escalonamento concluído (fit no treino, transform no val/teste).")


# =============================================================================
# SEÇÃO 7: TREINAMENTO DOS MODELOS
# Treinamos dois modelos complementares:
#   A) RandomForestRegressor  → prevê o Recovery Score contínuo [-1, 1]
#   B) RandomForestClassifier → prevê Fadigado (0) / Pronto (1) do dia seguinte
# =============================================================================
print("\n" + "=" * 65)
print("FASE 6: TREINAMENTO DOS MODELOS")
print("=" * 65)

# Modelo A: Regressor — aprende a "função de recompensa" do sistema
print("\n[INFO] Treinando RandomForestRegressor (100 árvores, max_depth=15)...")
regressor = RandomForestRegressor(n_estimators=100, max_depth=15, random_state=42, n_jobs=-1)
regressor.fit(X_train_sc, y_reg_train)
print("       [OK] Regressor treinado.")

# Modelo B: Classificador — mantém a avaliação por classification_report
print("\n[INFO] Treinando RandomForestClassifier (100 árvores, max_depth=15)...")
classifier = RandomForestClassifier(n_estimators=100, max_depth=15, random_state=42, n_jobs=-1)
classifier.fit(X_train_sc, y_clf_train)
print("       [OK] Classificador treinado.")


# =============================================================================
# SEÇÃO 8: AVALIAÇÃO E RESULTADOS
# Avaliamos em VALIDAÇÃO (ajuste) e TESTE FINAL (resultado definitivo).
# Para o classificador: classification_report + Matriz de Confusão visual.
# Para o regressor: R², MSE e MAE.
# =============================================================================
print("\n" + "=" * 65)
print("FASE 7: AVALIAÇÃO DOS MODELOS")
print("=" * 65)

for split_name, X_sc, y_clf, y_reg in [
    ("VALIDAÇÃO (Mês 5)", X_val_sc, y_clf_val, y_reg_val),
    ("TESTE FINAL (Mês 6)", X_test_sc, y_clf_test, y_reg_test),
]:
    print(f"\n{'='*55}")
    print(f"  Split: {split_name}")
    print(f"{'='*55}")

    # --- Classificador ---
    y_clf_pred = classifier.predict(X_sc)
    print("\n[Classificador] classification_report:")
    print(classification_report(
        y_clf, y_clf_pred,
        target_names=["Classe 0 (Fadigado)", "Classe 1 (Pronto)"]
    ))

    # Matriz de Confusão visual (Seaborn heatmap — exigida pelas regras)
    cm = confusion_matrix(y_clf, y_clf_pred)
    fig, ax = plt.subplots(figsize=(7, 5))
    sns.heatmap(cm, annot=True, fmt='d', cmap='Blues',
                xticklabels=["Pred: Fadigado", "Pred: Pronto"],
                yticklabels=["Real: Fadigado", "Real: Pronto"],
                linewidths=0.8, ax=ax)
    ax.set_title(f"Matriz de Confusão — Classificador ({split_name})",
                 fontsize=13, fontweight='bold')
    ax.set_ylabel("Valor Real")
    ax.set_xlabel("Valor Predito")
    plt.tight_layout()
    fname = f"grafico_matriz_confusao_{split_name.split()[0].lower()}.png"
    plt.savefig(fname)
    plt.close()
    print(f"       [OK] {fname}")

    # --- Regressor ---
    y_reg_pred = regressor.predict(X_sc)
    r2  = r2_score(y_reg, y_reg_pred)
    mse = mean_squared_error(y_reg, y_reg_pred)
    mae = mean_absolute_error(y_reg, y_reg_pred)
    print(f"\n[Regressor] Recovery Score — R²: {r2:.4f} | MSE: {mse:.4f} | MAE: {mae:.4f}")


# =============================================================================
# SEÇÃO 9: IMPORTÂNCIA DE FEATURES (RANDOM FOREST CLASSIFICADOR)
# Identifica quais variáveis mais influenciam a previsão de fadiga.
# Responde: "O que mais determina a prontidão do atleta no dia seguinte?"
# =============================================================================
print("\n" + "=" * 65)
print("FASE 8: IMPORTÂNCIA DE FEATURES — RANDOM FOREST")
print("=" * 65)

importancias = pd.Series(classifier.feature_importances_, index=colunas_feature)
top_features = importancias.nlargest(15).sort_values()

fig, ax = plt.subplots(figsize=(10, 6))
top_features.plot(kind='barh', ax=ax, color='#5C9BE0', edgecolor='white')
ax.set_title("Top 15 Features — Random Forest Classificador", fontsize=13, fontweight='bold')
ax.set_xlabel("Importância Relativa (Gini)")
plt.tight_layout()
plt.savefig("grafico_feature_importance.png")
plt.close()
print("[OK] grafico_feature_importance.png")
print("\n--- Top 10 Features ---")
print(importancias.nlargest(10).to_string())


# =============================================================================
# SEÇÃO 10: ANÁLISE CRÍTICA TEXTUAL DOS RESULTADOS
# Conforme as regras do projeto, o script deve imprimir um parágrafo analítico
# interpretando resultados, dificuldades e limitações do modelo.
# =============================================================================
print("\n" + "=" * 65)
print("FASE 9: ANÁLISE CRÍTICA DOS RESULTADOS")
print("=" * 65)

y_test_pred_clf = classifier.predict(X_test_sc)
y_test_pred_reg = regressor.predict(X_test_sc)
acc_clf  = accuracy_score(y_clf_test, y_test_pred_clf) * 100
rec0_clf = recall_score(y_clf_test, y_test_pred_clf, pos_label=0) * 100
r2_final = r2_score(y_reg_test, y_test_pred_reg)
top1_feat = importancias.idxmax()

print(f"""
ANÁLISE CRÍTICA:

O RandomForestClassifier obteve {acc_clf:.1f}% de acurácia no conjunto de teste
temporal (Mês 6), com Recall da Classe 0 (Fadigado) de {rec0_clf:.1f}%.
O Recall da Classe 0 é a métrica mais crítica neste domínio: um valor baixo
significa que o modelo "libera" atletas fatigados para treinar em alta
intensidade, aumentando o risco de lesão e overtraining.

O RandomForestRegressor obteve R² = {r2_final:.4f} na previsão do Recovery
Score contínuo — indicando a capacidade do modelo de aprender a "função de
recompensa" fisiológica do atleta para o dia seguinte.

A divisão temporal estrita (Meses 1-4 treino, Mês 5 validação, Mês 6 teste)
é fundamental para validar que o modelo generaliza para dados futuros reais,
e não apenas memoriza padrões passados.

A feature mais determinante foi '{top1_feat}', o que é clinicamente
consistente: sono, VFC e performance compõem os pilares da recuperação atlética.

LIMITAÇÃO: o dataset é SINTÉTICO (fins acadêmicos). Em produção, os limiares
devem ser validados com profissionais de saúde esportiva e dados reais coletados
longitudinalmente por indivíduo.
""")


# =============================================================================
# SEÇÃO 11: EXPORTAÇÃO DOS ARTEFATOS DO MODELO
# Salvamos o regressor, classificador, scaler e medianas do treino em arquivos
# .pkl (pickle), para que o servidor Flask carregue sem re-treinar a cada request.
# =============================================================================
print("=" * 65)
print("FASE 10: EXPORTAÇÃO DOS ARTEFATOS (.pkl)")
print("=" * 65)

artifacts = {
    "regressor.pkl" : regressor,
    "classifier.pkl": classifier,
    "scaler.pkl"    : scaler,
}
for fname, obj in artifacts.items():
    with open(fname, 'wb') as f:
        pickle.dump(obj, f)
    print(f"[OK] {fname} exportado.")

# Salvar medianas do treino e lista de features para uso no Flask
meta = {
    "mediana_treino" : mediana_treino.to_dict(),
    "colunas_feature": colunas_feature,
    "workout_cols"   : workout_cols,
    "col_workout_t"  : col_workout_t,
}
with open("model_meta.pkl", 'wb') as f:
    pickle.dump(meta, f)
print("[OK] model_meta.pkl exportado (medianas + lista de features).")

print("\n" + "=" * 65)
print("SCRIPT CONCLUÍDO COM SUCESSO.")
print("Todos os gráficos e modelos foram salvos no diretório do projeto.")
print("=" * 65)

