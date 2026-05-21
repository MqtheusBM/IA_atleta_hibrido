Dicionário de Dados e Regra da Variável Alvo

O agente deve utilizar estas informações para compreender as colunas e criar a variável alvo de classificação durante a etapa de Transformação dos Dados.

Atributos de Entrada (Features - X)

Fisiológicos: Frequência Cardíaca (Repouso e Atividade), VFC (RMSSD), SpO2, Pressão Arterial (PAS/PAD).

Atividade: Passos, Distância, Tipo de Treino, Calorias Queimadas.

Sono: Duração Total, Eficiência, Latência, WASO, Estágios (REM/Profundo/Leve).

Hábitos/Bem-estar: Cafeína, Álcool, Tempo de Tela, Atenção Plena (Mindfulness), Pontuação de Humor (0-100), Pontuação de Estresse (0-100).

Criação da Variável Alvo (Target - Y)

Como precisamos de um problema de Classificação, o agente deve criar uma nova coluna chamada Status_Treino utilizando a seguinte regra lógica em Python/Pandas antes de treinar o modelo:

Condição para Classe 0 (Fadigado / Necessita Regenerativo):
Se o indivíduo apresentar pelo menos DUAS das seguintes condições:

Pontuação de Estresse > 75

Duração do Sono < 6.0 horas (ou Eficiência do Sono < 75%)

VFC (RMSSD) estiver no quartil inferior (abaixo do percentil 25 da base geral)

Consumo de Álcool no dia anterior > 0 (se aplicável na lógica temporal)

Condição para Classe 1 (Pronto para Alta Intensidade):
Qualquer cenário que não se enquadre na regra acima.

Nota para o Agente: A regra acima pode ser ajustada ou simplificada para garantir que as classes não fiquem extremamente desbalanceadas (o ideal é ter pelo menos 20-30% de dias "Fadigados"). Verifique o balanceamento da classe (value_counts()) após a criação.