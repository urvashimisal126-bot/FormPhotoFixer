/**
 * Form Photo Fixer — Version 1.3
 * Handles local image upload (click + drag-and-drop), validation,
 * interactive move/resize cropping with face-position guide,
 * demo & custom form presets, proportional HTML5 Canvas resizing,
 * and automatic/manual JPEG compression with strict KB limit checks.
 */

(() => {
  "use strict";

  // Allowed MIME types for uploaded images
  const ALLOWED_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);

  // Minimum crop box size in displayed screen pixels
  const MIN_CROP_DISPLAY_PX = 36;

  // Minimum JPEG quality allowed during auto-compression to preserve acceptable visual quality
  const MIN_JPEG_QUALITY = 0.1;

  // Demo presets (clearly marked as unverified sample specs until official specs are provided)
  const DEMO_PRESETS = {
    "demo-passport": {
      id: "demo-passport",
      label: "Demo: Standard Portrait (Unverified)",
      isDemo: true,
      photo: { width: 350, height: 450, maxKb: 50 },
      signature: { width: 300, height: 100, maxKb: 30 },
    },
    "demo-exam": {
      id: "demo-exam",
      label: "Demo: Exam Application (Unverified)",
      isDemo: true,
      photo: { width: 200, height: 230, maxKb: 40 },
      signature: { width: 140, height: 60, maxKb: 20 },
    },
    "demo-id": {
      id: "demo-id",
      label: "Demo: Square ID Card (Unverified)",
      isDemo: true,
      photo: { width: 300, height: 300, maxKb: 60 },
      signature: { width: 240, height: 80, maxKb: 25 },
    },
  };

  // In-memory state for each upload slot (everything stays local in the browser)
  const slotState = {
    photo: null,
    signature: null,
  };

  // Global status bar & toast elements
  const clearAllBtn = document.getElementById("clear-all-btn");
  const downloadToast = document.getElementById("download-toast");
  const downloadToastText = document.getElementById("download-toast-text");
  let toastTimer = null;
  const statusElements = {
    photo: {
      pill: document.getElementById("photo-status-pill"),
      text: document.getElementById("photo-status-text"),
    },
    signature: {
      pill: document.getElementById("signature-status-pill"),
      text: document.getElementById("signature-status-text"),
    },
  };

  // Preset UI elements
  const presetSelect = document.getElementById("preset-select");
  const presetTypeBadge = document.getElementById("preset-type-badge");
  const specPhotoSummary = document.getElementById("spec-photo-summary");
  const specSignatureSummary = document.getElementById("spec-signature-summary");
  const customPresetForm = document.getElementById("custom-preset-form");
  const presetNote = document.getElementById("preset-note");

  const customInputs = {
    photoWidth: document.getElementById("custom-photo-width"),
    photoHeight: document.getElementById("custom-photo-height"),
    photoMaxKb: document.getElementById("custom-photo-max-kb"),
    sigWidth: document.getElementById("custom-sig-width"),
    sigHeight: document.getElementById("custom-sig-height"),
    sigMaxKb: document.getElementById("custom-sig-max-kb"),
  };

  /**
   * Formats byte count into a human-readable string (B, KB, or MB).
   * @param {number} bytes
   * @returns {string}
   */
  function formatFileSize(bytes) {
    if (bytes < 1024) {
      return `${bytes} B`;
    }
    const kb = bytes / 1024;
    if (kb < 1024) {
      return `${kb.toFixed(1)} KB`;
    }
    const mb = kb / 1024;
    return `${mb.toFixed(2)} MB`;
  }

  /**
   * Formats byte count strictly in KB for compression comparisons.
   * @param {number} bytes
   * @returns {string}
   */
  function formatKb(bytes) {
    return `${(bytes / 1024).toFixed(1)} KB`;
  }

  /**
   * Clamps a number between min and max.
   */
  /**
   * Builds a clean, meaningful JPEG filename using preset, slot, and dimensions.
   */
  function buildDownloadFilename(slotName, preset, width, height) {
    const cleanLabel = preset.label
      .replace(/^Demo:\s*/i, "")
      .replace(/\(Unverified\)/gi, "")
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "");

    const slug = cleanLabel || "form";
    return `${slug}-${slotName}-${width}x${height}.jpg`;
  }

  /**
   * Shows a temporary success notification after downloading a processed file.
   */
  function showDownloadToast(message) {
    if (toastTimer) {
      clearTimeout(toastTimer);
    }
    downloadToastText.textContent = message;
    downloadToast.hidden = false;
    toastTimer = setTimeout(() => {
      downloadToast.hidden = true;
    }, 4500);
  }

  function clamp(value, min, max) {
    return Math.min(Math.max(value, min), max);
  }

  /**
   * Reads a positive integer from a number input with fallback and bounds.
   */
  function readBoundedInt(inputEl, fallback, min, max) {
    const parsed = parseInt(inputEl.value, 10);
    if (Number.isNaN(parsed)) {
      return fallback;
    }
    return clamp(parsed, min, max);
  }

  /**
   * Returns the currently selected preset specification (demo or custom).
   */
  function getActivePreset() {
    const selectedId = presetSelect.value;
    if (selectedId !== "custom" && DEMO_PRESETS[selectedId]) {
      return DEMO_PRESETS[selectedId];
    }

    return {
      id: "custom",
      label: "Custom Preset",
      isDemo: false,
      photo: {
        width: readBoundedInt(customInputs.photoWidth, 350, 50, 4000),
        height: readBoundedInt(customInputs.photoHeight, 450, 50, 4000),
        maxKb: readBoundedInt(customInputs.photoMaxKb, 50, 5, 5000),
      },
      signature: {
        width: readBoundedInt(customInputs.sigWidth, 300, 50, 4000),
        height: readBoundedInt(customInputs.sigHeight, 100, 30, 4000),
        maxKb: readBoundedInt(customInputs.sigMaxKb, 30, 5, 5000),
      },
    };
  }

  /**
   * Computes output dimensions that fit inside (targetW, targetH)
   * while preserving the exact source aspect ratio (srcW / srcH).
   */
  function computeProportionalSize(srcW, srcH, targetW, targetH) {
    const scale = Math.min(targetW / srcW, targetH / srcH);
    return {
      width: Math.max(1, Math.round(srcW * scale)),
      height: Math.max(1, Math.round(srcH * scale)),
    };
  }

  /**
   * Wraps canvas.toBlob for JPEG output in a Promise.
   * @param {HTMLCanvasElement} canvas
   * @param {number} quality - 0.1 to 1.0
   * @returns {Promise<Blob | null>}
   */
  function canvasToJpegBlob(canvas, quality) {
    return new Promise((resolve) => {
      canvas.toBlob((blob) => resolve(blob), "image/jpeg", quality);
    });
  }

  /**
   * Compresses a Canvas to JPEG, optionally auto-reducing quality via binary search
   * to stay just below maxKb with a safety margin while preserving visual quality.
   * Never reports withinLimit = true if blob.size > maxKb * 1024.
   */
  async function compressCanvasToTarget(canvas, maxKb, maxQuality, autoFit) {
    const maxBytes = maxKb * 1024;
    // Aim slightly below the limit (4% safety margin, minimum 512 bytes)
    const marginBytes = Math.max(512, Math.round(maxBytes * 0.04));
    const safeTargetBytes = Math.max(512, maxBytes - marginBytes);

    const initialBlob = await canvasToJpegBlob(canvas, maxQuality);
    if (!initialBlob) {
      return null;
    }

    if (!autoFit || initialBlob.size <= safeTargetBytes) {
      return {
        blob: initialBlob,
        quality: maxQuality,
        withinLimit: initialBlob.size <= maxBytes,
        withinMargin: initialBlob.size <= safeTargetBytes,
      };
    }

    // Binary search between MIN_JPEG_QUALITY and maxQuality for highest quality under safeTargetBytes
    let low = MIN_JPEG_QUALITY;
    let high = maxQuality;
    let bestBlob = null;
    let bestQuality = MIN_JPEG_QUALITY;

    for (let i = 0; i < 8; i += 1) {
      const mid = Math.round(((low + high) / 2) * 100) / 100;
      const candidate = await canvasToJpegBlob(canvas, mid);
      if (!candidate) {
        break;
      }

      if (candidate.size <= safeTargetBytes) {
        bestBlob = candidate;
        bestQuality = mid;
        low = mid + 0.01;
      } else {
        high = mid - 0.01;
      }

      if (low > high) {
        break;
      }
    }

    if (bestBlob) {
      return {
        blob: bestBlob,
        quality: bestQuality,
        withinLimit: bestBlob.size <= maxBytes,
        withinMargin: true,
      };
    }

    // Fallback check at minimum acceptable quality
    const minBlob = await canvasToJpegBlob(canvas, MIN_JPEG_QUALITY);
    if (!minBlob) {
      return null;
    }

    return {
      blob: minBlob,
      quality: MIN_JPEG_QUALITY,
      withinLimit: minBlob.size <= maxBytes,
      withinMargin: minBlob.size <= safeTargetBytes,
    };
  }

  /**
   * Updates the preset summary chips, badge, and custom form visibility.
   */
  function updatePresetDisplay() {
    const preset = getActivePreset();

    specPhotoSummary.textContent = `${preset.photo.width} × ${preset.photo.height} px • Max ${preset.photo.maxKb} KB`;
    specSignatureSummary.textContent = `${preset.signature.width} × ${preset.signature.height} px • Max ${preset.signature.maxKb} KB`;

    if (preset.isDemo) {
      presetTypeBadge.textContent = "Demo Preset (Unverified)";
      presetTypeBadge.className = "preset-badge preset-badge-demo";
      customPresetForm.hidden = true;
      presetNote.innerHTML =
        'Note: Demo presets use sample dimensions and limits only. Verify against your official application form instructions or switch to <strong>Custom Preset</strong>.';
    } else {
      presetTypeBadge.textContent = "Custom Preset";
      presetTypeBadge.className = "preset-badge preset-badge-custom";
      customPresetForm.hidden = false;
      presetNote.textContent =
        "Custom preset active: resized previews preserve your image's original aspect ratio while fitting within your target bounds.";
    }
  }

  /**
   * Updates the top status bar pills and Clear All button state.
   */
  function updateStatusBar() {
    for (const slotName of ["photo", "signature"]) {
      const data = slotState[slotName];
      const { pill, text } = statusElements[slotName];

      if (data) {
        pill.classList.add("is-ready");
        const activeLabel = data.croppedWidth
          ? `${data.croppedWidth} × ${data.croppedHeight} px`
          : `${data.width} × ${data.height} px`;
        text.textContent = `${activeLabel} • ${formatFileSize(data.croppedSize ?? data.size)}`;
      } else {
        pill.classList.remove("is-ready");
        text.textContent = "Not uploaded";
      }
    }

    const hasAnyImage = Boolean(slotState.photo || slotState.signature);
    clearAllBtn.disabled = !hasAnyImage;
  }

  /**
   * Initializes one upload + crop + preset-resize + compression slot.
   * @param {"photo" | "signature"} slotName
   */
  function setupUploadSlot(slotName) {
    const input = document.getElementById(`${slotName}-input`);
    const dropzone = document.getElementById(`${slotName}-dropzone`);
    const errorBanner = document.getElementById(`${slotName}-error`);
    const errorText = document.getElementById(`${slotName}-error-text`);
    const previewPanel = document.getElementById(`${slotName}-preview-panel`);
    const previewImg = document.getElementById(`${slotName}-preview-img`);
    const fileNameEl = document.getElementById(`${slotName}-file-name`);
    const dimensionsEl = document.getElementById(`${slotName}-dimensions`);
    const fileSizeEl = document.getElementById(`${slotName}-file-size`);
    const replaceBtn = document.getElementById(`${slotName}-replace-btn`);
    const clearBtn = document.getElementById(`${slotName}-clear-btn`);

    // Cropper DOM elements
    const cropStage = document.getElementById(`${slotName}-crop-stage`);
    const stageWrapper = cropStage.parentElement;
    const cropBox = document.getElementById(`${slotName}-crop-box`);
    const cropReadout = document.getElementById(`${slotName}-crop-readout`);
    const lockRatioCheckbox = document.getElementById(`${slotName}-lock-ratio`);
    const faceGuideToggle = document.getElementById(`${slotName}-face-guide-toggle`);
    const faceGuide = document.getElementById(`${slotName}-face-guide`);
    const resetCropBtn = document.getElementById(`${slotName}-reset-crop-btn`);
    const applyCropBtn = document.getElementById(`${slotName}-apply-crop-btn`);

    // Compression controls DOM elements
    const autoCompressCheckbox = document.getElementById(`${slotName}-auto-compress`);
    const qualitySlider = document.getElementById(`${slotName}-quality-slider`);
    const qualityLabel = document.getElementById(`${slotName}-quality-label`);

    // Processed result preview DOM elements
    const croppedResult = document.getElementById(`${slotName}-cropped-result`);
    const croppedImg = document.getElementById(`${slotName}-cropped-img`);
    const croppedMeta = document.getElementById(`${slotName}-cropped-meta`);
    const origKbEl = document.getElementById(`${slotName}-orig-kb`);
    const compKbEl = document.getElementById(`${slotName}-comp-kb`);
    const validationNote = document.getElementById(`${slotName}-validation-note`);
    const downloadBtn = document.getElementById(`${slotName}-download-btn`);

    // Displayed stage dimensions in CSS pixels
    let stageWidth = 0;
    let stageHeight = 0;

    // Crop selection stored in normalized image coordinates [0..1]
    let cropNorm = { x: 0.1, y: 0.1, w: 0.8, h: 0.8 };

    // Active pointer drag/resize session
    let dragSession = null;

    // Token to discard stale async compression runs
    let processToken = 0;

    function showError(message) {
      errorText.textContent = message;
      errorBanner.hidden = false;
    }

    function hideError() {
      errorBanner.hidden = true;
      errorText.textContent = "";
    }

    /**
     * Computes the exact pixel rectangle on the original image
     * corresponding to the current normalized crop box.
     */
    function getOriginalCropPixels() {
      const state = slotState[slotName];
      if (!state) {
        return { sx: 0, sy: 0, sw: 0, sh: 0 };
      }

      const sx = clamp(Math.round(cropNorm.x * state.width), 0, state.width - 1);
      const sy = clamp(Math.round(cropNorm.y * state.height), 0, state.height - 1);
      const sw = clamp(Math.round(cropNorm.w * state.width), 1, state.width - sx);
      const sh = clamp(Math.round(cropNorm.h * state.height), 1, state.height - sy);

      return { sx, sy, sw, sh };
    }

    /**
     * Sizes the crop stage to fit inside its wrapper while preserving
     * the exact natural aspect ratio of the uploaded image.
     */
    function layoutCropStage() {
      const state = slotState[slotName];
      if (!state) {
        return;
      }

      const wrapperStyle = getComputedStyle(stageWrapper);
      const padX =
        parseFloat(wrapperStyle.paddingLeft) + parseFloat(wrapperStyle.paddingRight);

      const maxW = Math.max(160, stageWrapper.clientWidth - padX);
      const maxH = slotName === "signature" ? 230 : 330;

      const imgRatio = state.width / state.height;
      let width = maxW;
      let height = width / imgRatio;

      if (height > maxH) {
        height = maxH;
        width = height * imgRatio;
      }

      stageWidth = Math.round(width);
      stageHeight = Math.round(height);

      cropStage.style.width = `${stageWidth}px`;
      cropStage.style.height = `${stageHeight}px`;

      renderCropBox();
    }

    /**
     * Applies the normalized crop coordinates to the DOM crop box
     * and updates the live pixel dimension readout.
     */
    function renderCropBox() {
      if (!stageWidth || !stageHeight) {
        return;
      }

      const left = cropNorm.x * stageWidth;
      const top = cropNorm.y * stageHeight;
      const width = cropNorm.w * stageWidth;
      const height = cropNorm.h * stageHeight;

      cropBox.style.left = `${left}px`;
      cropBox.style.top = `${top}px`;
      cropBox.style.width = `${width}px`;
      cropBox.style.height = `${height}px`;

      const { sw, sh } = getOriginalCropPixels();
      cropReadout.textContent = `Selection: ${sw} × ${sh} px`;
    }

    /**
     * Resets the crop selection to a sensible default centered box.
     */
    function resetCropSelection() {
      if (slotName === "photo") {
        cropNorm = { x: 0.1, y: 0.1, w: 0.8, h: 0.8 };
      } else {
        cropNorm = { x: 0.06, y: 0.12, w: 0.88, h: 0.76 };
      }
      renderCropBox();
    }

    /**
     * Crops, proportionally resizes, and compresses the image to JPEG
     * using the HTML5 Canvas API, strictly validating against maxKb.
     */
    async function renderProcessedPreview() {
      const state = slotState[slotName];
      if (!state) {
        return;
      }

      const currentToken = ++processToken;
      const preset = getActivePreset();
      const targetSpec = preset[slotName];
      const { sx, sy, sw, sh } = getOriginalCropPixels();

      const { width: outW, height: outH } = computeProportionalSize(
        sw,
        sh,
        targetSpec.width,
        targetSpec.height
      );

      const canvas = document.createElement("canvas");
      canvas.width = outW;
      canvas.height = outH;

      const ctx = canvas.getContext("2d");
      // Fill white background so transparent PNGs convert cleanly to JPEG
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, outW, outH);
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(state.image, sx, sy, sw, sh, 0, 0, outW, outH);

      const maxQuality = clamp(parseInt(qualitySlider.value, 10) / 100, MIN_JPEG_QUALITY, 1);
      const autoFit = autoCompressCheckbox.checked;

      applyCropBtn.disabled = true;
      applyCropBtn.textContent = "Processing...";

      // Discard result if a newer compression run started while we were waiting
      let result = null;
      try {
        result = await compressCanvasToTarget(
          canvas,
          targetSpec.maxKb,
          maxQuality,
          autoFit
        );
      } finally {
        if (currentToken === processToken) {
          applyCropBtn.disabled = false;
          applyCropBtn.textContent = "Apply Crop & Compress";
        }
      }

      if (currentToken !== processToken || !slotState[slotName]) {
        return;
      }

      if (!result) {
        showError("Could not compress this image in the browser.");
        return;
      }

      const { blob, quality, withinLimit } = result;

      if (state.croppedUrl) {
        URL.revokeObjectURL(state.croppedUrl);
      }

      const croppedUrl = URL.createObjectURL(blob);
      state.croppedUrl = croppedUrl;
      state.croppedBlob = blob;
      state.croppedWidth = outW;
      state.croppedHeight = outH;
      state.croppedSize = blob.size;
      state.withinLimit = withinLimit;

      const usedQualityPct = Math.round(quality * 100);
      qualityLabel.textContent = autoFit
        ? `Quality: ${usedQualityPct}% (auto)`
        : `Quality: ${usedQualityPct}%`;

      croppedImg.src = croppedUrl;
      croppedMeta.textContent = `${outW} × ${outH} px (target ${targetSpec.width} × ${targetSpec.height})`;
      origKbEl.textContent = formatKb(state.size);
      compKbEl.textContent = formatKb(blob.size);

      validationNote.hidden = false;
      if (withinLimit) {
        validationNote.className = "validation-note is-ok";
        validationNote.textContent = `Ready: ${formatKb(blob.size)} is within the ${targetSpec.maxKb} KB limit (JPEG at ${usedQualityPct}% quality).`;
      } else {
        validationNote.className = "validation-note is-error";
        validationNote.textContent = autoFit
          ? `Compression failed: ${formatKb(blob.size)} still exceeds the ${targetSpec.maxKb} KB limit even at ${usedQualityPct}% quality. Try cropping tighter or reducing dimensions.`
          : `Exceeds limit: ${formatKb(blob.size)} is above ${targetSpec.maxKb} KB. Lower JPEG quality or enable auto-reduce.`;
      }

      croppedResult.hidden = false;
      downloadBtn.disabled = !withinLimit;
      updateStatusBar();
    }

    /**
     * Releases any existing object URLs and resets the UI for this slot.
     */
    /**
     * Triggers a local browser download of the processed JPEG only if
     * all dimension and file-size validations pass.
     */
    function downloadProcessedImage() {
      const state = slotState[slotName];
      const preset = getActivePreset();
      const targetSpec = preset[slotName];

      if (!state || !state.croppedBlob) {
        showError("Please upload and process an image before downloading.");
        return;
      }

      if (!state.withinLimit || state.croppedSize > targetSpec.maxKb * 1024) {
        showError(
          `Cannot download: file size (${formatKb(state.croppedSize)}) exceeds the ${targetSpec.maxKb} KB preset limit.`
        );
        return;
      }

      const filename = buildDownloadFilename(
        slotName,
        preset,
        state.croppedWidth,
        state.croppedHeight
      );

      const url = URL.createObjectURL(state.croppedBlob);
      const link = document.createElement("a");
      link.href = url;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setTimeout(() => URL.revokeObjectURL(url), 1000);

      showDownloadToast(
        `Downloaded ${filename} (${state.croppedWidth} × ${state.croppedHeight} px, ${formatKb(state.croppedSize)}).`
      );
    }

    function clearSlot() {
      processToken += 1;
      const state = slotState[slotName];
      if (state?.objectUrl) {
        URL.revokeObjectURL(state.objectUrl);
      }
      if (state?.croppedUrl) {
        URL.revokeObjectURL(state.croppedUrl);
      }

      slotState[slotName] = null;
      input.value = "";
      previewImg.removeAttribute("src");
      croppedImg.removeAttribute("src");
      fileNameEl.textContent = "—";
      fileNameEl.title = "";
      dimensionsEl.textContent = "—";
      fileSizeEl.textContent = "—";
      cropReadout.textContent = "Selection: —";
      origKbEl.textContent = "—";
      compKbEl.textContent = "—";
      qualityLabel.textContent = `Quality: ${qualitySlider.value}%`;
      validationNote.hidden = true;
      downloadBtn.disabled = true;

      croppedResult.hidden = true;
      previewPanel.hidden = true;
      dropzone.hidden = false;
      hideError();
      updateStatusBar();
    }

    /**
     * Validates a selected/dropped File, loads it into an Image,
     * and initializes the interactive cropper, preset resize, and JPEG compression.
     * @param {File} file
     */
    function handleFile(file) {
      hideError();

      if (!file) {
        return;
      }

      if (!ALLOWED_TYPES.has(file.type)) {
        showError(
          `Unsupported file format (${file.type || "unknown"}). Please upload a JPG, PNG, or WebP image.`
        );
        return;
      }

      const objectUrl = URL.createObjectURL(file);
      const probeImage = new Image();

      probeImage.onload = () => {
        if (slotState[slotName]?.objectUrl) {
          URL.revokeObjectURL(slotState[slotName].objectUrl);
        }
        if (slotState[slotName]?.croppedUrl) {
          URL.revokeObjectURL(slotState[slotName].croppedUrl);
        }

        const width = probeImage.naturalWidth;
        const height = probeImage.naturalHeight;

        slotState[slotName] = {
          file,
          image: probeImage,
          objectUrl,
          width,
          height,
          size: file.size,
          name: file.name,
          croppedUrl: null,
          croppedBlob: null,
          croppedWidth: null,
          croppedHeight: null,
          croppedSize: null,
          withinLimit: false,
        };

        previewImg.src = objectUrl;
        fileNameEl.textContent = file.name;
        fileNameEl.title = file.name;
        dimensionsEl.textContent = `${width} × ${height} px`;
        fileSizeEl.textContent = formatFileSize(file.size);

        croppedResult.hidden = true;
        dropzone.hidden = true;
        previewPanel.hidden = false;

        resetCropSelection();
        layoutCropStage();
        renderProcessedPreview();
      };

      probeImage.onerror = () => {
        URL.revokeObjectURL(objectUrl);
        showError("Could not read this image file. It may be corrupted or not a valid image.");
      };

      probeImage.src = objectUrl;
    }

    // Pointer Events for moving and resizing the crop box
    cropBox.addEventListener("pointerdown", (event) => {
      if (!slotState[slotName] || !stageWidth || !stageHeight) {
        return;
      }

      event.preventDefault();
      cropBox.setPointerCapture(event.pointerId);

      const handleEl = event.target.closest("[data-handle]");
      const mode = handleEl ? handleEl.dataset.handle : "move";

      dragSession = {
        mode,
        pointerId: event.pointerId,
        startX: event.clientX,
        startY: event.clientY,
        startRect: {
          x: cropNorm.x * stageWidth,
          y: cropNorm.y * stageHeight,
          w: cropNorm.w * stageWidth,
          h: cropNorm.h * stageHeight,
        },
      };
    });

    cropBox.addEventListener("pointermove", (event) => {
      if (!dragSession || event.pointerId !== dragSession.pointerId) {
        return;
      }

      const dx = event.clientX - dragSession.startX;
      const dy = event.clientY - dragSession.startY;
      const { x, y, w, h } = dragSession.startRect;
      const minSize = Math.min(MIN_CROP_DISPLAY_PX, stageWidth * 0.5, stageHeight * 0.5);

      if (dragSession.mode === "move") {
        const nextX = clamp(x + dx, 0, stageWidth - w);
        const nextY = clamp(y + dy, 0, stageHeight - h);
        cropNorm = {
          x: nextX / stageWidth,
          y: nextY / stageHeight,
          w: w / stageWidth,
          h: h / stageHeight,
        };
        renderCropBox();
        return;
      }

      const lockRatio = lockRatioCheckbox.checked;
      const lockedRatio = w / h;

      let left = x;
      let top = y;
      let right = x + w;
      let bottom = y + h;

      if (dragSession.mode.includes("w")) {
        left = clamp(x + dx, 0, right - minSize);
      }
      if (dragSession.mode.includes("e")) {
        right = clamp(x + w + dx, left + minSize, stageWidth);
      }
      if (dragSession.mode.includes("n")) {
        top = clamp(y + dy, 0, bottom - minSize);
      }
      if (dragSession.mode.includes("s")) {
        bottom = clamp(y + h + dy, top + minSize, stageHeight);
      }

      let nextW = right - left;
      let nextH = bottom - top;

      if (lockRatio) {
        nextH = nextW / lockedRatio;

        if (dragSession.mode.includes("n")) {
          top = bottom - nextH;
          if (top < 0) {
            top = 0;
            nextH = bottom;
            nextW = nextH * lockedRatio;
            left = dragSession.mode.includes("w") ? right - nextW : left;
          }
        } else if (top + nextH > stageHeight) {
          nextH = stageHeight - top;
          nextW = nextH * lockedRatio;
          left = dragSession.mode.includes("w") ? right - nextW : left;
        }

        if (left < 0) {
          left = 0;
          nextW = right;
          nextH = nextW / lockedRatio;
          top = dragSession.mode.includes("n") ? bottom - nextH : top;
        }
        if (left + nextW > stageWidth) {
          nextW = stageWidth - left;
          nextH = nextW / lockedRatio;
          top = dragSession.mode.includes("n") ? bottom - nextH : top;
        }
      }

      if (nextW >= minSize && nextH >= minSize) {
        cropNorm = {
          x: left / stageWidth,
          y: top / stageHeight,
          w: nextW / stageWidth,
          h: nextH / stageHeight,
        };
        renderCropBox();
      }
    });

    function endDrag(event) {
      if (dragSession && event.pointerId === dragSession.pointerId) {
        dragSession = null;
      }
    }

    cropBox.addEventListener("pointerup", endDrag);
    cropBox.addEventListener("pointercancel", endDrag);

    // Optional Face-Position Guide toggle (Photograph card)
    // Keyboard arrow-key nudging for accessible crop positioning
    cropBox.addEventListener("keydown", (event) => {
      if (!slotState[slotName] || !stageWidth || !stageHeight) {
        return;
      }

      const stepPx = event.shiftKey ? 15 : 3;
      let dx = 0;
      let dy = 0;

      if (event.key === "ArrowLeft") dx = -stepPx;
      else if (event.key === "ArrowRight") dx = stepPx;
      else if (event.key === "ArrowUp") dy = -stepPx;
      else if (event.key === "ArrowDown") dy = stepPx;
      else return;

      event.preventDefault();
      const maxX = Math.max(0, 1 - cropNorm.w);
      const maxY = Math.max(0, 1 - cropNorm.h);
      cropNorm.x = clamp(cropNorm.x + dx / stageWidth, 0, maxX);
      cropNorm.y = clamp(cropNorm.y + dy / stageHeight, 0, maxY);
      renderCropBox();
    });

    if (faceGuideToggle && faceGuide) {
      faceGuideToggle.addEventListener("change", () => {
        faceGuide.hidden = !faceGuideToggle.checked;
      });
    }

    // Compression control listeners
    qualitySlider.addEventListener("input", () => {
      qualityLabel.textContent = `Quality: ${qualitySlider.value}%`;
      if (slotState[slotName]) {
        renderProcessedPreview();
      }
    });

    autoCompressCheckbox.addEventListener("change", () => {
      if (slotState[slotName]) {
        renderProcessedPreview();
      }
    });

    // Crop buttons
    resetCropBtn.addEventListener("click", () => {
      resetCropSelection();
      renderProcessedPreview();
    });

    applyCropBtn.addEventListener("click", renderProcessedPreview);
    downloadBtn.addEventListener("click", downloadProcessedImage);

    // Re-layout stage cleanly if the window resizes
    window.addEventListener("resize", layoutCropStage);

    // Click & Keyboard support on dropzone
    dropzone.addEventListener("click", () => {
      input.click();
    });

    dropzone.addEventListener("keydown", (event) => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        input.click();
      }
    });

    // File input change handler
    input.addEventListener("change", (event) => {
      const file = event.target.files?.[0];
      if (file) {
        handleFile(file);
      }
    });

    // Drag-and-drop events
    dropzone.addEventListener("dragenter", (event) => {
      event.preventDefault();
      dropzone.classList.add("is-dragover");
    });

    dropzone.addEventListener("dragover", (event) => {
      event.preventDefault();
      dropzone.classList.add("is-dragover");
    });

    dropzone.addEventListener("dragleave", (event) => {
      if (!dropzone.contains(event.relatedTarget)) {
        dropzone.classList.remove("is-dragover");
      }
    });

    dropzone.addEventListener("drop", (event) => {
      event.preventDefault();
      dropzone.classList.remove("is-dragover");

      const file = event.dataTransfer?.files?.[0];
      if (file) {
        handleFile(file);
      }
    });

    // Replace and Remove buttons
    replaceBtn.addEventListener("click", () => {
      input.click();
    });

    clearBtn.addEventListener("click", clearSlot);

    return {
      clearSlot,
      refreshForPreset: () => {
        if (slotState[slotName]) {
          renderProcessedPreview();
        }
      },
    };
  }

  // Initialize both slots
  const photoSlot = setupUploadSlot("photo");
  const signatureSlot = setupUploadSlot("signature");

  // Handle preset switching & custom preset input updates
  function handlePresetChange() {
    updatePresetDisplay();
    photoSlot.refreshForPreset();
    signatureSlot.refreshForPreset();
  }

  presetSelect.addEventListener("change", handlePresetChange);

  Object.values(customInputs).forEach((inputEl) => {
    inputEl.addEventListener("input", handlePresetChange);
  });

  // Clear All button resets both slots
  clearAllBtn.addEventListener("click", () => {
    photoSlot.clearSlot();
    signatureSlot.clearSlot();
  });

  // Initialize preset display & status bar on page load
  updatePresetDisplay();
  updateStatusBar();
})();
