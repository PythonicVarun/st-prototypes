/* Aura Quality Engine: Agentic NC/CAPA Writer Application Logic (ESM Module) */

import { SCENARIOS, MOCK_OUTPUTS } from "./templates.js";
import {
    loadConfigSettings,
    saveConfigSettings,
    toggleModelConfigType,
    openConfigModal,
    closeConfigModal,
    getAgentModel,
} from "../shared/js/config.js";
import {
    runIntakeAgent,
    runRcaAgent,
    runCapaAgent,
    runAuditorAgent,
    runEmailAgent,
} from "./agents.js";

// State Variables
let currentData = null;
let currentScenarioKey = "";

// DOM Elements
const workspaceHeader = document.getElementById("workspace-header");
const selectScenario = document.getElementById("scenario-select");
const rawNotes = document.getElementById("raw-incident-input");
const inputBatch = document.getElementById("meta-batch");
const inputFacility = document.getElementById("meta-facility");
const selectSeverity = document.getElementById("meta-severity");
const inputManager = document.getElementById("meta-manager");
const btnGenerate = document.getElementById("btn-generate-draft");

const paneIdle = document.getElementById("pane-idle");
const paneProcessing = document.getElementById("pane-processing");
const paneDocument = document.getElementById("pane-document");
const paneAudit = document.getElementById("pane-audit");
const paneEmail = document.getElementById("pane-email");

const tabDocument = document.getElementById("tab-document");
const tabAudit = document.getElementById("tab-audit");
const tabEmail = document.getElementById("tab-email");
const tabConsole = document.getElementById("tab-console");

const terminalLog = document.getElementById("terminal-log");

// Helper to reset Agent Pipeline visual nodes
const resetAgentNodes = () => {
    ["intake", "rca", "capa", "auditor", "email"].forEach((id) => {
        const node = document.getElementById(`agent-node-${id}`);
        if (node) {
            node.className = "agent-node idle";
            const status = node.querySelector(".agent-node-status");
            if (status) status.innerText = "Idle";
            const details = node.querySelector(".agent-node-details");
            if (details) {
                details.innerText = "";
                details.classList.add("hidden");
            }
        }
    });
    for (let i = 1; i <= 4; i++) {
        const conn = document.getElementById(`connector-${i}`);
        if (conn) conn.className = "agent-connector";
    }
};

// Helper to update specific Agent Pipeline visual node
const updateAgentNode = (id, status, details = "") => {
    const node = document.getElementById(`agent-node-${id}`);
    if (node) {
        node.className = `agent-node ${status}`;
        const statusEl = node.querySelector(".agent-node-status");
        if (statusEl) {
            statusEl.innerText =
                status.charAt(0).toUpperCase() + status.slice(1);
        }
        const detailsEl = node.querySelector(".agent-node-details");
        if (detailsEl) {
            if (details) {
                detailsEl.innerText = details;
                detailsEl.classList.remove("hidden");
            } else {
                detailsEl.classList.add("hidden");
            }
        }
    }
};

// Setup Scenario Loading
if (selectScenario) {
    selectScenario.addEventListener("change", (e) => {
        const key = e.target.value;
        currentScenarioKey = key;
        if (key === "custom") {
            rawNotes.value = "";
            inputBatch.value = "";
            inputFacility.value = "";
            selectSeverity.value = "Major";
            inputManager.value = "John Doe";
        } else if (SCENARIOS[key]) {
            const data = SCENARIOS[key];
            rawNotes.value = data.rawText;
            inputBatch.value = data.batch;
            inputFacility.value = data.facility;
            selectSeverity.value = data.severity;
            inputManager.value = data.manager;
        }
    });
}

// Setup Navigation Tabs
const tabs = [tabDocument, tabAudit, tabEmail, tabConsole];
const panes = [paneDocument, paneAudit, paneEmail, paneProcessing];

tabs.forEach((tab) => {
    if (tab) {
        tab.addEventListener("click", () => {
            if (tab.hasAttribute("disabled") || !currentData) {
                return;
            }
            tabs.forEach((t) => t && t.classList.remove("active"));
            panes.forEach((p) => p && p.classList.remove("active"));

            tab.classList.add("active");
            const targetPane = document.getElementById(
                tab.getAttribute("data-pane"),
            );
            if (targetPane) targetPane.classList.add("active");

            // Hide workspace header border-bottom when agent console is active
            if (workspaceHeader) {
                if (tab === tabConsole) {
                    workspaceHeader.style.borderBottom = "unset";
                } else {
                    workspaceHeader.style.borderBottom =
                        "1px solid var(--panel-border)";
                }
            }
        });
    }
});

// Terminal Logging Helper
const logToTerminal = (agent, text, type = "default", delay = 350) => {
    return new Promise((resolve) => {
        setTimeout(() => {
            if (!terminalLog) {
                resolve();
                return;
            }
            const line = document.createElement("div");
            line.className = "terminal-line";

            const tag = agent.toUpperCase();
            let tagClass = "term-tag";
            if (type === "success") tagClass += " success";
            if (type === "warning") tagClass += " warning";

            line.innerHTML = `<span class="${tagClass}">[${tag}]</span><span class="term-text">${text}</span>`;
            terminalLog.appendChild(line);
            terminalLog.scrollTop = terminalLog.scrollHeight;
            resolve();
        }, delay);
    });
};

// Generate Action
btnGenerate.addEventListener("click", async () => {
    currentData = null;
    const rawTextVal = rawNotes.value.trim();
    if (!rawTextVal) {
        alert("Please provide some raw incident notes first!");
        return;
    }

    const apiKey = localStorage.getItem("api_key") || "";
    const baseUrl =
        localStorage.getItem("api_base_url") || "https://api.openai.com/v1";

    const isOfflineMode =
        !apiKey && currentScenarioKey && currentScenarioKey !== "custom";

    if (!apiKey && !isOfflineMode) {
        alert(
            "Please configure your API Key first to enable dynamic LLM generation for custom input.",
        );
        openConfigModal();
        return;
    }

    // Set processing state UI
    if (paneIdle) paneIdle.classList.remove("active");
    if (paneDocument) paneDocument.classList.remove("active");
    if (paneAudit) paneAudit.classList.remove("active");
    if (paneEmail) paneEmail.classList.remove("active");
    if (paneProcessing) paneProcessing.classList.add("active");
    if (workspaceHeader) workspaceHeader.style.borderBottom = "unset";

    // Disable all tabs during processing
    if (tabDocument) tabDocument.setAttribute("disabled", "true");
    if (tabAudit) tabAudit.setAttribute("disabled", "true");
    if (tabEmail) tabEmail.setAttribute("disabled", "true");
    if (tabConsole) tabConsole.setAttribute("disabled", "true");

    // Clear active states on tabs
    tabs.forEach((t) => t && t.classList.remove("active"));
    if (tabConsole) tabConsole.classList.add("active");

    // Reset visual agent pipeline nodes
    resetAgentNodes();

    // Clear terminal
    const terminalBody = document.getElementById("terminal-body");
    if (terminalBody) {
        terminalBody.innerHTML = "";
    } else if (terminalLog) {
        terminalLog.innerHTML = `
        <div class="terminal-header">
          <div class="terminal-dots">
            <div class="dot dot-red"></div>
            <div class="dot dot-yellow"></div>
            <div class="dot dot-green"></div>
          </div>
          <div class="terminal-title">Aura Agent Console</div>
          <div></div>
        </div>
      `;
    }

    // Start Agent Sequence
    const statusTextEl = document.getElementById("agent-status-text");
    if (statusTextEl) {
        statusTextEl.innerText = isOfflineMode
            ? "Running Offline Demo..."
            : "Orchestrator Running...";
        statusTextEl.previousElementSibling.style.background = "var(--warning)";
        statusTextEl.previousElementSibling.style.boxShadow =
            "0 0 10px var(--warning)";
    }

    await logToTerminal(
        "Intake Agent",
        isOfflineMode
            ? "Initializing offline simulation pipeline (No API Key configured)..."
            : "Initializing multi-agent quality pipeline...",
        "default",
        300,
    );

    let data = {
        batch: inputBatch.value || "BATCH-UNKNOWN",
        facility: inputFacility.value || "FACILITY-UNKNOWN",
        severity: selectSeverity.value,
        manager: inputManager.value || "John Doe",
        rawText: rawTextVal,
    };

    try {
        // --- 1. INTAKE AGENT ---
        const modelIntake = getAgentModel("intake");
        await logToTerminal(
            "Intake Agent",
            isOfflineMode
                ? `Simulating Intake Agent [Model: ${modelIntake}]...`
                : `Contacting LLM Engine at ${baseUrl} [Model: ${modelIntake}]...`,
            "default",
            400,
        );
        updateAgentNode("intake", "active", "Parsing notes...");

        let intakeResult;
        if (isOfflineMode) {
            await new Promise((r) => setTimeout(r, 1000));
            intakeResult = MOCK_OUTPUTS[currentScenarioKey];
        } else {
            intakeResult = await runIntakeAgent(apiKey, baseUrl, modelIntake, {
                batch: data.batch,
                facility: data.facility,
                severity: data.severity,
                manager: data.manager,
                rawNotes: rawTextVal,
            });
        }

        data.title = intakeResult.title || "Custom Quality Excursion Record";
        data.recordId = intakeResult.recordId || "NC-2026-0001";
        data.eventSummary = intakeResult.eventSummary || "";
        data.containment = intakeResult.containment || "";
        data.date = intakeResult.date || "June 25, 2026";

        updateAgentNode("intake", "completed", `Record: ${data.recordId}`);
        const conn1 = document.getElementById("connector-1");
        if (conn1) conn1.className = "agent-connector completed";

        await logToTerminal(
            "Intake Agent",
            `Scanning raw notes: "${rawTextVal.substring(0, 50)}..."`,
            "default",
            200,
        );

        await logToTerminal(
            "Intake Agent",
            "Intake successfully parsed. Handing off to RCA Agent.",
            "success",
            300,
        );

        // --- 2. RCA INVESTIGATOR AGENT ---
        const modelRca = getAgentModel("rca");
        await logToTerminal(
            "RCA Agent",
            isOfflineMode
                ? `Simulating RCA Agent [Model: ${modelRca}]...`
                : `Contacting LLM Engine [Model: ${modelRca}] for Root Cause analysis...`,
            "default",
            400,
        );
        updateAgentNode("rca", "active", "Analyzing root cause...");

        let rcaResult;
        if (isOfflineMode) {
            await new Promise((r) => setTimeout(r, 1200));
            rcaResult = MOCK_OUTPUTS[currentScenarioKey];
        } else {
            rcaResult = await runRcaAgent(
                apiKey,
                baseUrl,
                modelRca,
                data.eventSummary,
                data.containment,
            );
        }
        data.whys = rcaResult.whys || [];
        const rootCause = data.whys[4]?.text || "Unknown";

        updateAgentNode(
            "rca",
            "completed",
            `Why 5: ${rootCause.substring(0, 35)}...`,
        );
        const conn2 = document.getElementById("connector-2");
        if (conn2) conn2.className = "agent-connector completed";

        await logToTerminal(
            "RCA Agent",
            `Systemic root cause identified: ${rootCause}`,
            "warning",
            500,
        );
        await logToTerminal(
            "RCA Agent",
            "5-Whys analysis complete. Handing off to CAPA Plan Agent.",
            "success",
            300,
        );

        // --- 3. CAPA PLAN AGENT ---
        const modelCapa = getAgentModel("capa");
        await logToTerminal(
            "CAPA Agent",
            isOfflineMode
                ? `Simulating CAPA Agent [Model: ${modelCapa}]...`
                : `Contacting LLM Engine [Model: ${modelCapa}] for CAPA action planning...`,
            "default",
            400,
        );
        updateAgentNode("capa", "active", "Drafting CAPA plan...");

        let capaResult;
        if (isOfflineMode) {
            await new Promise((r) => setTimeout(r, 1200));
            capaResult = MOCK_OUTPUTS[currentScenarioKey];
        } else {
            capaResult = await runCapaAgent(
                apiKey,
                baseUrl,
                modelCapa,
                data.eventSummary,
                data.containment,
                rootCause,
            );
        }
        data.ca = capaResult.ca || [];
        data.pa = capaResult.pa || [];

        updateAgentNode(
            "capa",
            "completed",
            `${data.ca.length} CAs / ${data.pa.length} PAs`,
        );
        const conn3 = document.getElementById("connector-3");
        if (conn3) conn3.className = "agent-connector completed";

        await logToTerminal(
            "CAPA Agent",
            `CAPA Plan drafted: ${data.ca.length} CAs and ${data.pa.length} PAs created.`,
            "success",
            400,
        );

        // --- 4. COMPLIANCE AUDITOR AGENT ---
        const modelAuditor = getAgentModel("auditor");
        await logToTerminal(
            "Auditor Core",
            isOfflineMode
                ? `Simulating Compliance Auditor [Model: ${modelAuditor}]...`
                : `Contacting LLM Engine [Model: ${modelAuditor}] for regulatory compliance audit...`,
            "default",
            400,
        );
        updateAgentNode("auditor", "active", "Auditing draft...");

        let auditResult;
        if (isOfflineMode) {
            await new Promise((r) => setTimeout(r, 1000));
            auditResult = MOCK_OUTPUTS[currentScenarioKey];
        } else {
            auditResult = await runAuditorAgent(apiKey, baseUrl, modelAuditor, {
                batch: data.batch,
                facility: data.facility,
                eventSummary: data.eventSummary,
                containment: data.containment,
                rootCause: rootCause,
                ca: data.ca,
                pa: data.pa,
            });
        }
        data.auditScore = auditResult.auditScore || "90%";
        data.sops = auditResult.sops || [];

        const scoreValue = parseInt(data.auditScore) || 90;
        const failedSops = data.sops.filter(
            (sop) => sop.status === "warning" || sop.status === "fail",
        );

        let finalRootCause = rootCause;

        if (scoreValue < 95 || failedSops.length > 0) {
            updateAgentNode(
                "auditor",
                "critique",
                `Score: ${data.auditScore} - Retrying`,
            );
            await logToTerminal(
                "Auditor Core",
                `[CRITIQUE] Compliance score is ${data.auditScore} with ${failedSops.length} warning/fail items. Triggering iteration loop...`,
                "warning",
                600,
            );

            const feedbackText = failedSops
                .map(
                    (sop) =>
                        `[SOP ${sop.code} - ${sop.status.toUpperCase()}]: ${sop.log}`,
                )
                .join("\n");

            // --- REITERATION: RCA & CAPA STAGES ---
            await logToTerminal(
                "RCA Agent",
                "Re-analyzing root cause with compliance auditor feedback...",
                "default",
                450,
            );
            updateAgentNode("rca", "active", "Refining root cause...");

            let revisedRcaResult;
            if (isOfflineMode) {
                await new Promise((r) => setTimeout(r, 800));
                revisedRcaResult = MOCK_OUTPUTS[currentScenarioKey];
            } else {
                revisedRcaResult = await runRcaAgent(
                    apiKey,
                    baseUrl,
                    modelRca,
                    data.eventSummary,
                    data.containment,
                    feedbackText,
                );
            }
            data.whys = revisedRcaResult.whys || data.whys;
            finalRootCause = data.whys[4]?.text || rootCause;
            updateAgentNode(
                "rca",
                "completed",
                `Why 5 (Refined): ${finalRootCause.substring(0, 30)}...`,
            );

            await logToTerminal(
                "CAPA Agent",
                "Re-formulating action plans with compliance auditor feedback...",
                "default",
                450,
            );
            updateAgentNode("capa", "active", "Refining CAPA plan...");

            let revisedCapaResult;
            if (isOfflineMode) {
                await new Promise((r) => setTimeout(r, 800));
                revisedCapaResult = MOCK_OUTPUTS[currentScenarioKey];
            } else {
                revisedCapaResult = await runCapaAgent(
                    apiKey,
                    baseUrl,
                    modelCapa,
                    data.eventSummary,
                    data.containment,
                    finalRootCause,
                    feedbackText,
                );
            }
            data.ca = revisedCapaResult.ca || data.ca;
            data.pa = revisedCapaResult.pa || data.pa;
            updateAgentNode(
                "capa",
                "completed",
                `${data.ca.length} CAs / ${data.pa.length} PAs`,
            );

            // --- RE-AUDITING ---
            await logToTerminal(
                "Auditor Core",
                "Performing follow-up compliance audit on refined draft...",
                "default",
                400,
            );
            updateAgentNode("auditor", "active", "Re-auditing...");

            let finalAuditResult;
            if (isOfflineMode) {
                await new Promise((r) => setTimeout(r, 800));
                finalAuditResult = MOCK_OUTPUTS[currentScenarioKey];
            } else {
                finalAuditResult = await runAuditorAgent(
                    apiKey,
                    baseUrl,
                    modelAuditor,
                    {
                        batch: data.batch,
                        facility: data.facility,
                        eventSummary: data.eventSummary,
                        containment: data.containment,
                        rootCause: finalRootCause,
                        ca: data.ca,
                        pa: data.pa,
                    },
                );
            }
            data.auditScore = finalAuditResult.auditScore || data.auditScore;
            data.sops = finalAuditResult.sops || data.sops;

            updateAgentNode(
                "auditor",
                "completed",
                `Score: ${data.auditScore}`,
            );
            const conn4 = document.getElementById("connector-4");
            if (conn4) conn4.className = "agent-connector completed";

            await logToTerminal(
                "Auditor Core",
                `Refined audit score: ${data.auditScore}. Reiteration loop completed.`,
                "success",
                400,
            );
        } else {
            updateAgentNode(
                "auditor",
                "completed",
                `Score: ${data.auditScore}`,
            );
            const conn4 = document.getElementById("connector-4");
            if (conn4) conn4.className = "agent-connector completed";

            await logToTerminal(
                "Auditor Core",
                "Initial compliance audit passed with 95%+ rating.",
                "success",
                300,
            );
        }

        // --- 5. EMAIL PITCH AGENT ---
        const modelEmail = getAgentModel("email");
        await logToTerminal(
            "Email Agent",
            isOfflineMode
                ? `Simulating Email Pitch Agent [Model: ${modelEmail}]...`
                : `Contacting LLM Engine [Model: ${modelEmail}] for manager pitch email drafting...`,
            "default",
            400,
        );
        updateAgentNode("email", "active", "Drafting email...");

        let emailResult;
        if (isOfflineMode) {
            await new Promise((r) => setTimeout(r, 1000));
            emailResult = MOCK_OUTPUTS[currentScenarioKey];
        } else {
            emailResult = await runEmailAgent(apiKey, baseUrl, modelEmail, {
                batch: data.batch,
                facility: data.facility,
                manager: data.manager,
                eventSummary: data.eventSummary,
                containment: data.containment,
                rootCause: finalRootCause,
                auditScore: data.auditScore,
                ca: data.ca,
                pa: data.pa,
            });
        }

        data.emailSubject =
            emailResult.subject ||
            emailResult.emailSubject ||
            `CAPA Insights: Lot ${data.batch}`;
        data.emailBody = emailResult.body || emailResult.emailBody || "";

        updateAgentNode("email", "completed", "Email Drafted");

        await logToTerminal(
            "Email Agent",
            "Pitch email drafted successfully.",
            "success",
            300,
        );
    } catch (error) {
        console.error("LLM multi-agent pipeline execution failed:", error);
        await logToTerminal(
            "System Error",
            `Pipeline execution failed: ${error.message}`,
            "warning",
            200,
        );

        if (statusTextEl) {
            statusTextEl.innerText = "Quality Agents Online";
            statusTextEl.previousElementSibling.style.background =
                "var(--success)";
            statusTextEl.previousElementSibling.style.boxShadow =
                "0 0 10px var(--success)";
        }

        alert(
            `LLM multi-agent pipeline execution failed: ${error.message}. Please check your API settings or network connection.`,
        );

        if (paneProcessing) paneProcessing.classList.remove("active");
        if (paneIdle) paneIdle.classList.add("active");
        if (workspaceHeader)
            workspaceHeader.style.borderBottom =
                "1px solid var(--panel-border)";
        tabs.forEach((t) => t && t.classList.remove("active"));
        return;
    }

    currentData = data;

    // Render Document Data
    renderDocument(data);

    await logToTerminal(
        "Auditor Core",
        `Audit verification score: ${data.auditScore} Compliance rating.`,
        "warning",
        500,
    );
    await logToTerminal(
        "Auditor Core",
        "Verification check complete. Report draft compiled.",
        "success",
        400,
    );

    // Auto-switch to Document Tab
    setTimeout(() => {
        if (statusTextEl) {
            statusTextEl.innerText = "Quality Agents Online";
            statusTextEl.previousElementSibling.style.background =
                "var(--success)";
            statusTextEl.previousElementSibling.style.boxShadow =
                "0 0 10px var(--success)";
        }

        // Enable tabs
        if (tabDocument) tabDocument.removeAttribute("disabled");
        if (tabAudit) tabAudit.removeAttribute("disabled");
        if (tabEmail) tabEmail.removeAttribute("disabled");
        if (tabConsole) tabConsole.removeAttribute("disabled");

        // Switch active tabs/panes
        tabs.forEach((t) => t && t.classList.remove("active"));
        panes.forEach((p) => p && p.classList.remove("active"));
        if (paneProcessing) paneProcessing.classList.remove("active");

        if (tabDocument) tabDocument.classList.add("active");
        if (paneDocument) paneDocument.classList.add("active");
        if (workspaceHeader)
            workspaceHeader.style.borderBottom =
                "1px solid var(--panel-border)";
    }, 800);
});

// Render Data to DOM
const renderDocument = (data) => {
    if (!data) return;

    // Metadata & Identifiers
    const docRecordIdEl = document.getElementById("doc-record-id");
    const docTitleTextEl = document.getElementById("doc-title-text");
    if (docRecordIdEl)
        docRecordIdEl.innerText = data.recordId || "NC-2026-XXXX";
    if (docTitleTextEl)
        docTitleTextEl.innerText =
            data.title || "Custom Quality Excursion Record";

    const badge = document.getElementById("doc-severity-badge");
    if (badge) {
        const severity = data.severity || "Major";
        badge.innerText = severity + " Deviation";
        badge.className = "doc-badge";
        if (severity === "Minor") {
            badge.style.background = "var(--warning-glow)";
            badge.style.color = "var(--warning)";
            badge.style.borderColor = "rgba(245, 158, 11, 0.3)";
        } else if (severity === "Major") {
            badge.style.background = "var(--primary-glow)";
            badge.style.color = "var(--primary-hover)";
            badge.style.borderColor = "rgba(59, 130, 246, 0.3)";
        } else {
            badge.style.background = "var(--danger-glow)";
            badge.style.color = "var(--danger)";
            badge.style.borderColor = "rgba(239, 68, 68, 0.3)";
        }
    }

    const docFacilityEl = document.getElementById("doc-facility");
    const docBatchIdEl = document.getElementById("doc-batch-id");
    const docDateEl = document.getElementById("doc-date");
    const docManagerEl = document.getElementById("doc-manager");

    if (docFacilityEl)
        docFacilityEl.innerText = data.facility || "FACILITY-UNKNOWN";
    if (docBatchIdEl) docBatchIdEl.innerText = data.batch || "BATCH-UNKNOWN";
    if (docDateEl) docDateEl.innerText = data.date || "June 24, 2026";
    if (docManagerEl) docManagerEl.innerText = data.manager || "John Doe";

    // Text Blocks
    const docEventSummaryEl = document.getElementById("doc-event-summary");
    const docContainmentEl = document.getElementById("doc-containment");
    if (docEventSummaryEl)
        docEventSummaryEl.innerText = data.eventSummary || "";
    if (docContainmentEl) docContainmentEl.innerText = data.containment || "";

    // 5 Whys Flow
    const whysContainer = document.getElementById("doc-whys-flow");
    if (whysContainer) {
        whysContainer.innerHTML = "";
        const whys = data.whys || [];
        whys.forEach((why) => {
            const step = document.createElement("div");
            step.className = "why-step" + (why.isRoot ? " root-why" : "");
            step.innerHTML = `
      <span class="why-num">${why.num || ""}${why.isRoot ? " - ROOT CAUSE" : ""}</span>
      <span class="why-text">${why.text || ""}</span>
    `;
            whysContainer.appendChild(step);
        });
    }

    // Corrective Actions (CA)
    const caContainer = document.getElementById("doc-ca-list");
    if (caContainer) {
        caContainer.innerHTML = "";
        const ca = data.ca || [];
        ca.forEach((action) => {
            const item = document.createElement("div");
            item.className = "action-item";
            item.innerHTML = `
      <div class="action-content">
        <div class="action-title">${action.id || ""}: ${action.title || ""}</div>
        <div class="action-desc">${action.desc || ""}</div>
      </div>
      <span class="action-owner-badge">${action.owner || ""}</span>
    `;
            caContainer.appendChild(item);
        });
    }

    // Preventive Actions (PA)
    const paContainer = document.getElementById("doc-pa-list");
    if (paContainer) {
        paContainer.innerHTML = "";
        const pa = data.pa || [];
        pa.forEach((action) => {
            const item = document.createElement("div");
            item.className = "action-item";
            item.innerHTML = `
      <div class="action-content">
        <div class="action-title">${action.id || ""}: ${action.title || ""}</div>
        <div class="action-desc">${action.desc || ""}</div>
      </div>
      <span class="action-owner-badge">${action.owner || ""}</span>
    `;
            paContainer.appendChild(item);
        });
    }

    // SOP Audit Rendering
    const auditScoreEl = document.getElementById("audit-score");
    if (auditScoreEl) {
        const auditScore = data.auditScore || "90%";
        auditScoreEl.innerText = auditScore;

        const scorePanel = document.querySelector(".score-panel");
        if (scorePanel) {
            const parsedScore = parseInt(auditScore) || 90;
            if (parsedScore >= 95) {
                scorePanel.style.background = "rgba(16, 185, 129, 0.05)";
                scorePanel.style.borderColor = "var(--success-glow)";
                scorePanel.style.boxShadow = "var(--shadow-glow-success)";
                auditScoreEl.style.color = "var(--success)";
            } else if (parsedScore >= 90) {
                scorePanel.style.background = "rgba(59, 130, 246, 0.05)";
                scorePanel.style.borderColor = "var(--panel-border-glow)";
                scorePanel.style.boxShadow = "var(--shadow-glow)";
                auditScoreEl.style.color = "var(--primary-hover)";
            } else {
                scorePanel.style.background = "rgba(245, 158, 11, 0.05)";
                scorePanel.style.borderColor = "var(--warning-glow)";
                scorePanel.style.boxShadow =
                    "0 0 20px rgba(245, 158, 11, 0.15)";
                auditScoreEl.style.color = "var(--warning)";
            }
        }
    }

    // Audit SOP List & Logs
    const sopListContainer = document.getElementById("audit-sop-list");
    const auditLogContainer = document.getElementById("audit-log-view");

    if (sopListContainer && auditLogContainer) {
        sopListContainer.innerHTML = "";
        auditLogContainer.innerHTML = "";

        const sops = data.sops || [];
        sops.forEach((sop, index) => {
            const card = document.createElement("div");
            card.className = "sop-card" + (index === 0 ? " active" : "");
            card.innerHTML = `
      <div class="sop-code">${sop.code || ""}</div>
      <div class="sop-title">${sop.title || ""}</div>
    `;

            card.addEventListener("click", () => {
                document
                    .querySelectorAll(".sop-card")
                    .forEach((c) => c.classList.remove("active"));
                card.classList.add("active");

                document
                    .querySelectorAll(".audit-card")
                    .forEach((c) => c.classList.add("hidden"));
                document
                    .getElementById(`audit-card-${index}`)
                    .classList.remove("hidden");
            });

            sopListContainer.appendChild(card);

            const reportCard = document.createElement("div");
            const status = sop.status || "pass";
            reportCard.className =
                `audit-card ${status}` + (index === 0 ? "" : " hidden");
            reportCard.id = `audit-card-${index}`;

            let statusText = status.toUpperCase();
            if (statusText === "PASS") statusText = "✓ Fully Compliant";
            if (statusText === "WARNING") statusText = "⚠ Minor Exception";
            if (statusText === "FAIL") statusText = "✗ Deviation Warning";

            reportCard.innerHTML = `
      <div class="audit-meta">
        <div class="audit-ref">${sop.code || ""}: ${sop.title || ""}</div>
        <span class="audit-status-badge">${statusText}</span>
      </div>
      <div class="audit-detail">${sop.log || ""}</div>
      <div class="audit-quote">SOP Directive: "${sop.quote || ""}"</div>
    `;
            auditLogContainer.appendChild(reportCard);
        });
    }

    // Render Pitch Email
    renderPitchEmail(data);
};

// Render Manager Pitch Email
const renderPitchEmail = (data) => {
    if (!data) return;

    const subject =
        data.emailSubject || `CAPA Insights: Lot ${data.batch || ""}`;
    const body = data.emailBody || "";

    const emailSubjectEl = document.getElementById("email-subject");
    const emailBodyTextEl = document.getElementById("email-body-text");
    if (emailSubjectEl) emailSubjectEl.innerText = subject;
    if (emailBodyTextEl) emailBodyTextEl.innerText = body;
};

// Live update email body if user edits summaries in document paper
document.getElementById("doc-event-summary").addEventListener("input", (e) => {
    if (currentData) {
        currentData.eventSummary = e.target.innerText;
    }
});

document.getElementById("doc-containment").addEventListener("input", (e) => {
    if (currentData) {
        currentData.containment = e.target.innerText;
    }
});

// Robust clipboard copying function with textarea fallback
const copyToClipboard = async (text) => {
    if (
        navigator.clipboard &&
        typeof navigator.clipboard.writeText === "function"
    ) {
        await navigator.clipboard.writeText(text);
        return;
    }
    // Fallback method
    const textarea = document.createElement("textarea");
    textarea.value = text;
    textarea.style.top = "0";
    textarea.style.left = "0";
    textarea.style.position = "fixed";
    textarea.style.opacity = "0";
    document.body.appendChild(textarea);
    textarea.focus();
    textarea.select();
    const successful = document.execCommand("copy");
    document.body.removeChild(textarea);
    if (!successful) {
        throw new Error("Fallback copy command was unsuccessful");
    }
};

// Copy to Clipboard (using async/await as per coding-style)
document
    .getElementById("btn-copy-email")
    .addEventListener("click", async () => {
        const subject = document.getElementById("email-subject").innerText;
        const body = document.getElementById("email-body-text").innerText;
        const textToCopy = `Subject: ${subject}\n\n${body}`;

        try {
            await copyToClipboard(textToCopy);
            const btn = document.getElementById("btn-copy-email");
            const originalText = btn.innerHTML;
            btn.innerHTML = `
      <svg width="14" height="14" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7"/></svg>
      Copied!
    `;
            setTimeout(() => {
                btn.innerHTML = originalText;
            }, 2000);
        } catch (err) {
            console.error("Failed to copy email body to clipboard:", err);
            alert(
                "Unable to access clipboard automatically. Please copy the text manually.",
            );
        }
    });

// Export to JSON
document.getElementById("btn-download-json").addEventListener("click", () => {
    if (!currentData) return;
    const dataStr =
        "data:text/json;charset=utf-8," +
        encodeURIComponent(JSON.stringify(currentData, null, 2));
    const downloadAnchor = document.createElement("a");
    downloadAnchor.setAttribute("href", dataStr);
    downloadAnchor.setAttribute(
        "download",
        `CAPA_${currentData.recordId || "Report"}.json`,
    );
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    document.body.removeChild(downloadAnchor);
});

// Export PDF (Print)
document.getElementById("btn-export-pdf").addEventListener("click", () => {
    window.print();
});

// ==========================================
// View Transitions API - Theme Toggling
// ==========================================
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

    transition.ready
        .then(() => {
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
        })
        .catch((err) => {
            console.error("View transition animation failed:", err);
        });
};

// Initialize config and expose functions on window for inline handlers
window.openConfigModal = openConfigModal;
window.closeConfigModal = closeConfigModal;
window.saveConfigSettings = saveConfigSettings;
window.toggleModelConfigType = toggleModelConfigType;
window.toggleTheme = toggleTheme;

document.addEventListener("DOMContentLoaded", () => {
    loadConfigSettings();
});
