// ============================================
// STATE MANAGEMENT
// ============================================
const state = {
    files: [],
    compressedResults: [],
    settings: {
        quality: 80,
        maxWidth: 1280,
        maintainAspectRatio: true,
        outputFormat: 'webp'
    },
    currentFileIndex: 0 // For processing one file at a time in the workspace
};

// ============================================
// DOM ELEMENTS
// ============================================
const elements = {
    // Upload & Sections
    dropzone: document.getElementById('dropzone'),
    fileInput: document.getElementById('fileInput'),
    uploadSection: document.getElementById('imageUploadSection'),
    workspaceSection: document.getElementById('workspaceSection'),

    // Original Panel
    resetBtn: document.getElementById('resetWorkspaceBtn'),
    originalPreview: document.getElementById('originalPreview'),
    originalFormat: document.getElementById('originalFormat'),
    originalSize: document.getElementById('originalSize'),
    originalDimensions: document.getElementById('originalDimensions'),

    // Settings Panel
    formatBtns: document.querySelectorAll('.format-btn'),
    wsQualitySlider: document.getElementById('wsQualitySlider'),
    wsQualityValue: document.getElementById('wsQualityValue'),
    wsMaxWidth: document.getElementById('wsMaxWidth'),
    wsMaintainAspectRatio: document.getElementById('wsMaintainAspectRatio'),
    wsCompressBtn: document.getElementById('wsCompressBtn'),

    // Result Panel
    resultStatePlaceholder: document.getElementById('resultStatePlaceholder'),
    resultStateActive: document.getElementById('resultStateActive'),
    compressedPreview: document.getElementById('compressedPreview'),
    savingsBadge: document.getElementById('savingsBadge'),
    compressedFormat: document.getElementById('compressedFormat'),
    compressedSize: document.getElementById('compressedSize'),
    compressedDimensions: document.getElementById('compressedDimensions'),
    wsDownloadBtn: document.getElementById('wsDownloadBtn'),

    // Legacy Elements (will be hidden or used for audio only)
    settingsPanel: document.getElementById('imageSettingsPanel'),
    resultsSection: document.getElementById('resultsSection'),
    resultsGrid: document.getElementById('resultsGrid')
};

// ============================================
// EVENT LISTENERS
// ============================================
function initEventListeners() {
    // Dropzone click
    elements.dropzone.addEventListener('click', () => {
        elements.fileInput.click();
    });

    // File input change
    elements.fileInput.addEventListener('change', handleFileSelect);

    // Drag and drop
    elements.dropzone.addEventListener('dragover', handleDragOver);
    elements.dropzone.addEventListener('dragleave', handleDragLeave);
    elements.dropzone.addEventListener('drop', handleDrop);

    // Workspace Settings
    elements.formatBtns.forEach(btn => {
        btn.addEventListener('click', (e) => {
            // Remove active from all
            elements.formatBtns.forEach(b => b.classList.remove('active'));
            // Add active to clicked
            e.target.classList.add('active');
            // Update state
            state.settings.outputFormat = e.target.dataset.format;
        });
    });

    elements.wsQualitySlider.addEventListener('input', (e) => {
        const value = e.target.value;
        elements.wsQualityValue.textContent = value;
        state.settings.quality = parseInt(value);
    });

    elements.wsMaxWidth.addEventListener('change', (e) => {
        state.settings.maxWidth = parseInt(e.target.value) || 0;
    });

    elements.wsMaintainAspectRatio.addEventListener('change', (e) => {
        state.settings.maintainAspectRatio = e.target.checked;
    });

    // Compress button
    elements.wsCompressBtn.addEventListener('click', compressWorkspaceImage);

    // Download button
    elements.wsDownloadBtn.addEventListener('click', () => downloadSingle(state.compressedResults.length - 1));

    // Reset button
    elements.resetBtn.addEventListener('click', resetWorkspace);

    // Compress button
    elements.compressBtn.addEventListener('click', compressAllImages);

    // Download all button
    elements.downloadAllBtn.addEventListener('click', downloadAll);
}

// ============================================
// FILE HANDLING
// ============================================
function handleFileSelect(e) {
    const files = Array.from(e.target.files);
    processFiles(files);
}

function handleDragOver(e) {
    e.preventDefault();
    elements.dropzone.classList.add('drag-over');
}

function handleDragLeave(e) {
    e.preventDefault();
    elements.dropzone.classList.remove('drag-over');
}

function handleDrop(e) {
    e.preventDefault();
    elements.dropzone.classList.remove('drag-over');

    const files = Array.from(e.dataTransfer.files).filter(file =>
        file.type.startsWith('image/')
    );

    if (files.length > 0) {
        processFiles(files);
    } else {
        alert('Mohon upload file gambar (JPG, PNG, WebP)');
    }
}

// ============================================
// WORKSPACE UI LOGIC
// ============================================

function processFiles(files) {
    if (files.length === 0) return;

    // Only process the first file for the workspace layout
    // (A multi-file gallery could be added later if needed)
    const file = files[0];
    state.files = [file];
    state.compressedResults = [];

    // Switch view
    elements.uploadSection.style.display = 'none';
    elements.workspaceSection.style.display = 'block';

    // Reset result panel to placeholder
    elements.resultStatePlaceholder.style.display = 'flex';
    elements.resultStateActive.style.display = 'none';
    elements.wsCompressBtn.textContent = 'Kompres Gambar';
    elements.wsCompressBtn.disabled = false;

    // Load original image to get preview and dimensions
    const reader = new FileReader();
    reader.onload = (e) => {
        const img = new Image();
        img.onload = () => {
            // Update Original Panel UI
            elements.originalPreview.src = img.src;
            elements.originalFormat.textContent = file.type.split('/')[1].toUpperCase();
            elements.originalDimensions.textContent = `${img.width} × ${img.height}`;
            elements.originalSize.textContent = formatFileSize(file.size);
        };
        img.src = e.target.result;
    };
    reader.readAsDataURL(file);
}

function resetWorkspace() {
    state.files = [];
    state.compressedResults = [];

    // Cleanup Object URLs to prevent memory leaks
    if (elements.originalPreview.src && elements.originalPreview.src.startsWith('blob:')) {
        URL.revokeObjectURL(elements.originalPreview.src);
    }
    if (elements.compressedPreview.src && elements.compressedPreview.src.startsWith('blob:')) {
        URL.revokeObjectURL(elements.compressedPreview.src);
    }

    elements.uploadSection.style.display = 'block';
    elements.workspaceSection.style.display = 'none';
}

// ============================================
// IMAGE COMPRESSION
// ============================================
async function compressWorkspaceImage() {
    if (state.files.length === 0) return;

    const file = state.files[0];
    const cardId = 'ws-result'; // For progress compatibility if needed

    // Update UI state
    elements.wsCompressBtn.disabled = true;
    elements.wsCompressBtn.textContent = 'Sedang Kompresi...';

    // Reset previous results
    state.compressedResults = [];

    try {
        const result = await compressImage(file, cardId);
        state.compressedResults.push(result);
        updateWorkspaceResult(result);
    } catch (error) {
        console.error(`Error compressing ${file.name}:`, error);
        alert(`Gagal kompresi: ${error.message}`);
    }

    // Re-enable compress button
    elements.wsCompressBtn.disabled = false;
    elements.wsCompressBtn.textContent = 'Kompres Gambar';
}

function updateWorkspaceResult(result) {
    // Hide placeholder, show result active
    elements.resultStatePlaceholder.style.display = 'none';
    elements.resultStateActive.style.display = 'flex';

    // Update Image Preview
    elements.compressedPreview.src = result.previewUrl;

    // Update Stats
    elements.compressedFormat.textContent = result.format;
    elements.compressedDimensions.textContent = result.dimensions.replace('x', ' × ');
    elements.compressedSize.textContent = formatFileSize(result.compressedSize);

    // Update Savings Badge
    elements.savingsBadge.textContent = `Hemat: ${result.savings}%`;

    // Style badge color based on savings
    if (result.savings > 50) {
        elements.savingsBadge.style.background = 'rgba(74, 222, 128, 0.15)';
        elements.savingsBadge.style.color = 'var(--success)';
        elements.savingsBadge.style.borderColor = 'var(--success)';
    } else if (result.savings > 0) {
        elements.savingsBadge.style.background = 'rgba(251, 191, 36, 0.15)';
        elements.savingsBadge.style.color = 'var(--warning)';
        elements.savingsBadge.style.borderColor = 'var(--warning)';
    } else {
        // Did not save space (sometimes happens with very small JPEGs -> WebP)
        elements.savingsBadge.style.background = 'rgba(248, 113, 113, 0.15)';
        elements.savingsBadge.style.color = 'var(--danger)';
        elements.savingsBadge.style.borderColor = 'var(--danger)';
        elements.savingsBadge.textContent = `Ukuran bertambah: ${Math.abs(result.savings)}%`;
    }
}

// Legacy function kept for backward compatibility with audio routines 
// or if multi-file is re-enabled in the future.
async function compressAllImages() {
    // Disable compress button
    elements.compressBtn.disabled = true;
    elements.compressBtn.textContent = 'Sedang Kompresi...';

    // Reset previous compression results to prevent duplicates
    state.compressedResults = [];

    // Process each file
    for (let i = 0; i < state.files.length; i++) {
        const file = state.files[i];
        const cardId = `result-${i}`;

        // Create result card placeholder
        createResultCardPlaceholder(cardId, file.name);

        try {
            const result = await compressImage(file, cardId);
            state.compressedResults.push(result);
            updateResultCard(cardId, result);
        } catch (error) {
            console.error(`Error compressing ${file.name}:`, error);
            updateResultCardError(cardId, error.message);
        }
    }

    // Re-enable compress button
    elements.compressBtn.disabled = false;
    elements.compressBtn.innerHTML = `
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <polyline points="20 6 9 17 4 12"></polyline>
        </svg>
        Selesai!
    `;
}

async function compressImage(file, cardId) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();

        reader.onload = (e) => {
            const img = new Image();

            img.onload = () => {
                try {
                    // Calculate dimensions
                    let width = img.width;
                    let height = img.height;

                    if (state.settings.maxWidth > 0 && width > state.settings.maxWidth) {
                        if (state.settings.maintainAspectRatio) {
                            height = Math.round((height * state.settings.maxWidth) / width);
                            width = state.settings.maxWidth;
                        } else {
                            width = state.settings.maxWidth;
                        }
                    }

                    // Create canvas
                    const canvas = document.createElement('canvas');
                    canvas.width = width;
                    canvas.height = height;

                    const ctx = canvas.getContext('2d');

                    // Fill white background for JPEG to prevent transparent PNGs turning black
                    if (state.settings.outputFormat === 'jpeg') {
                        ctx.fillStyle = '#FFFFFF';
                        ctx.fillRect(0, 0, width, height);
                    }

                    ctx.drawImage(img, 0, 0, width, height);

                    // Update progress
                    updateProgress(cardId, 50);

                    // Determine MIME type and file extension based on output format
                    const formatMap = {
                        'webp': { mime: 'image/webp', ext: '.webp' },
                        'jpeg': { mime: 'image/jpeg', ext: '.jpg' },
                        'png': { mime: 'image/png', ext: '.png' }
                    };

                    const format = formatMap[state.settings.outputFormat] || formatMap['webp'];

                    // Convert to selected format
                    canvas.toBlob(
                        (blob) => {
                            if (!blob) {
                                reject(new Error('Gagal mengkonversi gambar'));
                                return;
                            }

                            updateProgress(cardId, 100);

                            // Create result object
                            const result = {
                                originalFile: file,
                                compressedBlob: blob,
                                originalSize: file.size,
                                compressedSize: blob.size,
                                filename: file.name.replace(/\.[^.]+$/, format.ext),
                                previewUrl: URL.createObjectURL(blob),
                                dimensions: `${width}x${height}`,
                                savings: Math.round((1 - blob.size / file.size) * 100),
                                format: state.settings.outputFormat.toUpperCase()
                            };

                            resolve(result);
                        },
                        format.mime,
                        state.settings.quality / 100
                    );
                } catch (error) {
                    reject(error);
                }
            };

            img.onerror = () => {
                reject(new Error('Gagal memuat gambar'));
            };

            img.src = e.target.result;
        };

        reader.onerror = () => {
            reject(new Error('Gagal membaca file'));
        };

        reader.readAsDataURL(file);
    });
}

// ============================================
// UI UPDATES
// ============================================
function createResultCardPlaceholder(cardId, filename) {
    const card = document.createElement('div');
    card.className = 'result-card';
    card.id = cardId;
    card.innerHTML = `
        <div class="result-info">
            <div class="result-filename">${filename}</div>
            <div class="progress-bar">
                <div class="progress-fill" style="width: 0%"></div>
            </div>
            <p style="color: var(--text-muted); margin-top: 0.5rem; font-size: 0.875rem;">Sedang memproses...</p>
        </div>
    `;
    elements.resultsGrid.appendChild(card);
}

function updateProgress(cardId, percent) {
    const card = document.getElementById(cardId);
    if (!card) return;

    const progressFill = card.querySelector('.progress-fill');
    if (progressFill) {
        progressFill.style.width = `${percent}%`;
    }
}

function updateResultCard(cardId, result) {
    const card = document.getElementById(cardId);
    if (!card) return;

    card.innerHTML = `
        <img src="${result.previewUrl}" alt="${result.filename}" class="result-preview">
        <div class="result-info">
            <div class="result-filename">${result.filename}</div>
            <div class="result-stats">
                <div class="stat">
                    <span class="stat-label">Sebelum</span>
                    <span class="stat-value">${formatFileSize(result.originalSize)}</span>
                </div>
                <div class="stat">
                    <span class="stat-label">Sesudah</span>
                    <span class="stat-value">${formatFileSize(result.compressedSize)}</span>
                </div>
                <div class="stat">
                    <span class="stat-label">Dimensi</span>
                    <span class="stat-value">${result.dimensions}</span>
                </div>
            </div>
            <div class="result-savings">
                ${result.format} · Hemat ${result.savings}% 🎉
            </div>
        </div>
        <div class="result-actions">
            <button class="btn btn-success" onclick="downloadSingle(${state.compressedResults.length - 1})">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path>
                    <polyline points="7 10 12 15 17 10"></polyline>
                    <line x1="12" y1="15" x2="12" y2="3"></line>
                </svg>
                Download
            </button>
        </div>
    `;
}

function updateResultCardError(cardId, errorMessage) {
    const card = document.getElementById(cardId);
    if (!card) return;

    card.innerHTML = `
        <div class="result-info">
            <div class="result-filename" style="color: var(--danger);">❌ Error</div>
            <p style="color: var(--text-muted); font-size: 0.875rem;">${errorMessage}</p>
        </div>
    `;
}

// ============================================
// DOWNLOAD FUNCTIONS
// ============================================
function downloadSingle(index) {
    const result = state.compressedResults[index];
    if (!result) return;

    const link = document.createElement('a');
    link.href = result.previewUrl;
    link.download = result.filename;
    link.click();
}

async function downloadAll() {
    if (state.compressedResults.length === 0) return;

    if (state.compressedResults.length === 1) {
        downloadSingle(0);
        return;
    }

    // For multiple files, download individually with delay
    for (let i = 0; i < state.compressedResults.length; i++) {
        setTimeout(() => {
            downloadSingle(i);
        }, i * 200); // 200ms delay between downloads
    }
}

// ============================================
// UTILITY FUNCTIONS
// ============================================
function formatFileSize(bytes) {
    if (bytes === 0) return '0 Bytes';

    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));

    return Math.round((bytes / Math.pow(k, i)) * 100) / 100 + ' ' + sizes[i];
}

// ============================================
// MODE SWITCHING
// ============================================
let currentMode = 'image';

function switchMode(mode) {
    currentMode = mode;

    // Update tab buttons
    document.querySelectorAll('.tab-btn').forEach(btn => {
        if (btn.dataset.mode === mode) {
            btn.classList.add('active');
        } else {
            btn.classList.remove('active');
        }
    });

    // Show/hide sections based on mode
    if (mode === 'image') {
        document.getElementById('imageUploadSection').style.display = 'block';
        document.getElementById('audioUploadSection').style.display = 'none';
        document.getElementById('imageSettingsPanel').style.display = 'none';
        document.getElementById('audioSettingsPanel').style.display = 'none';
    } else {
        document.getElementById('imageUploadSection').style.display = 'none';
        document.getElementById('audioUploadSection').style.display = 'block';
        document.getElementById('imageSettingsPanel').style.display = 'none';
        document.getElementById('audioSettingsPanel').style.display = 'none';
    }

    // Reset results
    document.getElementById('resultsSection').style.display = 'none';
    document.getElementById('resultsGrid').innerHTML = '';
    state.files = [];
    state.compressedResults = [];
}

// ============================================
// AUDIO COMPRESSION
// ============================================
const audioState = {
    bitrate: 48,
    channel: 'mono'
};

async function compressAllAudio() {
    if (state.files.length === 0) return;

    document.getElementById('resultsSection').style.display = 'block';
    document.getElementById('resultsGrid').innerHTML = '';

    const compressBtn = document.getElementById('compressAudioBtn');
    compressBtn.disabled = true;
    compressBtn.textContent = 'Sedang Kompresi...';

    for (let i = 0; i < state.files.length; i++) {
        const file = state.files[i];
        const cardId = `result-${i}`;

        createResultCardPlaceholder(cardId, file.name);

        try {
            const result = await compressAudio(file, cardId);
            state.compressedResults.push(result);
            updateAudioResultCard(cardId, result);
        } catch (error) {
            console.error(`Error compressing ${file.name}:`, error);
            updateResultCardError(cardId, error.message);
        }
    }

    compressBtn.disabled = false;
    compressBtn.innerHTML = `
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <polyline points="20 6 9 17 4 12"></polyline>
        </svg>
        Selesai!
    `;
}

async function compressAudio(file, cardId) {
    try {
        updateProgress(cardId, 25);

        // Decode audio
        const audioBuffer = await decodeAudioFile(file);
        updateProgress(cardId, 50);

        // Get settings
        const channels = audioState.channel === 'mono' ? 1 : 2;
        const bitrate = audioState.bitrate;

        // Encode to MP3
        const mp3Blob = await encodeAudioToMP3(audioBuffer, bitrate, channels);
        updateProgress(cardId, 100);

        // Create result
        const result = {
            originalFile: file,
            compressedBlob: mp3Blob,
            originalSize: file.size,
            compressedSize: mp3Blob.size,
            filename: file.name.replace(/\.[^.]+$/, '.mp3'),
            previewUrl: URL.createObjectURL(mp3Blob),
            savings: Math.round((1 - mp3Blob.size / file.size) * 100),
            format: 'MP3',
            bitrate: bitrate + ' kbps',
            channel: audioState.channel.toUpperCase()
        };

        return result;
    } catch (error) {
        throw new Error(`Gagal compress audio: ${error.message}`);
    }
}

function updateAudioResultCard(cardId, result) {
    const card = document.getElementById(cardId);
    if (!card) return;

    card.innerHTML = `
        <div class="result-info">
            <div class="result-filename">${result.filename}</div>
            <audio controls style="width: 100%; margin: 1rem 0;">
                <source src="${result.previewUrl}" type="audio/mp3">
            </audio>
            <div class="result-stats">
                <div class="stat">
                    <span class="stat-label">Sebelum</span>
                    <span class="stat-value">${formatFileSize(result.originalSize)}</span>
                </div>
                <div class="stat">
                    <span class="stat-label">Sesudah</span>
                    <span class="stat-value">${formatFileSize(result.compressedSize)}</span>
                </div>
                <div class="stat">
                    <span class="stat-label">Quality</span>
                    <span class="stat-value">${result.bitrate} ${result.channel}</span>
                </div>
            </div>
            <div class="result-savings">
                ${result.format} · Hemat ${result.savings}% 🎉
            </div>
        </div>
        <div class="result-actions">
            <button class="btn btn-success" onclick="downloadSingle(${state.compressedResults.length - 1})">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path>
                    <polyline points="7 10 12 15 17 10"></polyline>
                    <line x1="12" y1="15" x2="12" y2="3"></line>
                </svg>
                Download
            </button>
        </div>
    `;
}

// ============================================
// AUDIO EVENT HANDLERS
// ============================================
function initAudioEventListeners() {
    const audioDropzone = document.getElementById('audioDropzone');
    const audioFileInput = document.getElementById('audioFileInput');
    const audioBitrate = document.getElementById('audioBitrate');
    const audioChannel = document.getElementById('audioChannel');
    const compressAudioBtn = document.getElementById('compressAudioBtn');

    // Click to upload
    audioDropzone.addEventListener('click', () => audioFileInput.click());

    // File select
    audioFileInput.addEventListener('change', (e) => {
        const files = Array.from(e.target.files);
        processAudioFiles(files);
    });

    // Drag & drop
    audioDropzone.addEventListener('dragover', (e) => {
        e.preventDefault();
        audioDropzone.classList.add('drag-over');
    });

    audioDropzone.addEventListener('dragleave', (e) => {
        e.preventDefault();
        audioDropzone.classList.remove('drag-over');
    });

    audioDropzone.addEventListener('drop', (e) => {
        e.preventDefault();
        audioDropzone.classList.remove('drag-over');
        const files = Array.from(e.dataTransfer.files).filter(f => f.type.startsWith('audio/'));
        if (files.length > 0) {
            processAudioFiles(files);
        } else {
            alert('Mohon upload file audio (MP3, WAV, M4A, AAC, FLAC)');
        }
    });

    // Settings
    audioBitrate.addEventListener('change', (e) => {
        audioState.bitrate = parseInt(e.target.value);
    });

    audioChannel.addEventListener('change', (e) => {
        audioState.channel = e.target.value;
    });

    // Compress button
    compressAudioBtn.addEventListener('click', compressAllAudio);
}

function processAudioFiles(files) {
    state.files = files;
    state.compressedResults = [];

    document.getElementById('audioSettingsPanel').style.display = 'block';
    document.getElementById('resultsSection').style.display = 'none';
    document.getElementById('resultsGrid').innerHTML = '';

    const btn = document.getElementById('compressAudioBtn');
    btn.innerHTML = `
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <polyline points="20 6 9 17 4 12"></polyline>
        </svg>
        Kompres ${files.length} Audio
    `;
}

// ============================================
// INITIALIZATION
// ============================================
document.addEventListener('DOMContentLoaded', () => {
    initEventListeners();
    initAudioEventListeners();

    // Tab switching
    document.querySelectorAll('.tab-btn').forEach(btn => {
        btn.addEventListener('click', () => switchMode(btn.dataset.mode));
    });

    console.log('Media Compressor initialized ✓');
});
