# Prompt Improver - Chrome Extension

A powerful Chrome extension that enhances and optimizes your prompts using Google Gemini API, helping you get better results from AI models.

## ✨ Features

### Core Functionality

- **Smart Prompt Enhancement**: Automatically improves your prompts using Google Gemini's advanced language models
- **One-Click Improvement**: Simply paste your prompt and get an optimized version instantly
- **Easy Copy**: Copy improved prompts with a single click
- **Clean & Modern UI**: Beautiful, intuitive interface designed for ease of use

### User Experience

- **Fast Processing**: Quick response times for prompt improvement
- **Seamless Integration**: Works directly in your Chrome browser toolbar
- **No External Tools Required**: Everything you need is in one extension

## 🎬 Demo & Showcase

Watch the extension in action! See how Prompt Improver enhances your prompts in the demo video below.

**📹 [Watch Demo Video](./showcase/demo.mp4)** (or play the embedded video below)

<video width="100%" controls>
  <source src="./showcase/demo.mp4" type="video/mp4">
  Your browser does not support the video tag. [Click here to view the video](./showcase/demo.mp4) instead.
</video>

## 📦 Installation & Setup

### Prerequisites

- Node.js (v16 or higher)
- npm or yarn
- Chrome browser
- Google Gemini API key ([Get one here](https://makersuite.google.com/app/apikey))

### Step-by-Step Setup

1. **Install dependencies**:

   ```bash
   npm install
   ```

2. **Generate extension icons**:

   ```bash
   npm run generate-icons
   ```

3. **Add your Gemini API key**:

   - Get your API key from: https://makersuite.google.com/app/apikey
   - After loading the extension, click the extension icon
   - Click on "Settings" and enter your Gemini API key
   - The API key is securely encrypted and stored locally in your browser

4. **Build the extension**:

   ```bash
   npm run build
   ```

5. **Load the extension in Chrome**:

   - Open Chrome and navigate to `chrome://extensions/`
   - Enable "Developer mode" (toggle in the top right corner)
   - Click "Load unpacked"
   - Select the `dist` folder from this project

6. **Configure your API key**:
   - Click the extension icon in your Chrome toolbar
   - Open the Settings tab
   - Enter your Gemini API key and click "Save API Key"
   - Your API key will be securely encrypted and stored locally

## 💻 Development

### Running in Development Mode

To run the extension in development mode with hot reload:

```bash
npm run dev
```

### Project Structure

```
prompt-impover/
├── src/
│   ├── popup/          # Extension popup UI files
│   │   ├── index.html  # Popup HTML
│   │   ├── main.js     # Popup logic
│   │   └── style.css   # Popup styles
│   └── icons/          # Extension icons
├── showcase/           # Demo videos and screen recordings
├── dist/               # Built extension (generated)
├── manifest.config.js  # Chrome extension manifest
└── vite.config.js      # Vite configuration
```

### Technologies Used

- **[CRXJS Vite Plugin](https://crxjs.dev/vite-plugin)**: Modern Chrome extension development
- **Vite**: Fast build tool and development server
- **Google Gemini API**: AI-powered prompt enhancement

## 🚀 Usage

### First Time Setup

1. Click the extension icon in your Chrome toolbar
2. Navigate to the Settings tab
3. Enter your Gemini API key (get one from [Google AI Studio](https://makersuite.google.com/app/apikey))
4. Click "Save API Key" - your key will be securely encrypted and stored

### Improving Prompts

1. Click the extension icon in your Chrome toolbar
2. Paste your prompt in the input field
3. Click "Improve Prompt" and wait for the magic ✨
4. Review the improved prompt
5. Copy the improved prompt using the copy button

> 💡 **Tip**: For best results, provide clear context in your original prompt. The extension will enhance structure, clarity, and effectiveness.

## 📝 Notes

- API keys are securely encrypted and stored locally in your browser using Chrome's storage API
- The project uses [CRXJS Vite Plugin](https://crxjs.dev/vite-plugin) for proper Chrome extension development
- Project structure follows CRXJS conventions: `src/popup/` contains popup files, `manifest.config.js` defines the extension manifest
