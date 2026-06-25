# Air 2 Ocean Cost Converter: Logistics Decision Engine

A premium, interactive single-page application (SPA) demonstrating a **cargo freight time-to-cost conversion engine** with an agentic optimization proposal generator. Built for supply chain directors to analyze shipments and pitch conversions from Air to Ocean LCL freight.

---

## 🚀 Key Features

- **Chargeable Weight Calculator**:
    - Implements Air volumetric weight ratio (`1 CBM = 167 kg`) using the greater of actual gross weight vs. volumetric weight.
    - Implements Ocean LCL Weight/Measure rule (`1 Ton = 1 CBM`) using the greater of volume vs. weight in tons.
- **Cost Breakdown Visualizer**: Dynamic, responsive SVG stacked bar chart dividing freight costs vs. capital carrying costs for both Air and Ocean.
- **Transit Delay Breakeven Analysis**:
    - Dynamic slider gauge representing the total transit delay limit compared to Air and the remaining additional delay buffer tolerated before direct freight savings are wiped out.
    - Active status badge (e.g. `+3.5 Days Buffer` or `No Buffer (Unviable)`) providing immediate feasibility alerts.
- **FCL Optimization Warning**: Automatically flags shipments exceeding `15 CBM` to recommend Full Container Load (FCL) 20ft flat container ocean freight alternatives as more cost-effective options than LCL.
- **Logistics Optimizer Agent**: Dynamic switch proposal email generator powered by an OpenAI-compatible LLM endpoint (sharing local configuration settings defensively across prototypes).
- **Executive PDF Report**: Fully customized print-media layout styling formatting the shipment analysis as a confidential recommendation report, bypassing interactive dashboard elements and controls.

---

## 🏗️ System Architecture

The following block diagram outlines the data flow between user inputs, the calculation engine, and the agentic optimizer:

```mermaid
graph TD
    A[User Inputs: Cargo & Transit Profile] -->|Calculate| B(Calculation Engine)
    B --> C[Air Chargeable Weight]
    B --> D[Ocean Chargeable Measure]
    C & D --> E[Direct Freight Costs]
    B --> F[Daily Inventory Carrying Cost]
    E & F --> G[True Economic Savings / Variance]
    E & F --> H[Transit Delay Breakeven Buffer]
    G --> I[SVG Stacked Bar Chart]
    H --> J[Dynamic Slider Gauge]
    G & H --> K[Logistics Optimizer Agent]
    K -->|Compile Draft| L[Confidential PDF Report]
```

---

## 🔄 User & Agentic Workflow

The following sequence diagram outlines the orchestration path from user interaction to final executive report compilation:

```mermaid
sequenceDiagram
    autonumber
    actor Manager as Supply Chain Manager
    participant UI as Interactive UI (app.js)
    participant Calc as Calculation Engine
    participant Agent as Logistics Optimizer Agent
    participant LLM as LLM API (config.js)

    Manager->>UI: Select Preset or Edit Shipment Profile
    activate UI
    UI->>Calc: Trigger calculateCosts()
    Calc-->>UI: Return Chargeable Weights, Freight Costs, Carrying Penalty, Breakeven Buffer
    UI->>UI: Update SVG Stacked Chart & Slider Gauge
    deactivate UI

    Manager->>UI: Click "Generate Proposal"
    activate UI
    UI->>Agent: Compile shipment parameters & prompts
    Agent->>LLM: Post chat/completions (Logistics Optimizer Prompt)
    LLM-->>Agent: Return drafted email proposal
    Agent-->>UI: Populate proposal textarea & print layout
    deactivate UI

    Manager->>UI: Click "Export PDF Business Report"
    UI->>Manager: Open standard print window with executive PDF styles
```

---

## ⚙️ Configuration & Live LLM Setup

The application integrates with our shared monorepo configuration:

1. Click the **API Settings** button in the header.
2. Provide your **API Base URL** (defaults to `https://api.openai.com/v1`) and your **API Key**.
3. Input your model name (e.g., `gpt-4o`, `gpt-5.4-nano`) and click **Save Settings**.
4. The dashboard enforces a clean, single-model layout locally while sharing configuration settings in `localStorage` defensively without breaking multi-agent systems in other prototypes.

---

## 💻 Running Locally

Since this is a lightweight static SPA, no build step or package installations are required:

1. Start a local server inside the repository root:
    ```bash
    # Using Python 3
    uv run python -m http.server 8080
    ```
2. Open `http://localhost:8080/air-ocean-cost-converter/` in your web browser.
