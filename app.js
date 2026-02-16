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
    }
};

// ============================================
// DOM ELEMENTS
// ============================================
const elements = {
    dropzone: document.getElementById('dropzone'),
    fileInput: document.getElementById('fileInput'),
    settingsPanel: document.getElementById('settingsPanel'),
    resultsSection: document.getElementById('resultsSection'),
    resultsGrid: document.getElementById('resultsGrid'),
    outputFormat: document.getElementById('outputFormat'),
    qualitySlider: document.getElementById('qualitySlider'),
    qualityValue: document.getElementById('qualityValue'),
    maxWidthInput: document.getElementById('maxWidthInput'),
    maintainAspectRatio: document.getElementById('maintainAspectRatio'),
    compressBtn: document.getElementById('compressBtn'),
    downloadAllBtn: document.getElementById('downloadAllBtn')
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

    // Settings
    elements.outputFormat.addEventListener('change', (e) => {
        state.settings.outputFormat = e.target.value;
    });

    elements.qualitySlider.addEventListener('input', (e) => {
        const value = e.target.value;
        elements.qualityValue.textContent = value;
        state.settings.quality = parseInt(value);
    });

    elements.maxWidthInput.addEventListener('change', (e) => {
        state.settings.maxWidth = parseInt(e.target.value);
    });

    elements.maintainAspectRatio.addEventListener('change', (e) => {
        state.settings.maintainAspectRatio = e.target.checked;
    });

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

function processFiles(files) {
    state.files = files;
    state.compressedResults = [];

    // Show settings panel
    elements.settingsPanel.style.display = 'block';
    elements.resultsSection.style.display = 'none';
    elements.resultsGrid.innerHTML = '';

    // Update compress button text
    elements.compressBtn.innerHTML = `
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <polyline points="20 6 9 17 4 12"></polyline>
        </svg>
        Kompres ${files.length} Gambar
    `;
}

// ============================================
// IMAGE COMPRESSION
// ============================================
async function compressAllImages() {
    if (state.files.length === 0) return;

    // Show results section
    elements.resultsSection.style.display = 'block';
    elements.resultsGrid.innerHTML = '';

    // Disable compress button
    elements.compressBtn.disabled = true;
    elements.compressBtn.textContent = 'Sedang Kompresi...';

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
// INITIALIZATION
// ============================================
document.addEventListener('DOMContentLoaded', () => {
    initEventListeners();
    console.log('Image Compressor initialized ✓');
});
