// ============================================
// AUDIO COMPRESSION MODULE
// ============================================

// Check if lamejs is loaded
if (typeof lamejs === 'undefined' && typeof window.lamejs === 'undefined') {
    console.error('lamejs library not loaded!');
}

// Encode audio to MP3 using lamejs
async function encodeAudioToMP3(audioBuffer, bitrate, channels) {
    return new Promise((resolve, reject) => {
        try {
            // Use window.lamejs to ensure we get the global library
            const lame = window.lamejs || lamejs;
            if (!lame) {
                reject(new Error('lamejs library tidak ter-load. Refresh halaman dan coba lagi.'));
                return;
            }

            const mp3encoder = new lame.Mp3Encoder(channels, audioBuffer.sampleRate, bitrate);
            const samples = channels === 1
                ? convertToMono(audioBuffer)
                : [audioBuffer.getChannelData(0), audioBuffer.getChannelData(1)];

            const sampleBlockSize = 1152;
            const mp3Data = [];

            if (channels === 1) {
                // Mono encoding
                const monoSamples = samples;
                for (let i = 0; i < monoSamples.length; i += sampleBlockSize) {
                    const sampleChunk = monoSamples.subarray(i, i + sampleBlockSize);
                    const mp3buf = mp3encoder.encodeBuffer(floatTo16BitPCM(sampleChunk));
                    if (mp3buf.length > 0) {
                        mp3Data.push(mp3buf);
                    }
                }
            } else {
                // Stereo encoding
                const left = samples[0];
                const right = samples[1];
                for (let i = 0; i < left.length; i += sampleBlockSize) {
                    const leftChunk = left.subarray(i, i + sampleBlockSize);
                    const rightChunk = right.subarray(i, i + sampleBlockSize);
                    const mp3buf = mp3encoder.encodeBuffer(
                        floatTo16BitPCM(leftChunk),
                        floatTo16BitPCM(rightChunk)
                    );
                    if (mp3buf.length > 0) {
                        mp3Data.push(mp3buf);
                    }
                }
            }

            // Flush remaining data
            const mp3buf = mp3encoder.flush();
            if (mp3buf.length > 0) {
                mp3Data.push(mp3buf);
            }

            // Create blob
            const blob = new Blob(mp3Data, { type: 'audio/mp3' });
            resolve(blob);
        } catch (error) {
            reject(error);
        }
    });
}

// Convert stereo to mono
function convertToMono(audioBuffer) {
    const left = audioBuffer.getChannelData(0);
    const right = audioBuffer.numberOfChannels > 1 ? audioBuffer.getChannelData(1) : left;
    const mono = new Float32Array(left.length);

    for (let i = 0; i < left.length; i++) {
        mono[i] = (left[i] + right[i]) / 2;
    }

    return mono;
}

// Convert float samples to 16-bit PCM
function floatTo16BitPCM(floatSamples) {
    const int16 = new Int16Array(floatSamples.length);
    for (let i = 0; i < floatSamples.length; i++) {
        const s = Math.max(-1, Math.min(1, floatSamples[i]));
        int16[i] = s < 0 ? s * 0x8000 : s * 0x7FFF;
    }
    return int16;
}

// Decode audio file to AudioBuffer
async function decodeAudioFile(file) {
    const arrayBuffer = await file.arrayBuffer();
    const audioContext = new (window.AudioContext || window.webkitAudioContext)();
    const audioBuffer = await audioContext.decodeAudioData(arrayBuffer);
    return audioBuffer;
}
