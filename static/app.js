// =============================================================================
// IA Atleta Híbrido — app.js
// Responsável por: interações do formulário, chamada ao backend Flask,
// renderização do Chart.js e atualização dinâmica dos cards de resultados.
// =============================================================================

// --- Estado global ---
let dailyWorkouts    = [];          // [{type, minutes, period}]
let selectedPeriod   = "morning";
let recoveryChart    = null;
let radarChart       = null;
let sleepStagesChart = null;
let benchmarkChart   = null;
let lastRenderData   = null;        // cache dos dados do ultimo renderResults()

// =============================================================================
// 1. SLIDERS — Atualização dos valores exibidos em tempo real
// =============================================================================
const hrvSlider  = document.getElementById("hrv-slider");
const hrvDisplay = document.getElementById("hrv-display");
const stressSlider  = document.getElementById("stress-slider");
const stressDisplay = document.getElementById("stress-display");
const alcoholSlider  = document.getElementById("alcohol-slider");
const alcoholDisplay = document.getElementById("alcohol-display");

function updateSliderBackground(slider, color) {
    const pct = ((slider.value - slider.min) / (slider.max - slider.min)) * 100;
    slider.style.background =
        `linear-gradient(to right, ${color} 0%, ${color} ${pct}%, rgba(255,255,255,0.1) ${pct}%)`;
}

hrvSlider.addEventListener("input", () => {
    hrvDisplay.textContent = hrvSlider.value;
    updateSliderBackground(hrvSlider, "#63b3ed");
});


// Stress slider — label dinâmica
stressSlider.addEventListener("input", () => {
    const v = parseInt(stressSlider.value);
    stressDisplay.textContent = v;
    updateSliderBackground(stressSlider, "#fc8181");
    const label = document.getElementById("stress-label");
    if (v < 30)      { label.textContent = "🟢 Relaxado";   label.className = "mt-2 text-center text-xs font-semibold text-green-400"; }
    else if (v < 60) { label.textContent = "🟡 Moderado";   label.className = "mt-2 text-center text-xs font-semibold text-yellow-400"; }
    else if (v < 80) { label.textContent = "🟠 Elevado";    label.className = "mt-2 text-center text-xs font-semibold text-orange-400"; }
    else             { label.textContent = "🔴 Crítico";    label.className = "mt-2 text-center text-xs font-semibold text-red-400"; }
});

// Alcohol slider — label dinâmica
alcoholSlider.addEventListener("input", () => {
    const v = parseInt(alcoholSlider.value);
    alcoholDisplay.textContent = v;
    updateSliderBackground(alcoholSlider, "#f6ad55");
    const label = document.getElementById("alcohol-label");
    if (v === 0)     { label.textContent = "🟢 Sem consumo"; label.className = "mt-2 text-center text-xs font-semibold text-green-400"; }
    else if (v <= 2) { label.textContent = "🟡 Leve";        label.className = "mt-2 text-center text-xs font-semibold text-yellow-400"; }
    else if (v <= 5) { label.textContent = "🟠 Moderado";   label.className = "mt-2 text-center text-xs font-semibold text-orange-400"; }
    else             { label.textContent = "🔴 Alto";        label.className = "mt-2 text-center text-xs font-semibold text-red-400"; }
});


// =============================================================================
// 2. GERENCIAMENTO DE TREINOS DO DIA
// =============================================================================
const PERIOD_LABELS = { morning: "🌅 Manhã", afternoon: "☀️ Tarde", night: "🌙 Noite" };
const TYPE_LABELS   = {
    run: "🏃 Corrida", walk: "🚶 Caminhada", cycling: "🚴 Ciclismo",
    strength: "🏋️ Musculação", yoga: "🧘 Yoga", mixed: "⚡ Misto", none: "🛌 Descanso",
};
const INTENSIVE_NIGHT_TYPES = new Set(["run", "cycling", "strength", "mixed"]);

// Seletor de período
document.getElementById("period-toggle-group").addEventListener("click", (e) => {
    const btn = e.target.closest(".period-btn");
    if (!btn) return;
    document.querySelectorAll(".period-btn").forEach(b => b.classList.remove("active"));
    btn.classList.add("active");
    selectedPeriod = btn.dataset.period;
});

// Adicionar treino à lista
document.getElementById("btn-add-workout").addEventListener("click", () => {
    const type    = document.getElementById("new-workout-type").value;
    const minutes = parseInt(document.getElementById("new-workout-minutes").value) || 0;
    if (minutes <= 0) {
        document.getElementById("new-workout-minutes").focus();
        return;
    }
    dailyWorkouts.push({ type, minutes, period: selectedPeriod });
    renderWorkoutList();
    checkNightWarning();
});

// Remover treino por índice
function removeWorkout(index) {
    dailyWorkouts.splice(index, 1);
    renderWorkoutList();
    checkNightWarning();
}

// Renderizar lista de chips de treino
function renderWorkoutList() {
    const container  = document.getElementById("workout-chips");
    const summaryBar = document.getElementById("workout-summary-bar");

    container.innerHTML = "";

    if (dailyWorkouts.length === 0) {
        const msg = document.createElement("p");
        msg.className   = "text-center text-gray-600 text-xs py-3";
        msg.textContent = "Nenhum treino registrado hoje";
        container.appendChild(msg);
        summaryBar.classList.add("hidden");
        return;
    }

    let totalMins  = 0;
    const typeMins = {};
    dailyWorkouts.forEach((w, i) => {
        totalMins += w.minutes;
        typeMins[w.type] = (typeMins[w.type] || 0) + w.minutes;

        const chip = document.createElement("div");
        chip.className = `workout-chip chip-${w.period}`;
        chip.innerHTML = `
            <span class="chip-label">${TYPE_LABELS[w.type] || w.type}</span>
            <span class="chip-detail">${w.minutes} min · ${PERIOD_LABELS[w.period]}</span>
            <button class="chip-remove" onclick="removeWorkout(${i})">&#215;</button>
        `;
        container.appendChild(chip);
    });

    const dominant = Object.entries(typeMins).sort((a, b) => b[1] - a[1])[0][0];
    document.getElementById("summary-total-min").textContent = `${totalMins} min`;
    document.getElementById("summary-dominant").textContent  = TYPE_LABELS[dominant] || dominant;
    summaryBar.classList.remove("hidden");
}

// Verificar e exibir alerta de treino noturno intenso
function checkNightWarning() {
    const hasIntensiveNight = dailyWorkouts.some(
        w => w.period === "night" && INTENSIVE_NIGHT_TYPES.has(w.type)
    );
    const warning = document.getElementById("night-warning");
    hasIntensiveNight ? warning.classList.remove("hidden") : warning.classList.add("hidden");
}


// =============================================================================
// 3. CHAMADA AO BACKEND E RENDERIZAÇÃO DOS RESULTADOS
// =============================================================================
document.getElementById("btn-prescribe").addEventListener("click", async () => {
    const btn = document.getElementById("btn-prescribe");
    btn.textContent = "Analisando...";
    btn.disabled = true;
    btn.classList.add("opacity-70", "loading");

    const historicAcuteVal = document.getElementById("historic-acute-load").value;
    const historicChronicVal = document.getElementById("historic-chronic-load").value;

    const payload = {
        hrv    : parseFloat(hrvSlider.value),
        workouts: dailyWorkouts,
        stress : parseFloat(stressSlider.value),
        alcohol: parseFloat(alcoholSlider.value),
        historic_acute_load  : historicAcuteVal.trim() !== "" ? parseFloat(historicAcuteVal) : null,
        historic_chronic_load: historicChronicVal.trim() !== "" ? parseFloat(historicChronicVal) : null
    };

    try {
        const res = await fetch("/api/prescribe", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload),
        });
        const data = await res.json();
        renderResults(data);
    } catch (err) {
        alert("Erro ao conectar com o servidor. Certifique-se que o Flask está rodando.");
        console.error(err);
    } finally {
        btn.textContent = "✶ Analisar Recuperação";
        btn.disabled = false;
        btn.classList.remove("opacity-70", "loading");
    }
});


// =============================================================================
// 4. RENDER RESULTS — Atualiza cards, prescrição textual, gráfico e tabela
// =============================================================================
function renderResults(data) {
    lastRenderData = data;  // cache para re-render no modal
    const { scenarios, sono_minimo, sono_otimo, score_otimo, avisos = [], radar_data = null, workout_summary = null } = data;

    // --- Cards de prescrição ---
    animateValue("val-sono-min", `${sono_minimo}h`, "text-orange-400");
    animateValue("val-sono-otimo", `${sono_otimo}h`, "text-green-400");
    animateValue("val-score", score_otimo.toFixed(2), "text-blue-400");

    // --- Prescrição textual ---
    const box = document.getElementById("prescription-box");
    const text = document.getElementById("prescription-text");
    const riskAtMin = scenarios.find(s => s.sleep_hours === sono_minimo)?.fatigue_risk ?? 0;
    const riskLow = scenarios.find(s => s.sleep_hours === 5.0)?.fatigue_risk ?? 1;

    // Avisos dinâmicos de estresse/álcool vindos do backend
    const avisosHtml = avisos.map(a => `<p class="text-amber-300">${a}</p>`).join("");

    text.innerHTML = `
    <p>🟢 <strong>Para performar no nível máximo amanhã,</strong> durma pelo menos
       <strong class="text-green-400">${sono_otimo} horas</strong> —
       o modelo prevê Recovery Score de <strong class="text-blue-400">${score_otimo.toFixed(2)}</strong> com esse sono.</p>
    <p>🟡 <strong>Sono mínimo recomendado:</strong>
       <strong class="text-orange-400">${sono_minimo} horas</strong>
       — abaixo disso, o risco de fadiga ultrapassa 30%.</p>
    <p>🔴 <strong>Se dormir apenas 5 horas,</strong> seu risco estimado de fadiga sobe para
       <strong class="text-red-400">${(riskLow * 100).toFixed(0)}%</strong>.</p>
    ${avisosHtml}
  `;
    box.classList.remove("hidden");

    // --- Gráfico principal: Sono vs Recovery/Fadiga ---
    document.getElementById("cell-recovery").classList.remove("hidden");
    renderChart(scenarios, sono_minimo, sono_otimo);

    // --- Radar Chart: Perfil do Atleta ---
    if (radar_data) {
        document.getElementById("cell-radar").classList.remove("hidden");
        renderRadar(radar_data);
    }

    // --- Estágios do Sono ---
    document.getElementById("cell-sleep-stages").classList.remove("hidden");
    renderSleepStages(scenarios.filter(s => s.sleep_hours % 0.5 === 0));

    // --- Tabela de cenários ---
    document.getElementById("cell-table").classList.remove("hidden");
    renderTable(scenarios.filter(s => s.sleep_hours % 0.5 === 0));

    // --- Benchmark do Dataset ---
    if (workout_summary) {
        document.getElementById("cell-benchmark").classList.remove("hidden");
        renderBenchmark(
            workout_summary.dominant_type,
            parseFloat(hrvSlider.value),
            parseFloat(stressSlider.value),
            scenarios
        );
    }
}


// =============================================================================
// 5. GRÁFICO — Chart.js (Sono vs. Recovery Score e Risco de Fadiga)
// =============================================================================
function renderChart(scenarios, sonoMin, sonoOtimo) {
    const labels = scenarios.map(s => `${s.sleep_hours}h`);
    const scores = scenarios.map(s => s.recovery_score);
    const risks = scenarios.map(s => s.fatigue_risk);

    document.getElementById("chart-placeholder").classList.add("hidden");
    const canvas = document.getElementById("recovery-chart");
    canvas.classList.remove("hidden");

    if (recoveryChart) recoveryChart.destroy();

    recoveryChart = new Chart(canvas, {
        type: "line",
        data: {
            labels,
            datasets: [
                {
                    label: "Recovery Score",
                    data: scores,
                    borderColor: "#63b3ed",
                    backgroundColor: "rgba(99,179,237,0.08)",
                    borderWidth: 2.5,
                    pointRadius: 0,
                    pointHoverRadius: 5,
                    fill: true,
                    tension: 0.4,
                    yAxisID: "y",
                },
                {
                    label: "Risco de Fadiga",
                    data: risks,
                    borderColor: "#fc814a",
                    backgroundColor: "rgba(252,129,74,0.06)",
                    borderWidth: 2,
                    pointRadius: 0,
                    pointHoverRadius: 5,
                    fill: true,
                    tension: 0.4,
                    yAxisID: "y2",
                },
            ],
        },
        options: {
            responsive: true,
            interaction: { mode: "index", intersect: false },
            plugins: {
                legend: { display: false },
                tooltip: {
                    backgroundColor: "rgba(10,14,26,0.95)",
                    borderColor: "rgba(255,255,255,0.1)",
                    borderWidth: 1,
                    padding: 12,
                    callbacks: {
                        label: (ctx) => {
                            const v = ctx.parsed.y.toFixed(3);
                            return ctx.dataset.label === "Recovery Score"
                                ? ` Recovery: ${v}`
                                : ` Fadiga:   ${(ctx.parsed.y * 100).toFixed(1)}%`;
                        },
                    },
                },
                // Linha vertical para sono mínimo e sono ótimo
                annotation: undefined,
            },
            scales: {
                x: {
                    ticks: { color: "#718096", font: { size: 11 }, maxTicksLimit: 13 },
                    grid: { color: "rgba(255,255,255,0.04)" },
                },
                y: {
                    position: "left",
                    min: -1, max: 1,
                    ticks: { color: "#63b3ed", font: { size: 11 } },
                    grid: { color: "rgba(255,255,255,0.04)" },
                    title: { display: true, text: "Recovery Score", color: "#63b3ed", font: { size: 11 } },
                },
                y2: {
                    position: "right",
                    min: 0, max: 1,
                    ticks: { color: "#fc814a", font: { size: 11 }, callback: v => `${(v * 100).toFixed(0)}%` },
                    grid: { drawOnChartArea: false },
                    title: { display: true, text: "Risco Fadiga", color: "#fc814a", font: { size: 11 } },
                },
            },
        },
    });
}


// =============================================================================
// 6. TABELA DE CENÁRIOS
// =============================================================================
function renderTable(scenarios) {
    const tbody = document.getElementById("scenarios-tbody");
    tbody.innerHTML = "";

    scenarios.forEach(s => {
        const risk = s.fatigue_risk;
        const score = s.recovery_score;
        let statusHtml, riskColor, scoreColor;

        if (risk < 0.15) {
            statusHtml = '<span class="badge badge-green">✔ Ótimo</span>';
        } else if (risk < 0.30) {
            statusHtml = '<span class="badge badge-blue">~ Adequado</span>';
        } else {
            statusHtml = '<span class="badge badge-orange">⚠ Risco</span>';
        }

        riskColor = risk < 0.3 ? "text-green-400" : risk < 0.5 ? "text-yellow-400" : "text-red-400";
        scoreColor = score > 0.2 ? "text-blue-400" : score > 0 ? "text-gray-300" : "text-orange-400";

        const tr = document.createElement("tr");
        tr.className = "hover:bg-white/[0.02] transition-colors";
        tr.innerHTML = `
      <td class="py-3 text-gray-300 font-medium">${s.sleep_hours}h</td>
      <td class="py-3 text-center ${scoreColor} font-semibold">${score.toFixed(3)}</td>
      <td class="py-3 text-center ${riskColor}">${(risk * 100).toFixed(1)}%</td>
      <td class="py-3 text-right">${statusHtml}</td>
    `;
        tbody.appendChild(tr);
    });

    // cell-table já é revelado por renderResults
}


// =============================================================================
// 7. RADAR CHART — Perfil multidimensional do atleta
// =============================================================================
function renderRadar(rd) {
    const section = document.getElementById("cell-radar");
    section.classList.remove("hidden");

    if (radarChart) radarChart.destroy();

    const canvas = document.getElementById("radar-chart");
    radarChart = new Chart(canvas, {
        type: "radar",
        data: {
            labels: ["VFC (HRV)", "Sono Previsto", "Sem Estresse", "Sem Álcool", "Atividade Física"],
            datasets: [
                {
                    label: "Atleta Atual",
                    data: [rd.hrv, rd.sleep, rd.stress, rd.alcohol, rd.workout],
                    backgroundColor: "rgba(34, 211, 238, 0.12)",
                    borderColor: "#22d3ee",
                    borderWidth: 2.5,
                    pointBackgroundColor: "#22d3ee",
                    pointRadius: 5,
                    pointHoverRadius: 7,
                },
                {
                    label: "Ideal",
                    data: [1, 1, 1, 1, 1],
                    backgroundColor: "rgba(255,255,255,0.03)",
                    borderColor: "rgba(255,255,255,0.15)",
                    borderWidth: 1.5,
                    borderDash: [4, 4],
                    pointRadius: 0,
                },
            ],
        },
        options: {
            responsive: true,
            plugins: {
                legend: { display: false },
                tooltip: {
                    backgroundColor: "rgba(10,14,26,0.95)",
                    borderColor: "rgba(255,255,255,0.1)",
                    borderWidth: 1,
                    callbacks: {
                        label: (ctx) => {
                            if (ctx.datasetIndex === 1) return null;
                            const pct = (ctx.parsed.r * 100).toFixed(0);
                            return ` ${ctx.label}: ${pct}%`;
                        },
                    },
                },
            },
            scales: {
                r: {
                    min: 0,
                    max: 1,
                    ticks: {
                        stepSize: 0.25,
                        color: "rgba(255,255,255,0.25)",
                        font: { size: 10 },
                        backdropColor: "transparent",
                        callback: v => `${(v * 100).toFixed(0)}%`,
                    },
                    grid: { color: "rgba(255,255,255,0.07)" },
                    angleLines: { color: "rgba(255,255,255,0.07)" },
                    pointLabels: {
                        color: "#a0aec0",
                        font: { size: 12, weight: "500" },
                    },
                },
            },
        },
    });
}


// =============================================================================
// 8. SLEEP STAGES CHART — Barras empilhadas de REM / Profundo / Leve
// =============================================================================
function renderSleepStages(scenarios) {
    const section = document.getElementById("cell-sleep-stages");
    section.classList.remove("hidden");

    if (sleepStagesChart) sleepStagesChart.destroy();

    const labels = scenarios.map(s => `${s.sleep_hours}h`);
    const rem    = scenarios.map(s => s.sleep_rem);
    const deep   = scenarios.map(s => s.sleep_deep);
    const light  = scenarios.map(s => s.sleep_light);

    const canvas = document.getElementById("sleep-stages-chart");
    sleepStagesChart = new Chart(canvas, {
        type: "bar",
        data: {
            labels,
            datasets: [
                {
                    label: "REM",
                    data: rem,
                    backgroundColor: "rgba(128, 90, 213, 0.75)",
                    borderColor: "#805ad5",
                    borderWidth: 1,
                    borderRadius: 3,
                    stack: "stages",
                },
                {
                    label: "Profundo",
                    data: deep,
                    backgroundColor: "rgba(49, 130, 206, 0.75)",
                    borderColor: "#3182ce",
                    borderWidth: 1,
                    stack: "stages",
                },
                {
                    label: "Leve",
                    data: light,
                    backgroundColor: "rgba(74, 85, 104, 0.75)",
                    borderColor: "#4a5568",
                    borderWidth: 1,
                    stack: "stages",
                },
            ],
        },
        options: {
            responsive: true,
            interaction: { mode: "index", intersect: false },
            plugins: {
                legend: { display: false },
                tooltip: {
                    backgroundColor: "rgba(10,14,26,0.95)",
                    borderColor: "rgba(255,255,255,0.1)",
                    borderWidth: 1,
                    padding: 12,
                    callbacks: {
                        label: (ctx) => ` ${ctx.dataset.label}: ${ctx.parsed.y.toFixed(1)}%`,
                    },
                },
            },
            scales: {
                x: {
                    stacked: true,
                    ticks: { color: "#718096", font: { size: 11 } },
                    grid: { color: "rgba(255,255,255,0.04)" },
                },
                y: {
                    stacked: true,
                    ticks: {
                        color: "#a0aec0",
                        font: { size: 11 },
                        callback: v => `${v.toFixed(0)}%`,
                    },
                    grid: { color: "rgba(255,255,255,0.04)" },
                    title: { display: true, text: "% do Tempo de Sono", color: "#a0aec0", font: { size: 11 } },
                },
            },
        },
    });
}


// =============================================================================
// 9. UTILIDADES — Animação dos valores dos cards
// =============================================================================
function animateValue(elementId, newValue, colorClass) {
    const el = document.getElementById(elementId);
    el.style.transform = "scale(0.8)";
    el.style.opacity = "0";
    el.style.transition = "all 0.25s ease";
    setTimeout(() => {
        el.textContent = newValue;
        el.className = `result-value ${colorClass}`;
        el.style.transform = "scale(1)";
        el.style.opacity = "1";
    }, 200);
}


// =============================================================================
// 10. BENCHMARK DO DATASET
//     Estatísticas reais calculadas do wearables_health_6mo_daily.csv
//     300 atletas · 55.200 registros. Fonte: predict_readiness.py
// =============================================================================
const DATASET_BENCHMARK = {
    run:      { hrv: 42.83, sleep_eff: 91.8, stress: 65.2, deep_pct: 23.0, count: 9797  },
    strength: { hrv: 42.33, sleep_eff: 86.7, stress: 67.6, deep_pct: 19.6, count: 6613  },
    cycling:  { hrv: 42.52, sleep_eff: 87.7, stress: 67.3, deep_pct: 20.1, count: 6696  },
    walk:     { hrv: 42.50, sleep_eff: 88.9, stress: 66.6, deep_pct: 20.9, count: 10040 },
    yoga:     { hrv: 42.15, sleep_eff: 86.2, stress: 68.1, deep_pct: 19.1, count: 4393  },
    mixed:    { hrv: 42.79, sleep_eff: 90.4, stress: 65.9, deep_pct: 22.1, count: 2289  },
    none:     { hrv: 42.38, sleep_eff: 86.0, stress: 68.0, deep_pct: 19.0, count: 15372 },
};

// =============================================================================
// 11. BENCHMARK CHART — Barras horizontais: Você vs. Média do Dataset
//     Todos os valores normalizados para 0–100% (escala unificada)
// =============================================================================
function renderBenchmark(dominantType, userHrv, userStress, scenarios) {
    const section = document.getElementById("cell-benchmark");
    section.classList.remove("hidden");

    if (benchmarkChart) benchmarkChart.destroy();

    const bench = DATASET_BENCHMARK[dominantType] || DATASET_BENCHMARK["none"];

    // Cenário ótimo para eficiência e sono profundo previstos
    const optScenario  = scenarios.reduce(
        (best, s) => s.recovery_score > best.recovery_score ? s : best,
        scenarios[0]
    );
    const userSleepEff = optScenario ? optScenario.sleep_efficiency : null;
    const userDeepPct  = optScenario ? optScenario.sleep_deep       : null;

    // Normalização unificada para 0–100%
    const norm = {
        hrv:      v => Math.min((v / 120) * 100, 100),
        stress:   v => 100 - v,               // invertido: menor estresse = melhor
        sleepEff: v => v,                      // já em %
        deepPct:  v => Math.min((v / 35) * 100, 100),
    };

    const labels   = ["HRV (normalizado)", "Baixo Estresse", "Efic. Sono Ótima", "Sono Profundo"];
    const userData  = [
        norm.hrv(userHrv),
        norm.stress(userStress),
        userSleepEff !== null ? norm.sleepEff(userSleepEff) : null,
        userDeepPct  !== null ? norm.deepPct(userDeepPct)   : null,
    ];
    const benchData = [
        norm.hrv(bench.hrv),
        norm.stress(bench.stress),
        norm.sleepEff(bench.sleep_eff),
        norm.deepPct(bench.deep_pct),
    ];
    const rawUser  = [
        `${userHrv} ms`,
        `${userStress}/100`,
        userSleepEff !== null ? `${userSleepEff.toFixed(1)}%` : "N/D",
        userDeepPct  !== null ? `${userDeepPct.toFixed(1)}%`  : "N/D",
    ];
    const rawBench = [
        `${bench.hrv} ms`,
        `${bench.stress}/100`,
        `${bench.sleep_eff}%`,
        `${bench.deep_pct}%`,
    ];
    const benchLabel = `Dataset · ${TYPE_LABELS[dominantType] || dominantType} (n=${bench.count.toLocaleString("pt-BR")})`;

    const canvas = document.getElementById("benchmark-chart");
    benchmarkChart = new Chart(canvas, {
        type: "bar",
        data: {
            labels,
            datasets: [
                {
                    label: "Você (hoje)",
                    data: userData,
                    backgroundColor: "rgba(34, 211, 238, 0.55)",
                    borderColor: "#22d3ee",
                    borderWidth: 1.5,
                    borderRadius: 6,
                },
                {
                    label: benchLabel,
                    data: benchData,
                    backgroundColor: "rgba(99, 179, 237, 0.2)",
                    borderColor: "rgba(99, 179, 237, 0.5)",
                    borderWidth: 1.5,
                    borderRadius: 6,
                },
            ],
        },
        options: {
            indexAxis: "y",
            responsive: true,
            interaction: { mode: "index", intersect: false },
            plugins: {
                legend: { display: false },
                tooltip: {
                    backgroundColor: "rgba(10,14,26,0.95)",
                    borderColor: "rgba(255,255,255,0.1)",
                    borderWidth: 1,
                    padding: 12,
                    callbacks: {
                        title: (items) => items[0]?.label ?? "",
                        label: (ctx) => {
                            const isUser = ctx.datasetIndex === 0;
                            const raw    = isUser ? rawUser[ctx.dataIndex] : rawBench[ctx.dataIndex];
                            const pct    = ctx.parsed.x !== null ? ctx.parsed.x.toFixed(1) : "N/D";
                            const lbl    = isUser ? "Você" : "Dataset avg";
                            return ` ${lbl}: ${raw ?? "N/D"} (${pct}%)`;
                        },
                    },
                },
            },
            scales: {
                x: {
                    min: 0,
                    max: 100,
                    ticks: {
                        color: "#718096",
                        font: { size: 11 },
                        callback: v => `${v}%`,
                    },
                    grid: { color: "rgba(255,255,255,0.04)" },
                    title: {
                        display: true,
                        text: "Score normalizado (0 – 100%)",
                        color: "#718096",
                        font: { size: 10 },
                    },
                },
                y: {
                    ticks: { color: "#a0aec0", font: { size: 11 } },
                    grid: { color: "rgba(255,255,255,0.04)" },
                },
            },
        },
    });
}


// =============================================================================
// 12. SIDEBAR TOGGLE — Recolher/expandir painel do atleta
// =============================================================================
const _sidebarWrapper = document.getElementById("sidebar-wrapper");
const _sidebarToggle  = document.getElementById("sidebar-toggle");
const _sidebarIcon    = document.getElementById("sidebar-toggle-icon");

let _sidebarCollapsed = false;

function setSidebarCollapsed(collapse) {
    _sidebarCollapsed = collapse;
    _sidebarWrapper.classList.toggle("collapsed", collapse);
    _sidebarIcon.textContent        = collapse ? "›" : "‹";
    _sidebarToggle.title            = collapse ? "Expandir painel" : "Recolher painel";
    _sidebarToggle.dataset.tip      = collapse ? "Expandir" : "Recolher";

    // Forçar re-render dos gráficos após o fim da transição CSS (420ms)
    setTimeout(() => {
        [recoveryChart, radarChart, sleepStagesChart, benchmarkChart].forEach(c => {
            if (c) c.resize();
        });
    }, 460);
}

if (_sidebarToggle) {
    _sidebarToggle.addEventListener("click", () => {
        setSidebarCollapsed(!_sidebarCollapsed);
    });
}

// Sobrescreve renderResults para auto-recolher o painel após a análise
const _originalRenderResults = renderResults;
renderResults = function(data) {
    _originalRenderResults(data);
    // Auto-recolhe somente na primeira análise (ou se já estiver expandido)
    if (!_sidebarCollapsed) {
        setTimeout(() => setSidebarCollapsed(true), 120);
    }
};


// =============================================================================
// 13. MODAL DE EXPANSÃO — Abre gráfico em tela cheia
// =============================================================================

const CHART_MODAL_META = {
    'recovery':    { title: 'Simulação de Cenários — Sono vs. Recovery & Fadiga' },
    'radar':       { title: 'Perfil do Atleta — Prontidão Multidimensional' },
    'sleep-stages':{ title: 'Estágios do Sono por Cenário' },
    'benchmark':   { title: 'Benchmark do Dataset — Você vs. Média dos Atletas' },
    'table':       { title: 'Tabela de Cenários de Sono' },
};

let _modalChartInstance = null;  // instância Chart.js criada dentro do modal

function openChartModal(chartId) {
    if (!lastRenderData) return;

    const meta    = CHART_MODAL_META[chartId] || { title: 'Gráfico' };
    const overlay = document.getElementById('chart-modal-overlay');
    const title   = document.getElementById('chart-modal-title');
    const body    = document.getElementById('chart-modal-body');

    // Limpar conteúdo anterior
    body.innerHTML = '';
    if (_modalChartInstance) { _modalChartInstance.destroy(); _modalChartInstance = null; }

    title.textContent = meta.title;

    const { scenarios, radar_data, workout_summary } = lastRenderData;
    const scenariosHalf = scenarios.filter(s => s.sleep_hours % 0.5 === 0);

    if (chartId === 'table') {
        // --- Tabela expandida ---
        const wrap = document.createElement('div');
        wrap.className = 'modal-table-wrap';
        wrap.innerHTML = `
            <table class="w-full text-sm">
                <thead style="background: rgba(10,14,26,0.95);">
                    <tr class="text-gray-500 text-xs uppercase border-b border-white/5">
                        <th class="pb-3 pt-1 text-left">Sono (h)</th>
                        <th class="pb-3 pt-1 text-center">Recovery Score</th>
                        <th class="pb-3 pt-1 text-center">Risco de Fadiga</th>
                        <th class="pb-3 pt-1 text-right">Status</th>
                    </tr>
                </thead>
                <tbody class="divide-y divide-white/5" id="modal-table-tbody"></tbody>
            </table>`;
        body.appendChild(wrap);

        const tbody = document.getElementById('modal-table-tbody');
        scenariosHalf.forEach(s => {
            const risk = s.fatigue_risk;
            const score = s.recovery_score;
            let statusHtml, riskColor, scoreColor;
            if (risk < 0.15)       statusHtml = '<span class="badge badge-green">✔ Ótimo</span>';
            else if (risk < 0.30)  statusHtml = '<span class="badge badge-blue">~ Adequado</span>';
            else                   statusHtml = '<span class="badge badge-orange">⚠ Risco</span>';
            riskColor  = risk  < 0.3 ? 'text-green-400'  : risk  < 0.5 ? 'text-yellow-400' : 'text-red-400';
            scoreColor = score > 0.2 ? 'text-blue-400'  : score > 0    ? 'text-gray-300'   : 'text-orange-400';
            const tr = document.createElement('tr');
            tr.className = 'hover:bg-white/[0.02] transition-colors';
            tr.innerHTML = `
                <td class="py-3 text-gray-300 font-medium">${s.sleep_hours}h</td>
                <td class="py-3 text-center ${scoreColor} font-semibold">${score.toFixed(3)}</td>
                <td class="py-3 text-center ${riskColor}">${(risk * 100).toFixed(1)}%</td>
                <td class="py-3 text-right">${statusHtml}</td>`;
            tbody.appendChild(tr);
        });

    } else {
        // --- Canvas para gráfico Chart.js ---
        const canvas = document.createElement('canvas');
        canvas.id = 'modal-chart-canvas';
        body.appendChild(canvas);

        const { sono_minimo, sono_otimo } = lastRenderData;

        if (chartId === 'recovery') {
            _modalChartInstance = _buildRecoveryChart(canvas, scenarios, sono_minimo, sono_otimo);
        } else if (chartId === 'radar' && radar_data) {
            _modalChartInstance = _buildRadarChart(canvas, radar_data);
        } else if (chartId === 'sleep-stages') {
            _modalChartInstance = _buildSleepStagesChart(canvas, scenariosHalf);
        } else if (chartId === 'benchmark' && workout_summary) {
            _modalChartInstance = _buildBenchmarkChart(
                canvas,
                workout_summary.dominant_type,
                parseFloat(hrvSlider.value),
                parseFloat(stressSlider.value),
                scenarios
            );
        }
    }

    // Mostrar overlay com animação
    overlay.classList.remove('hidden');
    requestAnimationFrame(() => {
        requestAnimationFrame(() => overlay.classList.add('modal-visible'));
    });
}

function closeChartModal() {
    const overlay = document.getElementById('chart-modal-overlay');
    overlay.classList.remove('modal-visible');

    overlay.addEventListener('transitionend', function handler() {
        overlay.classList.add('hidden');
        if (_modalChartInstance) { _modalChartInstance.destroy(); _modalChartInstance = null; }
        document.getElementById('chart-modal-body').innerHTML = '';
        overlay.removeEventListener('transitionend', handler);
    }, { once: true });
}

// Fechar com ESC
document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeChartModal();
});

// ---- Builders internos para o modal (reutilizam a mesma configuração) ----

function _buildRecoveryChart(canvas, scenarios, sonoMin, sonoOtimo) {
    const labels = scenarios.map(s => `${s.sleep_hours}h`);
    const scores = scenarios.map(s => s.recovery_score);
    const risks  = scenarios.map(s => s.fatigue_risk);
    return new Chart(canvas, {
        type: 'line',
        data: {
            labels,
            datasets: [
                { label: 'Recovery Score', data: scores, borderColor: '#63b3ed', backgroundColor: 'rgba(99,179,237,0.08)', borderWidth: 2.5, pointRadius: 0, pointHoverRadius: 5, fill: true, tension: 0.4, yAxisID: 'y' },
                { label: 'Risco de Fadiga', data: risks, borderColor: '#fc814a', backgroundColor: 'rgba(252,129,74,0.06)', borderWidth: 2, pointRadius: 0, pointHoverRadius: 5, fill: true, tension: 0.4, yAxisID: 'y2' },
            ],
        },
        options: {
            responsive: true, maintainAspectRatio: false,
            interaction: { mode: 'index', intersect: false },
            plugins: { legend: { display: false }, tooltip: { backgroundColor: 'rgba(10,14,26,0.95)', borderColor: 'rgba(255,255,255,0.1)', borderWidth: 1, padding: 12, callbacks: { label: (ctx) => ctx.dataset.label === 'Recovery Score' ? ` Recovery: ${ctx.parsed.y.toFixed(3)}` : ` Fadiga: ${(ctx.parsed.y * 100).toFixed(1)}%` } } },
            scales: {
                x: { ticks: { color: '#718096', font: { size: 12 } }, grid: { color: 'rgba(255,255,255,0.04)' } },
                y: { position: 'left', min: -1, max: 1, ticks: { color: '#63b3ed', font: { size: 12 } }, grid: { color: 'rgba(255,255,255,0.04)' }, title: { display: true, text: 'Recovery Score', color: '#63b3ed' } },
                y2: { position: 'right', min: 0, max: 1, ticks: { color: '#fc814a', font: { size: 12 }, callback: v => `${(v*100).toFixed(0)}%` }, grid: { drawOnChartArea: false }, title: { display: true, text: 'Risco Fadiga', color: '#fc814a' } },
            },
        },
    });
}

function _buildRadarChart(canvas, rd) {
    return new Chart(canvas, {
        type: 'radar',
        data: {
            labels: ['VFC (HRV)', 'Sono Previsto', 'Sem Estresse', 'Sem Álcool', 'Atividade Física'],
            datasets: [
                { label: 'Atleta Atual', data: [rd.hrv, rd.sleep, rd.stress, rd.alcohol, rd.workout], backgroundColor: 'rgba(34,211,238,0.12)', borderColor: '#22d3ee', borderWidth: 2.5, pointBackgroundColor: '#22d3ee', pointRadius: 5, pointHoverRadius: 7 },
                { label: 'Ideal', data: [1,1,1,1,1], backgroundColor: 'rgba(255,255,255,0.03)', borderColor: 'rgba(255,255,255,0.15)', borderWidth: 1.5, borderDash: [4,4], pointRadius: 0 },
            ],
        },
        options: {
            responsive: true, maintainAspectRatio: false,
            plugins: { legend: { display: false }, tooltip: { backgroundColor: 'rgba(10,14,26,0.95)', borderColor: 'rgba(255,255,255,0.1)', borderWidth: 1, callbacks: { label: (ctx) => ctx.datasetIndex === 1 ? null : ` ${ctx.label}: ${(ctx.parsed.r * 100).toFixed(0)}%` } } },
            scales: { r: { min: 0, max: 1, ticks: { stepSize: 0.25, color: 'rgba(255,255,255,0.25)', font: { size: 11 }, backdropColor: 'transparent', callback: v => `${(v*100).toFixed(0)}%` }, grid: { color: 'rgba(255,255,255,0.07)' }, angleLines: { color: 'rgba(255,255,255,0.07)' }, pointLabels: { color: '#a0aec0', font: { size: 13, weight: '500' } } } },
        },
    });
}

function _buildSleepStagesChart(canvas, scenarios) {
    const labels = scenarios.map(s => `${s.sleep_hours}h`);
    return new Chart(canvas, {
        type: 'bar',
        data: {
            labels,
            datasets: [
                { label: 'REM',      data: scenarios.map(s => s.sleep_rem),   backgroundColor: 'rgba(128,90,213,0.75)', borderColor: '#805ad5', borderWidth: 1, borderRadius: 3, stack: 'stages' },
                { label: 'Profundo', data: scenarios.map(s => s.sleep_deep),  backgroundColor: 'rgba(49,130,206,0.75)',  borderColor: '#3182ce', borderWidth: 1, stack: 'stages' },
                { label: 'Leve',     data: scenarios.map(s => s.sleep_light), backgroundColor: 'rgba(74,85,104,0.75)',  borderColor: '#4a5568', borderWidth: 1, stack: 'stages' },
            ],
        },
        options: {
            responsive: true, maintainAspectRatio: false,
            interaction: { mode: 'index', intersect: false },
            plugins: { legend: { display: true, labels: { color: '#a0aec0', font: { size: 12 } } }, tooltip: { backgroundColor: 'rgba(10,14,26,0.95)', borderColor: 'rgba(255,255,255,0.1)', borderWidth: 1, padding: 12, callbacks: { label: (ctx) => ` ${ctx.dataset.label}: ${ctx.parsed.y.toFixed(1)}%` } } },
            scales: {
                x: { stacked: true, ticks: { color: '#718096', font: { size: 12 } }, grid: { color: 'rgba(255,255,255,0.04)' } },
                y: { stacked: true, ticks: { color: '#a0aec0', font: { size: 12 }, callback: v => `${v.toFixed(0)}%` }, grid: { color: 'rgba(255,255,255,0.04)' }, title: { display: true, text: '% do Tempo de Sono', color: '#a0aec0' } },
            },
        },
    });
}

function _buildBenchmarkChart(canvas, dominantType, userHrv, userStress, scenarios) {
    const bench = DATASET_BENCHMARK[dominantType] || DATASET_BENCHMARK['none'];
    const optScenario  = scenarios.reduce((best, s) => s.recovery_score > best.recovery_score ? s : best, scenarios[0]);
    const userSleepEff = optScenario ? optScenario.sleep_efficiency : null;
    const userDeepPct  = optScenario ? optScenario.sleep_deep       : null;
    const norm = { hrv: v => Math.min((v/120)*100,100), stress: v => 100-v, sleepEff: v => v, deepPct: v => Math.min((v/35)*100,100) };
    const labels    = ['HRV (normalizado)', 'Baixo Estresse', 'Efic. Sono Ótima', 'Sono Profundo'];
    const userData  = [ norm.hrv(userHrv), norm.stress(userStress), userSleepEff !== null ? norm.sleepEff(userSleepEff) : null, userDeepPct !== null ? norm.deepPct(userDeepPct) : null ];
    const benchData = [ norm.hrv(bench.hrv), norm.stress(bench.stress), norm.sleepEff(bench.sleep_eff), norm.deepPct(bench.deep_pct) ];
    return new Chart(canvas, {
        type: 'bar',
        data: {
            labels,
            datasets: [
                { label: 'Você (hoje)',  data: userData,  backgroundColor: 'rgba(34,211,238,0.55)', borderColor: '#22d3ee', borderWidth: 1.5, borderRadius: 6 },
                { label: 'Dataset avg', data: benchData, backgroundColor: 'rgba(99,179,237,0.2)',  borderColor: 'rgba(99,179,237,0.5)', borderWidth: 1.5, borderRadius: 6 },
            ],
        },
        options: {
            indexAxis: 'y', responsive: true, maintainAspectRatio: false,
            interaction: { mode: 'index', intersect: false },
            plugins: { legend: { display: true, labels: { color: '#a0aec0', font: { size: 12 } } }, tooltip: { backgroundColor: 'rgba(10,14,26,0.95)', borderColor: 'rgba(255,255,255,0.1)', borderWidth: 1, padding: 12, callbacks: { label: (ctx) => ` ${ctx.dataset.label}: ${ctx.parsed.x !== null ? ctx.parsed.x.toFixed(1) : 'N/D'}%` } } },
            scales: {
                x: { min: 0, max: 100, ticks: { color: '#718096', font: { size: 12 }, callback: v => `${v}%` }, grid: { color: 'rgba(255,255,255,0.04)' } },
                y: { ticks: { color: '#a0aec0', font: { size: 12 } }, grid: { color: 'rgba(255,255,255,0.04)' } },
            },
        },
    });
}

