/* ==========================================================================
   Air 2 Ocean Cost Converter — Application Logic
   ========================================================================== */

import {
    loadConfigSettings,
    saveConfigSettings,
    toggleModelConfigType,
    openConfigModal,
    closeConfigModal,
    getAgentModel,
} from "../shared/js/config.js";

// Presets Definition
const PRESETS = {
    chips: {
        weight: 500,
        volume: 1.2,
        value: 250000,
        airRate: 5.5,
        airFuel: 0.8,
        airHandling: 120,
        oceanRate: 140,
        oceanHandling: 180,
        oceanCustoms: 150,
        airTransit: 3,
        oceanTransit: 22,
        carryingCost: 18,
    },
    apparel: {
        weight: 1200,
        volume: 6.5,
        value: 45000,
        airRate: 3.8,
        airFuel: 0.6,
        airHandling: 95,
        oceanRate: 85,
        oceanHandling: 150,
        oceanCustoms: 150,
        airTransit: 5,
        oceanTransit: 28,
        carryingCost: 12,
    },
    auto: {
        weight: 3200,
        volume: 8.5,
        value: 110000,
        airRate: 3.0,
        airFuel: 0.5,
        airHandling: 150,
        oceanRate: 95,
        oceanHandling: 210,
        oceanCustoms: 150,
        airTransit: 4,
        oceanTransit: 24,
        carryingCost: 15,
    },
    medical: {
        weight: 250,
        volume: 0.9,
        value: 320000,
        airRate: 7.5,
        airFuel: 0.9,
        airHandling: 135,
        oceanRate: 160,
        oceanHandling: 190,
        oceanCustoms: 180,
        airTransit: 3,
        oceanTransit: 20,
        carryingCost: 20,
    },
};

// Global State
let currentCalculation = null;

// Initialize app elements and configure UI
document.addEventListener("DOMContentLoaded", () => {
    // Expose config methods to global window for index.html inline click events
    window.openConfigModal = () => {
        openConfigModal();
        // Custom override for Air 2 Ocean: force single model mode layout and hide select group
        const configTypeEl = document.getElementById("model-config-type");
        if (configTypeEl) {
            configTypeEl.value = "single";
            const parentGroup = configTypeEl.closest(".form-group");
            if (parentGroup) parentGroup.classList.add("hidden");
        }
        const singleField = document.getElementById("single-model-field");
        const multiFields = document.getElementById("multi-model-fields");
        if (singleField) singleField.classList.remove("hidden");
        if (multiFields) multiFields.classList.add("hidden");
    };
    window.closeConfigModal = closeConfigModal;
    window.saveConfigSettings = saveConfigSettings;
    window.toggleModelConfigType = toggleModelConfigType;
    window.toggleTheme = toggleTheme;

    // Load initial settings
    loadConfigSettings();

    // Force single model layout initialization on load
    const configTypeEl = document.getElementById("model-config-type");
    if (configTypeEl) {
        configTypeEl.value = "single";
        const parentGroup = configTypeEl.closest(".form-group");
        if (parentGroup) parentGroup.classList.add("hidden");
    }
    const singleField = document.getElementById("single-model-field");
    const multiFields = document.getElementById("multi-model-fields");
    if (singleField) singleField.classList.remove("hidden");
    if (multiFields) multiFields.classList.add("hidden");

    // Hook presets
    setupPresets();

    // Hook inputs
    setupInputListeners();

    // Load default preset "chips"
    loadPreset("chips");
});

/**
 * Binds active class toggling and loading to preset button elements.
 */
const setupPresets = () => {
    const presetBtns = document.querySelectorAll(".preset-btn");
    presetBtns.forEach((btn) => {
        btn.addEventListener("click", () => {
            presetBtns.forEach((b) => b.classList.remove("active"));
            btn.classList.add("active");
            const key = btn.getAttribute("data-preset");
            loadPreset(key);
        });
    });
};

/**
 * Loads selected preset details into the form controls.
 */
const loadPreset = (key) => {
    const p = PRESETS[key];
    if (!p) return;

    document.getElementById("cargo-weight").value = p.weight;
    document.getElementById("cargo-volume").value = p.volume;
    document.getElementById("cargo-value").value = p.value;
    document.getElementById("air-rate").value = p.airRate;
    document.getElementById("air-fuel").value = p.airFuel;
    document.getElementById("air-handling").value = p.airHandling;
    document.getElementById("ocean-rate").value = p.oceanRate;
    document.getElementById("ocean-handling").value = p.oceanHandling;
    document.getElementById("ocean-customs").value = p.oceanCustoms;
    document.getElementById("air-transit").value = p.airTransit;
    document.getElementById("ocean-transit").value = p.oceanTransit;
    document.getElementById("carrying-cost").value = p.carryingCost;

    calculateCosts();

    // Clear out outdated proposals from previous presets to prevent confusion
    const proposalContainer = document.getElementById("proposal-container");
    if (proposalContainer) proposalContainer.classList.add("hidden");
};

/**
 * Registers change listeners to trigger calculations on input edits.
 */
const setupInputListeners = () => {
    const inputs = document.querySelectorAll("#calculator-form input");
    inputs.forEach((input) => {
        input.addEventListener("input", () => {
            // De-activate preset buttons if user manually edits parameters
            const presetBtns = document.querySelectorAll(".preset-btn");
            presetBtns.forEach((btn) => btn.classList.remove("active"));
            calculateCosts();
        });
    });

    // Run Logistics Optimizer Agent
    const btnRunAgent = document.getElementById("btn-run-agent");
    if (btnRunAgent) {
        btnRunAgent.addEventListener("click", runLogisticsOptimizerAgent);
    }

    // Export PDF Report
    const btnExportPdf = document.getElementById("btn-export-pdf");
    if (btnExportPdf) {
        btnExportPdf.addEventListener("click", () => {
            window.print();
        });
    }

    // Copy to Clipboard
    const btnCopyProposal = document.getElementById("btn-copy-proposal");
    if (btnCopyProposal) {
        btnCopyProposal.addEventListener("click", () => {
            const textarea = document.getElementById("proposal-textarea");
            if (textarea) {
                textarea.select();
                navigator.clipboard.writeText(textarea.value);
                const originalText = btnCopyProposal.textContent;
                btnCopyProposal.textContent = "✅";
                setTimeout(() => {
                    btnCopyProposal.textContent = originalText;
                }, 1500);
            }
        });
    }
};

/**
 * Formats a numeric value into USD format.
 */
const formatUSD = (val) => {
    return new Intl.NumberFormat("en-US", {
        style: "currency",
        currency: "USD",
        maximumFractionDigits: 2,
    }).format(val);
};

/**
 * Calculates chargeable weights, freight rate components, inventory carrying costs, net savings, and breakeven delay.
 */
const calculateCosts = () => {
    // 1. Gather Inputs
    const weight =
        parseFloat(document.getElementById("cargo-weight").value) || 0;
    const volume =
        parseFloat(document.getElementById("cargo-volume").value) || 0;
    const cargoValue =
        parseFloat(document.getElementById("cargo-value").value) || 0;

    const airRate = parseFloat(document.getElementById("air-rate").value) || 0;
    const airFuel = parseFloat(document.getElementById("air-fuel").value) || 0;
    const airHandling =
        parseFloat(document.getElementById("air-handling").value) || 0;

    const oceanRate =
        parseFloat(document.getElementById("ocean-rate").value) || 0;
    const oceanHandling =
        parseFloat(document.getElementById("ocean-handling").value) || 0;
    const oceanCustoms =
        parseFloat(document.getElementById("ocean-customs").value) || 0;

    const airTransit =
        parseFloat(document.getElementById("air-transit").value) || 0;
    const oceanTransit =
        parseFloat(document.getElementById("ocean-transit").value) || 0;
    const carryingCostPct =
        parseFloat(document.getElementById("carrying-cost").value) || 0;

    // Validate positive bounds
    if (weight <= 0 || volume <= 0 || airTransit <= 0 || oceanTransit <= 0)
        return;

    // 2. Calculations

    // Air Chargeable Weight: 1 CBM = 167 kg
    const airVolumetricWeight = volume * 167;
    const airChargeableWeight = Math.max(weight, airVolumetricWeight);
    const airFormula = `(Actual ${weight.toFixed(0)} kg vs. Volumetric ${airVolumetricWeight.toFixed(1)} kg)`;

    // Ocean Chargeable Measure: 1 Ton (1000kg) = 1 CBM
    const weightInTons = weight / 1000;
    const oceanChargeableMeasure = Math.max(volume, weightInTons);
    const oceanFormula = `(Actual ${volume.toFixed(2)} CBM vs. Weight ${weightInTons.toFixed(2)} Tons)`;

    // Freight Costs
    const airFreightCost =
        (airRate + airFuel) * airChargeableWeight + airHandling;
    const oceanFreightCost =
        oceanRate * oceanChargeableMeasure + oceanHandling + oceanCustoms;

    // Carrying Costs
    const dailyCarryingCost = (cargoValue * (carryingCostPct / 100)) / 365;
    const airCarryingCost = dailyCarryingCost * airTransit;
    const oceanCarryingCost = dailyCarryingCost * oceanTransit;
    const carryingCostPenalty =
        dailyCarryingCost * Math.max(0, oceanTransit - airTransit);

    // Totals
    const totalAirCost = airFreightCost + airCarryingCost;
    const totalOceanCost = oceanFreightCost + oceanCarryingCost;
    const trueOceanCost = oceanFreightCost + carryingCostPenalty; // Equivalent comparison baseline

    const netDirectSavings = airFreightCost - oceanFreightCost;
    const trueEconomicSavings = totalAirCost - totalOceanCost;

    // Breakeven Days calculation (How many delay days before saving is wiped out)
    // savings = CarryingCost/day * delayDays => delayDays = savings / CarryingCost/day
    let breakevenDays = 0;
    if (dailyCarryingCost > 0) {
        breakevenDays = netDirectSavings / dailyCarryingCost;
    } else {
        breakevenDays = Infinity;
    }

    // Keep state
    currentCalculation = {
        weight,
        volume,
        cargoValue,
        airTransit,
        oceanTransit,
        carryingCostPct,
        airChargeableWeight,
        oceanChargeableMeasure,
        airFreightCost,
        oceanFreightCost,
        dailyCarryingCost,
        airCarryingCost,
        oceanCarryingCost,
        carryingCostPenalty,
        totalAirCost,
        totalOceanCost,
        trueOceanCost,
        netDirectSavings,
        trueEconomicSavings,
        breakevenDays,
    };

    // 3. Render Outputs to Screen
    document.getElementById("net-direct-savings").textContent =
        formatUSD(netDirectSavings);
    document.getElementById("true-economic-savings").textContent =
        formatUSD(trueEconomicSavings);
    document.getElementById("carrying-penalty").textContent =
        formatUSD(carryingCostPenalty);

    // Chargeable weights display
    document.getElementById("val-air-chargeable").textContent =
        `${airChargeableWeight.toLocaleString(undefined, { maximumFractionDigits: 1 })} kg`;
    document.getElementById("lbl-air-formula").textContent = airFormula;
    document.getElementById("val-ocean-chargeable").textContent =
        `${oceanChargeableMeasure.toLocaleString(undefined, { maximumFractionDigits: 2 })} CBM`;
    document.getElementById("lbl-ocean-formula").textContent = oceanFormula;

    // Toggle FCL warning visibility
    const fclWarning = document.getElementById("fcl-optimization-warning");
    if (fclWarning) {
        if (volume > 15) {
            fclWarning.classList.remove("hidden");
        } else {
            fclWarning.classList.add("hidden");
        }
    }

    // Savings indicator updates
    const indicator = document.getElementById("savings-trend-indicator");
    if (trueEconomicSavings > 0) {
        indicator.textContent = "Positive Switch Recommendation";
        indicator.className = "metric-trend savings";
    } else {
        indicator.textContent = "Switch Financially Unviable";
        indicator.className = "metric-trend penalty";
    }

    // Breakeven badge
    const breakevenBadge = document.getElementById("breakeven-days-badge");
    const additionalDelayBuffer =
        breakevenDays === Infinity
            ? Infinity
            : breakevenDays - (oceanTransit - airTransit);
    if (breakevenDays === Infinity) {
        breakevenBadge.textContent = "Unlimited Buffer";
    } else if (trueEconomicSavings <= 0) {
        breakevenBadge.textContent = "No Buffer (Unviable)";
    } else {
        breakevenBadge.textContent = `+${additionalDelayBuffer.toFixed(1)} Days Buffer`;
    }
    document.getElementById("freight-savings-inline").textContent =
        formatUSD(netDirectSavings);

    // 4. Update Visualizations
    updateChart(
        airFreightCost,
        airCarryingCost,
        oceanFreightCost,
        oceanCarryingCost,
    );
    updateGauge(breakevenDays, airTransit, oceanTransit);

    // 5. Populate Print Data
    updatePrintLayout();
};

/**
 * Redraws and rescales the SVG Bar Chart components.
 */
const updateChart = (airFreight, airCarrying, oceanFreight, oceanCarrying) => {
    const totalAir = airFreight + airCarrying;
    const totalOcean = oceanFreight + oceanCarrying;
    const maxCost = Math.max(totalAir, totalOcean, 100);

    // Set Grid Values
    document.getElementById("grid-label-top").textContent = formatUSD(maxCost);
    document.getElementById("grid-label-mid").textContent = formatUSD(
        maxCost / 2,
    );

    // Height ratios (chart is 140px high: from y=40 to y=180)
    const maxHeightPx = 140;

    // Air Bar heights
    const airFreightHeight = (airFreight / maxCost) * maxHeightPx;
    const airCarryingHeight = (airCarrying / maxCost) * maxHeightPx;
    const totalAirHeight = airFreightHeight + airCarryingHeight;

    const rectAirFreight = document.getElementById("rect-air-freight");
    const rectAirCarrying = document.getElementById("rect-air-carrying");
    const lblAirTotal = document.getElementById("lbl-air-total");

    rectAirFreight.setAttribute("height", airFreightHeight);
    rectAirFreight.setAttribute("y", 180 - airFreightHeight);

    rectAirCarrying.setAttribute("height", airCarryingHeight);
    rectAirCarrying.setAttribute("y", 180 - totalAirHeight);

    lblAirTotal.textContent = formatUSD(totalAir);
    lblAirTotal.setAttribute("y", 170 - totalAirHeight);

    // Ocean Bar heights
    const oceanFreightHeight = (oceanFreight / maxCost) * maxHeightPx;
    const oceanCarryingHeight = (oceanCarrying / maxCost) * maxHeightPx;
    const totalOceanHeight = oceanFreightHeight + oceanCarryingHeight;

    const rectOceanFreight = document.getElementById("rect-ocean-freight");
    const rectOceanCarrying = document.getElementById("rect-ocean-carrying");
    const lblOceanTotal = document.getElementById("lbl-ocean-total");

    rectOceanFreight.setAttribute("height", oceanFreightHeight);
    rectOceanFreight.setAttribute("y", 180 - oceanFreightHeight);

    rectOceanCarrying.setAttribute("height", oceanCarryingHeight);
    rectOceanCarrying.setAttribute("y", 180 - totalOceanHeight);

    lblOceanTotal.textContent = formatUSD(totalOcean);
    lblOceanTotal.setAttribute("y", 170 - totalOceanHeight);
};

/**
 * Updates the Breakeven Analysis Slider Gauge.
 */
const updateGauge = (breakevenDays, airTransit, oceanTransit) => {
    const delayDays = Math.max(0, oceanTransit - airTransit);

    // Scale ranges from 0 (Air Transit) to a scaled maximum
    // Make sure we show the limit (breakevenDays) and actual delay (delayDays) clearly
    const maxVal = Math.max(delayDays * 1.5, breakevenDays * 1.2, 10);

    // Percentages on the gauge bar
    const actualPercent = Math.min(
        100,
        Math.max(0, (delayDays / maxVal) * 100),
    );
    const limitPercent = Math.min(
        100,
        Math.max(0, (breakevenDays / maxVal) * 100),
    );

    const fill = document.getElementById("breakeven-gauge-fill");
    const marker = document.getElementById("breakeven-gauge-marker");
    const lblLimit = document.getElementById("lbl-breakeven-limit");
    const lblOceanActual = document.getElementById("lbl-ocean-actual-marker");

    // Position Fill (actual transit delay)
    fill.style.width = `${actualPercent}%`;

    // Position Marker (breakeven limit)
    marker.style.left = `${limitPercent}%`;
    // Position Labels
    lblLimit.style.position = "absolute";
    lblLimit.style.left = `${limitPercent}%`;
    lblLimit.style.transform = "translateX(-50%)";
    if (breakevenDays === Infinity) {
        lblLimit.textContent = "Breakeven Limit (Unlimited)";
    } else if (breakevenDays < 0) {
        lblLimit.textContent = "Breakeven Limit (No Buffer)";
    } else {
        lblLimit.textContent = `Limit (+${breakevenDays.toFixed(0)}d)`;
    }

    lblOceanActual.style.left = `${actualPercent}%`;
    lblOceanActual.textContent = `Actual (+${delayDays.toFixed(0)}d)`;

    if (delayDays > breakevenDays) {
        fill.classList.add("violated");
        lblOceanActual.style.color = "var(--danger)";
    } else {
        fill.classList.remove("violated");
        lblOceanActual.style.color = "var(--success)";
    }

    const lblEnd = document.getElementById("lbl-gauge-end");
    if (lblEnd) {
        lblEnd.textContent = `+${maxVal.toFixed(0)}d`;
    }
};

/**
 * Syncs the calculation state values to the hidden printable layout.
 */
const updatePrintLayout = () => {
    if (!currentCalculation) return;

    const cc = currentCalculation;

    // Date
    const today = new Date();
    const formattedDate = today.toLocaleDateString("en-US", {
        year: "numeric",
        month: "long",
        day: "numeric",
    });
    document.getElementById("print-current-date").textContent =
        `Date: ${formattedDate}`;
    document.getElementById("print-timestamp").textContent = formattedDate;

    // Cargo details
    document.getElementById("print-weight").textContent =
        `${cc.weight.toLocaleString()} kg`;
    document.getElementById("print-volume").textContent =
        `${cc.volume.toLocaleString()} CBM`;
    document.getElementById("print-value").textContent = formatUSD(
        cc.cargoValue,
    );
    document.getElementById("print-carrying-rate").textContent =
        `${cc.carryingCostPct.toFixed(2)}%`;

    document.getElementById("print-air-days").textContent =
        `${cc.airTransit} Days`;
    document.getElementById("print-ocean-days").textContent =
        `${cc.oceanTransit} Days`;

    document.getElementById("print-air-chargeable").textContent =
        `${cc.airChargeableWeight.toLocaleString(undefined, { maximumFractionDigits: 1 })} kg`;
    document.getElementById("print-ocean-chargeable").textContent =
        `${cc.oceanChargeableMeasure.toLocaleString(undefined, { maximumFractionDigits: 2 })} CBM`;

    // Cost Breakdown
    document.getElementById("print-air-freight-cost").textContent = formatUSD(
        cc.airFreightCost,
    );
    document.getElementById("print-ocean-freight-cost").textContent = formatUSD(
        cc.oceanFreightCost,
    );

    document.getElementById("print-freight-savings").textContent =
        `-${formatUSD(cc.netDirectSavings)}`;

    document.getElementById("print-air-carrying-cost").textContent = formatUSD(
        cc.airCarryingCost,
    );
    document.getElementById("print-ocean-carrying-cost").textContent =
        formatUSD(cc.oceanCarryingCost);
    document.getElementById("print-carrying-penalty").textContent =
        `+${formatUSD(cc.carryingCostPenalty)}`;

    document.getElementById("print-air-total-cost").textContent = formatUSD(
        cc.totalAirCost,
    );
    document.getElementById("print-ocean-total-cost").textContent = formatUSD(
        cc.totalOceanCost,
    );

    const printTotalSavings = document.getElementById("print-total-savings");
    printTotalSavings.textContent = formatUSD(cc.trueEconomicSavings);
    if (cc.trueEconomicSavings > 0) {
        printTotalSavings.className = "savings-text";
    } else {
        printTotalSavings.className = "penalty-text";
    }

    // Feasibility highlights
    const directWrap = document.getElementById("print-bullet-direct-wrap");
    const trueWrap = document.getElementById("print-bullet-true-wrap");

    if (directWrap) {
        if (cc.netDirectSavings > 0) {
            directWrap.innerHTML = `<strong>Net Direct Savings (Freight Only):</strong> <span id="print-bullet-direct">${formatUSD(cc.netDirectSavings)}</span> saved by routing through ocean.`;
        } else {
            directWrap.innerHTML = `<strong>Net Direct Cost Penalty (Freight Only):</strong> <span id="print-bullet-direct">${formatUSD(Math.abs(cc.netDirectSavings))}</span> extra cost incurred by routing through ocean.`;
        }
    }
    if (trueWrap) {
        if (cc.trueEconomicSavings > 0) {
            trueWrap.innerHTML = `<strong>True Economic Savings (Including Time Value):</strong> <span id="print-bullet-true">${formatUSD(cc.trueEconomicSavings)}</span> saved after accounting for tied-up capital.`;
        } else {
            trueWrap.innerHTML = `<strong>True Economic Loss (Including Time Value):</strong> <span id="print-bullet-true">${formatUSD(Math.abs(cc.trueEconomicSavings))}</span> net cost penalty incurred after accounting for tied-up capital.`;
        }
    }
    document.getElementById("print-bullet-daily").textContent =
        `${formatUSD(cc.dailyCarryingCost)}/day`;

    const printBulletBreakeven = document.getElementById(
        "print-bullet-breakeven",
    );
    const printBulletBreakevenLimit = document.getElementById(
        "print-bullet-breakeven-limit",
    );
    const printFclWarning = document.getElementById("print-fcl-warning");

    const printAdditionalBuffer =
        cc.breakevenDays === Infinity
            ? Infinity
            : cc.breakevenDays - (cc.oceanTransit - cc.airTransit);

    if (cc.breakevenDays === Infinity) {
        printBulletBreakeven.textContent = "Unlimited";
        printBulletBreakevenLimit.textContent = "Unlimited";
    } else if (cc.trueEconomicSavings <= 0) {
        printBulletBreakeven.textContent = "0.0 Days (Switch Unviable)";
        printBulletBreakevenLimit.textContent = "0.0";
    } else {
        printBulletBreakeven.textContent = `+${cc.breakevenDays.toFixed(1)} Days (vs. Air)`;
        printBulletBreakevenLimit.textContent =
            printAdditionalBuffer.toFixed(1);
    }

    if (printFclWarning) {
        if (cc.volume > 15) {
            printFclWarning.classList.remove("hidden");
        } else {
            printFclWarning.classList.add("hidden");
        }
    }
};

/**
 * Triggers the Logistics Optimizer Agent via configured LLM configurations.
 */
const runLogisticsOptimizerAgent = async () => {
    if (!currentCalculation) return;

    const apiKey = localStorage.getItem("api_key");
    const baseUrl =
        localStorage.getItem("api_base_url") || "https://api.openai.com/v1";

    // Check if configuration exists
    const apiWarning = document.getElementById("api-warning");
    const proposalContainer = document.getElementById("proposal-container");
    const loader = document.getElementById("agent-loader");

    if (!apiKey) {
        apiWarning.classList.remove("hidden");
        proposalContainer.classList.add("hidden");
        return;
    }

    apiWarning.classList.add("hidden");
    loader.classList.remove("hidden");
    proposalContainer.classList.add("hidden");

    // Determine target model (Logistics Optimizer falls back to email/general model config)
    const model = getAgentModel("email"); // key 'email' matches the last selector in settings modal

    // Select current preset name or generic tag
    let cargoType = "General cargo";
    const activePreset = document.querySelector(".preset-btn.active");
    if (activePreset) {
        cargoType = activePreset
            .querySelector(".preset-name")
            .textContent.trim();
    }

    const systemPrompt = `You are a professional Logistics Optimizer Agent. Your job is to draft a formal switch proposal email to a supply chain director, recommending a cargo shipment conversion from Air to Ocean freight and highlighting the financial benefits, inventory carrying costs, and potential logistics risks (such as port delays, customs, weather, or production schedule impact) based on the cargo type.`;

    let fclPromptPart = "";
    if (currentCalculation.volume > 15) {
        fclPromptPart = `\n- **FCL Optimization Opportunity**: The volume (${currentCalculation.volume} CBM) exceeds 15 CBM. Explicitly advise checking Full Container Load (FCL) 20ft flat container ocean rates, as FCL is usually more cost-effective than LCL at this volume range.`;
    }

    const userPrompt = `Draft an executive switch proposal email with the following shipment and financial profile:
- Cargo Type: ${cargoType}
- Dimensions: Gross Weight ${currentCalculation.weight} kg, Volume ${currentCalculation.volume} CBM, Cargo Value $${currentCalculation.cargoValue.toLocaleString()}
- Annual Capital Carrying Cost Rate: ${currentCalculation.carryingCostPct}%
- Transit Times: Air Freight ${currentCalculation.airTransit} Days vs. Ocean Freight (LCL) ${currentCalculation.oceanTransit} Days
- Freight Costs (Base + Surcharges + Handling): Air $${currentCalculation.airFreightCost.toFixed(2)} vs. Ocean $${currentCalculation.oceanFreightCost.toFixed(2)}
- Net Direct Freight Savings: $${currentCalculation.netDirectSavings.toFixed(2)}
- Transit Capital Carrying Costs: Air $${currentCalculation.airCarryingCost.toFixed(2)} vs. Ocean $${currentCalculation.oceanCarryingCost.toFixed(2)}
- Ocean Carrying Cost Penalty: $${currentCalculation.carryingCostPenalty.toFixed(2)}
- True Net Economic Savings (Including Carrying Cost): $${currentCalculation.trueEconomicSavings.toFixed(2)}
- Transit Delay Breakeven Buffer: ${currentCalculation.breakevenDays === Infinity ? "Unlimited" : currentCalculation.breakevenDays.toFixed(1) + " Days"}${fclPromptPart}

Tailor the risk analysis section specifically to the cargo type (${cargoType}):
- For high-value/tech items (like Microchips/Medical Devices): Focus on inventory obsolescence, transit security/theft, capital efficiency, and production line halts.
- For retail/apparel: Focus on seasonality, fashion shelf life, and shipping delay risks.
- For auto/machinery: Focus on JIT (Just In Time) manufacturing chains.

Provide a clear Recommendation status: ${currentCalculation.trueEconomicSavings > 0 ? "Strong Buy/Switch recommendation" : "Caution: Switch financially unviable due to high capital carrying cost"}.

Format the output strictly as a professional, ready-to-send business email with clear sections and spacing.`;

    try {
        const response = await fetch(`${baseUrl}/chat/completions`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${apiKey}`,
            },
            body: JSON.stringify({
                model: model,
                messages: [
                    { role: "system", content: systemPrompt },
                    { role: "user", content: userPrompt },
                ],
                temperature: 0.3,
            }),
        });

        if (!response.ok) {
            const errText = await response.text();
            throw new Error(
                `API returned status ${response.status}: ${errText}`,
            );
        }

        const result = await response.json();
        const content = result.choices[0].message.content.trim();

        // Update UI
        document.getElementById("proposal-textarea").value = content;

        // Update Print Layout
        document.getElementById("print-proposal-content").textContent = content;

        loader.classList.add("hidden");
        proposalContainer.classList.remove("hidden");
    } catch (err) {
        console.error("Agent failed:", err);
        alert(`Failed to execute Logistics Optimizer Agent: ${err.message}`);
        loader.classList.add("hidden");
    }
};

/**
 * Standard View Transition theme toggle logic.
 */
const toggleTheme = (event) => {
    const isTransitionable =
        document.startViewTransition &&
        !window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (!isTransitionable) {
        const isLight =
            document.documentElement.classList.toggle("light-theme");
        localStorage.setItem("theme", isLight ? "light" : "dark");
        return;
    }

    let x = window.innerWidth / 2;
    let y = window.innerHeight / 2;
    if (event) {
        x = event.clientX;
        y = event.clientY;
    }

    const endRadius = Math.hypot(
        Math.max(x, window.innerWidth - x),
        Math.max(y, window.innerHeight - y),
    );

    const transition = document.startViewTransition(() => {
        const isLight =
            document.documentElement.classList.toggle("light-theme");
        localStorage.setItem("theme", isLight ? "light" : "dark");
    });

    transition.ready.then(() => {
        document.documentElement.animate(
            {
                clipPath: [
                    `circle(0px at ${x}px ${y}px)`,
                    `circle(${endRadius}px at ${x}px ${y}px)`,
                ],
            },
            {
                duration: 650,
                easing: "cubic-bezier(0.4, 0, 0.2, 1)",
                pseudoElement: "::view-transition-new(root)",
            },
        );
    });
};

/* ==========================================================================
   14. Manager Portfolio Dashboard & Treemap Logic
   ========================================================================== */

// Fallback default portfolio items
let portfolioItems = [
    {
        id: "asic",
        name: "ASIC Controllers",
        category: "Microchips",
        size: 4,
        weight: 1200,
        volume: 2.5,
        value: 850000,
        optimal: "Air",
        current: "Air",
        carryingCost: 18,
        baselineChannel: "Air",
    },
    {
        id: "memory",
        name: "Memory Modules",
        category: "Microchips",
        size: 2,
        weight: 600,
        volume: 1.0,
        value: 340000,
        optimal: "Air",
        current: "Air",
        carryingCost: 18,
        baselineChannel: "Air",
    },
    {
        id: "dsp",
        name: "DSP Boards",
        category: "Microchips",
        size: 6,
        weight: 2400,
        volume: 4.8,
        value: 980000,
        optimal: "Air",
        current: "Ocean",
        carryingCost: 18,
        baselineChannel: "Ocean",
    },
    {
        id: "mri",
        name: "MRI Spares",
        category: "Med Devices",
        size: 6,
        weight: 8200,
        volume: 18.0,
        value: 240000,
        optimal: "Ocean",
        current: "Air",
        carryingCost: 20,
        baselineChannel: "Air",
    },
    {
        id: "pacemaker",
        name: "Pacemakers",
        category: "Med Devices",
        size: 3,
        weight: 150,
        volume: 0.6,
        value: 1200000,
        optimal: "Air",
        current: "Air",
        carryingCost: 20,
        baselineChannel: "Air",
    },
    {
        id: "surgical",
        name: "Surgical Implants",
        category: "Med Devices",
        size: 3,
        weight: 450,
        volume: 1.2,
        value: 650000,
        optimal: "Air",
        current: "Air",
        carryingCost: 20,
        baselineChannel: "Air",
    },
    {
        id: "blocks",
        name: "Engine Blocks",
        category: "Auto Parts",
        size: 4,
        weight: 14500,
        volume: 24.0,
        value: 95000,
        optimal: "Ocean",
        current: "Air",
        carryingCost: 15,
        baselineChannel: "Air",
    },
    {
        id: "calipers",
        name: "Brake Calipers",
        category: "Auto Parts",
        size: 3,
        weight: 6800,
        volume: 12.0,
        value: 55000,
        optimal: "Ocean",
        current: "Ocean",
        carryingCost: 15,
        baselineChannel: "Ocean",
    },
    {
        id: "tshirts",
        name: "Cotton T-Shirts",
        category: "Apparel",
        size: 5,
        weight: 4200,
        volume: 28.0,
        value: 45000,
        optimal: "Ocean",
        current: "Ocean",
        carryingCost: 12,
        baselineChannel: "Ocean",
    },
    {
        id: "struts",
        name: "Suspension Struts",
        category: "Auto Parts",
        size: 3,
        weight: 5400,
        volume: 9.5,
        value: 40000,
        optimal: "Ocean",
        current: "Ocean",
        carryingCost: 15,
        baselineChannel: "Ocean",
    },
    {
        id: "jackets",
        name: "Winter Jackets",
        category: "Apparel",
        size: 5,
        weight: 3500,
        volume: 22.0,
        value: 85000,
        optimal: "Ocean",
        current: "Air",
        carryingCost: 12,
        baselineChannel: "Air",
    },
    {
        id: "handbags",
        name: "Designer Handbags",
        category: "Apparel",
        size: 4,
        weight: 800,
        volume: 4.5,
        value: 380000,
        optimal: "Air",
        current: "Air",
        carryingCost: 12,
        baselineChannel: "Air",
    },
];

let selectedScenario = "mix";
let activeModalItem = null;
let csvLoaded = false;

// Simple CSV parser helper
const parseCSV = (csvText) => {
    const lines = csvText.split(/\r?\n/);
    if (lines.length < 2) return [];

    const headers = lines[0].split(",").map((h) => h.trim());
    const items = [];

    for (let i = 1; i < lines.length; i++) {
        const line = lines[i].trim();
        if (!line) continue;

        const values = line.split(",");
        if (values.length < headers.length) continue;

        const row = {};
        headers.forEach((header, idx) => {
            row[header] = values[idx] ? values[idx].trim() : "";
        });

        items.push({
            id: row.shipment_id,
            name: row.product_name,
            category: row.category,
            weight: parseFloat(row.gross_weight_kg) || 0,
            volume: parseFloat(row.volume_cbm) || 0,
            value: parseFloat(row.cargo_value_usd) || 0,
            airRate: parseFloat(row.air_freight_rate_usd_kg) || 0,
            airFuel: parseFloat(row.air_fuel_surcharge_usd_kg) || 0,
            airHandling: parseFloat(row.air_handling_fees_usd) || 0,
            oceanRate: parseFloat(row.ocean_lcl_rate_usd_cbm) || 0,
            oceanHandling: parseFloat(row.ocean_handling_fees_usd) || 0,
            oceanCustoms: parseFloat(row.ocean_customs_fees_usd) || 0,
            airTransit: parseFloat(row.air_transit_days) || 0,
            oceanTransit: parseFloat(row.ocean_transit_days) || 0,
            carryingCost: parseFloat(row.inventory_carrying_cost_rate_pct) || 0,
            current: row.current_channel || "Air",
            baselineChannel: row.current_channel || "Air",
            optimal: "Air", // Determined during calculation
        });
    }
    return items;
};

// CSV Status Banner Update Helper
const updateCSVStatus = (status, text) => {
    const banner = document.getElementById("csv-status-banner");
    const icon = document.getElementById("csv-status-icon");
    const statusText = document.getElementById("csv-status-text");
    const uploadBtn = document.getElementById("btn-banner-upload");

    if (!banner || !icon || !statusText) return;

    if (status === "success") {
        banner.style.background = "rgba(16, 185, 129, 0.08)";
        banner.style.borderColor = "rgba(16, 185, 129, 0.2)";
        icon.innerText = "✅";
        statusText.innerHTML = `<strong>Loaded successfully:</strong> ${text}`;
        if (uploadBtn) uploadBtn.style.display = "none";
    } else if (status === "error") {
        banner.style.background = "rgba(239, 68, 68, 0.08)";
        banner.style.borderColor = "rgba(239, 68, 68, 0.2)";
        icon.innerText = "⚠️";
        statusText.innerHTML = `<strong>CORS / offline limitation:</strong> ${text}`;
        if (uploadBtn) uploadBtn.style.display = "inline-block";
    } else {
        banner.style.background = "rgba(255, 193, 7, 0.08)";
        banner.style.borderColor = "rgba(255, 193, 7, 0.2)";
        icon.innerText = "ℹ";
        statusText.innerHTML = text;
        if (uploadBtn) uploadBtn.style.display = "inline-block";
    }
};

// Async data fetcher for synthetic shipments CSV
const loadCSVData = async () => {
    if (csvLoaded) {
        renderTreemap();
        return;
    }
    updateCSVStatus("loading", "Fetching synthetic_shipments.csv...");
    try {
        const response = await fetch("synthetic_shipments.csv");
        if (!response.ok) {
            throw new Error(`Failed to fetch CSV: ${response.statusText}`);
        }
        const csvText = await response.text();
        const parsed = parseCSV(csvText);
        if (parsed && parsed.length > 0) {
            portfolioItems = parsed;
            csvLoaded = true;
            updateCSVStatus(
                "success",
                `${parsed.length} shipments imported from <a href="synthetic_shipments.csv" download>synthetic_shipments.csv</a>.`,
            );
            console.log(`Loaded ${portfolioItems.length} shipments from CSV.`);
        } else {
            throw new Error("CSV file was empty or parsed to 0 items.");
        }
    } catch (err) {
        console.warn(
            "Could not load synthetic_shipments.csv, falling back to default portfolio:",
            err,
        );
        updateCSVStatus(
            "error",
            "Could not load synthetic_shipments.csv automatically. Upload the file manually to view full portfolio.",
        );
    }
    renderTreemap();
};

// Calculate cost details for a portfolio item
const calculatePortfolioItem = (item) => {
    // Standard rates if not defined (fallback)
    const airRateVal = item.airRate !== undefined ? item.airRate : 5.5;
    const airFuelVal = item.airFuel !== undefined ? item.airFuel : 0.8;
    const airHandlingVal =
        item.airHandling !== undefined ? item.airHandling : 120;

    const oceanRateVal = item.oceanRate !== undefined ? item.oceanRate : 95;
    const oceanHandlingVal =
        item.oceanHandling !== undefined ? item.oceanHandling : 150;
    const oceanCustomsVal =
        item.oceanCustoms !== undefined ? item.oceanCustoms : 150;

    const airTransitVal = item.airTransit !== undefined ? item.airTransit : 4;
    const oceanTransitVal =
        item.oceanTransit !== undefined ? item.oceanTransit : 24;

    // Air Freight components
    const airVolumetricWeight = item.volume * 167;
    const airChargeableWeight = Math.max(item.weight, airVolumetricWeight);
    const airFreightCost =
        (airRateVal + airFuelVal) * airChargeableWeight + airHandlingVal;

    const dailyCarryingCost = (item.value * (item.carryingCost / 100)) / 365;
    const airCarryingCost = dailyCarryingCost * airTransitVal;
    const totalAirCost = airFreightCost + airCarryingCost;

    // Ocean Freight components
    const weightInTons = item.weight / 1000;
    const oceanChargeableMeasure = Math.max(item.volume, weightInTons);
    const oceanFreightCost =
        oceanRateVal * oceanChargeableMeasure +
        oceanHandlingVal +
        oceanCustomsVal;
    const oceanCarryingCost = dailyCarryingCost * oceanTransitVal;
    const totalOceanCost = oceanFreightCost + oceanCarryingCost;

    // Dynamically calculate optimal channel
    const optimal = totalAirCost < totalOceanCost ? "Air" : "Ocean";
    item.optimal = optimal;

    const currentCost = item.current === "Air" ? totalAirCost : totalOceanCost;
    const optimalCost = optimal === "Air" ? totalAirCost : totalOceanCost;
    const directSavingsGap = currentCost - optimalCost;

    return {
        airFreightCost,
        totalAirCost,
        oceanFreightCost,
        totalOceanCost,
        currentCost,
        optimalCost,
        directSavingsGap,
        dailyCarryingCost,
    };
};

// Render Treemap Grid
// Proportional area helper functions for Treemap layout
const sum = (items, valueFor) =>
    items.reduce((acc, item) => acc + valueFor(item), 0);

const balancedSplitIndex = (items, total, valueFor) => {
    let running = 0;
    let split = 0;
    while (
        split < items.length - 1 &&
        running + valueFor(items[split]) <= total / 2
    ) {
        running += valueFor(items[split]);
        split += 1;
    }
    if (split === 0) return 1;
    const withoutNext = Math.abs(total / 2 - running);
    const withNext = Math.abs(total / 2 - running - valueFor(items[split]));
    return withNext < withoutNext && split < items.length - 1
        ? split + 1
        : split;
};

const splitOrdered = (items, x, y, width, height, gap, valueFor) => {
    if (!items.length || width <= 0 || height <= 0) return [];
    if (items.length === 1) {
        return [
            {
                data: items[0],
                x0: x,
                y0: y,
                x1: x + width,
                y1: y + height,
                value: valueFor(items[0]),
            },
        ];
    }

    const total = sum(items, valueFor);
    const splitAt = balancedSplitIndex(items, total, valueFor);
    const first = items.slice(0, splitAt);
    const second = items.slice(splitAt);
    const firstTotal = sum(first, valueFor);

    if (width >= height) {
        const firstWidth = Math.max(0, ((width - gap) * firstTotal) / total);
        return [
            ...splitOrdered(first, x, y, firstWidth, height, gap, valueFor),
            ...splitOrdered(
                second,
                x + firstWidth + gap,
                y,
                width - firstWidth - gap,
                height,
                gap,
                valueFor,
            ),
        ];
    } else {
        const firstHeight = Math.max(0, ((height - gap) * firstTotal) / total);
        return [
            ...splitOrdered(first, x, y, width, firstHeight, gap, valueFor),
            ...splitOrdered(
                second,
                x,
                y + firstHeight + gap,
                width,
                height - firstHeight - gap,
                gap,
                valueFor,
            ),
        ];
    }
};
const layoutOrderedTreemap = (items, width, height, valueFor) => {
    if (!items.length) return [];
    const sorted = [...items].sort((a, b) => valueFor(b) - valueFor(a));
    const gap = 1.5; // Gap between tiles
    return splitOrdered(sorted, 0, 0, width, height, gap, valueFor);
};

// Color interpolation helper
const interpolateColor = (color1, color2, factor) => {
    const parseColor = (col) => {
        const num = parseInt(col.slice(1), 16);
        return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
    };

    const c1 = parseColor(color1);
    const c2 = parseColor(color2);

    const r = Math.round(c1[0] + factor * (c2[0] - c1[0]));
    const g = Math.round(c1[1] + factor * (c2[1] - c1[1]));
    const b = Math.round(c1[2] + factor * (c2[2] - c1[2]));

    return `rgb(${r}, ${g}, ${b})`;
};

// Compact formatting helper
const formatCompactUSD = (val) => {
    if (val >= 1000000) {
        return `$${(val / 1000000).toFixed(1)}M`;
    }
    if (val >= 1000) {
        return `$${(val / 1000).toFixed(0)}k`;
    }
    return `$${val}`;
};

// Trim text middle helper
const trimMiddle = (value, max) => {
    const text = String(value);
    if (text.length <= max) return text;
    if (max <= 6) return text.slice(0, Math.max(1, max - 1)) + "…";
    const head = Math.ceil((max - 1) * 0.62);
    const tail = Math.floor((max - 1) * 0.38);
    return text.slice(0, head) + "…" + text.slice(text.length - tail);
};

// Tile coloring helper
const getTileColor = (item, calcs, isLight) => {
    if (item.current === item.optimal) {
        return "var(--color-optimal)";
    } else {
        if (calcs.directSavingsGap > 20000) {
            return "var(--color-suboptimal-high)";
        } else {
            return "var(--color-suboptimal-low)";
        }
    }
};

// Show tooltip
const showTooltip = (event, item, calcs, statusText) => {
    if (activeModalItem) return;
    const tooltip = document.getElementById("tooltip");
    if (!tooltip) return;

    tooltip.innerHTML = `
        <strong>${item.name}</strong>
        <span>Category: ${item.category}</span>
        <div class="tip-grid">
            <span>Cargo Value</span><b>$${Math.round(item.value).toLocaleString()}</b>
            <span>Weight / Vol</span><b>${Math.round(item.weight).toLocaleString()} kg / ${item.volume.toFixed(1)} CBM</b>
            <span>Status</span><b style="color: ${item.current === item.optimal ? "var(--success)" : "var(--danger)"}">${statusText}</b>
            <span>Optimal Channel</span><b>${item.optimal}</b>
            <span>Direct Savings</span><b>${formatUSD(calcs.directSavingsGap)}</b>
        </div>
    `;

    const x = event.clientX;
    const y = event.clientY;
    tooltip.style.left =
        Math.min(window.innerWidth - 340, Math.max(12, x + 16)) + "px";
    tooltip.style.top =
        Math.min(window.innerHeight - 200, Math.max(12, y + 16)) + "px";
    tooltip.classList.add("show");
    tooltip.setAttribute("aria-hidden", "false");
};

// Hide tooltip
const hideTooltip = () => {
    const tooltip = document.getElementById("tooltip");
    if (tooltip) {
        tooltip.classList.remove("show");
        tooltip.setAttribute("aria-hidden", "true");
    }
};

// Render SVG Treemap Grid
const renderTreemap = () => {
    const svgElement = document.getElementById("impact-heatmap");
    if (!svgElement) return;

    // Clear and set up defs for shadows
    svgElement.innerHTML = `
        <defs>
            <filter id="tile-shadow" x="-20%" y="-20%" width="140%" height="140%">
                <feDropShadow dx="0" dy="2" stdDeviation="2" flood-color="#000" flood-opacity="0.22" />
            </filter>
        </defs>
    `;

    const box = svgElement.getBoundingClientRect();
    const width = Math.max(900, Math.round(box.width || 1300));
    const height = Math.max(600, Math.round(box.height || 600));
    svgElement.setAttribute("viewBox", `0 0 ${width} ${height}`);

    let totalCost = 0;
    let totalSavingsPotential = 0;
    let baselineCost = 0;

    // Perform calculations on all shipments to populate consolidating KPIs
    portfolioItems.forEach((item) => {
        const calcs = calculatePortfolioItem(item);
        totalCost += calcs.currentCost;
        totalSavingsPotential += calcs.directSavingsGap;
        baselineCost += calcs.optimalCost;
    });

    // Run layout algorithm for all 1,000 shipments
    const valueFor = (item) => Math.max(10, item.value); // Prevent 0-value items from breaking layout
    const nodes = layoutOrderedTreemap(portfolioItems, width, height, valueFor);
    const isLight = document.documentElement.classList.contains("light-theme");

    // Render cells in SVG
    nodes.forEach((node, index) => {
        const item = node.data;
        const calcs = calculatePortfolioItem(item);
        const w = node.x1 - node.x0;
        const h = node.y1 - node.y0;

        let statusText = `Optimal (${item.current})`;
        if (item.current !== item.optimal) {
            statusText = `Suboptimal (${item.current})`;
        }

        const isSelected = activeModalItem && activeModalItem.id === item.id;
        const tileColorVal = getTileColor(item, calcs, isLight);

        // Group container
        const g = document.createElementNS("http://www.w3.org/2000/svg", "g");
        let statusClass = "optimal";
        if (item.current !== item.optimal) {
            statusClass =
                calcs.directSavingsGap > 20000
                    ? "suboptimal-high"
                    : "suboptimal-low";
        }
        g.setAttribute("class", `package ${statusClass}`);
        g.setAttribute("transform", `translate(${node.x0}, ${node.y0})`);

        // Tile Rect
        const rect = document.createElementNS(
            "http://www.w3.org/2000/svg",
            "rect",
        );
        rect.setAttribute("class", "tile");
        rect.setAttribute("width", Math.max(0, w));
        rect.setAttribute("height", Math.max(0, h));
        rect.setAttribute("fill", tileColorVal);
        rect.setAttribute("stroke", "var(--bg-primary)");
        rect.setAttribute("stroke-width", isSelected ? "2.4" : "0.55");
        rect.setAttribute("rx", Math.min(6, Math.max(2, h / 4)));
        if (w * h > 48000) {
            rect.setAttribute("filter", "url(#tile-shadow)");
        }

        // Event listeners for tooltips and modal
        rect.addEventListener("mouseenter", (e) =>
            showTooltip(e, item, calcs, statusText),
        );
        rect.addEventListener("mousemove", (e) =>
            showTooltip(e, item, calcs, statusText),
        );
        rect.addEventListener("mouseleave", hideTooltip);
        rect.addEventListener("click", () => openTreemapModal(item));

        g.appendChild(rect);

        // Selection ring
        const ring = document.createElementNS(
            "http://www.w3.org/2000/svg",
            "rect",
        );
        ring.setAttribute("class", `tile-ring ${isSelected ? "selected" : ""}`);
        ring.setAttribute("x", "1.5");
        ring.setAttribute("y", "1.5");
        ring.setAttribute("width", Math.max(0, w - 3));
        ring.setAttribute("height", Math.max(0, h - 3));
        ring.setAttribute("rx", Math.min(5, Math.max(2, h / 4)));
        g.appendChild(ring);

        // Labels
        const area = w * h;
        if (area >= 3600 && w >= 86 && h >= 18) {
            const nameSize = Math.min(15, Math.max(10, h * 0.43));
            const labelStr = trimMiddle(
                item.name,
                Math.floor((w - 12) / (nameSize * 0.55)),
            );

            const text = document.createElementNS(
                "http://www.w3.org/2000/svg",
                "text",
            );
            text.setAttribute("class", "tile-label");
            text.setAttribute("x", "7");
            text.setAttribute("y", Math.max(14, h / 2 - (h > 35 ? 5 : 0)));
            text.setAttribute("font-size", `${nameSize}px`);
            text.textContent = labelStr;
            g.appendChild(text);

            if (area > 11000 && h > 34) {
                const textSub = document.createElementNS(
                    "http://www.w3.org/2000/svg",
                    "text",
                );
                textSub.setAttribute("class", "tile-sub");
                textSub.setAttribute("x", "7");
                textSub.setAttribute("y", h / 2 + 12);
                textSub.setAttribute("font-size", "11px");
                textSub.textContent = `${formatCompactUSD(item.value)} • ${item.current}`;
                g.appendChild(textSub);
            }
        }

        svgElement.appendChild(g);
    });

    // Update KPI panels with consolidated data from all 1000 items
    const totalCostEl = document.getElementById("kpi-total-cost");
    const totalCostSubEl = document.getElementById("kpi-total-cost-sub");
    const remainingSavingsEl = document.getElementById("kpi-remaining-savings");
    const carbonEl = document.getElementById("kpi-carbon");
    const carbonSubEl = document.getElementById("kpi-carbon-sub");
    const totalShipmentsEl = document.getElementById("kpi-total-shipments");

    if (totalShipmentsEl)
        totalShipmentsEl.innerText = portfolioItems.length.toLocaleString();
    if (totalCostEl)
        totalCostEl.innerText = `$${(totalCost / 1000000).toFixed(2)}M`;
    if (remainingSavingsEl)
        remainingSavingsEl.innerText =
            totalSavingsPotential > 0
                ? formatUSD(totalSavingsPotential)
                : "$0.00";

    // Simulate baseline differences
    if (totalCostSubEl) {
        if (totalSavingsPotential > 0) {
            totalCostSubEl.innerText = `Loss Gap: ${formatUSD(totalSavingsPotential)} above optimal`;
            totalCostSubEl.style.color = "var(--carrying-accent)";
        } else {
            totalCostSubEl.innerText = `Optimal Performance Reached`;
            totalCostSubEl.style.color = "var(--success)";
        }
    }

    // CO2 Footprint calculation based on ocean/air mix of entire portfolio
    let oceanWeightRatio = portfolioItems
        .filter((i) => i.current === "Ocean")
        .reduce((sum, i) => sum + i.weight, 0);
    let totalWeight = portfolioItems.reduce((sum, i) => sum + i.weight, 0);
    let baseCO2 = 2400; // Baseline Tons of CO2
    let carbonSavingsPct =
        totalWeight > 0 ? Math.round((oceanWeightRatio / totalWeight) * 45) : 0;

    if (carbonEl)
        carbonEl.innerText = `${Math.round(baseCO2 * (1 - carbonSavingsPct / 100)).toLocaleString()} Tons`;
    if (carbonSubEl) {
        carbonSubEl.innerText = `-${carbonSavingsPct}% CO2 footprint reduction`;
    }
};

// Apply scenario presets across entire portfolio items
const applyScenario = (scenario) => {
    selectedScenario = scenario;
    portfolioItems.forEach((item) => {
        if (scenario === "all-air") {
            item.current = "Air";
        } else if (scenario === "all-ocean") {
            item.current = "Ocean";
        } else {
            item.current = item.baselineChannel || item.optimal;
        }
    });
    renderTreemap();
};

// Modal Operations
const openTreemapModal = (item) => {
    activeModalItem = item;
    hideTooltip();
    const modal = document.getElementById("treemap-modal");
    if (!modal) return;

    const calcs = calculatePortfolioItem(item);

    document.getElementById("modal-item-name").innerText = item.name;
    document.getElementById("modal-item-category").innerText = item.category;
    document.getElementById("modal-current-channel").innerText = item.current;
    document.getElementById("modal-optimal-channel").innerText = item.optimal;
    document.getElementById("modal-value-rate").innerText =
        `$${Math.round(item.value).toLocaleString()} @ ${item.carryingCost}%`;
    document.getElementById("modal-weight-volume").innerText =
        `${Math.round(item.weight).toLocaleString()} kg / ${item.volume.toFixed(1)} CBM`;

    const savingsLabel = document.getElementById("modal-savings-label");
    const savingsGap = document.getElementById("modal-savings-gap");
    const convertBtn = document.getElementById("btn-modal-convert");

    if (item.current === item.optimal) {
        savingsLabel.innerText = "Routing Status:";
        savingsGap.innerText = "Optimal Channel Used";
        savingsGap.style.color = "var(--success)";
        if (convertBtn) convertBtn.classList.add("hidden");
    } else {
        savingsLabel.innerText = "Direct Optimization Potential:";
        savingsGap.innerText = formatUSD(calcs.directSavingsGap);
        savingsGap.style.color =
            calcs.directSavingsGap > 20000
                ? "var(--carrying-accent)"
                : "var(--warning)";
        if (convertBtn) {
            convertBtn.classList.remove("hidden");
            convertBtn.innerText = `Convert to ${item.optimal}`;
        }
    }

    const badge = document.getElementById("modal-badge-status");
    if (badge) {
        badge.innerText =
            item.current === item.optimal ? "Optimal" : "Suboptimal";
        badge.style.background = "";
        badge.style.color = "";
        if (item.current === item.optimal) {
            badge.classList.remove("status-suboptimal");
            badge.classList.add("status-optimal");
        } else {
            badge.classList.remove("status-optimal");
            badge.classList.add("status-suboptimal");
        }
    }

    modal.classList.remove("hidden");
    renderTreemap(); // Highlight selected tile
};

window.closeTreemapModal = () => {
    const modal = document.getElementById("treemap-modal");
    if (modal) modal.classList.add("hidden");
    activeModalItem = null;
    renderTreemap(); // Remove highlight
};

// Setup DOM interactions for view switching and scenario toggling
const initApp = () => {
    // 1. View Switching Setup
    const tabCalc = document.getElementById("view-tab-calculator");
    const tabDash = document.getElementById("view-tab-dashboard");
    const viewCalc = document.getElementById("view-container-calculator");
    const viewDash = document.getElementById("view-container-dashboard");

    if (tabCalc && tabDash && viewCalc && viewDash) {
        const setTabQueryParam = (tabName, push = true) => {
            const url = new URL(window.location);
            url.searchParams.set("tab", tabName);
            if (push) {
                window.history.pushState({}, "", url);
            } else {
                window.history.replaceState({}, "", url);
            }
        };

        const switchToTab = (tabName, updateHistory = true) => {
            if (tabName === "dashboard") {
                tabCalc.classList.remove("active");
                tabDash.classList.add("active");
                viewCalc.classList.add("hidden");
                viewDash.classList.remove("hidden");
                tabCalc.style.borderBottomColor = "transparent";
                tabDash.style.borderBottomColor = "var(--primary)";
                loadCSVData();
                if (updateHistory) setTabQueryParam("dashboard", true);
            } else {
                tabDash.classList.remove("active");
                tabCalc.classList.add("active");
                viewDash.classList.add("hidden");
                viewCalc.classList.remove("hidden");
                tabDash.style.borderBottomColor = "transparent";
                tabCalc.style.borderBottomColor = "var(--primary)";
                if (updateHistory) setTabQueryParam("calculator", true);
            }
        };

        tabCalc.addEventListener("click", () => {
            switchToTab("calculator", true);
        });

        tabDash.addEventListener("click", () => {
            switchToTab("dashboard", true);
        });

        // Initial check for query param
        const urlParams = new URLSearchParams(window.location.search);
        const tabParam = urlParams.get("tab");
        if (tabParam === "dashboard") {
            switchToTab("dashboard", false);
        } else if (tabParam === "calculator") {
            switchToTab("calculator", false);
        }

        // Support browser Back/Forward tab transitions
        window.addEventListener("popstate", () => {
            const currentParams = new URLSearchParams(window.location.search);
            const currentTab = currentParams.get("tab");
            switchToTab(
                currentTab === "dashboard" ? "dashboard" : "calculator",
                false,
            );
        });
    }

    // CSV File Upload Handlers
    const btnUploadCsv = document.getElementById("btn-upload-csv");
    const csvFileInput = document.getElementById("csv-file-input");

    if (btnUploadCsv && csvFileInput) {
        btnUploadCsv.addEventListener("click", () => {
            csvFileInput.click();
        });

        csvFileInput.addEventListener("change", (e) => {
            const file = e.target.files[0];
            if (!file) return;

            const reader = new FileReader();
            reader.onload = (event) => {
                const csvText = event.target.result;
                const parsed = parseCSV(csvText);
                if (parsed && parsed.length > 0) {
                    portfolioItems = parsed;
                    csvLoaded = true;

                    // Reset scenario toggles to mix
                    const toggleBtns = document.querySelectorAll(".toggle-btn");
                    toggleBtns.forEach((b) => {
                        b.classList.remove("active");
                        b.style.background = "transparent";
                        b.style.color = "var(--text-secondary)";
                    });
                    const mixBtn = document.querySelector(
                        '.toggle-btn[data-scenario="mix"]',
                    );
                    if (mixBtn) {
                        mixBtn.classList.add("active");
                        mixBtn.style.background = "var(--primary)";
                        mixBtn.style.color = "#fff";
                    }
                    selectedScenario = "mix";

                    updateCSVStatus(
                        "success",
                        `${parsed.length.toLocaleString()} shipments loaded from ${file.name}.`,
                    );
                    renderTreemap();
                } else {
                    alert(
                        "Failed to parse the uploaded CSV. Ensure it has the correct columns.",
                    );
                    updateCSVStatus("error", `Failed to parse ${file.name}.`);
                }
            };
            reader.onerror = () => {
                alert("Error reading file.");
                updateCSVStatus("error", `Error reading ${file.name}.`);
            };
            reader.readAsText(file);
        });
    }

    // 2. Scenario Toggle Setup
    const toggleBtns = document.querySelectorAll(".toggle-btn");
    toggleBtns.forEach((btn) => {
        btn.addEventListener("click", (e) => {
            toggleBtns.forEach((b) => {
                b.classList.remove("active");
                b.style.background = "transparent";
                b.style.color = "var(--text-secondary)";
            });
            btn.classList.add("active");
            btn.style.background = "var(--primary)";
            btn.style.color = "#fff";

            const scenario = btn.getAttribute("data-scenario");
            applyScenario(scenario);
        });
    });

    // 3. Modal action click handler
    const modalConvertBtn = document.getElementById("btn-modal-convert");
    if (modalConvertBtn) {
        modalConvertBtn.addEventListener("click", () => {
            if (activeModalItem) {
                activeModalItem.current = activeModalItem.optimal;
                renderTreemap();
                window.closeTreemapModal();
            }
        });
    }

    // 4. Debounced window resize handler
    let resizeTimer = 0;
    window.addEventListener("resize", () => {
        clearTimeout(resizeTimer);
        resizeTimer = setTimeout(() => {
            renderTreemap();
        }, 140);
    });

    // 5. Escape key to close modals
    document.addEventListener("keydown", (e) => {
        if (e.key === "Escape" || e.key === "Esc") {
            if (typeof window.closeTreemapModal === "function") {
                window.closeTreemapModal();
            }
            if (typeof window.closeConfigModal === "function") {
                window.closeConfigModal();
            }
        }
    });
};

if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initApp);
} else {
    initApp();
}
