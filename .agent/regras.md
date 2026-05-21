Regras Estritas de Desenvolvimento do Código

O agente programador responsável por gerar o script/notebook Python DEVE seguir rigorosamente as regras abaixo, baseadas nos critérios de avaliação do professor:

1. Organização e Documentação (CRÍTICO)

O código deve ser construído no formato de script python (.py).

Comentários: Cada função, loop complexo ou transformação de dados deve ter comentários curtos explicando o que está sendo feito e por que.

Exemplo: Não apenas importe a biblioteca, crie um texto "Abaixo, faremos a imputação dos valores nulos da coluna SpO2 utilizando a mediana, pois..."

2. Bibliotecas Exigidas

Utilizar estritamente o ecossistema padrão de Ciência de Dados em Python:

Manipulação: pandas, numpy

Visualização: matplotlib, seaborn

Machine Learning: scikit-learn (sklearn)

3. Exploração Inicial Obrigatória

É obrigatório gerar estatísticas descritivas (describe(), info()).

É obrigatório gerar gráficos exploratórios (ex: Histograma do Estresse, Scatterplot de VFC vs Estresse, Matriz de Correlação).

É obrigatório mostrar de forma transparente o tratamento de valores nulos e outliers.

4. Avaliação e Análise Crítica

A seção de avaliação não pode ter apenas o print de um número solto.

O agente deve imprimir o classification_report do scikit-learn.

O agente deve plotar uma Matriz de Confusão visual (usando Seaborn heatmap).

O agente deve gerar um parágrafo textual analisando o resultado: "O modelo obteve X% de acurácia, mas nota-se que ele tem dificuldade em classificar a classe X, o que pode ser explicado por..."

5. Simplicidade e Legibilidade

Evite códigos excessivamente complexos ou enigmáticos ("one-liners" ilegíveis). O código precisa ser legível para um estudante que está aprendendo IA e que precisará explicar cada linha em uma apresentação técnica oral.