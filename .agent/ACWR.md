Diretriz de Implementação: Acute:Chronic Workload Ratio (ACWR)

1. O Problema da Carga de Treinamento

No contexto de atletas híbridos, prever a fadiga apenas com base na noite anterior de sono e VFC é insuficiente. A fadiga é cumulativa. Precisamos medir se o volume de treino da semana atual (Aguda) está muito acima da capacidade basal que o atleta construiu no último mês (Crônica).

Para resolver isso, vamos criar e adicionar a métrica ACWR (Razão de Carga Aguda/Crônica) diretamente no dataset existente (wearables_health_6mo_daily.csv), usando manipulação de Séries Temporais no Pandas.

2. A Matemática do ACWR

A fórmula que o agente deverá implementar é a relação clássica de Habbett:

Carga Diária (Training Load): workout_minutes (intensidade/volume).

Carga Aguda (Acute Load): Média móvel da carga dos últimos 7 dias.

Carga Crônica (Chronic Load): Média móvel da carga dos últimos 28 dias.

ACWR: Carga Aguda dividida pela Carga Crônica.

Métrica de Risco: Um ACWR acima de 1.5 indica que o atleta aumentou a carga de treino rápido demais ("Danger Zone"), o que deve aumentar a probabilidade da IA classificá-lo como "Fadigado / Risco de Lesão" (Classe 0).

3. Instrução para o Agente Programador

O agente responsável por atualizar o código Python (predict_readiness.py) deve adicionar o seguinte bloco de código logo após o carregamento e ordenação do DataFrame, na seção de Pré-processamento e Engenharia de Atributos.

Trecho de Código a ser Inserido:

# =============================================================================
# ENGENHARIA DE ATRIBUTOS: CÁLCULO DO ACWR (Séries Temporais)
# =============================================================================
print("Calculando ACWR (Acute:Chronic Workload Ratio)...")

# 1. Garantir que os dados estão ordenados cronologicamente por usuário
df['date'] = pd.to_datetime(df['date'])
df = df.sort_values(by=['user_id', 'date'])

# 2. Definir a Carga Diária (Training Load)
# Vamos usar os minutos de treino como base simplificada da carga
df['daily_load'] = df['workout_minutes']

# 3. Calcular Médias Móveis Agudas (7 dias) e Crônicas (28 dias) por Usuário
# Usamos min_periods=1 para não gerar nulos nos primeiros dias do dataset
df['acute_load_7d'] = df.groupby('user_id')['daily_load'].transform(lambda x: x.rolling(window=7, min_periods=1).mean())
df['chronic_load_28d'] = df.groupby('user_id')['daily_load'].transform(lambda x: x.rolling(window=28, min_periods=1).mean())

# 4. Calcular o ACWR
# Evitando divisão por zero adicionando um pequeno epsilon (0.001)
df['ACWR'] = df['acute_load_7d'] / (df['chronic_load_28d'] + 0.001)

# 5. Atualização da Variável Alvo (Status_Treino)
# O agente deve atualizar a função `classificar_fadiga` (já existente no código)
# para incluir a seguinte regra: Se ACWR > 1.5, adicione +1 ponto de condição de fadiga.


4. Impacto Esperado no Modelo

Ao adicionar a feature ACWR ao conjunto de variáveis de entrada ($X$), esperamos que:

O algoritmo Random Forest identifique o ACWR como uma das variáveis mais importantes no gráfico de Feature Importance.

A acurácia geral do modelo e o Recall da classe de fadiga melhorem, pois a IA terá contexto histórico (memória do mês) ao invés de julgar a prontidão apenas pelo dia isolado.