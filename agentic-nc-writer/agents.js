/* Multi-Agent LLM Calling Module */

// Generic LLM caller
export const callLLMAgent = async (
    apiKey,
    baseUrl,
    modelName,
    systemPrompt,
    userPrompt,
) => {
    const response = await fetch(`${baseUrl}/chat/completions`, {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
            model: modelName,
            messages: [
                { role: "system", content: systemPrompt },
                { role: "user", content: userPrompt },
            ],
            temperature: 0.2,
        }),
    });

    if (!response.ok) {
        const errText = await response.text();
        throw new Error(`API returned ${response.status}: ${errText}`);
    }

    const result = await response.json();
    let content = result.choices[0].message.content.trim();
    if (content.startsWith("```")) {
        content = content
            .replace(/^```json\s*/, "")
            .replace(/```$/, "")
            .trim();
    }

    try {
        return JSON.parse(content);
    } catch (e) {
        console.error("Failed to parse JSON response from agent:", content);
        throw new Error(`Invalid JSON returned from agent: ${e.message}`);
    }
};

// Agent 1: Intake Agent
export const runIntakeAgent = async (
    apiKey,
    baseUrl,
    modelName,
    incidentData,
) => {
    const systemPrompt = `You are the Intake Agent (QA Specialist) at a GMP pharmaceutical plant.
Your job is to parse raw supervisor/operator notes and draft:
1. A formal document title.
2. A unique record ID in the format NC-2026-XXXX (four random digits).
3. A detailed event summary describing the excursion, duration, and parameter violations.
4. An immediate containment action taken to secure the product and process.

Return a JSON object with:
{
  "title": "Document Title",
  "recordId": "NC-2026-XXXX",
  "eventSummary": "Detailed description...",
  "containment": "Immediate actions taken..."
}`;

    const userPrompt = `Parse the following raw incident info:
- Batch ID: ${incidentData.batch}
- Facility: ${incidentData.facility}
- Severity: ${incidentData.severity}
- Approver Manager: ${incidentData.manager}
- Incident Raw Notes: ${incidentData.rawNotes}

Respond ONLY with the raw JSON object matching the requested schema.`;

    return await callLLMAgent(
        apiKey,
        baseUrl,
        modelName,
        systemPrompt,
        userPrompt,
    );
};

// Agent 2: RCA Investigator Agent
export const runRcaAgent = async (
    apiKey,
    baseUrl,
    modelName,
    eventSummary,
    containment,
    feedback = "",
) => {
    const systemPrompt = `You are the 5-Whys RCA Agent (Root Cause Investigator) at a GMP pharmaceutical plant.
Analyze the event summary and containment action, and perform a logical 5-Whys analysis leading to the systemic root cause.
The 5th Why MUST represent a systemic root cause (e.g. process gap, training gap, equipment scheduling gap, SOP ambiguity).

Return a JSON object with:
{
  "whys": [
    { "num": "Why 1", "text": "Reason 1...", "isRoot": false },
    { "num": "Why 2", "text": "Reason 2...", "isRoot": false },
    { "num": "Why 3", "text": "Reason 3...", "isRoot": false },
    { "num": "Why 4", "text": "Reason 4...", "isRoot": false },
    { "num": "Why 5", "text": "Systemic root cause...", "isRoot": true }
  ]
}`;

    let userPrompt = `Event Summary: ${eventSummary}
Immediate Containment: ${containment}

Conduct a 5-Whys root cause investigation and return ONLY the JSON object.`;

    if (feedback) {
        userPrompt += `\n\nCRITICAL AUDIT FEEDBACK: The compliance auditor previously flagged the following issues with your analysis:
"${feedback}"
Please adjust and refine your 5-Whys analysis to address this critique.`;
    }

    return await callLLMAgent(
        apiKey,
        baseUrl,
        modelName,
        systemPrompt,
        userPrompt,
    );
};

// Agent 3: CAPA Planner Agent
export const runCapaAgent = async (
    apiKey,
    baseUrl,
    modelName,
    eventSummary,
    containment,
    rootCause,
    feedback = "",
) => {
    const systemPrompt = `You are the CAPA Agent (Corrective & Preventive Action Planner) at a GMP pharmaceutical plant.
Analyze the event description, immediate containment, and the root cause, and draft:
1. 2-3 Corrective Actions (CA) to resolve the physical defect/excursion (e.g., discard batch, recalibrate, replace parts).
2. 1-2 Preventive Actions (PA) to address the systemic root cause (Why 5) to prevent recurrence.

Return a JSON object with:
{
  "ca": [
    { "id": "CA-1", "title": "CA 1 Title", "desc": "Detailed action description...", "owner": "Responsible role (e.g. QA Lead, Maintenance, Tech)" },
    ...
  ],
  "pa": [
    { "id": "PA-1", "title": "PA 1 Title", "desc": "Detailed action description...", "owner": "Responsible role (e.g. Facilities Manager, Quality Trainer)" },
    ...
  ]
}`;

    let userPrompt = `Event Summary: ${eventSummary}
Immediate Containment: ${containment}
Root Cause: ${rootCause}

Draft the Corrective (CA) and Preventive (PA) action plans and return ONLY the JSON object.`;

    if (feedback) {
        userPrompt += `\n\nCRITICAL AUDIT FEEDBACK: The compliance auditor previously flagged the following issues with your action plan:
"${feedback}"
Please adjust and refine your corrective and preventive actions (CAs/PAs) to address this critique.`;
    }

    return await callLLMAgent(
        apiKey,
        baseUrl,
        modelName,
        systemPrompt,
        userPrompt,
    );
};

// Agent 4: Compliance Auditor Agent
export const runAuditorAgent = async (
    apiKey,
    baseUrl,
    modelName,
    reportData,
) => {
    const systemPrompt = `You are the Compliance Auditor Agent (Regulatory Expert) at a GMP pharmaceutical plant.
Audit the compiled NC/CAPA report. Check it against relevant SOPs.
Determine the system context:
- If Batch ID or Facility mentions BCH, Memphis, or autoclave, use Aura MedTech SOPs (e.g., SOP-402 Autoclave Maintenance, SOP-114 Surgical Sterilization).
- If Batch ID or Facility mentions NVR, Basel, cleanroom, or packaging, use Apex GDD SOPs (e.g., SOP-805 Cleanroom Aseptic Behaviors, SOP-912 Packaging Inspection).
- Otherwise, default to Aura MedTech SOPs.

Calculate an overall compliance score percentage (e.g. "90%").
Generate 1-2 SOP audit cards checking compliance.

Return a JSON object with:
{
  "auditScore": "90%",
  "sops": [
    {
      "code": "SOP-XXX",
      "title": "SOP Title",
      "status": "pass|warning|fail",
      "log": "Auditor findings and assessment...",
      "quote": "SOP directive quote..."
    }
  ]
}`;

    const userPrompt = `Auditing NC/CAPA report for:
- Batch: ${reportData.batch}
- Facility: ${reportData.facility}
- Event Summary: ${reportData.eventSummary}
- Containment: ${reportData.containment}
- Root Cause: ${reportData.rootCause}
- Corrective Actions: ${JSON.stringify(reportData.ca)}
- Preventive Actions: ${JSON.stringify(reportData.pa)}

Return ONLY the JSON object containing auditScore and sops list.`;

    return await callLLMAgent(
        apiKey,
        baseUrl,
        modelName,
        systemPrompt,
        userPrompt,
    );
};

// Agent 5: Manager Pitch Email Agent
export const runEmailAgent = async (apiKey, baseUrl, modelName, reportData) => {
    const systemPrompt = `You are the Manager Pitch Email Agent (Communications Specialist) at a GMP pharmaceutical plant.
Your job is to draft a professional, concise, and persuasive pitch email to the Quality Manager (approver) regarding the recent quality excursion and its resolution.
Summarize:
1. The incident details (batch, facility, event summary).
2. Immediate containment actions.
3. The root cause identified from the 5-Whys.
4. CAPA plans and the estimated financial/operational benefit context.
5. Overall compliance score.

Ensure the email is concise and uses placeholder names instead of real persons' names where applicable.

Return a JSON object with:
{
  "subject": "Email subject line...",
  "body": "Dear [Manager Name],\\n\\n[Email body text...]\\n\\nBest regards,\\nQuality Engineering Team"
}`;

    const userPrompt = `Draft a manager pitch email for the following quality excursion details:
- Batch ID: ${reportData.batch}
- Facility: ${reportData.facility}
- Approver Manager: ${reportData.manager}
- Event Summary: ${reportData.eventSummary}
- Immediate Containment: ${reportData.containment}
- Root Cause: ${reportData.rootCause}
- Compliance Audit Score: ${reportData.auditScore}
- Corrective Actions: ${JSON.stringify(reportData.ca)}
- Preventive Actions: ${JSON.stringify(reportData.pa)}
- Financial/Operational Benefit Context: Transitioning autoclave maintenance from calendar to usage basis saves up to $80k/yr. For Apex Pharma, microbial cleaning speeds audit release saving $120k/run, and packaging sensor dust checks save $45k/yr. Choose the relevant context based on company context.

Return ONLY the JSON object.`;

    return await callLLMAgent(
        apiKey,
        baseUrl,
        modelName,
        systemPrompt,
        userPrompt,
    );
};
