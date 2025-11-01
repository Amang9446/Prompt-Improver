import './style.css'

// Available models: gemini-1.5-pro, gemini-1.5-flash, gemini-2.0-flash, gemini-2.5-flash
// Try gemini-1.5-pro first (most stable), then gemini-2.0-flash if that doesn't work
const GEMINI_MODEL = 'gemini-1.5-pro';
const STORAGE_KEY = 'gemini_api_key';

// Web Crypto API utilities for encrypting API keys
async function getEncryptionKey() {
    // Derive a key from extension ID (deterministic, user-specific)
    const extensionId = chrome.runtime.id;
    const salt = new TextEncoder().encode('prompt-improver-api-key-salt-v1');
    const keyMaterial = await crypto.subtle.importKey(
        'raw',
        new TextEncoder().encode(extensionId),
        'PBKDF2',
        false,
        ['deriveBits', 'deriveKey']
    );

    return await crypto.subtle.deriveKey(
        {
            name: 'PBKDF2',
            salt: salt,
            iterations: 100000,
            hash: 'SHA-256',
        },
        keyMaterial,
        { name: 'AES-GCM', length: 256 },
        false,
        ['encrypt', 'decrypt']
    );
}

async function encryptApiKey(apiKey) {
    try {
        const key = await getEncryptionKey();
        const iv = crypto.getRandomValues(new Uint8Array(12));
        const encrypted = await crypto.subtle.encrypt(
            { name: 'AES-GCM', iv: iv },
            key,
            new TextEncoder().encode(apiKey)
        );

        // Combine IV and encrypted data for storage
        const combined = new Uint8Array(iv.length + encrypted.byteLength);
        combined.set(iv, 0);
        combined.set(new Uint8Array(encrypted), iv.length);

        // Convert to base64 for storage
        return btoa(String.fromCharCode(...combined));
    } catch (error) {
        console.error('Encryption error:', error);
        throw new Error('Failed to encrypt API key');
    }
}

async function decryptApiKey(encryptedData) {
    try {
        const key = await getEncryptionKey();
        const combined = Uint8Array.from(atob(encryptedData), c => c.charCodeAt(0));

        const iv = combined.slice(0, 12);
        const encrypted = combined.slice(12);

        const decrypted = await crypto.subtle.decrypt(
            { name: 'AES-GCM', iv: iv },
            key,
            encrypted
        );

        return new TextDecoder().decode(decrypted);
    } catch (error) {
        console.error('Decryption error:', error);
        throw new Error('Failed to decrypt API key');
    }
}

const promptInput = document.getElementById('prompt-input');
const improveBtn = document.getElementById('improve-btn');
const loading = document.getElementById('loading');
const outputSection = document.getElementById('output-section');
const improvedPrompt = document.getElementById('improved-prompt');
const copyBtn = document.getElementById('copy-btn');
const errorMessage = document.getElementById('error-message');
const successToast = document.getElementById('success-toast');
const settingsToggle = document.getElementById('settings-toggle');
const settingsPanel = document.getElementById('settings-panel');
const apiKeyInput = document.getElementById('api-key-input');
const toggleVisibilityBtn = document.getElementById('toggle-api-key-visibility');
const saveApiKeyBtn = document.getElementById('save-api-key-btn');
const apiKeyStatus = document.getElementById('api-key-status');

// Hide error message initially
errorMessage.classList.add('hidden');

// Storage utilities
async function getApiKey() {
    return new Promise(async (resolve) => {
        chrome.storage.sync.get([STORAGE_KEY], async (result) => {
            const storedKey = result[STORAGE_KEY];
            if (!storedKey) {
                resolve(null);
                return;
            }

            // Check if stored key is encrypted (base64 format) or plaintext (backward compatibility)
            const isEncrypted = /^[A-Za-z0-9+/=]+$/.test(storedKey) && storedKey.length > 50;

            if (isEncrypted) {
                try {
                    // Decrypt the stored API key
                    const decryptedKey = await decryptApiKey(storedKey);
                    resolve(decryptedKey);
                } catch (error) {
                    console.error('Failed to decrypt API key:', error);
                    // If decryption fails, assume key is corrupted/invalid
                    resolve(null);
                }
            } else {
                // Backward compatibility: plaintext key from previous version
                // Automatically migrate to encrypted format
                if (isValidApiKey(storedKey)) {
                    try {
                        await saveApiKey(storedKey);
                        resolve(storedKey);
                    } catch (error) {
                        console.error('Failed to migrate API key:', error);
                        // Return plaintext key if migration fails
                        resolve(storedKey);
                    }
                } else {
                    resolve(null);
                }
            }
        });
    });
}

async function saveApiKey(apiKey) {
    return new Promise(async (resolve, reject) => {
        if (!isValidApiKey(apiKey)) {
            reject(new Error('Invalid API key format'));
            return;
        }

        try {
            // Encrypt the API key before storage
            const encryptedKey = await encryptApiKey(apiKey);
            chrome.storage.sync.set({ [STORAGE_KEY]: encryptedKey }, () => {
                if (chrome.runtime.lastError) {
                    reject(new Error(chrome.runtime.lastError.message));
                } else {
                    resolve();
                }
            });
        } catch (error) {
            reject(error);
        }
    });
}

function isValidApiKey(key) {
    // Validate Gemini API key format: starts with "AIza" followed by base64-like characters
    // Typical format: AIzaSy[base64-like string] (usually 39 characters total)
    if (!key || typeof key !== 'string') {
        return false;
    }

    const trimmedKey = key.trim();
    // Check length and format: must start with "AIza" and contain valid base64 URL-safe characters
    const geminiApiKeyPattern = /^AIza[0-9A-Za-z_-]{35,41}$/;
    return geminiApiKeyPattern.test(trimmedKey);
}

// Initialize on load
let currentApiKey = null;
async function initialize() {
    currentApiKey = await getApiKey();
    updateApiKeyStatus();
}

function updateApiKeyStatus() {
    if (currentApiKey) {
        improveBtn.disabled = false;
        improveBtn.textContent = 'Improve Prompt';
        apiKeyStatus.classList.remove('hidden', 'disconnected');
        apiKeyStatus.classList.add('connected');
        apiKeyStatus.querySelector('.status-text').textContent = 'API Key Connected';
    } else {
        improveBtn.disabled = true;
        improveBtn.textContent = 'Set API Key to Continue';
        apiKeyStatus.classList.remove('hidden', 'connected');
        apiKeyStatus.classList.add('disconnected');
        apiKeyStatus.querySelector('.status-text').textContent = 'API Key Not Set';
    }
}

// Settings panel toggle
settingsToggle.addEventListener('click', async () => {
    const isOpening = !settingsPanel.classList.contains('open');

    if (isOpening) {
        settingsPanel.classList.remove('hidden');
        // Force reflow to ensure animation starts
        settingsPanel.offsetHeight;
        settingsPanel.classList.add('open');

        // Load API key into input when opening settings
        const savedKey = await getApiKey();
        if (savedKey) {
            apiKeyInput.value = savedKey;
            apiKeyInput.type = 'password'; // Ensure it's hidden when loaded
            isApiKeyVisible = false;
        } else {
            apiKeyInput.value = '';
        }
    } else {
        settingsPanel.classList.remove('open');
        // Wait for animation to complete before hiding
        setTimeout(() => {
            if (!settingsPanel.classList.contains('open')) {
                settingsPanel.classList.add('hidden');
            }
        }, 300);
    }
});

// Toggle API key visibility
let isApiKeyVisible = false;
toggleVisibilityBtn.addEventListener('click', () => {
    isApiKeyVisible = !isApiKeyVisible;
    apiKeyInput.type = isApiKeyVisible ? 'text' : 'password';

    // Update icon using safe DOM manipulation (prevent XSS)
    const icon = toggleVisibilityBtn.querySelector('svg');
    // Clear existing children
    while (icon.firstChild) {
        icon.removeChild(icon.firstChild);
    }

    if (isApiKeyVisible) {
        // Show "eye-off" icon
        const path1 = document.createElementNS('http://www.w3.org/2000/svg', 'path');
        path1.setAttribute('d', 'M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24');
        const line1 = document.createElementNS('http://www.w3.org/2000/svg', 'line');
        line1.setAttribute('x1', '1');
        line1.setAttribute('y1', '1');
        line1.setAttribute('x2', '23');
        line1.setAttribute('y2', '23');
        icon.appendChild(path1);
        icon.appendChild(line1);
    } else {
        // Show "eye" icon
        const path2 = document.createElementNS('http://www.w3.org/2000/svg', 'path');
        path2.setAttribute('d', 'M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z');
        const circle2 = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
        circle2.setAttribute('cx', '12');
        circle2.setAttribute('cy', '12');
        circle2.setAttribute('r', '3');
        icon.appendChild(path2);
        icon.appendChild(circle2);
    }
});

// Save API key
saveApiKeyBtn.addEventListener('click', async () => {
    const apiKey = apiKeyInput.value.trim();

    if (!apiKey) {
        showError('Please enter an API key.');
        return;
    }

    if (!isValidApiKey(apiKey)) {
        showError('Invalid API key format. Please check your key and try again.');
        return;
    }

    saveApiKeyBtn.disabled = true;
    saveApiKeyBtn.textContent = 'Saving...';

    try {
        await saveApiKey(apiKey);
        currentApiKey = apiKey;
        updateApiKeyStatus();
        showSuccessToast('API Key Saved!');

        // Hide settings panel after a short delay
        setTimeout(() => {
            settingsPanel.classList.remove('open');
            setTimeout(() => {
                if (!settingsPanel.classList.contains('open')) {
                    settingsPanel.classList.add('hidden');
                }
            }, 300);
        }, 1000);
    } catch (error) {
        console.error('Error saving API key:', error);
        showError(error);
    } finally {
        saveApiKeyBtn.disabled = false;
        saveApiKeyBtn.textContent = 'Save API Key';
    }
});

// Initialize when DOM is ready
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initialize);
} else {
    initialize();
}

improveBtn.addEventListener('click', async () => {
    const prompt = promptInput.value.trim();

    if (!prompt) {
        showError('Please enter a prompt to improve.');
        return;
    }

    // Reload API key in case it was just saved
    currentApiKey = await getApiKey();
    if (!currentApiKey) {
        showError('Please set your Gemini API key in settings.');
        return;
    }

    // Hide previous output and errors
    outputSection.classList.add('hidden');
    errorMessage.classList.add('hidden');

    // Show loading state
    loading.classList.remove('hidden');
    improveBtn.disabled = true;

    try {
        const improved = await improvePromptWithGemini(prompt, currentApiKey);
        improvedPrompt.value = improved;
        outputSection.classList.remove('hidden');
    } catch (error) {
        console.error('Error improving prompt:', error);
        showError(error);
    } finally {
        loading.classList.add('hidden');
        improveBtn.disabled = false;
    }
});

copyBtn.addEventListener('click', async () => {
    const text = improvedPrompt.value;

    if (!text) {
        return;
    }

    try {
        await navigator.clipboard.writeText(text);
        showSuccessToast();
    } catch (error) {
        console.error('Failed to copy:', error);
        showError('Failed to copy to clipboard.');
    }
});

async function improvePromptWithGemini(prompt, apiKey) {
    const systemInstruction = `You are an expert prompt engineering assistant specializing in optimizing prompts for Large Language Models (LLMs).

Your task is to transform the user's original prompt into a more effective version that will yield higher quality, more accurate, and more useful responses.

## Improvement Guidelines:

1. **Clarity & Specificity**: Remove vague language and add concrete details about what is expected

2. **Context**: Include relevant background information that helps frame the request appropriately

3. **Structure**: Organize complex requests with clear sections, numbered steps, or bullet points when appropriate

4. **Output Format**: Explicitly specify the desired format (e.g., "Provide a JSON object", "Write in paragraph form", "Create a numbered list")

5. **Constraints**: Add helpful boundaries such as word count, tone, audience level, or technical depth

6. **Examples**: When beneficial, include example inputs/outputs or reference points

7. **Role Definition**: Consider adding a role or persona if it would improve response quality (e.g., "Act as a senior software architect")

8. **Success Criteria**: Define what makes a good response to this prompt

## Important Rules:

- Return ONLY the improved prompt with NO preamble, explanations, or meta-commentary

- Do NOT include phrases like "Here's the improved version" or "Improved prompt:"

- Maintain the user's original intent and core requirements

- Use markdown formatting (headers, lists, bold) to organize complex prompts clearly

- Keep the improved prompt concise yet comprehensive - aim for maximum effectiveness with minimal verbosity

- If the original prompt is already well-formed, make only subtle refinements

Original prompt:

${prompt}

Improved prompt:`;

    const requestBody = {
        contents: [
            {
                parts: [
                    {
                        text: systemInstruction
                    }
                ]
            }
        ]
    };

    // Build API URL without API key (security: key goes in header, not URL)
    const apiUrl = `https://generativelanguage.googleapis.com/v1/models/${GEMINI_MODEL}:generateContent`;

    // Try the primary model first
    let response = await fetch(apiUrl, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'x-goog-api-key': apiKey,
        },
        body: JSON.stringify(requestBody),
    });

    // If model not found, try alternative models
    if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        const errorMessage = errorData.error?.message || '';

        // If it's a model not found error, try alternative models
        if (errorMessage.includes('not found') || errorMessage.includes('not supported')) {
            const alternativeModels = ['gemini-2.0-flash', 'gemini-1.5-flash', 'gemini-2.5-flash'];

            for (const model of alternativeModels) {
                const altUrl = `https://generativelanguage.googleapis.com/v1/models/${model}:generateContent`;
                try {
                    response = await fetch(altUrl, {
                        method: 'POST',
                        headers: {
                            'Content-Type': 'application/json',
                            'x-goog-api-key': apiKey,
                        },
                        body: JSON.stringify(requestBody),
                    });

                    if (response.ok) {
                        break; // Success with this model
                    }
                } catch (e) {
                    // Continue to next model
                    continue;
                }
            }
        }

        // If still not ok, throw the error
        if (!response.ok) {
            const finalErrorData = await response.json().catch(() => ({}));
            const errorMsg = finalErrorData.error?.message || `API error: ${response.status}`;
            throw new Error(errorMsg);
        }
    }

    const data = await response.json();

    if (!data.candidates || !data.candidates[0] || !data.candidates[0].content) {
        throw new Error('Unexpected API response format');
    }

    let improvedText = data.candidates[0].content.parts[0].text.trim();
    // Remove markdown formatting (bold, italic, etc.)
    improvedText = cleanMarkdownFormatting(improvedText);
    return improvedText;
}

function cleanMarkdownFormatting(text) {
    // Remove HTML tags that Gemini might include (like <div class="g3mark_...">)
    text = text.replace(/<[^>]+>/g, '');

    // Remove HTML entities and convert to regular characters
    text = text.replace(/&nbsp;/g, ' ');
    text = text.replace(/&amp;/g, '&');
    text = text.replace(/&lt;/g, '<');
    text = text.replace(/&gt;/g, '>');
    text = text.replace(/&quot;/g, '"');
    text = text.replace(/&#39;/g, "'");
    text = text.replace(/&apos;/g, "'");

    // Convert markdown code blocks to plain text (keep content, remove formatting)
    // Handle multiline code blocks first
    text = text.replace(/```[\w]*\n?([\s\S]*?)```/g, '$1');
    // Handle inline code - remove backticks but keep content
    text = text.replace(/`([^`\n]+)`/g, '$1');

    // Convert markdown headers to plain text (remove #, keep text)
    text = text.replace(/^(#{1,6})\s+(.+)$/gm, '$2');

    // Convert bullet points to plain text lines (remove bullet, keep content)
    // Handle various bullet types: *, -, •, ◦, ▪, etc.
    text = text.replace(/^[\s]*[-*•◦▪○▫‣⁃]\s+(.+)$/gm, '$1');

    // Convert numbered lists to plain text (remove numbers, keep content)
    text = text.replace(/^[\s]*\d+[.)]\s+(.+)$/gm, '$1');

    // Convert markdown links to plain text (keep link text, remove URL)
    text = text.replace(/\[([^\]]+)\]\([^\)]+\)/g, '$1');

    // Remove markdown images (remove entirely, or optionally keep alt text)
    text = text.replace(/!\[([^\]]*)\]\([^\)]+\)/g, '$1');

    // Convert markdown bold (**text** or __text__) to plain text
    text = text.replace(/\*\*(.*?)\*\*/g, '$1');
    text = text.replace(/__(.*?)__/g, '$1');

    // Convert markdown italic (*text* or _text_) to plain text
    // Be careful to not match bullet points at line start (already handled above)
    // Match inline italics: non-whitespace before and after the asterisks/underscores
    text = text.replace(/([^\s*])\*([^*\n\s]+)\*([^\s*])/g, '$1$2$3');
    text = text.replace(/([^\s_])_([^_\n\s]+)_([^\s_])/g, '$1$2$3');
    // Also handle cases at word boundaries
    text = text.replace(/\s\*([^*\n]+?)\*\s/g, ' $1 ');
    text = text.replace(/\s_([^_\n]+?)_\s/g, ' $1 ');

    // Remove horizontal rules (---, ***, ___) - replace with blank line
    text = text.replace(/^[-*_]{3,}\s*$/gm, '');

    // Convert blockquotes to plain text (remove >, keep content)
    text = text.replace(/^>\s+(.+)$/gm, '$1');

    // Convert markdown tables to plain text
    // Remove table separators (|---|---|)
    text = text.replace(/^\|?[\s\-:]+\|[\s\-:]*\|?$/gm, '');
    // Convert table cells to readable format (remove pipes, add spacing)
    text = text.replace(/\|/g, ' ');

    // Clean up excessive whitespace
    // Remove multiple spaces (keep single spaces)
    text = text.replace(/[ \t]+/g, ' ');

    // Clean up multiple blank lines (reduce to max 2 consecutive blank lines)
    text = text.replace(/\n{3,}/g, '\n\n');

    // Trim each line (remove leading/trailing whitespace from each line)
    // This preserves line structure while cleaning up
    const lines = text.split('\n');
    text = lines.map(line => line.trim()).join('\n');

    // Final cleanup: remove standalone asterisks, dashes, or other markers on their own line
    text = text.replace(/^[\s]*[-*•◦▪○▫‣⁃]\s*$/gm, '');

    // Clean up multiple blank lines one more time after all processing
    text = text.replace(/\n{3,}/g, '\n\n');

    // Final trim of entire text
    return text.trim();
}

// Sanitize error messages to prevent information leakage
function sanitizeError(error) {
    if (!error) {
        return 'An unexpected error occurred. Please try again.';
    }

    const errorMessage = error instanceof Error ? error.message : String(error);

    // Remove potential sensitive information
    let sanitized = errorMessage
        .replace(/AIza[0-9A-Za-z_-]{35,41}/gi, '[API_KEY_HIDDEN]') // Hide API keys
        .replace(/api[_-]?key[=:]?\s*[a-zA-Z0-9_-]+/gi, '[API_KEY_HIDDEN]') // Hide API key references
        .replace(/token[=:]?\s*[a-zA-Z0-9_-]+/gi, '[TOKEN_HIDDEN]'); // Hide tokens

    // Provide user-friendly messages for common errors
    if (sanitized.includes('Failed to fetch') || sanitized.includes('NetworkError')) {
        return 'Network error. Please check your internet connection and try again.';
    }
    if (sanitized.includes('401') || sanitized.includes('Unauthorized')) {
        return 'Invalid API key. Please check your API key in settings.';
    }
    if (sanitized.includes('403') || sanitized.includes('Forbidden')) {
        return 'API access denied. Please check your API key permissions.';
    }
    if (sanitized.includes('429') || sanitized.includes('Too Many Requests')) {
        return 'Too many requests. Please wait a moment and try again.';
    }
    if (sanitized.includes('500') || sanitized.includes('Internal Server Error')) {
        return 'Server error. Please try again later.';
    }

    // If it's a development environment, log the full error
    if (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.getManifest) {
        const manifest = chrome.runtime.getManifest();
        if (manifest.version_name && manifest.version_name.includes('dev')) {
            console.error('Full error details:', errorMessage);
        }
    }

    // Return sanitized message (truncate if too long)
    return sanitized.length > 200 ? sanitized.substring(0, 197) + '...' : sanitized;
}

function showError(message) {
    const sanitizedMessage = sanitizeError(message);
    errorMessage.textContent = sanitizedMessage;
    errorMessage.classList.remove('hidden');
}

function showSuccessToast(message = 'Copied!') {
    successToast.textContent = message;
    successToast.classList.remove('hidden');
    setTimeout(() => {
        successToast.classList.add('hidden');
    }, 2000);
}

