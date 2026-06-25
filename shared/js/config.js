/* LLM API Configuration Management Module */

export const loadConfigSettings = () => {
    const baseUrl =
        localStorage.getItem("api_base_url") || "https://api.openai.com/v1";
    const key = localStorage.getItem("api_key") || "";
    const configType = localStorage.getItem("model_config_type") || "single";
    const singleModel = localStorage.getItem("api_model") || "gpt-5.4-nano";
    const modelIntake = localStorage.getItem("model_intake") || "gpt-5.4-nano";
    const modelRca = localStorage.getItem("model_rca") || "gpt-5.4-nano";
    const modelCapa = localStorage.getItem("model_capa") || "gpt-5.4-nano";
    const modelAuditor =
        localStorage.getItem("model_auditor") || "gpt-5.4-nano";
    const modelEmail = localStorage.getItem("model_email") || "gpt-5.4-nano";

    const baseUrlEl = document.getElementById("api-base-url");
    const keyEl = document.getElementById("api-key");
    const configTypeEl = document.getElementById("model-config-type");
    const singleModelEl = document.getElementById("api-model");
    const modelIntakeEl = document.getElementById("model-intake");
    const modelRcaEl = document.getElementById("model-rca");
    const modelCapaEl = document.getElementById("model-capa");
    const modelAuditorEl = document.getElementById("model-auditor");
    const modelEmailEl = document.getElementById("model-email");

    if (baseUrlEl) baseUrlEl.value = baseUrl;
    if (keyEl) keyEl.value = key;
    if (configTypeEl) configTypeEl.value = configType;
    if (singleModelEl) singleModelEl.value = singleModel;
    if (modelIntakeEl) modelIntakeEl.value = modelIntake;
    if (modelRcaEl) modelRcaEl.value = modelRca;
    if (modelCapaEl) modelCapaEl.value = modelCapa;
    if (modelAuditorEl) modelAuditorEl.value = modelAuditor;
    if (modelEmailEl) modelEmailEl.value = modelEmail;

    toggleModelConfigType();
};

export const saveConfigSettings = () => {
    const baseUrl = document.getElementById("api-base-url").value.trim();
    const key = document.getElementById("api-key").value.trim();
    const configType = document.getElementById("model-config-type").value;
    const singleModel = document.getElementById("api-model").value.trim();
    const modelIntake = document.getElementById("model-intake").value.trim();
    const modelRca = document.getElementById("model-rca").value.trim();
    const modelCapa = document.getElementById("model-capa").value.trim();
    const modelAuditor = document.getElementById("model-auditor").value.trim();
    const modelEmail = document.getElementById("model-email").value.trim();

    localStorage.setItem(
        "api_base_url",
        baseUrl || "https://api.openai.com/v1",
    );
    localStorage.setItem("api_key", key);
    localStorage.setItem("model_config_type", configType);
    localStorage.setItem("api_model", singleModel || "gpt-5.4-nano");
    localStorage.setItem("model_intake", modelIntake || "gpt-5.4-nano");
    localStorage.setItem("model_rca", modelRca || "gpt-5.4-nano");
    localStorage.setItem("model_capa", modelCapa || "gpt-5.4-nano");
    localStorage.setItem("model_auditor", modelAuditor || "gpt-5.4-nano");
    localStorage.setItem("model_email", modelEmail || "gpt-5.4-nano");

    closeConfigModal();
};

export const toggleModelConfigType = () => {
    const typeEl = document.getElementById("model-config-type");
    if (!typeEl) return;

    const type = typeEl.value;
    const singleField = document.getElementById("single-model-field");
    const multiFields = document.getElementById("multi-model-fields");

    if (type === "multi") {
        if (singleField) singleField.classList.add("hidden");
        if (multiFields) multiFields.classList.remove("hidden");
    } else {
        if (singleField) singleField.classList.remove("hidden");
        if (multiFields) multiFields.classList.add("hidden");
    }
};

export const openConfigModal = () => {
    loadConfigSettings();
    const modal = document.getElementById("config-modal");
    if (modal) modal.classList.remove("hidden");
};

export const closeConfigModal = () => {
    const modal = document.getElementById("config-modal");
    if (modal) modal.classList.add("hidden");
};

export const getAgentModel = (agentKey) => {
    const configType = localStorage.getItem("model_config_type") || "single";
    if (configType === "multi") {
        return localStorage.getItem(`model_${agentKey}`) || "gpt-5.4-nano";
    }
    return localStorage.getItem("api_model") || "gpt-5.4-nano";
};
