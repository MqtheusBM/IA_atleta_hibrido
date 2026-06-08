# IA Atleta Híbrido - Previsão de Prontidão e Risco de Fadiga

Este projeto utiliza inteligência artificial e aprendizado de máquina para analisar dados de wearables (dispositivos vestíveis) e prever o nível de prontidão (Recovery Score) e o risco de fadiga de um atleta. A partir de dados como VFC (HRV), duração de treino, tipo de atividade e fatores de estilo de vida, o sistema simula cenários de sono e recomenda a quantidade ideal de horas de descanso para maximizar a recuperação.

## Novidades da Versão Atual

- **Métrica ACWR (Acute:Chronic Workload Ratio):** Cálculo dinâmico comparando a carga aguda (últimos 7 dias) com a carga crônica (últimos 28 dias). O sistema penaliza e alerta quando o ACWR ultrapassa o limiar crítico (1.5), ajudando a evitar overtraining e lesões.
- **Suporte a Múltiplos Treinos Diários:** Agora é possível inserir várias sessões de treino no mesmo dia. O sistema detecta automaticamente o treino predominante e aplica penalidades fisiológicas caso treinos intensos sejam realizados no período noturno.
- **Nova Interface (UI/UX) Aprimorada:** O frontend foi totalmente reestruturado com um design moderno (Glassmorphism), incluindo uma *Sidebar Recolhível* para maximizar a área de visualização dos resultados.
- **Dashboard de Gráficos Expansíveis:** Novos gráficos interativos (Radar de Prontidão, Estágios do Sono por Cenário e Benchmark contra o Dataset) foram adicionados, permitindo a expansão (modal) para análises detalhadas.

## Estrutura do Projeto

- `predict_readiness.py`: Script principal de Machine Learning. Responsável por carregar o dataset, fazer a limpeza, engenharia de atributos (como ACWR e séries temporais), treinar os modelos (Random Forest) e gerar os artefatos (arquivos `.pkl`) e gráficos analíticos.
- `app.py`: Servidor backend desenvolvido em Flask. Ele carrega os modelos treinados, calcula a lógica fisiológica (penalidades de estresse, álcool e treino noturno) e fornece uma API para o frontend.
- `templates/index.html`: Interface web principal.
- `static/app.js` e `static/style.css`: Scripts do frontend e folhas de estilo contendo toda a interatividade, gráficos (Chart.js) e lógica da sidebar.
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
2. Faz o tratamento e engenharia de features (One-Hot Encoding, divisão temporal, imputação, escalonamento, cálculo do ACWR).
3. Treina um Regressor (Random Forest) para prever um score contínuo de recuperação (entre -1 e 1).
4. Treina um Classificador (Random Forest) para prever a probabilidade de fadiga (Pronto ou Fadigado).
5. Salva os artefatos na pasta raiz (`regressor.pkl`, `classifier.pkl`, `scaler.pkl` e `model_meta.pkl`).
6. Gera diversos gráficos em formato PNG para análise descritiva e de importância de variáveis.

### Passo 2: Inicializar o Servidor (Backend)

Com os modelos treinados e os arquivos `.pkl` gerados na raiz do projeto, você já pode iniciar o servidor Flask.

Execute no terminal:
```bash
python app.py
```

O servidor começará a rodar e exibir algo como:
`* Running on http://127.0.0.1:5000`

### Passo 3: Acessar a Interface Web (Frontend)

1. Abra o seu navegador web favorito.
2. Acesse a URL: **http://127.0.0.1:5000**.
3. Na interface gráfica, você pode interagir com a barra lateral inserindo os dados do atleta:
   - **VFC Atual:** Variabilidade da frequência cardíaca.
   - **Treinos de Hoje:** Adicione um ou mais treinos informando o tipo, duração e período (Manhã, Tarde ou Noite).
   - **Estresse e Álcool:** Insira os níveis para ajustar as penalidades do sono.
   - **Carga Histórica (Opcional):** Para precisão total no cálculo do ACWR.
4. Ao clicar em **"Analisar Recuperação"**, o frontend envia os dados para a rota `/api/prescribe`.
5. O sistema simulará cenários de sono (de 4h a 10h) e apresentará o **sono mínimo necessário**, o **sono ótimo**, além de renderizar os gráficos avançados.

## Observações
- A API `/api/prescribe` substitui os dados reais inseridos na interface e preenche os dados ausentes com a *mediana* da base de treinamento. Dessa forma, o modelo consegue gerar predições confiáveis para um "dia comum" do atleta.
- Certifique-se de não apagar os arquivos `.pkl` se não quiser re-treinar a IA na próxima vez que for executar o servidor web.
