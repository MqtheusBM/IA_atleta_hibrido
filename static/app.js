// =============================================================================
// IA Atleta Híbrido — app.js
// Responsável por: interações do formulário, chamada ao backend Flask,
// renderização do Chart.js e atualização dinâmica dos cards de resultados.
// =============================================================================

// --- Estado global ---
let selectedWorkoutType = "none";
let recoveryChart = null;

// =============================================================================
// 1. SLIDERS — Atualização dos valores exibidos em tempo real
// =============================================================================
const hrvSlider = document.getElementById("hrv-slider");
const hrvDisplay = document.getElementById("hrv-display");
const minutesSlider = document.getElementById("minutes-slider");
const minutesDisplay = document.getElementById("minutes-display");

function updateSliderBackground(slider, color) {
    const pct = ((slider.value - slider.min) / (slider.max - slider.min)) * 100;
    slider.style.background =
        `linear-gradient(to right, ${color} 0%, ${color} ${pct}%, rgba(255,255,255,0.1) ${pct}%)`;
}

hrvSlider.addEventListener("input", () => {
    hrvDisplay.textContent = hrvSlider.value;
    updateSliderBackground(hrvSlider, "#63b3ed");
});

minutesSlider.addEventListener("input", () => {
    minutesDisplay.textContent = minutesSlider.value;
    updateSliderBackground(minutesSlider, "#b794f4");
});


// =============================================================================
// 2. SELETOR DE TIPO DE TREINO
// =============================================================================
document.getElementById("workout-type-group").addEventListener("click", (e) => {
    const btn = e.target.closest(".workout-btn");
    if (!btn) return;

    document.querySelectorAll(".workout-btn").forEach(b => b.classList.remove("active"));
    btn.classList.add("active");
    selectedWorkoutType = btn.dataset.value;
});


// =============================================================================
// 3. CHAMADA AO BACKEND E RENDERIZAÇÃO DOS RESULTADOS
// =============================================================================
document.getElementById("btn-prescribe").addEventListener("click", async () => {
    const btn = document.getElementById("btn-prescribe");
    btn.textContent = "Analisando...";
    btn.disabled = true;
    btn.classList.add("opacity-70", "loading");

    const payload = {
        hrv: parseFloat(hrvSlider.value),
        workout_type: selectedWorkoutType,
        workout_minutes: parseFloat(minutesSlider.value),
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
        btn.textContent = "✦ Analisar Recuperação";
        btn.disabled = false;
        btn.classList.remove("opacity-70", "loading");
    }
});


// =============================================================================
// 4. RENDER RESULTS — Atualiza cards, prescrição textual, gráfico e tabela
// =============================================================================
function renderResults(data) {
    const { scenarios, sono_minimo, sono_otimo, score_otimo } = data;

    // --- Cards de prescrição ---
    animateValue("val-sono-min", `${sono_minimo}h`, "text-orange-400");
    animateValue("val-sono-otimo", `${sono_otimo}h`, "text-green-400");
    animateValue("val-score", score_otimo.toFixed(2), "text-blue-400");

    // --- Prescrição textual ---
    const box = document.getElementById("prescription-box");
    const text = document.getElementById("prescription-text");
    const riskAtMin = scenarios.find(s => s.sleep_hours === sono_minimo)?.fatigue_risk ?? 0;
    const riskLow = scenarios.find(s => s.sleep_hours === 5.0)?.fatigue_risk ?? 1;

    text.innerHTML = `
    <p>🟢 <strong>Para performar no nível máximo amanhã,</strong> durma pelo menos
       <strong class="text-green-400">${sono_otimo} horas</strong> —
       o modelo prevê Recovery Score de <strong class="text-blue-400">${score_otimo.toFixed(2)}</strong> com esse sono.</p>
    <p>🟡 <strong>Sono mínimo recomendado:</strong>
       <strong class="text-orange-400">${sono_minimo} horas</strong>
       — abaixo disso, o risco de fadiga ultrapassa 30%.</p>
    <p>🔴 <strong>Se dormir apenas 5 horas,</strong> seu risco estimado de fadiga sobe para
       <strong class="text-red-400">${(riskLow * 100).toFixed(0)}%</strong>.</p>
  `;
    box.classList.remove("hidden");

    // --- Gráfico Chart.js ---
    renderChart(scenarios, sono_minimo, sono_otimo);

    // --- Tabela de cenários (exibir apenas múltiplos de 0.5h) ---
    renderTable(scenarios.filter(s => s.sleep_hours % 0.5 === 0));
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

    document.getElementById("table-section").classList.remove("hidden");
}


// =============================================================================
// 7. UTILIDADES — Animação dos valores dos cards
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
