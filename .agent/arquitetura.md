Arquitetura do Projeto: Preditor de Prontidão e Fadiga (Classificação)

Este documento descreve o fluxo de trabalho do projeto de IA, baseado nos 10 passos da "Estrutura Básica Esperada para o Projeto de IA".

Fase 1: Entendimento e Coleta

1. Problema Real: Atletas e indivíduos ativos têm dificuldade em quantificar a fadiga. Treinar pesado em dias de baixa recuperação aumenta o risco de lesões e overtraining. O objetivo é criar uma IA que classifique a prontidão física diária para treinos de alta intensidade ou regenerativos.

2. Coleta de Dados: Utilizaremos o dataset sintético de dispositivos vestíveis (wearables) contendo ~55.000 registros (300 indivíduos x 180 dias) com métricas de sono, VFC, SpO2, passos, e hábitos (álcool/cafeína).

Fase 2: Tratamento e Exploração

3. Pré-processamento:

Tratar os ~2% de valores ausentes (imputação com média/mediana do indivíduo ou exclusão, dependendo do volume por coluna).

Tratar ruídos conhecidos (ex: quedas ocasionais de SpO2 que simulam artefatos de sensor) usando filtros ou limites interquartis (IQR).

Separar dados em treino (80%) e teste (20%).

4. Exploração dos Dados (EDA):

Plotar a distribuição das idades/gêneros (se houver) e métricas base.

Analisar correlações: Cafeína vs Latência do Sono, VFC vs Estresse, Álcool vs Sono REM.

Identificar padrões visuais que justifiquem a escolha dos atributos.

5. Manipulação / Transformação (Engenharia de Atributos):

Criação da Variável Alvo (Y): Como o dataset não possui o rótulo de fadiga, criaremos a coluna Status_Treino (0 = Fadigado/Regenerativo, 1 = Pronto para Alta Intensidade) baseada em regras combinadas (detalhado no arquivo de Dicionário).

Normalização/Padronização: Aplicar StandardScaler ou MinMaxScaler nas features numéricas (VFC, FC Repouso, Calorias), crucial para algoritmos baseados em distância.

Fase 3: Modelagem e Avaliação

6. Criação do Modelo:

Selecionar algoritmos de Classificação exigidos na disciplina.

Modelos propostos: KNN (método baseado em distância) e Árvore de Decisão / Random Forest (excelente para interpretabilidade).

7. Treinamento do Modelo: Ajustar os modelos aos dados de treino.

8. Teste e Avaliação:

Gerar Matriz de Confusão.

Calcular métricas: Acurácia, Precision, Recall e F1-Score. O Recall para a classe "Fadigado" é muito importante (o modelo não pode deixar o atleta treinar pesado se ele estiver exausto).

9. Resultados:

Interpretar quais variáveis foram mais importantes para o modelo (ex: VFC e Estresse foram mais determinantes que Passos?).

Discutir limitações (ex: o fato do dado ser sintético).