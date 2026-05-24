# Paper Manager

AI-powered PDF paper management plugin for Obsidian. Extracts metadata, generates structured summaries, and organizes highlights using Large Language Models.

## ✨ Features

- **AI-Powered Extraction**: Automatically extracts title, authors, abstract, keywords, and publication info
- **Article Structure Summary**: Generates research background, core arguments, methodology, and contributions
- **Reference Extraction**: Identifies important cited papers from the bibliography
- **Highlight Organization**: Deduplicates and categorizes PDF annotations by topic
- **Multi-AI Support**: Works with Qwen, Doubao, Gemini, Groq, OpenRouter, and DeepSeek

## 🚀 Quick Start

### 1. Install the Plugin

1. Download the latest release from GitHub
2. Extract to `.obsidian/plugins/obsidian-paper-manager/`
3. Enable in Obsidian Settings → Community Plugins

### 2. Install Python Dependencies

```bash
pip install requests PyMuPDF
```

### 3. Configure AI Provider

1. Open Obsidian Settings → Paper Manager
2. Select an AI provider (recommend **Qwen** for Chinese users)
3. Enter your API key:
   - **Qwen**: Get free 5M tokens at https://dashscope.aliyun.com/apikey
   - **Doubao**: https://console.volcengine.com/ark/
   - **Gemini**: https://aistudio.google.com/apikey
   - **Groq**: https://console.groq.com/keys

### 4. Import a Paper

1. Press `Ctrl+P` → "Paper Manager: Import PDF Paper"
2. Select your PDF file
3. Wait for AI analysis (30-60 seconds)
4. Your structured note is created automatically!

## 📋 Generated Note Structure

```markdown
---
title: "Paper Title"
authors: ["Author 1", "Author 2"]
publication: "Journal Name"
year: 2024
keywords: ["keyword1", "keyword2"]
---

# Paper Title

## Metadata
[Publication info, tags, reading status]

## Abstract
[Full abstract extracted by AI]

## Article Structure
[AI-generated summary with sections:]
- Research Background & Problem
- Core Arguments
- Methodology
- Key Evidence
- Innovation & Contribution
- Conclusion

## Document Outline
[PDF outline/headings]

## Highlights
[Organized and categorized annotations]

## References
[Important cited papers]

## Notes & Thoughts
[Your personal notes]
```

## ⚙️ Settings

| Setting | Description |
|---------|-------------|
| AI Provider | Choose your preferred LLM service |
| API Key | Your provider's API key |
| Papers Folder | Where to save generated notes |
| Auto Sync | Automatically sync PDF changes |

## 🔒 Privacy & Security

- Your API keys are stored locally in Obsidian's data folder
- PDF content is sent to your chosen AI provider for analysis
- No data is collected by this plugin

## 📝 Requirements

- Obsidian v0.15.0 or higher
- Python 3.8+ with `requests` and `PyMuPDF` packages
- Internet connection for AI analysis
- Desktop only (does not work on mobile)

## 🤝 Contributing

Contributions are welcome! Please feel free to submit issues or pull requests.

## 📄 License

MIT License - see LICENSE file for details.

## 🙏 Acknowledgments

- Built for researchers and academics using Obsidian
- Powered by various LLM providers
