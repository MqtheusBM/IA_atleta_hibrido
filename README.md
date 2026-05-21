# IA Atleta Híbrido - Previsão de Prontidão e Risco de Fadiga

Este projeto utiliza inteligência artificial e aprendizado de máquina para analisar dados de wearables (dispositivos vestíveis) e prever o nível de prontidão (Recovery Score) e o risco de fadiga de um atleta. A partir de dados como HRV, duração de treino e tipo de atividade, o sistema é capaz de simular cenários de sono e recomendar a quantidade ideal de horas de descanso para maximizar a recuperação.

## Estrutura do Projeto

- `predict_readiness.py`: Script principal de Machine Learning. Responsável por carregar o dataset, fazer a limpeza, engenharia de atributos (features), treinar os modelos e gerar os artefatos (arquivos `.pkl`) e gráficos analíticos.
- `app.py`: Servidor backend desenvolvido em Flask. Ele carrega os modelos treinados e fornece uma API para o frontend realizar simulações de cenários de sono.
- `templates/index.html`: Interface web para o usuário interagir com o sistema.
- `static/app.js`: Script do frontend que se comunica com o backend e exibe os resultados na tela de forma visual.
- `wearables_health_6mo_daily.csv`: Dataset simulado contendo os dados de 6 meses de wearables para treinamento dos modelos.

## Pré-requisitos

Para rodar este projeto, você precisará do **Python 3.8+** instalado. Recomenda-se o uso de um ambiente virtual (venv).

Instale as dependências necessárias. Geralmente, as principais bibliotecas utilizadas são:
```bash
pip install pandas numpy scikit-learn flask matplotlib seaborn
```

## Passo a Passo para Execução

### Passo 1: Treinamento dos Modelos (Machine Learning)

Antes de rodar a aplicação web, é obrigatório treinar os modelos preditivos e gerar os arquivos de pesos (artefatos). O script também cuidará da geração de gráficos importantes para a análise exploratória.

No terminal, estando na raiz do projeto, execute:
```bash
python predict_readiness.py
```

**O que este script faz?**
1. Carrega os dados do CSV.
2. Faz o tratamento (One-Hot Encoding, divisão temporal, imputação, escalonamento).
3. Treina um Regressor (Random Forest) para prever um score contínuo de recuperação (entre -1 e 1).
4. Treina um Classificador (Random Forest) para prever a probabilidade de fadiga (Pronto ou Fadigado).
5. Salva os artefatos na pasta raiz (`regressor.pkl`, `classifier.pkl`, `scaler.pkl` e `model_meta.pkl`).
6. Gera diversos gráficos em formato PNG (`grafico_feature_importance.png`, matrizes de confusão, etc.).

### Passo 2: Inicializar o Servidor (Backend)

Com os modelos treinados e os arquivos `.pkl` gerados na raiz do projeto, você já pode iniciar o servidor Flask.

Execute no terminal:
```bash
python app.py
```

O servidor começará a rodar e exibir algo como:
`* Running on http://127.0.0.1:5000`

### Passo 3: Acessar a Interface Web (Frontend)

1. Abra o seu navegador web favorito (Chrome, Firefox, Edge, etc).
2. Acesse a URL: **http://127.0.0.1:5000** (ou a porta correspondente definida no terminal).
3. Na interface gráfica, você pode informar dados do atleta, como:
   - **HRV Atual:** (Variabilidade da frequência cardíaca).
   - **Tempo de Treino:** Minutos da sessão.
   - **Tipo de Treino:** (Força, Corrida, Ciclismo, Yoga, etc).
4. Ao clicar em **"Simular Cenários"**, o frontend envia os dados para a rota `/api/prescribe`.
5. O sistema simulará cenários de sono de **4h até 10h** e recomendará o **sono mínimo necessário** e o **sono ótimo** para maximizar a sua recuperação para o dia seguinte, apresentando também o risco de fadiga em cada cenário.

## Observações
- A API `/api/prescribe` substitui os dados reais inseridos na interface e preenche o restante com a *mediana* da base de treinamento para que o modelo consiga prever mesmo quando apenas algumas variáveis (HRV e treino) são enviadas, aproximando ao máximo a predição para um "dia comum" do atleta.
- Certifique-se de não apagar os arquivos `.pkl` se não quiser treinar novamente a IA na próxima vez que for executar o servidor web.
