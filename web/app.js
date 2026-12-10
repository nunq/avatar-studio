"use strict";

const form = document.querySelector("#image-form");
const description = document.querySelector("#description");
const examplesOpen = document.querySelector("#examples-open");
const examplesModal = document.querySelector("#examples-modal");
const examplesClose = document.querySelector("#examples-close");
const examplesList = document.querySelector("#examples-list");
const seedInput = document.querySelector("#seed");
const seedRandom = document.querySelector("#seed-random");
const seedHelpToggle = document.querySelector("#seed-help-toggle");
const seedHelp = document.querySelector("#seed-help");
const modelChoice = document.querySelector("#model");
const shape = document.querySelector("#shape");
const generate = document.querySelector("#generate");
const progress = document.querySelector("#generation-progress");
const statusMessage = document.querySelector("#status");
const image = document.querySelector("#image");
const placeholder = document.querySelector("#placeholder");
const previewSeed = document.querySelector("#preview-seed");
const save = document.querySelector("#save");
const historyList = document.querySelector("#history-list");
const historyStatus = document.querySelector("#history-status");
const logsPanel = document.querySelector("#logs-panel");
const logsConsole = document.querySelector("#logs-console");
const logsList = document.querySelector("#logs-list");
const logsStatus = document.querySelector("#logs-status");
const fluxSizes = { landscape: [896, 512], square: [768, 768], portrait: [512, 896] };
const shapeLabels = { landscape: "Landscape", square: "Square", portrait: "Portrait" };
const labels = { flux3: "FLUX 3 Image Klein (better quality)", flux2: "FLUX.2 Klein 4B (faster generation)" };
const promptExamples = [
  {
    title: "Classic studio portrait",
    shape: "square",
    seed: 42,
    image: "/examples/square-gray.jpg",
    prompt: "A realistic head-and-shoulders studio portrait of a woman in her thirties with shoulder-length dark brown hair and a navy sweater. Her shoulders face the camera, her head is turned slightly to her left, and her eyes look directly into the lens. Neutral expression, lips gently closed. Frame her entire head and both shoulders with a little space above her hair. Soft, even lighting, natural skin texture, and a plain light gray background.",
  },
  {
    title: "Warm studio portrait",
    shape: "portrait",
    seed: 108,
    image: "/examples/portrait-warm.jpg",
    prompt: "Studio photograph, head-and-shoulders portrait of a Black man in his late fifties with short graying hair, a neatly trimmed salt-and-pepper beard, tortoiseshell eyeglasses, and an olive ribbed knit sweater. Centered and facing the camera straight on, head upright, shoulders level, eyes looking into the lens, calm neutral expression with gently closed lips. Framed from the upper chest with space above his head. Soft even studio lighting, natural skin texture, and a plain warm beige background.",
  },
  {
    title: "Frontal animation portrait",
    shape: "landscape",
    seed: 42,
    image: "/examples/landscape-frontal.jpg",
    prompt: "A realistic head-and-shoulders studio portrait of a nonbinary adult with short, textured dark hair and a plain charcoal crew-neck shirt. They face the camera straight on, with their head upright, shoulders level, and eyes looking directly into the lens. Their face is relaxed and neutral, with lips gently closed. Hair is swept away from the face so the forehead, eyebrows, eyes, cheeks, mouth, and jawline are fully visible. Frame the entire head and both shoulders with a little space above the hair. Soft, even lighting, natural skin texture, and a plain light gray background.",
  },
  {
    title: "Sunlit editorial interview",
    shape: "landscape",
    seed: 314,
    image: "/examples/landscape-editorial.jpg",
    prompt: "Full-color indoor photograph, head-and-shoulders interview portrait of a South Asian woman in her thirties with wavy dark hair loosely pulled back and a rust-colored linen blazer over a cream top. Centered and facing the camera with a calm, approachable closed-mouth expression and eyes looking directly into the lens. Warm late-afternoon sunlight streams through a side window, casting gentle highlights across her cheek. Softly blurred sunlit studio room in the background with warm wooden bookshelves and indoor plants, shallow depth of field, natural skin texture, shot on an 85mm lens.",
  },
  {
    title: "Dramatic rim-lit studio",
    shape: "portrait",
    seed: 729,
    image: "/examples/portrait-rimlight.jpg",
    prompt: "Editorial studio photograph, head-and-shoulders portrait of an East Asian man in his forties with neatly styled dark hair, sharp features, and a dark charcoal turtleneck. Centered, head upright, shoulders angled slightly, eyes looking steadily into the camera with a composed neutral expression and closed lips. Dramatic low-key lighting with a soft key light from the front left and a subtle warm amber rim light outlining his hair and shoulder against a deep matte slate backdrop. Crisp focus on the eyes, natural skin texture, refined film-like tonal contrast.",
  },
];
const samplerNode = "7";
let models = {};
let selectedImage;
let isGenerating = false;
let logTimer;
let logsLoading = false;
let lastLogSnapshot;

function randomSeed() {
  return crypto.getRandomValues(new Uint32Array(1))[0];
}

function isValidSeed(value) {
  return Number.isSafeInteger(value) && value >= 0;
}

function parseSeedInput(raw) {
  const trimmed = raw.trim();
  if (!trimmed) return { valid: true, value: randomSeed() };
  if (!/^\d+$/.test(trimmed)) return { valid: false };
  const parsed = Number(trimmed);
  if (!isValidSeed(parsed)) return { valid: false };
  return { valid: true, value: parsed };
}

seedRandom.addEventListener("click", () => {
  seedInput.value = String(randomSeed());
});

seedHelpToggle.addEventListener("click", () => {
  const open = seedHelp.hidden;
  seedHelp.hidden = !open;
  seedHelpToggle.setAttribute("aria-expanded", String(open));
});

function renderExamples() {
  const fragment = document.createDocumentFragment();
  for (const example of promptExamples) {
    const item = document.createElement("li");
    item.className = "example-card";

    const thumb = document.createElement("div");
    thumb.className = "example-thumb";
    const preview = document.createElement("img");
    preview.src = example.image;
    preview.alt = example.title;
    preview.loading = "lazy";
    thumb.append(preview);

    const body = document.createElement("div");
    body.className = "example-body";

    const top = document.createElement("div");
    top.className = "example-top";

    const heading = document.createElement("div");
    const title = document.createElement("div");
    title.className = "example-title";
    title.textContent = example.title;
    const meta = document.createElement("div");
    meta.className = "example-meta";
    meta.textContent = `${shapeLabels[example.shape]} · Seed ${example.seed}`;
    heading.append(title, meta);

    const useButton = document.createElement("button");
    useButton.type = "button";
    useButton.className = "example-use";
    useButton.textContent = "Use";
    useButton.addEventListener("click", () => {
      description.value = example.prompt;
      seedInput.value = String(example.seed);
      shape.value = example.shape;
      examplesModal.close();
      description.focus();
    });

    top.append(heading, useButton);

    const promptText = document.createElement("p");
    promptText.className = "example-prompt";
    promptText.textContent = example.prompt;

    body.append(top, promptText);
    item.append(thumb, body);
    fragment.append(item);
  }
  examplesList.replaceChildren(fragment);
}

examplesOpen.addEventListener("click", () => {
  examplesModal.showModal();
});

examplesClose.addEventListener("click", () => {
  examplesModal.close();
});

examplesModal.addEventListener("click", event => {
  if (event.target === examplesModal) examplesModal.close();
});

renderExamples();

// Size each tile to whole grid rows once its image or column width changes.
const historyLayout = new ResizeObserver(entries => {
  const rowHeight = parseFloat(getComputedStyle(historyList).gridAutoRows);
  if (!rowHeight) return;
  for (const { target } of entries) {
    const rows = Math.ceil(target.getBoundingClientRect().height / rowHeight);
    if (rows > 0) target.style.gridRowEnd = `span ${rows}`;
  }
});

// Each model uses the sampler from its own distilled ComfyUI template.
function workflow(text, [width, height], model, filename, seed) {
  const files = models[model];
  const graph = {
    "1": { class_type: "UNETLoader", inputs: { unet_name: files.diffusion_models, weight_dtype: "default" } },
    "2": {
      class_type: "CLIPLoader",
      inputs: {
        clip_name: files.text_encoders, type: model,
        device: files.text_encoders.endsWith("_bf16.safetensors") ? "cpu" : "default",
      },
    },
    "3": { class_type: "VAELoader", inputs: { vae_name: files.vae } },
    "4": { class_type: "CLIPTextEncode", inputs: { clip: ["2", 0], text } },
    "6": { class_type: "EmptyFlux2LatentImage", inputs: { width, height, batch_size: 1 } },
    "8": { class_type: "VAEDecode", inputs: { samples: [samplerNode, 0], vae: ["3", 0] } },
    "9": { class_type: "SaveImage", inputs: { images: ["8", 0], filename_prefix: filename } },
  };
  if (model === "flux3") {
    graph["5"] = { class_type: "CLIPTextEncode", inputs: { clip: ["2", 0], text: "" } };
    graph[samplerNode] = {
      class_type: "KSampler",
      inputs: {
        model: ["1", 0], positive: ["4", 0], negative: ["5", 0], latent_image: ["6", 0],
        seed, steps: 16, cfg: 1, sampler_name: "euler", scheduler: "simple", denoise: 1,
      },
    };
  } else {
    graph["5"] = { class_type: "ConditioningZeroOut", inputs: { conditioning: ["4", 0] } };
    graph["10"] = { class_type: "RandomNoise", inputs: { noise_seed: seed } };
    graph["11"] = { class_type: "KSamplerSelect", inputs: { sampler_name: "euler" } };
    graph["12"] = { class_type: "Flux2Scheduler", inputs: { steps: 4, width, height } };
    graph["13"] = {
      class_type: "CFGGuider", inputs: { model: ["1", 0], positive: ["4", 0], negative: ["5", 0], cfg: 1 },
    };
    graph[samplerNode] = {
      class_type: "SamplerCustomAdvanced",
      inputs: {
        noise: ["10", 0], sampler: ["11", 0], sigmas: ["12", 0], guider: ["13", 0], latent_image: ["6", 0],
      },
    };
  }
  return graph;
}

async function request(path, options) {
  const response = await fetch(path, { ...options, cache: "no-store", signal: AbortSignal.timeout(15000) });
  if (!response.ok) {
    throw new Error(`The studio responded with error ${response.status}.`);
  }
  return response.json();
}

async function showInstalledModels() {
  try {
    models = await request("/api/userdata/avatar-models.json");
    for (const [model, label] of Object.entries(labels)) {
      if (models[model]) modelChoice.add(new Option(label, model));
    }
    if (modelChoice.options.length === 0) {
      statusMessage.textContent = "Run setup to install an image model, then reload this page.";
      return;
    }
    modelChoice.disabled = false;
    generate.disabled = false;
  } catch {
    statusMessage.textContent = "Could not check for installed models. Reopen Avatar Studio.";
  }
}

function imageUrl(filename) {
  return "/api/view?" + new URLSearchParams({ filename, type: "output" });
}

function showPreviewSeed(seed) {
  if (isValidSeed(seed)) {
    previewSeed.textContent = `Seed: ${seed}`;
    previewSeed.hidden = false;
  } else {
    previewSeed.textContent = "";
    previewSeed.hidden = true;
  }
}

function setHistoryStatus(message, isError = false) {
  historyStatus.textContent = message;
  historyStatus.classList.toggle("is-error", Boolean(message && isError));
}

function showImage(filename, seed) {
  const url = imageUrl(filename);
  selectedImage = filename;
  image.src = url;
  save.href = url;
  save.download = filename;
  image.hidden = false;
  save.hidden = false;
  placeholder.hidden = true;
  showPreviewSeed(seed);
  for (const thumbnail of historyList.querySelectorAll(".history-thumbnail")) {
    thumbnail.setAttribute("aria-current", String(thumbnail.dataset.filename === filename));
  }
}

function historyRecordUrl(prefix) {
  return "/api/userdata/" + encodeURIComponent("avatar-history-" + prefix + ".json");
}

async function loadPreviewSeed(filename) {
  try {
    const prefix = filename.replace(/_\d+_\.png$/, "");
    const record = await request(historyRecordUrl(prefix));
    if (selectedImage === filename) showPreviewSeed(record.seed);
  } catch {
    // Older images without saved history simply omit the seed readout.
  }
}

async function restoreImage(filename) {
  if (isGenerating) {
    setHistoryStatus("Generation is still in progress. Please wait until it finishes before opening a saved image.", true);
    return;
  }
  showImage(filename);
  setHistoryStatus("");
  try {
    const prefix = filename.replace(/_\d+_\.png$/, "");
    const record = await request(historyRecordUrl(prefix));
    if (selectedImage !== filename || isGenerating) return;
    description.value = record.text;
    if (isValidSeed(record.seed)) {
      seedInput.value = String(record.seed);
      showPreviewSeed(record.seed);
    } else {
      seedInput.value = "";
      showPreviewSeed(undefined);
    }
    if (models[record.model]) modelChoice.value = record.model;
    if (Object.hasOwn(fluxSizes, record.shape)) shape.value = record.shape;
  } catch {
    if (selectedImage === filename) setHistoryStatus("This image has no saved prompt.");
  }
}

async function showHistory() {
  try {
    const output = await request("/internal/files/output");
    const files = output.filter(file => /^Avatar_[\w-]+\.png \[output\]$/.test(file))
      .map(file => file.slice(0, -" [output]".length));
    historyLayout.disconnect();
    historyList.replaceChildren();
    for (const filename of files) {
      const item = document.createElement("li");
      const button = document.createElement("button");
      button.type = "button";
      button.className = "history-thumbnail";
      button.dataset.filename = filename;
      button.setAttribute("aria-label", `Open ${filename}`);
      button.setAttribute("aria-current", String(filename === selectedImage));
      button.addEventListener("click", () => restoreImage(filename));
      const thumbnail = document.createElement("img");
      thumbnail.alt = "";
      thumbnail.loading = "lazy";
      thumbnail.src = imageUrl(filename);
      button.append(thumbnail);
      item.append(button);
      historyList.append(item);
      historyLayout.observe(item);
    }
    setHistoryStatus(files.length ? "" : "Saved avatars will appear here.");
    if (!selectedImage && files.length) {
      showImage(files[0]);
      loadPreviewSeed(files[0]);
    }
  } catch {
    setHistoryStatus("Could not load history. Your images are in the Images folder.");
  }
}

function showLogs(entries) {
  const last = entries.at(-1);
  const snapshot = JSON.stringify([entries.length, last]);
  logsStatus.textContent = entries.length ? "" : "No logs yet.";
  if (snapshot === lastLogSnapshot) return;

  const selection = window.getSelection();
  if (selection && !selection.isCollapsed && logsConsole.contains(selection.anchorNode)) return;
  const nearBottom = logsConsole.scrollHeight - logsConsole.scrollTop - logsConsole.clientHeight < 24;
  const rows = document.createDocumentFragment();
  for (const entry of entries) {
    const message = entry.m.replace(/\x1b\[[0-?]*[ -/]*[@-~]/g, "").trimEnd();
    if (!message) continue;

    const row = document.createElement("div");
    row.className = "log-line";
    const time = document.createElement("dt");
    time.textContent = entry.t.slice(11, 23);
    const detail = document.createElement("dd");
    const text = document.createElement("pre");
    text.textContent = message;
    detail.append(text);
    row.append(time, detail);
    rows.append(row);
  }
  logsList.replaceChildren(rows);
  lastLogSnapshot = snapshot;
  if (nearBottom) logsConsole.scrollTop = logsConsole.scrollHeight;
}

async function refreshLogs() {
  if (!logsPanel.open || logsLoading) return;
  logsLoading = true;
  try {
    const { entries } = await request("/internal/logs/raw");
    if (logsPanel.open) showLogs(entries);
  } catch {
    if (logsPanel.open) logsStatus.textContent = "Could not read the logs. Check runtime/studio.log.";
  } finally {
    logsLoading = false;
    if (logsPanel.open) logTimer = setTimeout(refreshLogs, 1500);
  }
}

logsPanel.addEventListener("toggle", () => {
  clearTimeout(logTimer);
  if (logsPanel.open) refreshLogs();
});

async function waitForImage(promptId) {
  while (true) {
    await new Promise(resolve => setTimeout(resolve, 1500));
    const history = await request(`/api/history/${encodeURIComponent(promptId)}`);
    const job = history[promptId];
    if (!job) continue;

    const result = job.outputs?.["9"]?.images?.[0];
    if (result) return result;
    throw new Error("Generation ended before an image was saved. Ask your setup contact to check the studio log.");
  }
}

function updateProgress(event, promptId) {
  if (progress.hidden || typeof event.data !== "string") return;
  const { type, data } = JSON.parse(event.data);
  if (data?.prompt_id !== promptId) return;

  if (type === "execution_start") {
    statusMessage.textContent = "Preparing the model and prompt…";
  } else if (type === "progress" && data.node === samplerNode && data.max > 0) {
    progress.max = data.max;
    progress.value = data.value;
    statusMessage.textContent = `Sampling step ${data.value} of ${data.max}`;
  } else if (type === "executing" && data.node === "8") {
    statusMessage.textContent = "Finishing the image…";
  } else if (type === "executing" && data.node === "9") {
    statusMessage.textContent = "Saving PNG…";
  }
}

function connectProgress(promptId) {
  const url = new URL("/ws", location.href);
  url.protocol = url.protocol === "https:" ? "wss:" : "ws:";
  url.searchParams.set("clientId", promptId);
  const socket = new WebSocket(url);
  socket.addEventListener("message", event => updateProgress(event, promptId));
  socket.addEventListener("close", () => {
    if (progress.hidden) return;
    progress.removeAttribute("value");
    statusMessage.textContent = "Generating image…";
  });
  return socket;
}

function waitForProgressConnection(socket) {
  // Rendering can still finish through the history endpoint if WebSockets are unavailable.
  return new Promise(resolve => {
    const timer = setTimeout(resolve, 1000);
    function finish() {
      clearTimeout(timer);
      resolve();
    }
    socket.addEventListener("open", finish, { once: true });
    socket.addEventListener("error", finish, { once: true });
    socket.addEventListener("close", finish, { once: true });
  });
}

form.addEventListener("submit", async event => {
  event.preventDefault();
  if (generate.disabled) return;
  const text = description.value.trim();
  if (!text) {
    statusMessage.textContent = "Enter an avatar description.";
    description.focus();
    return;
  }
  const parsedSeed = parseSeedInput(seedInput.value);
  if (!parsedSeed.valid) {
    statusMessage.textContent = "Enter a whole number for the seed, or leave it blank for a random seed.";
    seedInput.focus();
    return;
  }
  const seed = parsedSeed.value;
  isGenerating = true;
  generate.disabled = true;
  progress.removeAttribute("value");
  progress.hidden = false;
  statusMessage.textContent = "Submitting portrait…";
  let socket;
  try {
    const record = { text, shape: shape.value, model: modelChoice.value, seed };
    const promptId = crypto.randomUUID();
    const filename = "Avatar_" + promptId;
    const prompt = workflow(text, fluxSizes[record.shape], record.model, filename, seed);
    let promptSaved = false;
    try {
      await request(historyRecordUrl(filename), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(record),
      });
      promptSaved = true;
    } catch {
      // The image can still be generated if prompt history cannot be written.
    }
    socket = connectProgress(promptId);
    await waitForProgressConnection(socket);
    statusMessage.textContent = socket.readyState === WebSocket.OPEN ? "Waiting to render…" : "Generating image…";
    await request("/api/prompt", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ prompt, prompt_id: promptId, client_id: promptId }),
    });
    const result = await waitForImage(promptId);
    progress.hidden = true;
    showImage(result.filename, seed);
    statusMessage.textContent = promptSaved
      ? `Image saved in the Images folder (seed ${seed}).`
      : `Image saved with seed ${seed}. Its prompt could not be saved to history.`;
    await showHistory();
  } catch (error) {
    statusMessage.textContent = error instanceof TypeError || error.name === "TimeoutError"
      ? "The studio stopped responding. Check the Images folder, then reopen Image Studio if needed."
      : error.message;
  } finally {
    isGenerating = false;
    progress.hidden = true;
    socket?.close();
    generate.disabled = false;
    if (historyStatus.classList.contains("is-error")) setHistoryStatus("");
  }
});

showInstalledModels();
showHistory();
