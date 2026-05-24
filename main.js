var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// main.ts
var main_exports = {};
__export(main_exports, {
  default: () => PaperManagerPlugin
});
module.exports = __toCommonJS(main_exports);
var import_obsidian3 = require("obsidian");
var import_child_process = require("child_process");
var import_util = require("util");

// src/settings.ts
var DEFAULT_SETTINGS = {
  papersFolder: "Papers",
  annotationsFolder: "Paper-Annotations",
  dataFolder: "Paper-Data",
  graphFolder: "Paper-Graph",
  templatesFolder: "Templates/PaperManager",
  pythonScriptPath: "",
  aiEnabled: true,
  aiProvider: "qwen",
  deepseekApiKey: "",
  geminiApiKey: "",
  groqApiKey: "",
  openrouterApiKey: "",
  qwenApiKey: "",
  doubaoApiKey: "",
  autoSync: true,
  syncIntervalSeconds: 60,
  separateAnnotationNotes: false,
  pdfWatchFolder: "",
  defaultReadingStatus: "unread",
  defaultTopics: []
};

// src/services/SyncService.ts
var import_obsidian = require("obsidian");
var SyncService = class {
  constructor(app, settings) {
    this.app = app;
    this.settings = settings;
  }
  // ─── Public API ─────────────────────────────────────────────────────────
  /**
   * Create or update a paper note in Obsidian from parsed PDF data.
   */
  async syncPaperNote(paperNote) {
    const { metadata } = paperNote;
    const mainFile = await this.createPaperNote(paperNote);
    if (this.settings.separateAnnotationNotes && paperNote.annotations.length > 0) {
      await this.createAnnotationNotes(paperNote);
    }
    await this.updateDataviewData(paperNote);
    await this.updateGraphData(paperNote);
    return mainFile;
  }
  // ─── Paper Note Creation ────────────────────────────────────────────────
  async createPaperNote(paperNote) {
    const { metadata } = paperNote;
    const fileName = this.generateFileName(metadata);
    const folderPath = (0, import_obsidian.normalizePath)(this.settings.papersFolder);
    const filePath = (0, import_obsidian.normalizePath)(`${folderPath}/${fileName}.md`);
    await this.ensureFolder(folderPath);
    const content = this.buildPaperNoteContent(paperNote);
    const existing = this.app.vault.getAbstractFileByPath(filePath);
    if (existing instanceof import_obsidian.TFile) {
      await this.app.vault.modify(existing, content);
      return existing;
    }
    return await this.app.vault.create(filePath, content);
  }
  generateFileName(metadata) {
    var _a;
    const year = (_a = metadata.year) != null ? _a : "0000";
    let cleanTitle = metadata.title;
    if (metadata.year) {
      cleanTitle = cleanTitle.replace(new RegExp(`^${metadata.year}[\\s\\-\u2013\u2014]+`), "");
    }
    const slug = cleanTitle.replace(/[^\w\s\u4e00-\u9fff-]/g, "").replace(/\s+/g, "-").substring(0, 60);
    return `${year}-${slug}`;
  }
  buildPaperNoteContent(paperNote) {
    const { metadata, annotations, outline, stats } = paperNote;
    const fm = this.buildFrontMatter(metadata, stats);
    const body = this.buildBody(paperNote);
    return `${fm}
${body}`;
  }
  buildFrontMatter(metadata, stats) {
    var _a, _b;
    const lines = ["---"];
    lines.push(`title: ${this.escapeYamlString(metadata.title)}`);
    if (metadata.authors.length === 0) {
      lines.push(`authors: []`);
    } else {
      lines.push(`authors:`);
      for (const author of metadata.authors) {
        lines.push(`  - ${this.escapeYamlString(author)}`);
      }
    }
    if (metadata.publication) {
      lines.push(`publication: ${this.escapeYamlString(metadata.publication)}`);
    } else {
      lines.push(`publication: `);
    }
    lines.push(`year: ${(_a = metadata.year) != null ? _a : ""}`);
    if (metadata.doi) {
      lines.push(`doi: ${this.escapeYamlString(metadata.doi)}`);
    } else {
      lines.push(`doi: `);
    }
    if (metadata.keywords.length === 0) {
      lines.push(`keywords: []`);
    } else {
      lines.push(`keywords:`);
      for (const kw of metadata.keywords) {
        lines.push(`  - ${this.escapeYamlString(kw)}`);
      }
    }
    if (metadata.topics.length === 0) {
      lines.push(`topics: []`);
    } else {
      lines.push(`topics:`);
      for (const topic of metadata.topics) {
        lines.push(`  - ${this.escapeYamlString(topic)}`);
      }
    }
    lines.push(`reading_status: ${metadata.readingStatus}`);
    lines.push(`rating: ${(_b = metadata.rating) != null ? _b : ""}`);
    lines.push(`import_date: ${this.escapeYamlString(metadata.importDate)}`);
    lines.push(`pdf_path: ${this.escapeYamlString(metadata.filePath)}`);
    lines.push(`page_count: ${metadata.pageCount}`);
    lines.push(`annotation_count: ${stats.highlight_count + stats.note_count}`);
    lines.push(`detected_reader: ${this.escapeYamlString(metadata.detectedReader)}`);
    const tags = ["paper", ...metadata.topics];
    if (tags.length === 0) {
      lines.push(`tags: []`);
    } else {
      lines.push(`tags:`);
      for (const tag of tags) {
        lines.push(`  - ${this.escapeYamlString(tag)}`);
      }
    }
    lines.push("---");
    return lines.join("\n");
  }
  escapeYamlString(str) {
    if (!str)
      return '""';
    const cleaned = str.replace(/[\r\n]+/g, " ").replace(/\s+/g, " ").trim();
    const escaped = cleaned.replace(/\\/g, "\\\\").replace(/"/g, '\\"').replace(/:/g, ":").replace(/#/g, "#");
    return `"${escaped}"`;
  }
  buildBody(paperNote) {
    const { metadata, outline } = paperNote;
    const sections = [];
    sections.push(`# ${metadata.title}`);
    sections.push("");
    sections.push("## \u5143\u4FE1\u606F");
    sections.push("");
    sections.push(`- **\u4F5C\u8005**: ${metadata.authors.join(", ")}`);
    if (metadata.publication || metadata.year) {
      const pub = [metadata.publication, metadata.year].filter(Boolean).join(", ");
      sections.push(`- **\u53D1\u8868**: ${pub}`);
    }
    if (metadata.doi) {
      sections.push(`- **DOI**: [${metadata.doi}](https://doi.org/${metadata.doi})`);
    }
    if (metadata.keywords.length > 0) {
      sections.push(`- **\u5173\u952E\u8BCD**: ${metadata.keywords.map((k) => `\`${k}\``).join(" ")}`);
    }
    if (metadata.topics.length > 0) {
      sections.push(`- **\u4E3B\u9898**: ${metadata.topics.map((t) => `#${t}`).join(" ")}`);
    }
    sections.push("");
    sections.push("## \u6458\u8981");
    sections.push("");
    sections.push(metadata.abstract || "*\u6682\u65E0\u6458\u8981*");
    sections.push("");
    if (paperNote.summary) {
      sections.push("## \u6587\u7AE0\u8109\u7EDC");
      sections.push("");
      sections.push(paperNote.summary);
      sections.push("");
    }
    if (outline.length > 0) {
      sections.push("## \u6587\u6863\u5927\u7EB2");
      sections.push("");
      for (const item of outline) {
        const indent = "  ".repeat(item.level - 1);
        sections.push(`${indent}- ${item.title} (p.${item.page})`);
      }
      sections.push("");
    }
    if (paperNote.organizedHighlights) {
      sections.push("## \u9AD8\u4EAE\u6458\u5F55");
      sections.push("");
      sections.push(paperNote.organizedHighlights);
      sections.push("");
    } else if (this.settings.separateAnnotationNotes) {
      sections.push("## \u6838\u5FC3\u6807\u6CE8");
      sections.push("");
      sections.push("```dataview");
      sections.push("TABLE type, page, content, note");
      sections.push(`FROM "${this.settings.annotationsFolder}"`);
      sections.push(`WHERE paper = "${metadata.title.replace(/"/g, '\\"')}"`);
      sections.push("SORT page ASC, created ASC");
      sections.push("```");
      sections.push("");
    } else {
      const highlights = paperNote.annotations.filter((a) => a.type === "Highlight" && a.content);
      const notes = paperNote.annotations.filter((a) => a.note);
      if (highlights.length > 0) {
        sections.push("## \u9AD8\u4EAE\u6458\u5F55");
        sections.push("");
        for (const h of highlights) {
          sections.push(`> [!quote] p.${h.page}`);
          sections.push(`> ${h.content}`);
          if (h.note) {
            sections.push(`> **\u6279\u6CE8**: ${h.note}`);
          }
          sections.push("");
        }
      }
      if (notes.length > 0) {
        sections.push("## \u7B14\u8BB0\u6279\u6CE8");
        sections.push("");
        for (const n of notes) {
          sections.push(`- **p.${n.page}** [${n.type}]: ${n.note}`);
          if (n.content && n.type !== "Highlight") {
            sections.push(`  > ${n.content}`);
          }
        }
        sections.push("");
      }
    }
    sections.push("## \u53C2\u8003\u6587\u732E\u4E0E\u76F8\u5173\u8BBA\u6587");
    sections.push("");
    if (metadata.relatedPapers.length > 0) {
      for (const p of metadata.relatedPapers) {
        sections.push(`- ${p}`);
      }
    } else {
      sections.push("*\u6682\u65E0\u76F8\u5173\u8BBA\u6587*");
    }
    sections.push("");
    sections.push("## \u601D\u8003\u4E0E\u603B\u7ED3");
    sections.push("");
    sections.push("<!-- \u5728\u6B64\u6DFB\u52A0\u4E2A\u4EBA\u601D\u8003\u3001\u6279\u5224\u6027\u5206\u6790\u548C\u5E94\u7528\u60F3\u6CD5 -->");
    sections.push("");
    sections.push("### \u5173\u952E\u6536\u83B7");
    sections.push("");
    sections.push("### \u7591\u95EE\u4E0E\u5F85\u9A8C\u8BC1");
    sections.push("");
    sections.push("### \u53EF\u5E94\u7528\u65B9\u5411");
    sections.push("");
    sections.push("---");
    sections.push(`*\u5BFC\u5165\u65F6\u95F4: ${metadata.importDate} | \u68C0\u6D4B\u9605\u8BFB\u5668: ${metadata.detectedReader}*`);
    return sections.join("\n");
  }
  // ─── Annotation Notes ───────────────────────────────────────────────────
  async createAnnotationNotes(paperNote) {
    const folderPath = (0, import_obsidian.normalizePath)(
      `${this.settings.annotationsFolder}/${this.sanitizeFolderName(paperNote.metadata.title)}`
    );
    await this.ensureFolder(folderPath);
    for (const annot of paperNote.annotations) {
      const fileName = `${annot.id}.md`;
      const filePath = (0, import_obsidian.normalizePath)(`${folderPath}/${fileName}`);
      if (this.app.vault.getAbstractFileByPath(filePath))
        continue;
      const content = this.buildAnnotationNoteContent(paperNote.metadata.title, annot);
      await this.app.vault.create(filePath, content);
    }
  }
  buildAnnotationNoteContent(paperTitle, annot) {
    const colorClass = this.colorToCssClass(annot.color);
    return [
      "---",
      `paper: "${paperTitle.replace(/"/g, '\\"')}"`,
      `type: "${annot.type}"`,
      `page: ${annot.page}`,
      `color: "${annot.color || ""}"`,
      `created: "${annot.created}"`,
      `tags: [annotation, ${annot.type.toLowerCase()}]`,
      "---",
      "",
      `# ${annot.type} \u2014 p.${annot.page}`,
      "",
      annot.content ? `> ${annot.content}` : "",
      "",
      annot.note ? `**\u6279\u6CE8**: ${annot.note}` : "",
      "",
      `---`,
      `[[${paperTitle}|\u2190 \u8FD4\u56DE\u8BBA\u6587]]`
    ].join("\n");
  }
  colorToCssClass(color) {
    if (!color)
      return "annotation-color-default";
    const c = color.toLowerCase();
    if (c === "#f0c000" || c === "#ffff00")
      return "annotation-color-yellow";
    if (c === "#00c000" || c === "#00ff00")
      return "annotation-color-green";
    if (c === "#0080f0" || c === "#0000ff")
      return "annotation-color-blue";
    if (c === "#f00000" || c === "#ff0000")
      return "annotation-color-red";
    if (c.startsWith("#80") || c.startsWith("#a0"))
      return "annotation-color-purple";
    return "annotation-color-default";
  }
  // ─── Dataview Data ──────────────────────────────────────────────────────
  async updateDataviewData(paperNote) {
    await this.ensureFolder(this.settings.dataFolder);
    await this.updatePapersJson(paperNote);
    await this.updateAnnotationsJson(paperNote);
  }
  async updatePapersJson(paperNote) {
    const filePath = (0, import_obsidian.normalizePath)(`${this.settings.dataFolder}/papers.json`);
    const records = await this.readJsonFile(filePath);
    const record = {
      id: this.sanitizeId(paperNote.metadata.title),
      title: paperNote.metadata.title,
      authors: paperNote.metadata.authors,
      year: paperNote.metadata.year,
      publication: paperNote.metadata.publication,
      keywords: paperNote.metadata.keywords,
      topics: paperNote.metadata.topics,
      readingStatus: paperNote.metadata.readingStatus,
      rating: paperNote.metadata.rating,
      annotationCount: paperNote.annotations.length,
      pageCount: paperNote.metadata.pageCount,
      lastUpdated: (/* @__PURE__ */ new Date()).toISOString()
    };
    const idx = records.findIndex((r) => r.id === record.id);
    if (idx >= 0) {
      records[idx] = record;
    } else {
      records.push(record);
    }
    await this.writeJsonFile(filePath, records);
  }
  async updateAnnotationsJson(paperNote) {
    const filePath = (0, import_obsidian.normalizePath)(`${this.settings.dataFolder}/annotations.json`);
    const records = await this.readJsonFile(filePath);
    const paperId = this.sanitizeId(paperNote.metadata.title);
    const filtered = records.filter((r) => r.paperId !== paperId);
    const newRecords = paperNote.annotations.map((a) => ({
      id: a.id,
      paperId,
      paperTitle: paperNote.metadata.title,
      type: a.type,
      page: a.page,
      content: a.content,
      note: a.note,
      color: a.color || "",
      created: a.created
    }));
    filtered.push(...newRecords);
    await this.writeJsonFile(filePath, filtered);
  }
  // ─── Graph Data ─────────────────────────────────────────────────────────
  async updateGraphData(paperNote) {
    await this.ensureFolder(this.settings.graphFolder);
    const nodesPath = (0, import_obsidian.normalizePath)(`${this.settings.graphFolder}/nodes.json`);
    const edgesPath = (0, import_obsidian.normalizePath)(`${this.settings.graphFolder}/edges.json`);
    const nodes = await this.readJsonFile(nodesPath);
    const edges = await this.readJsonFile(edgesPath);
    const paperId = this.sanitizeId(paperNote.metadata.title);
    const filteredNodes = nodes.filter((n) => n.id !== paperId);
    const filteredEdges = edges.filter((e) => e.source !== paperId && e.target !== paperId);
    filteredNodes.push({
      id: paperId,
      type: "paper",
      label: paperNote.metadata.title,
      properties: {
        year: paperNote.metadata.year,
        authors: paperNote.metadata.authors,
        topics: paperNote.metadata.topics,
        rating: paperNote.metadata.rating
      }
    });
    for (const author of paperNote.metadata.authors) {
      const authorId = this.sanitizeId(`author_${author}`);
      if (!filteredNodes.find((n) => n.id === authorId)) {
        filteredNodes.push({
          id: authorId,
          type: "author",
          label: author,
          properties: {}
        });
      }
      filteredEdges.push({ source: paperId, target: authorId, type: "authored_by" });
    }
    for (const topic of paperNote.metadata.topics) {
      const topicId = this.sanitizeId(`topic_${topic}`);
      if (!filteredNodes.find((n) => n.id === topicId)) {
        filteredNodes.push({
          id: topicId,
          type: "topic",
          label: topic,
          properties: {}
        });
      }
      filteredEdges.push({ source: paperId, target: topicId, type: "belongs_to" });
    }
    for (const related of paperNote.metadata.relatedPapers) {
      const relatedId = this.sanitizeId(related);
      filteredEdges.push({ source: paperId, target: relatedId, type: "related" });
    }
    await this.writeJsonFile(nodesPath, filteredNodes);
    await this.writeJsonFile(edgesPath, filteredEdges);
  }
  // ─── Utility Methods ────────────────────────────────────────────────────
  async ensureFolder(path) {
    const normalized = (0, import_obsidian.normalizePath)(path);
    if (!this.app.vault.getAbstractFileByPath(normalized)) {
      await this.app.vault.createFolder(normalized);
    }
  }
  sanitizeId(str) {
    return str.toLowerCase().replace(/[^\w\s\u4e00-\u9fff-]/g, "").replace(/\s+/g, "_").substring(0, 60);
  }
  sanitizeFolderName(str) {
    return str.replace(/[<>:"/\\|?*]/g, "").replace(/\s+/g, "-").substring(0, 80);
  }
  async readJsonFile(filePath) {
    const existing = this.app.vault.getAbstractFileByPath(filePath);
    if (existing instanceof import_obsidian.TFile) {
      const content = await this.app.vault.read(existing);
      try {
        return JSON.parse(content);
      } catch (e) {
        return [];
      }
    }
    return [];
  }
  async writeJsonFile(filePath, data) {
    const content = JSON.stringify(data, null, 2);
    const existing = this.app.vault.getAbstractFileByPath(filePath);
    if (existing instanceof import_obsidian.TFile) {
      await this.app.vault.modify(existing, content);
    } else {
      await this.app.vault.create(filePath, content);
    }
  }
};

// src/services/FileWatcher.ts
var import_obsidian2 = require("obsidian");
var FileWatcherService = class {
  constructor(app, settings, syncService) {
    this.app = app;
    this.settings = settings;
    this.syncService = syncService;
    this.intervalId = null;
    this.lastSyncTimes = /* @__PURE__ */ new Map();
    this.enabled = false;
  }
  /**
   * Start watching for PDF changes.
   */
  startWatching() {
    if (this.enabled)
      return;
    this.enabled = true;
    this.intervalId = window.setInterval(() => {
      this.checkForChanges();
    }, this.settings.syncIntervalSeconds * 1e3);
    console.log(`[PaperManager] File watcher started (interval: ${this.settings.syncIntervalSeconds}s)`);
  }
  /**
   * Stop watching.
   */
  stopWatching() {
    if (this.intervalId !== null) {
      window.clearInterval(this.intervalId);
      this.intervalId = null;
    }
    this.enabled = false;
    console.log("[PaperManager] File watcher stopped");
  }
  get isEnabled() {
    return this.enabled;
  }
  /**
   * Check watched folder for modified PDF files.
   */
  async checkForChanges() {
    const watchFolder = this.settings.pdfWatchFolder;
    if (!watchFolder)
      return;
    const folder = this.app.vault.getAbstractFileByPath((0, import_obsidian2.normalizePath)(watchFolder));
    if (!folder)
      return;
    const pdfFiles = this.app.vault.getFiles().filter(
      (f) => f.extension === "pdf" && f.path.startsWith((0, import_obsidian2.normalizePath)(watchFolder))
    );
    for (const file of pdfFiles) {
      const lastModified = file.stat.mtime;
      const lastSync = this.lastSyncTimes.get(file.path) || 0;
      if (lastModified > lastSync) {
        console.log(`[PaperManager] Detected change: ${file.path}`);
        this.app.workspace.trigger("paper-manager:pdf-changed", file.path);
        this.lastSyncTimes.set(file.path, Date.now());
      }
    }
  }
  /**
   * Manually register a file as synced.
   */
  markSynced(filePath) {
    this.lastSyncTimes.set(filePath, Date.now());
  }
  /**
   * Clear sync records for a file (e.g., after deletion).
   */
  clearSyncRecord(filePath) {
    this.lastSyncTimes.delete(filePath);
  }
};

// main.ts
var execAsync = (0, import_util.promisify)(import_child_process.exec);
var PaperManagerPlugin = class extends import_obsidian3.Plugin {
  async onload() {
    await this.loadSettings();
    this.syncService = new SyncService(this.app, this.settings);
    this.fileWatcher = new FileWatcherService(this.app, this.settings, this.syncService);
    this.addCommand({
      id: "import-pdf",
      name: "\u5BFC\u5165PDF\u8BBA\u6587",
      callback: () => this.importPDF()
    });
    this.addCommand({
      id: "sync-all-annotations",
      name: "\u540C\u6B65\u6240\u6709\u6807\u6CE8",
      callback: () => this.syncAllAnnotations()
    });
    this.addCommand({
      id: "open-papers-folder",
      name: "\u6253\u5F00\u8BBA\u6587\u6587\u4EF6\u5939",
      callback: () => this.openFolder(this.settings.papersFolder)
    });
    this.addCommand({
      id: "open-dataview-queries",
      name: "\u6253\u5F00Dataview\u67E5\u8BE2\u9762\u677F",
      callback: () => this.openDataviewQueries()
    });
    if (this.settings.autoSync && this.settings.pdfWatchFolder) {
      this.fileWatcher.startWatching();
    }
    this.registerEvent(
      this.app.vault.on("paper-manager:pdf-changed", (filePath) => {
        this.importPDF(filePath).catch((err) => {
          console.error("[PaperManager] Auto-sync failed:", err);
        });
      })
    );
    this.addSettingTab(new PaperManagerSettingTab(this.app, this));
    await this.initializeFolders();
    this.addRibbonIcon("file-text", "Paper Manager", () => {
      this.importPDF();
    });
    console.log("[PaperManager] Plugin loaded");
  }
  onunload() {
    this.fileWatcher.stopWatching();
    console.log("[PaperManager] Plugin unloaded");
  }
  // ─── Settings ───────────────────────────────────────────────────────────
  async loadSettings() {
    this.settings = Object.assign({}, DEFAULT_SETTINGS, await this.loadData());
  }
  async saveSettings() {
    await this.saveData(this.settings);
  }
  // ─── Folder Initialization ─────────────────────────────────────────────
  async initializeFolders() {
    const folders = [
      this.settings.papersFolder,
      this.settings.annotationsFolder,
      this.settings.dataFolder,
      this.settings.graphFolder,
      this.settings.templatesFolder
    ];
    for (const folder of folders) {
      const path = (0, import_obsidian3.normalizePath)(folder);
      if (!this.app.vault.getAbstractFileByPath(path)) {
        await this.app.vault.createFolder(path);
      }
    }
    await this.createDefaultTemplates();
  }
  async createDefaultTemplates() {
    const queriesPath = (0, import_obsidian3.normalizePath)(`${this.settings.templatesFolder}/dataview-queries.md`);
    if (!this.app.vault.getAbstractFileByPath(queriesPath)) {
      await this.app.vault.create(queriesPath, DATASCRIPT_QUERIES_TEMPLATE);
    }
  }
  // ─── PDF Import ────────────────────────────────────────────────────────
  async importPDF(pdfPath) {
    try {
      let pdfPathLocal = pdfPath;
      if (!pdfPathLocal) {
        pdfPathLocal = await this.selectPDFFile();
      }
      if (!pdfPathLocal) {
        new import_obsidian3.Notice("\u672A\u9009\u62E9PDF\u6587\u4EF6");
        return;
      }
      new import_obsidian3.Notice("\u6B63\u5728\u89E3\u6790PDF...");
      let paperNote = await this.parsePDF(pdfPathLocal);
      if (this.settings.aiEnabled && this.settings.deepseekApiKey) {
        new import_obsidian3.Notice("AI\u6B63\u5728\u5206\u6790\u8BBA\u6587...");
        paperNote = await this.enhanceWithAI(pdfPathLocal, paperNote);
      }
      await this.syncService.syncPaperNote(paperNote);
      this.fileWatcher.markSynced(pdfPathLocal);
      new import_obsidian3.Notice(`\u2705 \u5DF2\u5BFC\u5165: ${paperNote.metadata.title}`);
    } catch (error) {
      console.error("[PaperManager] Import failed:", error);
      new import_obsidian3.Notice(`\u274C \u5BFC\u5165\u5931\u8D25: ${error.message}`);
    }
  }
  async selectPDFFile() {
    return new Promise((resolve) => {
      const input = document.createElement("input");
      input.type = "file";
      input.accept = ".pdf";
      input.multiple = false;
      input.onchange = (e) => {
        var _a;
        const target = e.target;
        const file = (_a = target.files) == null ? void 0 : _a[0];
        resolve(file ? file.path : null);
      };
      input.click();
    });
  }
  async enhanceWithAI(pdfPath, paperNote) {
    var _a;
    const pluginFolder = this.app.vault.adapter.getFullPath(
      (0, import_obsidian3.normalizePath)(`${this.app.vault.configDir}/plugins/obsidian-paper-manager`)
    );
    const aiScriptPath = (0, import_obsidian3.normalizePath)(`${pluginFolder}/ai-extractor.py`);
    const provider = this.settings.aiProvider;
    const apiKeys = {
      deepseek: this.settings.deepseekApiKey,
      gemini: this.settings.geminiApiKey,
      groq: this.settings.groqApiKey,
      openrouter: this.settings.openrouterApiKey,
      qwen: this.settings.qwenApiKey,
      doubao: this.settings.doubaoApiKey
    };
    const apiKey = apiKeys[provider] || "";
    if (!apiKey) {
      new import_obsidian3.Notice(`\u26A0\uFE0F \u8BF7\u5148\u914D\u7F6E ${provider.toUpperCase()} API Key`);
      return paperNote;
    }
    try {
      const env = { ...process.env, PYTHONIOENCODING: "utf-8", PYTHONUTF8: "1" };
      let pythonCmd = "python";
      try {
        await execAsync("py --version");
        pythonCmd = "py -3";
      } catch (e) {
        try {
          await execAsync("python3 --version");
          pythonCmd = "python3";
        } catch (e2) {
        }
      }
      console.log(`[PaperManager] Using Python: ${pythonCmd}`);
      console.log(`[PaperManager] Script path: ${aiScriptPath}`);
      console.log(`[PaperManager] PDF path: ${pdfPath}`);
      const result = await execAsync(
        `${pythonCmd} "${aiScriptPath}" "${pdfPath}" "${provider}" "${apiKey}"`,
        { env, encoding: "utf-8", timeout: 12e4 }
      );
      console.log(`[PaperManager] stdout length: ${result.stdout.length}`);
      console.log(`[PaperManager] stderr: ${((_a = result.stderr) == null ? void 0 : _a.substring(0, 500)) || "(none)"}`);
      console.log(`[PaperManager] stdout: ${result.stdout.trim()}`);
      let aiResult = null;
      const resultFilePath = result.stdout.trim();
      if (resultFilePath && resultFilePath.endsWith(".json")) {
        try {
          const fs = require("fs");
          const fileContent = fs.readFileSync(resultFilePath, "utf-8");
          console.log(`[PaperManager] Read result file: ${fileContent.length} chars`);
          aiResult = JSON.parse(fileContent);
          try {
            fs.unlinkSync(resultFilePath);
          } catch (e) {
          }
        } catch (e) {
          console.error("[PaperManager] Failed to read result file:", e);
        }
      }
      if (!aiResult) {
        const lines = result.stdout.split("\n").filter((l) => l.trim());
        for (let i = lines.length - 1; i >= 0; i--) {
          try {
            const parsed = JSON.parse(lines[i]);
            if (parsed.metadata || parsed.summary || parsed.references) {
              aiResult = parsed;
              break;
            }
          } catch (e) {
          }
        }
      }
      if (aiResult && !aiResult.error) {
        if (aiResult.metadata) {
          const aiMeta = aiResult.metadata;
          if (aiMeta.title && aiMeta.title !== "Untitled Paper") {
            paperNote.metadata.title = aiMeta.title;
          }
          if (aiMeta.authors && aiMeta.authors.length > 0 && aiMeta.authors[0] !== "Unknown") {
            paperNote.metadata.authors = aiMeta.authors;
          }
          if (aiMeta.publication) {
            paperNote.metadata.publication = aiMeta.publication;
          }
          if (aiMeta.year) {
            paperNote.metadata.year = aiMeta.year;
          }
          if (aiMeta.keywords && aiMeta.keywords.length > 0) {
            paperNote.metadata.keywords = aiMeta.keywords;
          }
          if (aiMeta.abstract) {
            paperNote.metadata.abstract = aiMeta.abstract;
          }
          if (aiMeta.topics && aiMeta.topics.length > 0) {
            paperNote.metadata.topics = aiMeta.topics;
          }
        }
        if (aiResult.summary) {
          paperNote.summary = aiResult.summary;
        }
        if (aiResult.references && aiResult.references.length > 0) {
          paperNote.metadata.relatedPapers = aiResult.references;
        }
        if (aiResult.organized_highlights) {
          paperNote.organizedHighlights = aiResult.organized_highlights;
        }
      }
    } catch (err) {
      console.error("[PaperManager] AI enhancement failed:", err);
      let errorDetail = "";
      if (err.stderr)
        errorDetail += `stderr: ${err.stderr}
`;
      if (err.stdout)
        errorDetail += `stdout: ${err.stdout}
`;
      if (err.message)
        errorDetail += `message: ${err.message}
`;
      if (err.cmd)
        errorDetail += `cmd: ${err.cmd}
`;
      console.error("[PaperManager] Full error details:", errorDetail);
      const errorMsg = err.stderr || err.message || "\u672A\u77E5\u9519\u8BEF";
      new import_obsidian3.Notice(`\u26A0\uFE0F AI\u5206\u6790\u5931\u8D25: ${errorMsg.substring(0, 200)}`);
    }
    return paperNote;
  }
  async parsePDF(pdfPath) {
    const scriptPath = this.settings.pythonScriptPath;
    if (!scriptPath) {
      throw new Error("\u8BF7\u5148\u5728\u8BBE\u7F6E\u4E2D\u914D\u7F6EPython\u811A\u672C\u8DEF\u5F84");
    }
    const extractorPath = (0, import_obsidian3.normalizePath)(`${scriptPath}/pdf-extractor.py`);
    let stdout;
    try {
      const env = { ...process.env, PYTHONIOENCODING: "utf-8", PYTHONUTF8: "1" };
      const result = await execAsync(`python "${extractorPath}" "${pdfPath}" auto`, { env, encoding: "utf-8" });
      stdout = result.stdout;
    } catch (err) {
      throw new Error(`Python\u89E3\u6790\u5931\u8D25: ${err.stderr || err.message}`);
    }
    let data;
    try {
      data = JSON.parse(stdout);
    } catch (e) {
      throw new Error("Python\u8F93\u51FA\u89E3\u6790\u5931\u8D25\uFF0C\u8BF7\u68C0\u67E5\u811A\u672C\u662F\u5426\u6B63\u786E\u8FD0\u884C");
    }
    if (data.error) {
      throw new Error(data.error);
    }
    return this.convertToPaperNote(data, pdfPath);
  }
  convertToPaperNote(data, pdfPath) {
    var _a;
    const meta = data.metadata || {};
    const now = (0, import_obsidian3.moment)().format("YYYY-MM-DDTHH:mm:ssZ");
    const authors = this.parseAuthors(meta.author || "");
    const keywords = this.parseKeywords(meta.keywords || "");
    return {
      metadata: {
        title: meta.title || "Untitled Paper",
        authors,
        publication: meta.publication || meta.subject || "",
        year: (_a = meta.year) != null ? _a : null,
        doi: "",
        keywords,
        abstract: meta.abstract || "",
        filePath: pdfPath,
        importDate: now,
        readingStatus: this.settings.defaultReadingStatus,
        rating: null,
        topics: [...this.settings.defaultTopics],
        relatedPapers: data.references || [],
        pageCount: meta.page_count || 0,
        detectedReader: meta.detected_reader || "unknown"
      },
      annotations: (data.annotations || []).map((a) => ({
        id: a.id || "",
        type: a.type || "Unknown",
        page: a.page || 0,
        position: a.position || { x1: 0, y1: 0, x2: 0, y2: 0 },
        color: a.color || void 0,
        content: a.content || "",
        note: a.note || "",
        created: a.created || "",
        modified: a.modified || "",
        creator_tool: a.creator_tool || ""
      })),
      outline: (data.outline || []).map((o) => ({
        title: o.title || "",
        page: o.page || 0,
        level: o.level || 1
      })),
      stats: data.stats || {
        total_pages: 0,
        annotated_pages: 0,
        highlight_count: 0,
        note_count: 0,
        underline_count: 0,
        strikethrough_count: 0
      },
      summary: "",
      organizedHighlights: ""
    };
  }
  parseAuthors(authorStr) {
    if (!authorStr || authorStr.trim() === "")
      return ["Unknown"];
    return authorStr.split(/[,;，；]/).map((a) => a.trim()).filter(Boolean);
  }
  parseKeywords(keywordsStr) {
    if (!keywordsStr || keywordsStr.trim() === "")
      return [];
    return keywordsStr.split(/[,;，；\s]+/).map((k) => k.trim()).filter(Boolean);
  }
  // ─── Sync All ──────────────────────────────────────────────────────────
  async syncAllAnnotations() {
    const watchFolder = this.settings.pdfWatchFolder;
    if (!watchFolder) {
      new import_obsidian3.Notice("\u8BF7\u5148\u5728\u8BBE\u7F6E\u4E2D\u914D\u7F6EPDF\u76D1\u89C6\u6587\u4EF6\u5939");
      return;
    }
    const pdfFiles = this.app.vault.getFiles().filter(
      (f) => f.extension === "pdf" && f.path.startsWith((0, import_obsidian3.normalizePath)(watchFolder))
    );
    if (pdfFiles.length === 0) {
      new import_obsidian3.Notice("\u672A\u627E\u5230PDF\u6587\u4EF6");
      return;
    }
    new import_obsidian3.Notice(`\u5F00\u59CB\u540C\u6B65 ${pdfFiles.length} \u4E2APDF\u6587\u4EF6...`);
    let success = 0;
    let failed = 0;
    for (const file of pdfFiles) {
      try {
        await this.importPDF(file.path);
        success++;
      } catch (e) {
        failed++;
      }
    }
    new import_obsidian3.Notice(`\u540C\u6B65\u5B8C\u6210: ${success} \u6210\u529F, ${failed} \u5931\u8D25`);
  }
  // ─── Navigation Helpers ────────────────────────────────────────────────
  async openFolder(folderPath) {
    var _a, _b, _c, _d;
    const normalized = (0, import_obsidian3.normalizePath)(folderPath);
    let folder = this.app.vault.getAbstractFileByPath(normalized);
    if (!folder) {
      folder = await this.app.vault.createFolder(normalized);
    }
    const leaf = this.app.workspace.getLeaf();
    await leaf.openFile(null);
    (_d = (_c = (_b = (_a = this.app.internal) == null ? void 0 : _a.plugins) == null ? void 0 : _b.getPluginById("file-explorer")) == null ? void 0 : _c.instance) == null ? void 0 : _d.revealInFolder(folder);
  }
  async openDataviewQueries() {
    const filePath = (0, import_obsidian3.normalizePath)(`${this.settings.templatesFolder}/dataview-queries.md`);
    let file = this.app.vault.getAbstractFileByPath(filePath);
    if (!(file instanceof import_obsidian3.TFile)) {
      await this.createDefaultTemplates();
      file = this.app.vault.getAbstractFileByPath(filePath);
    }
    if (file instanceof import_obsidian3.TFile) {
      const leaf = this.app.workspace.getLeaf();
      await leaf.openFile(file);
    }
  }
};
var PaperManagerSettingTab = class extends import_obsidian3.PluginSettingTab {
  constructor(app, plugin) {
    super(app, plugin);
    this.plugin = plugin;
  }
  display() {
    const { containerEl } = this;
    containerEl.empty();
    containerEl.createEl("h2", { text: "\u{1F4DA} \u8BBA\u6587\u9605\u8BFB\u7BA1\u7406" });
    containerEl.createEl("h3", { text: "\u6587\u4EF6\u5939\u8BBE\u7F6E" });
    new import_obsidian3.Setting(containerEl).setName("\u8BBA\u6587\u6587\u4EF6\u5939").setDesc("\u5B58\u50A8\u8BBA\u6587\u7B14\u8BB0\u7684\u6587\u4EF6\u5939").addText((text) => text.setPlaceholder("Papers").setValue(this.plugin.settings.papersFolder).onChange(async (v) => {
      this.plugin.settings.papersFolder = v;
      await this.plugin.saveSettings();
    }));
    new import_obsidian3.Setting(containerEl).setName("\u6807\u6CE8\u6587\u4EF6\u5939").setDesc("\u5B58\u50A8\u6807\u6CE8\u8BE6\u60C5\u7684\u6587\u4EF6\u5939\uFF08\u542F\u7528'\u5206\u79BB\u6807\u6CE8\u7B14\u8BB0'\u540E\u751F\u6548\uFF09").addText((text) => text.setPlaceholder("Paper-Annotations").setValue(this.plugin.settings.annotationsFolder).onChange(async (v) => {
      this.plugin.settings.annotationsFolder = v;
      await this.plugin.saveSettings();
    }));
    new import_obsidian3.Setting(containerEl).setName("\u6570\u636E\u6587\u4EF6\u5939").setDesc("\u5B58\u50A8Dataview JSON\u6570\u636E\u6587\u4EF6").addText((text) => text.setPlaceholder("Paper-Data").setValue(this.plugin.settings.dataFolder).onChange(async (v) => {
      this.plugin.settings.dataFolder = v;
      await this.plugin.saveSettings();
    }));
    new import_obsidian3.Setting(containerEl).setName("\u56FE\u8C31\u6587\u4EF6\u5939").setDesc("\u5B58\u50A8\u5173\u7CFB\u56FE\u8C31JSON\u6570\u636E").addText((text) => text.setPlaceholder("Paper-Graph").setValue(this.plugin.settings.graphFolder).onChange(async (v) => {
      this.plugin.settings.graphFolder = v;
      await this.plugin.saveSettings();
    }));
    containerEl.createEl("h3", { text: "Python\u89E3\u6790\u5668\u8BBE\u7F6E" });
    new import_obsidian3.Setting(containerEl).setName("Python\u811A\u672C\u8DEF\u5F84").setDesc("pdf-extractor.py \u548C ai-extractor.py \u6240\u5728\u6587\u4EF6\u5939\u7684\u7EDD\u5BF9\u8DEF\u5F84").addText((text) => text.setPlaceholder("C:/path/to/scripts").setValue(this.plugin.settings.pythonScriptPath).onChange(async (v) => {
      this.plugin.settings.pythonScriptPath = v;
      await this.plugin.saveSettings();
    }));
    containerEl.createEl("h3", { text: "AI\u667A\u80FD\u63D0\u53D6" });
    new import_obsidian3.Setting(containerEl).setName("\u542F\u7528AI\u63D0\u53D6").setDesc("\u4F7F\u7528AI\u5927\u6A21\u578B\u667A\u80FD\u63D0\u53D6\u8BBA\u6587\u5143\u6570\u636E\u3001\u751F\u6210\u8109\u7EDC\u603B\u7ED3\u3001\u6574\u7406\u9AD8\u4EAE").addToggle((toggle) => toggle.setValue(this.plugin.settings.aiEnabled).onChange(async (v) => {
      this.plugin.settings.aiEnabled = v;
      await this.plugin.saveSettings();
    }));
    new import_obsidian3.Setting(containerEl).setName("AI\u63D0\u4F9B\u5546").setDesc("\u9009\u62E9AI\u670D\u52A1\u63D0\u4F9B\u5546\uFF08\u63A8\u8350\u56FD\u5185AI\uFF0C\u7A33\u5B9A\u5FEB\u901F\uFF09").addDropdown((dropdown) => dropdown.addOption("qwen", "\u901A\u4E49\u5343\u95EE\uFF08\u63A8\u8350\uFF0C\u56FD\u5185\u7A33\u5B9A\uFF0C500\u4E07\u514D\u8D39token\uFF09").addOption("doubao", "\u8C46\u5305\uFF08\u5B57\u8282\u8DF3\u52A8\uFF0C\u56FD\u5185\u7A33\u5B9A\uFF09").addOption("gemini", "Google Gemini\uFF08\u56FD\u5916\uFF0C\u514D\u8D39\u989D\u5EA6\u5927\uFF09").addOption("groq", "Groq\uFF08\u56FD\u5916\uFF0C\u901F\u5EA6\u5FEB\uFF09").addOption("openrouter", "OpenRouter\uFF08\u56FD\u5916\uFF0C\u805A\u5408\u591A\u6A21\u578B\uFF09").addOption("deepseek", "DeepSeek\uFF08\u9700\u5145\u503C\uFF09").setValue(this.plugin.settings.aiProvider).onChange(async (v) => {
      this.plugin.settings.aiProvider = v;
      await this.plugin.saveSettings();
    }));
    new import_obsidian3.Setting(containerEl).setName("Gemini API Key").setDesc("\u5728 https://aistudio.google.com/apikey \u514D\u8D39\u83B7\u53D6").addText((text) => text.setPlaceholder("AIza...").setValue(this.plugin.settings.geminiApiKey).onChange(async (v) => {
      this.plugin.settings.geminiApiKey = v;
      await this.plugin.saveSettings();
    }));
    new import_obsidian3.Setting(containerEl).setName("Groq API Key").setDesc("\u5728 https://console.groq.com/keys \u514D\u8D39\u83B7\u53D6").addText((text) => text.setPlaceholder("gsk_...").setValue(this.plugin.settings.groqApiKey).onChange(async (v) => {
      this.plugin.settings.groqApiKey = v;
      await this.plugin.saveSettings();
    }));
    new import_obsidian3.Setting(containerEl).setName("OpenRouter API Key").setDesc("\u5728 https://openrouter.ai/keys \u514D\u8D39\u83B7\u53D6").addText((text) => text.setPlaceholder("sk-or-...").setValue(this.plugin.settings.openrouterApiKey).onChange(async (v) => {
      this.plugin.settings.openrouterApiKey = v;
      await this.plugin.saveSettings();
    }));
    new import_obsidian3.Setting(containerEl).setName("DeepSeek API Key").setDesc("\u5728 https://platform.deepseek.com \u83B7\u53D6\uFF08\u9700\u5145\u503C\uFF09").addText((text) => text.setPlaceholder("sk-...").setValue(this.plugin.settings.deepseekApiKey).onChange(async (v) => {
      this.plugin.settings.deepseekApiKey = v;
      await this.plugin.saveSettings();
    }));
    new import_obsidian3.Setting(containerEl).setName("\u901A\u4E49\u5343\u95EE API Key").setDesc("\u5728 https://dashscope.aliyun.com/apikey \u514D\u8D39\u83B7\u53D6\uFF08500\u4E07token\uFF09").addText((text) => text.setPlaceholder("sk-...").setValue(this.plugin.settings.qwenApiKey).onChange(async (v) => {
      this.plugin.settings.qwenApiKey = v;
      await this.plugin.saveSettings();
    }));
    new import_obsidian3.Setting(containerEl).setName("\u8C46\u5305 API Key").setDesc("\u5728 https://console.volcengine.com/ark/ \u83B7\u53D6").addText((text) => text.setPlaceholder("...").setValue(this.plugin.settings.doubaoApiKey).onChange(async (v) => {
      this.plugin.settings.doubaoApiKey = v;
      await this.plugin.saveSettings();
    }));
    containerEl.createEl("h3", { text: "\u540C\u6B65\u8BBE\u7F6E" });
    new import_obsidian3.Setting(containerEl).setName("PDF\u76D1\u89C6\u6587\u4EF6\u5939").setDesc("\u9700\u8981\u81EA\u52A8\u540C\u6B65\u7684PDF\u6587\u4EF6\u6240\u5728\u6587\u4EF6\u5939\uFF08Vault\u5185\u8DEF\u5F84\uFF09").addText((text) => text.setPlaceholder("PDFs").setValue(this.plugin.settings.pdfWatchFolder).onChange(async (v) => {
      this.plugin.settings.pdfWatchFolder = v;
      await this.plugin.saveSettings();
    }));
    new import_obsidian3.Setting(containerEl).setName("\u81EA\u52A8\u540C\u6B65").setDesc("\u76D1\u89C6PDF\u6587\u4EF6\u5939\u53D8\u5316\u5E76\u81EA\u52A8\u540C\u6B65\u6807\u6CE8").addToggle((toggle) => toggle.setValue(this.plugin.settings.autoSync).onChange(async (v) => {
      this.plugin.settings.autoSync = v;
      await this.plugin.saveSettings();
      if (v && this.plugin.settings.pdfWatchFolder) {
        this.plugin.fileWatcher.startWatching();
      } else {
        this.plugin.fileWatcher.stopWatching();
      }
    }));
    new import_obsidian3.Setting(containerEl).setName("\u540C\u6B65\u95F4\u9694\uFF08\u79D2\uFF09").setDesc("\u81EA\u52A8\u540C\u6B65\u7684\u68C0\u67E5\u95F4\u9694").addText((text) => text.setPlaceholder("60").setValue(String(this.plugin.settings.syncIntervalSeconds)).onChange(async (v) => {
      const num = parseInt(v);
      if (!isNaN(num) && num >= 10) {
        this.plugin.settings.syncIntervalSeconds = num;
        await this.plugin.saveSettings();
      }
    }));
    new import_obsidian3.Setting(containerEl).setName("\u5206\u79BB\u6807\u6CE8\u7B14\u8BB0").setDesc("\u4E3A\u6BCF\u4E2A\u6807\u6CE8\u521B\u5EFA\u72EC\u7ACB\u7684Markdown\u7B14\u8BB0\u6587\u4EF6").addToggle((toggle) => toggle.setValue(this.plugin.settings.separateAnnotationNotes).onChange(async (v) => {
      this.plugin.settings.separateAnnotationNotes = v;
      await this.plugin.saveSettings();
    }));
    containerEl.createEl("h3", { text: "\u9ED8\u8BA4\u503C" });
    new import_obsidian3.Setting(containerEl).setName("\u9ED8\u8BA4\u9605\u8BFB\u72B6\u6001").setDesc("\u5BFC\u5165\u8BBA\u6587\u65F6\u7684\u9ED8\u8BA4\u9605\u8BFB\u72B6\u6001").addDropdown((dropdown) => dropdown.addOption("unread", "\u672A\u8BFB").addOption("reading", "\u9605\u8BFB\u4E2D").addOption("completed", "\u5DF2\u5B8C\u6210").addOption("reviewed", "\u5DF2\u56DE\u987E").setValue(this.plugin.settings.defaultReadingStatus).onChange(async (v) => {
      this.plugin.settings.defaultReadingStatus = v;
      await this.plugin.saveSettings();
    }));
    new import_obsidian3.Setting(containerEl).setName("\u9ED8\u8BA4\u4E3B\u9898\u6807\u7B7E").setDesc("\u5BFC\u5165\u8BBA\u6587\u65F6\u81EA\u52A8\u6DFB\u52A0\u7684\u4E3B\u9898\u6807\u7B7E\uFF08\u9017\u53F7\u5206\u9694\uFF09").addText((text) => text.setPlaceholder("machine-learning, nlp").setValue(this.plugin.settings.defaultTopics.join(", ")).onChange(async (v) => {
      this.plugin.settings.defaultTopics = v.split(",").map((t) => t.trim()).filter(Boolean);
      await this.plugin.saveSettings();
    }));
  }
};
var DATASCRIPT_QUERIES_TEMPLATE = `# \u8BBA\u6587\u7BA1\u7406 Dataview \u67E5\u8BE2

> \u4F7F\u7528\u6B64\u9762\u677F\u5FEB\u901F\u67E5\u770B\u548C\u7BA1\u7406\u8BBA\u6587\u5E93\u3002\u9700\u8981\u5B89\u88C5 [Dataview](https://github.com/blacksmithgu/obsidian-dataview) \u63D2\u4EF6\u3002

---

## \u{1F4C5} \u6309\u8BBA\u6587\u53D1\u8868\u65F6\u95F4\u6392\u5E8F\uFF08\u5B66\u672F\u53F2\u68B3\u7406\uFF09

\`\`\`dataview
TABLE title AS "\u6807\u9898", authors AS "\u4F5C\u8005", year AS "\u53D1\u8868\u5E74\u4EFD", reading_status AS "\u72B6\u6001", rating AS "\u8BC4\u5206"
FROM "Papers"
SORT year ASC
\`\`\`

## \u{1F3F7}\uFE0F \u6309\u4E3B\u9898\u5206\u7C7B

\`\`\`dataview
TABLE rows.title AS "\u8BBA\u6587", rows.year AS "\u5E74\u4EFD"
FROM "Papers"
FLATTEN topics AS topic
GROUP BY topic
SORT topic ASC
\`\`\`

## \u{1F4CA} \u9605\u8BFB\u7EDF\u8BA1

\`\`\`dataview
TABLE length(rows) AS "\u8BBA\u6587\u6570\u91CF", average(rows.rating) AS "\u5E73\u5747\u8BC4\u5206", sum(rows.annotation_count) AS "\u603B\u6807\u6CE8\u6570"
FROM "Papers"
GROUP BY reading_status AS "\u72B6\u6001"
\`\`\`

## \u{1F4D6} \u5F85\u9605\u8BFB\u6E05\u5355

\`\`\`dataview
TABLE authors AS "\u4F5C\u8005", year AS "\u5E74\u4EFD", publication AS "\u6765\u6E90"
FROM "Papers"
WHERE reading_status = "unread" OR reading_status = "reading"
SORT year ASC
\`\`\`

## \u2B50 \u9AD8\u8BC4\u5206\u8BBA\u6587

\`\`\`dataview
TABLE authors AS "\u4F5C\u8005", year AS "\u5E74\u4EFD", topics AS "\u4E3B\u9898"
FROM "Papers"
WHERE rating AND rating >= 4
SORT rating DESC, year ASC
\`\`\`

## \u{1F464} \u6309\u4F5C\u8005\u7EDF\u8BA1

\`\`\`dataview
TABLE length(rows) AS "\u8BBA\u6587\u6570", average(rows.rating) AS "\u5E73\u5747\u8BC4\u5206"
FROM "Papers"
FLATTEN authors AS author
GROUP BY author
SORT length(rows) DESC
\`\`\`

## \u{1F4DD} \u6700\u8FD1\u6807\u6CE8

\`\`\`dataview
TABLE paperTitle AS "\u8BBA\u6587", type AS "\u7C7B\u578B", page AS "\u9875\u7801", substring(content, 0, 80) AS "\u5185\u5BB9\u9884\u89C8"
FROM "Paper-Annotations"
SORT created DESC
LIMIT 20
\`\`\`

## \u{1F4C6} \u5E74\u5EA6\u53D1\u8868\u5206\u5E03

\`\`\`dataview
TABLE length(rows) AS "\u8BBA\u6587\u6570\u91CF", average(rows.rating) AS "\u5E73\u5747\u8BC4\u5206"
FROM "Papers"
WHERE year
GROUP BY year AS "\u53D1\u8868\u5E74\u4EFD"
SORT year ASC
\`\`\`

## \u{1F517} \u5F85\u5B8C\u5584\u7B14\u8BB0

\`\`\`dataview
TABLE authors AS "\u4F5C\u8005", year AS "\u5E74\u4EFD", reading_status AS "\u72B6\u6001"
FROM "Papers"
WHERE reading_status != "reviewed"
SORT year ASC
\`\`\`
`;
