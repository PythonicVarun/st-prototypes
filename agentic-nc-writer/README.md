# Aura Quality Engine: Agentic NC/CAPA Writer

A premium, interactive single-page application (SPA) demonstrating a **live multi-agent automated quality report writer** for Non-Conformance (NC) and Corrective and Preventive Actions (CAPA) in pharmaceutical manufacturing. Built for quality compliance review.

---

## 🚀 Key Features

- **Live LLM Orchestration**: Fully functional dynamic generation powered by any OpenAI-compatible LLM endpoint (configurable via the UI).
- **Multi-Agent Collaboration Loop**:
    1. **Intake Parser Agent**: Automatically parses raw operator observations and structures incident metadata.
    2. **5-Whys RCA Agent**: Conducts a detailed root cause investigation to identify systemic issues.
    3. **CAPA Planner Agent**: Formulates immediate containment actions, corrective actions (CA), and preventive actions (PA).
    4. **Compliance Auditor Agent**: Evaluates the drafted report against standard operational procedures (SOPs) and yields a compliance score.
    5. **Email Pitch Agent**: Automatically drafts a formal quality alert email addressed to the manager.
- **Feedback & Reflection Loop**: If the initial compliance score is below **95%**, the Auditor Agent compiles critique logs and passes feedback back to the RCA and CAPA agents to automatically refine their drafts.
- **Flexible Model Assignment**: Allows assigning different models per agent (e.g., lightweight models for Intake/RCA, and larger reasoning models for CAPA and Audit).
- **Workspace Navigation**:
    - **Structured Draft**: Fully editable text sections for Event Details, Root Cause, and CAPA.
    - **SOP Quality Audit**: Scorecard displaying SOP audit logs, compliance status, and inline clause comparisons.
    - **Manager Pitch Email**: Custom drafted email to the Quality Manager (John Doe) complete with copy-to-clipboard actions.
- **Production-Ready Print Styles**: High-fidelity print media styling that scales correctly across pages for physical printing or PDF exports.

---

## 🏗️ System Architecture

The following block diagram outlines the data flow between the cooperative AI agents:

```mermaid
graph TD
    A[Operator Raw Observations] -->|Submit| B(Orchestrator)
    B --> C[Intake Parser Agent]
    C -->|Title, Record ID, Summary| D[5-Whys RCA Agent]
    D -->|Root Cause| E[CAPA Planner Agent]
    E -->|Actions Plan| F[Compliance Auditor Agent]

    F -->|Audit Score & Logs| G{Score >= 95%?}
    G -->|No - Critique & Iterate| D
    G -->|Yes| H[Email Pitch Agent]
    H -->|Complete Draft| I[Interactive UI / PDF Print]
```

---

## 🔄 Multi-Agent Workflow

The following sequence diagram outlines the orchestration path from raw log submission to final manager review, highlighting the compliance feedback loop:

```mermaid
sequenceDiagram
    autonumber
    actor Operator as Quality Operator
    participant Orchestrator as Orchestrator (app.js)
    participant Intake as Intake Parser Agent
    participant RCA as RCA Investigator Agent
    participant CAPA as CAPA Planner Agent
    participant Auditor as Compliance Auditor Agent
    participant Email as Email Pitch Agent

    Operator->>Orchestrator: Input raw logs & click "Draft Report"
    activate Orchestrator
    Orchestrator->>Intake: Scan raw logs & incident details
    Intake-->>Orchestrator: Return Event Title, Record ID, containment, & summary
    Orchestrator->>RCA: Fetch root cause investigation
    RCA-->>Orchestrator: Return 5-Whys root cause analysis
    Orchestrator->>CAPA: Fetch action plans (CA/PA)
    CAPA-->>Orchestrator: Return formulated CA & PA plans
    Orchestrator->>Auditor: Run compliance checklist audit
    activate Auditor
    Auditor-->>Orchestrator: Return SOP score & compliance logs
    deactivate Auditor

    alt Compliance Score < 95% (Reflection Loop)
        Orchestrator->>RCA: Pass Auditor Critique for Root Cause refinement
        RCA-->>Orchestrator: Return revised 5-Whys
        Orchestrator->>CAPA: Pass Auditor Critique for CAPA refinement
        CAPA-->>Orchestrator: Return revised CA & PA plans
        Orchestrator->>Auditor: Execute follow-up compliance audit
        Auditor-->>Orchestrator: Return updated score & logs
    end

    Orchestrator->>Email: Fetch pitch email text
    Email-->>Orchestrator: Return custom drafted email
    Orchestrator->>Operator: Populate tabs & enable workspace
    deactivate Orchestrator
```

---

## ⚙️ Configuration & Live LLM Setup

To use the live multi-agent engine:

1. Click the **Configure API** button in the header.
2. Provide your **API Base URL** (defaults to `https://api.openai.com/v1`) and your **API Key**.
3. Choose either **Single Model** or **Advanced (Model per Agent)** configuration.
4. Input your model name(s) (e.g., `gpt-4o`, `gpt-5.4-nano`) and click **Save Settings**.
5. Persisted settings are stored locally in the browser's `localStorage` for future sessions.

---

## 💻 Running Locally

Since this is a lightweight static SPA, no build step or package installations are required:

1. Start a local server:
    ```bash
    # Using Python 3
    uv run python -m http.server 8000
    ```
2. Open `http://localhost:8000` in your web browser.
