/**
 * AI Creative Studio — Core Application Logic
 * - Persists Google Gemini API Key & Demo Mode preference in localStorage
 * - Calls official Google Gemini API (gemini-2.5-flash) via fetch()
 * - Includes rich offline Demo Mode generators for all 3 creative tools
 * - Supports seamless copy-to-clipboard in browsers and Android WebView
 */

(() => {
  "use strict";

  const GEMINI_ENDPOINT =
    "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent";

  const STORAGE_KEYS = {
    API_KEY: "ai_creative_studio_api_key",
    DEMO_MODE: "ai_creative_studio_demo_mode",
    ACTIVE_TOOL: "ai_creative_studio_active_tool",
  };

  const state = {
    apiKey: "",
    demoMode: true,
    activeTool: "story",
    selectedTone: "Funny",
    lastStoryText: "",
    lastUiCode: "",
    lastPalette: [],
  };

  // ---------- DOM References ----------
  const el = {
    apiKeyInput: document.getElementById("api-key-input"),
    toggleKeyBtn: document.getElementById("toggle-key-visibility"),
    saveKeyBtn: document.getElementById("save-key-btn"),
    clearKeyBtn: document.getElementById("clear-key-btn"),
    demoCheckbox: document.getElementById("demo-mode-checkbox"),
    modeBadge: document.getElementById("mode-status-badge"),
    navItems: document.querySelectorAll(".nav-item"),
    toolPanels: document.querySelectorAll(".tool-panel"),
    errorBanner: document.getElementById("error-banner"),
    errorMessage: document.getElementById("error-message"),
    dismissErrorBtn: document.getElementById("dismiss-error-btn"),
    toast: document.getElementById("toast"),

    // Tool 1: Story & Script
    storyTopic: document.getElementById("story-topic"),
    tonePills: document.querySelectorAll(".tone-pill"),
    storyPresets: document.querySelectorAll(".story-preset"),
    generateStoryBtn: document.getElementById("generate-story-btn"),
    storyOutputBadge: document.getElementById("story-output-badge"),
    storyOutputBody: document.getElementById("story-output-body"),
    copyStoryBtn: document.getElementById("copy-story-btn"),

    // Tool 2: Instant UI Code Previewer
    uiPrompt: document.getElementById("ui-prompt"),
    uiPresets: document.querySelectorAll(".ui-preset"),
    generateUiBtn: document.getElementById("generate-ui-btn"),
    vpButtons: document.querySelectorAll(".vp-btn"),
    iframeStage: document.getElementById("iframe-stage"),
    uiEmptyPreview: document.getElementById("ui-empty-preview"),
    uiPreviewFrame: document.getElementById("ui-preview-frame"),
    uiCodeOutput: document.getElementById("ui-code-output"),
    copyUiBtn: document.getElementById("copy-ui-btn"),

    // Tool 3: Color Palette & Mood Board
    paletteTheme: document.getElementById("palette-theme"),
    palettePresets: document.querySelectorAll(".palette-preset"),
    generatePaletteBtn: document.getElementById("generate-palette-btn"),
    paletteTitleBadge: document.getElementById("palette-title-badge"),
    paletteGradientStrip: document.getElementById("palette-gradient-strip"),
    paletteGrid: document.getElementById("palette-grid"),
    copyAllPaletteBtn: document.getElementById("copy-all-palette-btn"),
  };

  let toastTimer = null;

  // ---------- Initialization ----------
  function init() {
    loadSavedPreferences();
    bindEvents();
    switchTool(state.activeTool);
    updateModeUI();
  }

  function loadSavedPreferences() {
    try {
      const savedKey = localStorage.getItem(STORAGE_KEYS.API_KEY) || "";
      const savedDemo = localStorage.getItem(STORAGE_KEYS.DEMO_MODE);
      const savedTool = localStorage.getItem(STORAGE_KEYS.ACTIVE_TOOL) || "story";

      state.apiKey = savedKey;
      if (savedKey) {
        el.apiKeyInput.value = savedKey;
        el.clearKeyBtn.classList.remove("hidden");
      }

      // Default to Demo Mode ON if no key has been saved yet
      state.demoMode = savedDemo !== null ? savedDemo === "true" : !savedKey;
      el.demoCheckbox.checked = state.demoMode;
      state.activeTool = ["story", "previewer", "palette"].includes(savedTool) ? savedTool : "story";
    } catch (_) {
      // Fallback safely if storage is unavailable
    }
  }

  function bindEvents() {
    // Header API key & Demo Mode controls
    el.saveKeyBtn.addEventListener("click", handleSaveApiKey);
    el.clearKeyBtn.addEventListener("click", handleClearApiKey);
    el.apiKeyInput.addEventListener("keydown", (e) => {
      if (e.key === "Enter") handleSaveApiKey();
    });
    el.toggleKeyBtn.addEventListener("click", () => {
      const isPassword = el.apiKeyInput.type === "password";
      el.apiKeyInput.type = isPassword ? "text" : "password";
    });
    el.demoCheckbox.addEventListener("change", (e) => {
      state.demoMode = e.target.checked;
      saveStorage(STORAGE_KEYS.DEMO_MODE, String(state.demoMode));
      updateModeUI();
      clearError();
      showToast(state.demoMode ? "Demo Mode enabled" : "Live Gemini API mode enabled");
    });

    // Adaptive Navigation
    el.navItems.forEach((btn) => {
      btn.addEventListener("click", () => switchTool(btn.dataset.tool));
    });

    el.dismissErrorBtn.addEventListener("click", clearError);

    // Tool 1 events
    el.tonePills.forEach((pill) => {
      pill.addEventListener("click", () => {
        state.selectedTone = pill.dataset.tone;
        el.tonePills.forEach((p) => {
          const active = p === pill;
          p.classList.toggle("active", active);
          p.setAttribute("aria-pressed", String(active));
        });
      });
    });
    el.storyPresets.forEach((chip) => {
      chip.addEventListener("click", () => {
        el.storyTopic.value = chip.dataset.topic;
        el.storyTopic.focus();
      });
    });
    el.generateStoryBtn.addEventListener("click", generateStory);
    el.copyStoryBtn.addEventListener("click", () => {
      if (state.lastStoryText) copyText(state.lastStoryText, "Story copied to clipboard!");
    });

    // Tool 2 events
    el.uiPresets.forEach((chip) => {
      chip.addEventListener("click", () => {
        el.uiPrompt.value = chip.dataset.prompt;
        el.uiPrompt.focus();
      });
    });
    el.vpButtons.forEach((btn) => {
      btn.addEventListener("click", () => {
        el.vpButtons.forEach((b) => b.classList.toggle("active", b === btn));
        el.iframeStage.classList.toggle("mobile-mode", btn.dataset.vp === "mobile");
      });
    });
    el.generateUiBtn.addEventListener("click", generateUiPreview);
    el.copyUiBtn.addEventListener("click", () => {
      if (state.lastUiCode) copyText(state.lastUiCode, "HTML/CSS code copied!");
    });

    // Tool 3 events
    el.palettePresets.forEach((chip) => {
      chip.addEventListener("click", () => {
        el.paletteTheme.value = chip.dataset.theme;
        el.paletteTheme.focus();
      });
    });
    el.generatePaletteBtn.addEventListener("click", generatePalette);
    el.copyAllPaletteBtn.addEventListener("click", () => {
      if (!state.lastPalette.length) return;
      const hexList = state.lastPalette.map((c) => `${c.name}: ${c.hex}`).join("\n");
      copyText(hexList, "All 5 hex codes copied!");
    });
  }

  // ---------- Storage & Mode Helpers ----------
  function saveStorage(key, value) {
    try {
      localStorage.setItem(key, value);
    } catch (_) {
      // Ignore storage quota/privacy mode errors
    }
  }

  function handleSaveApiKey() {
    const trimmed = el.apiKeyInput.value.trim();
    if (!trimmed) {
      showError("Please paste a valid Google Gemini API key before saving.");
      return;
    }
    state.apiKey = trimmed;
    saveStorage(STORAGE_KEYS.API_KEY, trimmed);
    el.clearKeyBtn.classList.remove("hidden");

    // Automatically switch to live mode when user explicitly saves a key
    state.demoMode = false;
    el.demoCheckbox.checked = false;
    saveStorage(STORAGE_KEYS.DEMO_MODE, "false");
    updateModeUI();
    clearError();
    showToast("Gemini API key saved locally");
  }

  function handleClearApiKey() {
    state.apiKey = "";
    el.apiKeyInput.value = "";
    el.clearKeyBtn.classList.add("hidden");
    try {
      localStorage.removeItem(STORAGE_KEYS.API_KEY);
    } catch (_) {}

    state.demoMode = true;
    el.demoCheckbox.checked = true;
    saveStorage(STORAGE_KEYS.DEMO_MODE, "true");
    updateModeUI();
    showToast("API key cleared • Switched to Demo Mode");
  }

  function updateModeUI() {
    if (state.demoMode) {
      el.modeBadge.textContent = "Demo Mode Active";
      el.modeBadge.className = "status-badge status-demo";
    } else {
      el.modeBadge.textContent = state.apiKey
        ? "Live • gemini-2.5-flash"
        : "Live Mode (Key Needed)";
      el.modeBadge.className = "status-badge status-live";
    }
  }

  function switchTool(toolName) {
    state.activeTool = toolName;
    saveStorage(STORAGE_KEYS.ACTIVE_TOOL, toolName);

    el.navItems.forEach((btn) => {
      const isSelected = btn.dataset.tool === toolName;
      btn.classList.toggle("active", isSelected);
      btn.setAttribute("aria-selected", String(isSelected));
    });

    el.toolPanels.forEach((panel) => {
      panel.classList.toggle("active", panel.id === `tool-${toolName}`);
    });
    clearError();
  }

  // ---------- Gemini 2.5 Flash Fetch Client ----------
  async function callGemini(promptText, temperature = 0.8) {
    const key = (el.apiKeyInput.value.trim() || state.apiKey).trim();
    if (!key) {
      throw new Error(
        "No Google Gemini API key found. Paste your key in the top header or enable Demo Mode."
      );
    }

    // Persist typed key automatically if user forgot to click Save
    if (key !== state.apiKey) {
      state.apiKey = key;
      saveStorage(STORAGE_KEYS.API_KEY, key);
      el.clearKeyBtn.classList.remove("hidden");
      updateModeUI();
    }

    const response = await fetch(`${GEMINI_ENDPOINT}?key=${encodeURIComponent(key)}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ parts: [{ text: promptText }] }],
        generationConfig: {
          temperature,
          maxOutputTokens: 2048,
        },
      }),
    });

    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      const apiMsg = data?.error?.message || `Gemini API returned HTTP ${response.status}`;
      throw new Error(apiMsg);
    }

    const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!text) {
      throw new Error("Gemini returned an empty response. Try refining your prompt.");
    }
    return text.trim();
  }

  // ---------- Tool 1: Story & Script Generator ----------
  async function generateStory() {
    const topic = el.storyTopic.value.trim();
    if (!topic) {
      showError("Please enter a topic or premise for your story or script.");
      el.storyTopic.focus();
      return;
    }

    clearError();
    setButtonLoading(el.generateStoryBtn, true, "Generating...");

    try {
      let resultText = "";
      if (state.demoMode) {
        await sleep(650);
        resultText = buildDemoStory(topic, state.selectedTone);
      } else {
        const prompt =
          `Write an engaging short story or screenplay script scene about: "${topic}".\n` +
          `Tone: ${state.selectedTone}.\n` +
          `Format cleanly with a punchy Title on the first line, followed by vivid dialogue or narrative paragraphs (around 220-320 words). Do not use markdown code blocks.`;
        resultText = await callGemini(prompt, 0.85);
      }

      state.lastStoryText = resultText;
      renderStory(resultText);
      el.copyStoryBtn.disabled = false;
      el.storyOutputBadge.textContent = `${state.selectedTone} • ${state.demoMode ? "Demo" : "Gemini 2.5"}`;
    } catch (err) {
      showError(err.message);
    } finally {
      setButtonLoading(el.generateStoryBtn, false, "Generate Story & Script");
    }
  }

  function renderStory(rawText) {
    const lines = rawText.split("\n");
    const firstLine = (lines[0] || "").replace(/^#+\s*/, "").trim();
    const rest = lines.slice(1).join("\n").trim();

    el.storyOutputBody.innerHTML = "";
    if (firstLine && rest) {
      const titleEl = document.createElement("h3");
      titleEl.className = "story-rendered-title";
      titleEl.textContent = firstLine;
      const bodyEl = document.createElement("div");
      bodyEl.textContent = rest;
      el.storyOutputBody.append(titleEl, bodyEl);
    } else {
      el.storyOutputBody.textContent = rawText;
    }
  }

  // ---------- Tool 2: Instant UI Code Previewer ----------
  async function generateUiPreview() {
    const description = el.uiPrompt.value.trim();
    if (!description) {
      showError("Please describe the UI component you want to preview.");
      el.uiPrompt.focus();
      return;
    }

    clearError();
    setButtonLoading(el.generateUiBtn, true, "Building...");

    try {
      let htmlCode = "";
      if (state.demoMode) {
        await sleep(700);
        htmlCode = buildDemoUiComponent(description);
      } else {
        const prompt =
          `Create a modern, self-contained HTML5 + embedded <style> CSS snippet for: "${description}".\n` +
          `Requirements:\n` +
          `- Return ONLY raw HTML (with <style> inside) ready to render in an iframe srcdoc.\n` +
          `- Do NOT include markdown backticks (\`\`\`) or any explanation.\n` +
          `- Center the component nicely on a sleek dark or atmospheric background with clean typography, responsive sizing, and hover states.`;
        const raw = await callGemini(prompt, 0.65);
        htmlCode = stripCodeFences(raw);
      }

      state.lastUiCode = htmlCode;
      el.uiCodeOutput.textContent = htmlCode;
      el.uiEmptyPreview.classList.add("hidden");
      el.uiPreviewFrame.classList.remove("hidden");
      el.uiPreviewFrame.srcdoc = htmlCode;
      el.copyUiBtn.disabled = false;
    } catch (err) {
      showError(err.message);
    } finally {
      setButtonLoading(el.generateUiBtn, false, "Generate UI");
    }
  }

  function stripCodeFences(text) {
    return text
      .replace(/^```(?:html|xml|css)?\s*/i, "")
      .replace(/```$/i, "")
      .trim();
  }

  // ---------- Tool 3: Color Palette & Mood Board ----------
  async function generatePalette() {
    const theme = el.paletteTheme.value.trim();
    if (!theme) {
      showError("Please enter a theme or mood (e.g., Cyberpunk Sunset).");
      el.paletteTheme.focus();
      return;
    }

    clearError();
    setButtonLoading(el.generatePaletteBtn, true, "Curating...");

    try {
      let palette = [];
      if (state.demoMode) {
        await sleep(550);
        palette = buildDemoPalette(theme);
      } else {
        const prompt =
          `Generate a cohesive 5-color palette for the theme: "${theme}".\n` +
          `Respond with ONLY a valid JSON array of exactly 5 objects, with no markdown fences and no extra prose.\n` +
          `Each object must have keys: "name" (evocative 2-word color name), "hex" (6-digit uppercase hex starting with #), and "role" (Primary, Accent, Surface, Highlight, or Deep Base).`;
        const raw = await callGemini(prompt, 0.7);
        palette = parsePaletteJson(raw);
      }

      state.lastPalette = palette;
      renderPalette(theme, palette);
      el.copyAllPaletteBtn.disabled = false;
    } catch (err) {
      showError(err.message);
    } finally {
      setButtonLoading(el.generatePaletteBtn, false, "Generate Palette");
    }
  }

  function parsePaletteJson(rawText) {
    const cleaned = stripCodeFences(rawText);
    const match = cleaned.match(/\[[\s\S]*\]/);
    const jsonString = match ? match[0] : cleaned;
    const parsed = JSON.parse(jsonString);

    if (!Array.isArray(parsed) || parsed.length === 0) {
      throw new Error("Could not parse 5 color swatches from Gemini response.");
    }

    return parsed.slice(0, 5).map((item, idx) => {
      let hex = String(item.hex || "#A855F7").trim().toUpperCase();
      if (!/^#[0-9A-F]{6}$/.test(hex)) {
        hex = "#A855F7";
      }
      return {
        name: String(item.name || `Swatch ${idx + 1}`),
        hex,
        role: String(item.role || "Accent"),
      };
    });
  }

  function renderPalette(theme, palette) {
    el.paletteTitleBadge.textContent = `${theme} • 5 Swatches`;
    el.paletteGradientStrip.classList.remove("hidden");
    el.paletteGradientStrip.style.background = `linear-gradient(90deg, ${palette
      .map((c) => c.hex)
      .join(", ")})`;

    el.paletteGrid.innerHTML = "";
    palette.forEach((swatch) => {
      const card = document.createElement("button");
      card.type = "button";
      card.className = "color-card";
      card.setAttribute("aria-label", `Copy ${swatch.name} hex code ${swatch.hex}`);

      const pill = document.createElement("span");
      pill.className = "copy-pill";
      pill.textContent = "Tap to copy";

      const swatchEl = document.createElement("div");
      swatchEl.className = "color-swatch";
      swatchEl.style.backgroundColor = swatch.hex;
      swatchEl.appendChild(pill);

      const meta = document.createElement("div");
      meta.className = "color-meta";
      meta.innerHTML = `
        <span class="color-hex">${escapeHtml(swatch.hex)}</span>
        <span class="color-name">${escapeHtml(swatch.name)}</span>
        <span class="color-role">${escapeHtml(swatch.role)}</span>
      `;

      card.append(swatchEl, meta);
      card.addEventListener("click", () => {
        copyText(swatch.hex, `Copied ${swatch.hex} (${swatch.name})`);
        pill.textContent = "Copied!";
        setTimeout(() => {
          pill.textContent = "Tap to copy";
        }, 1400);
      });

      el.paletteGrid.appendChild(card);
    });
  }

  // ---------- Demo Mode Realistic Generators ----------
  function buildDemoStory(topic, tone) {
    const scripts = {
      Funny: `${topic} — The Unplanned Briefing\n\nINT. STUDIO CONTROL ROOM - MORNING\n\nMAYA stares at the holographic monitor. Beside her, LEO holds a mug that says "I Survived Another Sync."\n\nMAYA\nOkay, hear me out. We asked the creative matrix for "${topic}," and it just booked us a conference room on Mars.\n\nLEO\nWait. Does Mars have Wi-Fi, or do I have to tether from my watch again?\n\nSYSTEM VOICE (V.O.)\nLatency is only fourteen minutes. Plenty of time for snacks.\n\nMAYA\n(Deadpan)\nHonestly? Still faster than our last approval cycle. Let's ship it.`,
      "Sci-Fi": `Transmission Log: ${topic}\n\nEXT. ORBITAL RING 7 - NIGHT\n\nNeon vapor drifts across the titanium deck as the jump-core hums at 432 hertz. COMMANDER VEX adjusts the cyan visor over her eyes.\n\nVEX\nTelemetry confirms the anomaly tied to "${topic}." If the quantum lattice holds for ninety seconds, we rewrite the whole sector.\n\nPILOT KAI\nCore temperature spiking—purple plasma bleeding into the starboard manifolds!\n\nVEX\nHold the vector, Kai. Every great signal starts as static.`,
      Professional: `Executive Concept Brief: ${topic}\n\nOPENING NARRATION\nModern teams move at the speed of clarity. When approaching "${topic}," the goal isn't simply adding more noise—it's designing an effortless bridge between vision and execution.\n\nSCENE: PRODUCT STUDIO\nA clean glass interface unfolds on screen. Three focused milestones lock into place.\n\nPRESENTER\n"With a unified workflow, creators cut iteration time in half while keeping every detail sharp, measurable, and ready for launch."`,
      Dramatic: `Before the Signal Fades: ${topic}\n\nINT. RAIN-SLICKED ROOFTOP - MIDNIGHT\n\nThunder rolls across the skyline. ELENA grips the glowing data drive as neon reflections shimmer in the puddles.\n\nELENA\nEverything we built around "${topic}" comes down to this single upload. Once I press send, there is no going back.\n\nMARCUS\n(Stepping from the shadows)\nThen make sure the world actually hears it.\n\nElena exhales, presses the console key, and watches the horizon ignite in violet light.`,
    };
    return scripts[tone] || scripts.Funny;
  }

  function buildDemoUiComponent(description) {
    const lower = description.toLowerCase();

    if (lower.includes("music") || lower.includes("player") || lower.includes("audio")) {
      return `<!DOCTYPE html>
<html lang="en">
<head>
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; font-family: system-ui, -apple-system, sans-serif; }
  body {
    min-height: 100vh; display: grid; place-items: center; padding: 24px;
    background: radial-gradient(circle at top left, #1e1b4b, #070811);
    color: #f8fafc;
  }
  .player {
    width: 100%; max-width: 340px; padding: 22px; border-radius: 22px;
    background: rgba(17, 24, 39, 0.72); border: 1px solid rgba(34, 211, 238, 0.35);
    box-shadow: 0 20px 40px rgba(0,0,0,0.5), 0 0 28px rgba(168, 85, 247, 0.25);
    backdrop-filter: blur(16px);
  }
  .cover {
    height: 180px; border-radius: 16px; margin-bottom: 16px;
    background: linear-gradient(135deg, #a855f7, #06b6d4);
    display: grid; place-items: center; font-weight: 800; letter-spacing: 0.08em;
  }
  .title { font-size: 1.15rem; font-weight: 700; }
  .artist { color: #94a3b8; font-size: 0.85rem; margin: 4px 0 16px; }
  .bar { height: 6px; border-radius: 99px; background: rgba(255,255,255,0.12); overflow: hidden; margin-bottom: 18px; }
  .fill { width: 64%; height: 100%; background: linear-gradient(90deg, #a855f7, #22d3ee); }
  .controls { display: flex; justify-content: space-between; align-items: center; }
  .play {
    width: 48px; height: 48px; border-radius: 50%; border: none; cursor: pointer;
    background: linear-gradient(135deg, #a855f7, #22d3ee); color: #fff; font-weight: 700;
  }
  .ghost { background: transparent; border: none; color: #cbd5e1; cursor: pointer; font-size: 0.9rem; }
</style>
</head>
<body>
  <div class="player">
    <div class="cover">NEON HORIZON</div>
    <div class="title">Midnight Frequency</div>
    <div class="artist">AI Creative Synth • 24-bit</div>
    <div class="bar"><div class="fill"></div></div>
    <div class="controls">
      <button class="ghost">Prev</button>
      <button class="play">▶</button>
      <button class="ghost">Next</button>
    </div>
  </div>
</body>
</html>`;
    }

    if (lower.includes("profile") || lower.includes("user") || lower.includes("avatar")) {
      return `<!DOCTYPE html>
<html lang="en">
<head>
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; font-family: system-ui, -apple-system, sans-serif; }
  body {
    min-height: 100vh; display: grid; place-items: center; padding: 24px;
    background: radial-gradient(circle at center, #17153b, #070811); color: #f8fafc;
  }
  .card {
    width: 100%; max-width: 330px; padding: 24px; border-radius: 22px; text-align: center;
    background: rgba(15, 23, 42, 0.78); border: 1px solid rgba(168, 85, 247, 0.4);
    box-shadow: 0 20px 45px rgba(0,0,0,0.5);
  }
  .avatar {
    width: 76px; height: 76px; margin: 0 auto 14px; border-radius: 50%;
    background: linear-gradient(135deg, #a855f7, #22d3ee);
    display: grid; place-items: center; font-size: 1.5rem; font-weight: 800;
    border: 3px solid #070811; box-shadow: 0 0 0 2px #22d3ee;
  }
  .badge { display: inline-block; padding: 4px 10px; border-radius: 99px; font-size: 0.75rem; background: rgba(34,211,238,0.16); color: #22d3ee; margin-bottom: 10px; }
  h2 { font-size: 1.2rem; margin-bottom: 4px; }
  p { font-size: 0.86rem; color: #94a3b8; margin-bottom: 18px; }
  .stats { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; padding-top: 14px; border-top: 1px solid rgba(148,163,184,0.18); }
  .stats strong { display: block; font-size: 1rem; color: #fff; }
  .stats span { font-size: 0.75rem; color: #94a3b8; }
</style>
</head>
<body>
  <div class="card">
    <div class="avatar">NK</div>
    <span class="badge">● Online Creator</span>
    <h2>Nova Kim</h2>
    <p>Creative Technologist &amp; UI Architect</p>
    <div class="stats">
      <div><strong>142</strong><span>Projects</span></div>
      <div><strong>18.4k</strong><span>Likes</span></div>
      <div><strong>4.9★</strong><span>Rating</span></div>
    </div>
  </div>
</body>
</html>`;
    }

    // Default futuristic SaaS Pricing Card
    return `<!DOCTYPE html>
<html lang="en">
<head>
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; font-family: system-ui, -apple-system, sans-serif; }
  body {
    min-height: 100vh; display: grid; place-items: center; padding: 24px;
    background: radial-gradient(circle at top right, #1e1b4b, #070811);
    color: #f8fafc;
  }
  .pricing-card {
    width: 100%; max-width: 340px; padding: 26px; border-radius: 22px;
    background: rgba(17, 22, 42, 0.8);
    border: 1px solid rgba(168, 85, 247, 0.45);
    box-shadow: 0 24px 48px rgba(0, 0, 0, 0.55), 0 0 32px rgba(34, 211, 238, 0.16);
  }
  .pill {
    display: inline-block; font-size: 0.74rem; font-weight: 700; letter-spacing: 0.06em;
    text-transform: uppercase; padding: 4px 10px; border-radius: 999px;
    color: #22d3ee; background: rgba(34, 211, 238, 0.14); border: 1px solid rgba(34, 211, 238, 0.35);
    margin-bottom: 14px;
  }
  h2 { font-size: 1.35rem; margin-bottom: 6px; }
  .desc { color: #94a3b8; font-size: 0.88rem; margin-bottom: 18px; }
  .price { font-size: 2.4rem; font-weight: 800; margin-bottom: 18px; }
  .price span { font-size: 0.9rem; font-weight: 500; color: #94a3b8; }
  ul { list-style: none; display: grid; gap: 10px; margin-bottom: 22px; color: #cbd5e1; font-size: 0.88rem; }
  li::before { content: "✦ "; color: #a855f7; }
  button {
    width: 100%; padding: 13px; border-radius: 12px; border: none; cursor: pointer;
    font-weight: 700; font-size: 0.94rem; color: #fff;
    background: linear-gradient(135deg, #9333ea, #06b6d4);
    transition: transform 0.15s ease, box-shadow 0.2s ease;
  }
  button:hover { transform: translateY(-2px); box-shadow: 0 8px 24px rgba(34, 211, 238, 0.35); }
</style>
</head>
<body>
  <div class="pricing-card">
    <span class="pill">Pro Studio</span>
    <h2>Creator Plan</h2>
    <p class="desc">${escapeHtml(description)}</p>
    <div class="price">$24<span> / month</span></div>
    <ul>
      <li>Unlimited Gemini 2.5 generations</li>
      <li>Live sandboxed UI previews</li>
      <li>Exportable mood boards &amp; tokens</li>
    </ul>
    <button type="button">Launch Studio Pro</button>
  </div>
</body>
</html>`;
  }

  function buildDemoPalette(theme) {
    const lower = theme.toLowerCase();
    if (lower.includes("reef") || lower.includes("ocean") || lower.includes("sea")) {
      return [
        { name: "Abyssal Trench", hex: "#061024", role: "Deep Base" },
        { name: "Bioluminescent Cyan", hex: "#22D3EE", role: "Primary" },
        { name: "Electric Coral", hex: "#FB7185", role: "Accent" },
        { name: "Lagoon Mist", hex: "#2DD4BF", role: "Highlight" },
        { name: "Midnight Slate", hex: "#12213F", role: "Surface" },
      ];
    }
    if (lower.includes("solar") || lower.includes("botanical") || lower.includes("forest")) {
      return [
        { name: "Moss Obsidian", hex: "#0B1612", role: "Deep Base" },
        { name: "Solar Emerald", hex: "#10B981", role: "Primary" },
        { name: "Amber Sunbeam", hex: "#F59E0B", role: "Accent" },
        { name: "Mint Aura", hex: "#6EE7B7", role: "Highlight" },
        { name: "Canopy Glass", hex: "#162B22", role: "Surface" },
      ];
    }
    if (lower.includes("arcade") || lower.includes("synth")) {
      return [
        { name: "Cabinet Void", hex: "#090617", role: "Deep Base" },
        { name: "Hyper Magenta", hex: "#EC4899", role: "Primary" },
        { name: "Laser Cyan", hex: "#06B6D4", role: "Accent" },
        { name: "Ultraviolet Glow", hex: "#A855F7", role: "Highlight" },
        { name: "CRT Indigo", hex: "#1B1338", role: "Surface" },
      ];
    }
    // Default Cyberpunk Sunset
    return [
      { name: "Obsidian Dusk", hex: "#0B0A1A", role: "Deep Base" },
      { name: "Neon Orchid", hex: "#A855F7", role: "Primary" },
      { name: "Sunset Crimson", hex: "#F43F5E", role: "Accent" },
      { name: "Cyber Horizon", hex: "#22D3EE", role: "Highlight" },
      { name: "Amber Skyline", hex: "#FB923C", role: "Surface" },
    ];
  }

  // ---------- Clipboard, UI Helpers & Utilities ----------
  async function copyText(text, successMsg) {
    let copied = false;

    // 1. Android WebView native clipboard bridge (when hosted inside Android app)
    if (window.AndroidBridge && typeof window.AndroidBridge.copyToClipboard === "function") {
      try {
        window.AndroidBridge.copyToClipboard(text);
        copied = true;
      } catch (_) {}
    }

    // 2. Modern Web Clipboard API
    if (!copied && navigator.clipboard && window.isSecureContext) {
      try {
        await navigator.clipboard.writeText(text);
        copied = true;
      } catch (_) {}
    }

    // 3. Legacy execCommand fallback
    if (!copied) {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.focus();
      ta.select();
      try {
        copied = document.execCommand("copy");
      } catch (_) {}
      document.body.removeChild(ta);
    }

    showToast(copied ? successMsg : "Unable to access clipboard");
  }

  function setButtonLoading(button, isLoading, labelText) {
    button.disabled = isLoading;
    const spinner = button.querySelector(".btn-spinner");
    const textSpan = button.querySelector(".btn-text");
    if (spinner) spinner.classList.toggle("hidden", !isLoading);
    if (textSpan) textSpan.textContent = labelText;
  }

  function showError(msg) {
    el.errorMessage.textContent = msg;
    el.errorBanner.classList.remove("hidden");
  }

  function clearError() {
    el.errorBanner.classList.add("hidden");
  }

  function showToast(msg) {
    el.toast.textContent = msg;
    el.toast.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      el.toast.classList.remove("show");
    }, 2200);
  }

  function sleep(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  init();
})();
