O projeto atual foca na Análise Preditiva (classificar se o atleta está fadigado ou pronto com base em dados históricos). A melhoria proposta eleva o projeto para o nível de Análise Prescritiva.

Será adicionada uma Interface de Usuário (Frontend) acoplada ao modelo de Inteligência Artificial (Backend). O objetivo é permitir que o atleta insira sua rotina de treino planejada e sua métrica fisiológica base (VFC), e a IA simulará cenários para prescrever a quantidade mínima de sono necessária para evitar o estado de fadiga (Classe 0).

Plano de Melhoria: Análise Preditiva com Classificação Temporal e Reforço de Aprendizado

1. Visão Geral da Melhoria

O projeto atual realiza uma classificação estática dos dias (passado) com base em regras fixas. A melhoria proposta transforma o sistema em uma ferramenta de aprendizado contínuo:

Análise Preditiva Dinâmica: O modelo deixará de depender apenas das regras iniciais (fórmula estática) e aprenderá continuamente com a discrepância entre sua previsão e o resultado real do atleta.

Reforço de Aprendizado: Utilizaremos um algoritmo (simulando políticas de RL) que ajusta o limiar de estresse "recomendado" ao longo do tempo para maximizar a performance real do atleta.

Validação Temporal: Será implementada uma validação cross-temporal rigorosa (Time Series Split) para garantir que a solução seja robusta e não memorize padrões passados.

2. O Que Será Adicionado

A. Reengenharia da Variável Alvo (Reforço)

Cálculo do "Score de Recuperação" (RL Target): Em vez de apenas 0 (Fadigado) e 1 (Pronto), criaremos uma escala contínua (ex: -1 a +1) baseada na performance real do dia seguinte (Steps, Calorias, Hrv).

Agente de Decisão (Policy): O modelo será retreinado não para prever "status", mas para prever esse Score.

Função de Recompensa: A função matemática que calcula o Score será baseada em:

Recompensa Positiva: Alta VFC, Muita performance (treino intenso).

Penalidade: Fadiga Excessiva (Stress > 85), Baixa performance.

B. Validação Temporal Rigorosa (Strict Holdout)

Divisão Cruzada: O dataset será dividido cronologicamente. Treino (meses 1-4), Validação Interna (mês 5), Teste Final (mês 6).

Proteção contra Contaminação: O modelo nunca "vê" dados futuros durante o treino.

C. Análise Prescritiva Final

Simulação de Cenários: Uma vez que o modelo aprenda a "recompensa" de diferentes níveis de estresse, o sistema poderá rodar uma simulação para prescrever a quantidade de sono ideal.

Interface de Prescrição: O usuário insere seus dados base (VFC, Esforço) e a IA retorna:

"Para performar no nível X, durma Y horas."

"Se dormir menos que Z horas, seu risco de lesão sobe para W%."

3. Ferramentas e Tecnologias Utilizadas

Camada

Tecnologia

Motivo da Escolha

Backend (Motor)

Python (Scikit-Learn + Pandas + NumPy)

Atualização dos modelos de ML para suportar regressão e aprendizado por reforço (cálculo de recompensa).

Validação

Scikit-Learn (TimeSeriesSplit)

Para realizar a validação cruzada que respeita a natureza temporal dos dados de saúde.

Simulação

Loop Python com PyTorch/TensorFlow

Para simular as diferentes políticas de sono e calcular a "função de recompensa" de cada uma.

Frontend (Visual)

HTML + Tailwind CSS + Vanilla JS

Para criar a interface de simulação onde o atleta insere os dados e visualiza a recomendação prescritiva.

4. Impacto nos Critérios de Avaliação (Professor)

Aplicação de algoritmos de IA: Transforma o projeto de uma análise descritiva (passado) para uma ferramenta preditiva/prescritiva (futuro).

Análise crítica das soluções: Demonstra compreensão de que dados fisiológicos são séries temporais e que a melhoria contínua (RL) é necessária para otimizar performance atlética ao longo do tempo.

Apresentação técnica (Passo 10): Permite demonstrar não apenas acurácia, mas também "inteligência de longo prazo" ao mostrar como o modelo se ajusta para maximizar a saúde do atleta.