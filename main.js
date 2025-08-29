"use strict";
var __awaiter = (this && this.__awaiter) || function (thisArg, _arguments, P, generator) {
    function adopt(value) { return value instanceof P ? value : new P(function (resolve) { resolve(value); }); }
    return new (P || (P = Promise))(function (resolve, reject) {
        function fulfilled(value) { try { step(generator.next(value)); } catch (e) { reject(e); } }
        function rejected(value) { try { step(generator["throw"](value)); } catch (e) { reject(e); } }
        function step(result) { result.done ? resolve(result.value) : adopt(result.value).then(fulfilled, rejected); }
        step((generator = generator.apply(thisArg, _arguments || [])).next());
    });
};
Object.defineProperty(exports, "__esModule", { value: true });
const obsidian_1 = require("obsidian");
class ClockPlugin extends obsidian_1.Plugin {
    constructor() {
        super(...arguments);
        this.trackingFile = "time-tracking.md";
        this.currentClock = null;
    }
    onload() {
        return __awaiter(this, void 0, void 0, function* () {
            this.loadPluginCSS();
            this.addCommand({
                id: "clock-in",
                name: "Clock In",
                callback: () => this.promptClockIn()
            });
            this.addCommand({
                id: "clock-out",
                name: "Clock Out",
                callback: () => this.clockOut()
            });
            this.registerMarkdownCodeBlockProcessor("clocktable", (source, el, ctx) => {
                this.renderClockTable(source, el, ctx);
            });
        });
    }
    onunload() {
        const styleEl = document.getElementById('clock-plugin-styles');
        if (styleEl) {
            styleEl.remove();
        }
    }
    loadPluginCSS() {
        const css = `
    .org-clocktable-text {
      font-family: monospace;
      font-size: 12px;
      line-height: 1.4;
      background: var(--background-secondary);
      padding: 1em;
      border-radius: 4px;
      white-space: pre;
      overflow-x: auto;
    }
    
    .note-search-results {
      max-height: 300px;
      overflow-y: auto;
      margin-top: 10px;
      border: 1px solid var(--background-modifier-border);
      border-radius: 4px;
    }
    
    .note-search-result {
      padding: 8px 12px;
      cursor: pointer;
      border-bottom: 1px solid var(--background-modifier-border);
    }
    
    .note-search-result:hover,
    .note-search-result.selected {
      background: var(--background-modifier-hover);
    }
    
    .note-title {
      font-weight: 500;
      color: var(--text-normal);
    }
    
    .note-path {
      font-size: 0.85em;
      color: var(--text-muted);
      margin-top: 2px;
    }
    
    .note-search-result:last-child {
      border-bottom: none;
    }
    `;
        const styleEl = document.createElement('style');
        styleEl.id = 'clock-plugin-styles';
        styleEl.textContent = css;
        document.head.appendChild(styleEl);
    }
    promptClockIn() {
        return __awaiter(this, void 0, void 0, function* () {
            if (this.currentClock) {
                new obsidian_1.Notice("Already clocked in!");
                return;
            }
            new NoteSearchModal(this.app, (selectedNote) => __awaiter(this, void 0, void 0, function* () {
                new InputModal(this.app, "Enter description (optional):", (descInput) => __awaiter(this, void 0, void 0, function* () {
                    yield this.clockInWithNote(selectedNote, descInput);
                })).open();
            })).open();
        });
    }
    clockIn(tags, desc) {
        return __awaiter(this, void 0, void 0, function* () {
            const now = (0, obsidian_1.moment)().format("YYYY-MM-DD ddd HH:mm");
            this.currentClock = { start: now, tags, desc };
            let file = this.app.vault.getAbstractFileByPath(this.trackingFile);
            if (!file) {
                yield this.app.vault.create(this.trackingFile, "# Time Tracking\n");
                file = this.app.vault.getAbstractFileByPath(this.trackingFile);
            }
            const today = (0, obsidian_1.moment)().format("YYYY-MM-DD");
            let fileContent = yield this.app.vault.read(file);
            if (!fileContent.includes(`## ${today}`)) {
                fileContent += `\n\n## ${today}\n`;
            }
            const line = `CLOCK: [${now}]-- ${tags.join(" ")} ${desc ? `"${desc}"` : ""}`;
            fileContent += line + "\n";
            yield this.app.vault.modify(file, fileContent);
            new obsidian_1.Notice(`Clocked in at ${now}`);
        });
    }
    clockInWithNote(notePath, desc) {
        return __awaiter(this, void 0, void 0, function* () {
            var _a;
            const now = (0, obsidian_1.moment)().format("YYYY-MM-DD ddd HH:mm");
            const noteFile = this.app.vault.getAbstractFileByPath(notePath);
            let client = "Unknown Client";
            if (noteFile && noteFile instanceof obsidian_1.TFile) {
                const noteContent = yield this.app.vault.read(noteFile);
                const frontmatter = (_a = this.app.metadataCache.getFileCache(noteFile)) === null || _a === void 0 ? void 0 : _a.frontmatter;
                client = (frontmatter === null || frontmatter === void 0 ? void 0 : frontmatter.client) || (frontmatter === null || frontmatter === void 0 ? void 0 : frontmatter.Client) || "Unknown Client";
            }
            this.currentClock = { start: now, note: notePath, client, desc };
            let file = this.app.vault.getAbstractFileByPath(this.trackingFile);
            if (!file) {
                yield this.app.vault.create(this.trackingFile, "# Time Tracking\n");
                file = this.app.vault.getAbstractFileByPath(this.trackingFile);
            }
            const today = (0, obsidian_1.moment)().format("YYYY-MM-DD");
            let fileContent = yield this.app.vault.read(file);
            if (!fileContent.includes(`## ${today}`)) {
                fileContent += `\n\n## ${today}\n`;
            }
            const noteName = notePath.replace(/\.md$/, '');
            const line = `CLOCK: [${now}]-- [[${noteName}]] client:${client} ${desc ? `"${desc}"` : ""}`;
            fileContent += line + "\n";
            yield this.app.vault.modify(file, fileContent);
            new obsidian_1.Notice(`Clocked in to ${noteName} (${client}) at ${now}`);
        });
    }
    clockOut() {
        return __awaiter(this, void 0, void 0, function* () {
            var _a;
            if (!this.currentClock) {
                new obsidian_1.Notice("Not clocked in.");
                return;
            }
            const end = (0, obsidian_1.moment)();
            const start = (0, obsidian_1.moment)(this.currentClock.start, "YYYY-MM-DD ddd HH:mm");
            const duration = obsidian_1.moment.duration(end.diff(start));
            const durationStr = `${duration.hours()}:${duration.minutes().toString().padStart(2, "0")}`;
            const endStr = end.format("YYYY-MM-DD ddd HH:mm");
            const file = this.app.vault.getAbstractFileByPath(this.trackingFile);
            if (!file)
                return;
            let content = yield this.app.vault.read(file);
            const regex = new RegExp(`CLOCK: \\[${this.escapeRegex(this.currentClock.start)}\\]--.*`);
            let replacement;
            if (this.currentClock.note) {
                const noteName = this.currentClock.note.replace(/\.md$/, '');
                replacement = `CLOCK: [${this.currentClock.start}]--[${endStr}] => ${durationStr} [[${noteName}]] client:${this.currentClock.client} ${this.currentClock.desc ? `"${this.currentClock.desc}"` : ""}`;
            }
            else {
                replacement = `CLOCK: [${this.currentClock.start}]--[${endStr}] => ${durationStr} ${((_a = this.currentClock.tags) === null || _a === void 0 ? void 0 : _a.join(" ")) || ""} ${this.currentClock.desc ? `"${this.currentClock.desc}"` : ""}`;
            }
            content = content.replace(regex, replacement);
            yield this.app.vault.modify(file, content);
            this.currentClock = null;
            new obsidian_1.Notice(`Clocked out. Duration: ${durationStr}`);
        });
    }
    escapeRegex(str) {
        return str.replace(/[-\/\\^$*+?.()|[\]{}]/g, "\\$&");
    }
    formatMinutes(mins) {
        const h = Math.floor(mins / 60);
        const m = mins % 60;
        return `${h}:${m.toString().padStart(2, "0")}`;
    }
    renderClockTable(source, el, ctx) {
        return __awaiter(this, void 0, void 0, function* () {
            const options = this.parseClockTableOptions(source);
            const file = this.app.vault.getAbstractFileByPath(this.trackingFile);
            if (!file) {
                el.createEl("p", { text: "No time-tracking file found." });
                return;
            }
            const content = yield this.app.vault.read(file);
            const entries = this.parseClockEntries(content);
            if (options.groupBy === 'hierarchy') {
                if (options.orgMode) {
                    this.renderOrgModeTable(entries, el);
                }
                else {
                    this.renderHierarchicalTable(entries, el);
                }
            }
            else if (options.groupBy === 'tags') {
                this.renderTagGroupedTable(entries, el);
            }
            else {
                this.renderSimpleTable(entries, el);
            }
        });
    }
    parseClockTableOptions(source) {
        const options = {
            groupBy: 'date',
            maxLevel: 3,
            orgMode: false
        };
        const lines = source.split('\n');
        for (const line of lines) {
            const trimmed = line.trim();
            if (trimmed.startsWith(':groupBy')) {
                options.groupBy = trimmed.split(' ')[1];
            }
            else if (trimmed.startsWith(':maxLevel')) {
                options.maxLevel = parseInt(trimmed.split(' ')[1]) || 3;
            }
            else if (trimmed.startsWith(':orgMode') || trimmed === ':org') {
                options.orgMode = true;
            }
        }
        return options;
    }
    parseClockEntries(content) {
        const entries = [];
        const lines = content.split('\n');
        let currentDate = '';
        for (const line of lines) {
            if (line.startsWith('## ')) {
                currentDate = line.replace('## ', '').trim();
                continue;
            }
            const match = line.match(/CLOCK: \[(.*?)\]--\[(.*?)\] => (\d+):(\d+)(.*)/);
            if (match) {
                const [, start, end, hours, minutes, rest] = match;
                const duration = parseInt(hours) * 60 + parseInt(minutes);
                const noteMatch = rest.match(/\[\[(.*?)\]\]/);
                const clientMatch = rest.match(/client:([^\s]+)/);
                const tagMatches = rest.match(/(#[\w\/-]+)/g) || [];
                const descMatch = rest.match(/"([^"]+)"/);
                const entry = {
                    date: currentDate,
                    start,
                    end,
                    duration,
                    tags: tagMatches,
                    description: descMatch === null || descMatch === void 0 ? void 0 : descMatch[1]
                };
                if (noteMatch) {
                    entry.note = noteMatch[1] + '.md';
                    entry.client = clientMatch ? clientMatch[1] : 'Unknown Client';
                }
                entries.push(entry);
            }
        }
        return entries;
    }
    renderHierarchicalTable(entries, el) {
        const hierarchy = this.buildTagHierarchy(entries);
        const container = el.createEl('div', { cls: 'clocktable-container' });
        container.createEl('h4', { text: 'Clock Table (Hierarchical)' });
        const table = container.createEl('table', { cls: 'clocktable' });
        const thead = table.createEl('thead');
        const headerRow = thead.createEl('tr');
        headerRow.createEl('th', { text: 'Category', cls: 'category-header' });
        headerRow.createEl('th', { text: 'Time', cls: 'time-header' });
        headerRow.createEl('th', { text: '%', cls: 'percent-header' });
        const tbody = table.createEl('tbody');
        const totalMinutes = entries.reduce((sum, e) => sum + e.duration, 0);
        this.renderHierarchyNode(hierarchy, tbody, totalMinutes, 0);
        const totalRow = tbody.createEl('tr', { cls: 'total-row' });
        totalRow.createEl('td', { text: 'Total', cls: 'total-label' });
        totalRow.createEl('td', { text: this.formatMinutes(totalMinutes), cls: 'total-time' });
        totalRow.createEl('td', { text: '100%', cls: 'total-percent' });
    }
    renderHierarchyNode(node, tbody, totalMinutes, level) {
        if (level > 3)
            return;
        const sortedChildren = Object.values(node.children).sort((a, b) => b.totalTime - a.totalTime);
        for (const child of sortedChildren) {
            if (child.totalTime === 0)
                continue;
            const row = tbody.createEl('tr', { cls: `level-${level}` });
            const indent = '  '.repeat(level);
            const categoryCell = row.createEl('td', { cls: 'category-cell' });
            categoryCell.setText(`${indent}${child.name}`);
            row.createEl('td', {
                text: this.formatMinutes(child.totalTime),
                cls: 'time-cell'
            });
            const percent = ((child.totalTime / totalMinutes) * 100).toFixed(1);
            row.createEl('td', {
                text: `${percent}%`,
                cls: 'percent-cell'
            });
            this.renderHierarchyNode(child, tbody, totalMinutes, level + 1);
        }
    }
    buildTagHierarchy(entries) {
        const root = { name: 'Root', children: {}, totalTime: 0, entries: [] };
        for (const entry of entries) {
            if (entry.tags.length === 0) {
                this.addToHierarchy(root, ['untagged'], entry);
            }
            else {
                for (const tag of entry.tags) {
                    const parts = tag.replace('#', '').split('/');
                    this.addToHierarchy(root, parts, entry);
                }
            }
        }
        return root;
    }
    addToHierarchy(node, parts, entry) {
        node.totalTime += entry.duration;
        if (parts.length === 0) {
            node.entries.push(entry);
            return;
        }
        const [head, ...tail] = parts;
        if (!node.children[head]) {
            node.children[head] = { name: head, children: {}, totalTime: 0, entries: [] };
        }
        this.addToHierarchy(node.children[head], tail, entry);
    }
    renderOrgModeTable(entries, el) {
        const hierarchy = this.buildOrgStyleHierarchy(entries);
        const totalMinutes = entries.reduce((sum, e) => sum + e.duration, 0);
        const container = el.createEl('div', { cls: 'clocktable-container org-mode' });
        const textOutput = this.generateOrgModeText(hierarchy, totalMinutes);
        const preEl = container.createEl('pre', { cls: 'org-clocktable-text' });
        preEl.textContent = textOutput;
    }
    buildOrgStyleHierarchy(entries) {
        const root = {
            name: 'Root',
            children: {},
            totalTime: 0,
            entries: [],
            type: 'root'
        };
        const clientGroups = {};
        for (const entry of entries) {
            let groupKey;
            if (entry.note && entry.client) {
                groupKey = entry.client;
            }
            else {
                groupKey = entry.date || 'Unknown Date';
            }
            if (!clientGroups[groupKey]) {
                clientGroups[groupKey] = [];
            }
            clientGroups[groupKey].push(entry);
        }
        for (const [clientOrDate, clientEntries] of Object.entries(clientGroups)) {
            const clientTotalTime = clientEntries.reduce((sum, e) => sum + e.duration, 0);
            root.totalTime += clientTotalTime;
            const clientNode = {
                name: clientOrDate,
                children: {},
                totalTime: clientTotalTime,
                entries: clientEntries,
                type: 'date'
            };
            const projectGroups = {};
            for (const entry of clientEntries) {
                let projectKey;
                if (entry.note) {
                    projectKey = entry.note.replace(/\.md$/, '');
                }
                else if (entry.tags.length > 0) {
                    const primaryTag = entry.tags[0].replace('#', '');
                    projectKey = primaryTag.split('/')[0];
                }
                else {
                    projectKey = 'Untagged';
                }
                if (!projectGroups[projectKey]) {
                    projectGroups[projectKey] = [];
                }
                projectGroups[projectKey].push(entry);
            }
            for (const [project, projectEntries] of Object.entries(projectGroups)) {
                const projectTotalTime = projectEntries.reduce((sum, e) => sum + e.duration, 0);
                clientNode.children[project] = {
                    name: project,
                    children: {},
                    totalTime: projectTotalTime,
                    entries: projectEntries,
                    type: 'project'
                };
            }
            root.children[clientOrDate] = clientNode;
        }
        return root;
    }
    generateOrgModeText(node, totalMinutes) {
        let output = '';
        output += 'Clock summary at [' + (0, obsidian_1.moment)().format('YYYY-MM-DD ddd HH:mm') + ']\n\n';
        output += '| Headline                     | Time  |       |      |\n';
        output += '|------------------------------|-------|-------|------|\n';
        output += `| *Total time*                 | ${this.formatMinutes(totalMinutes).padStart(5)} |       |      |\n`;
        output += '|------------------------------|-------|-------|------|\n';
        const sortedClients = Object.values(node.children).sort((a, b) => b.totalTime - a.totalTime);
        for (const clientNode of sortedClients) {
            if (clientNode.totalTime === 0)
                continue;
            output += `| ${clientNode.name.padEnd(28)} | ${this.formatMinutes(clientNode.totalTime).padStart(5)} |       |      |\n`;
            const sortedProjects = Object.values(clientNode.children).sort((a, b) => b.totalTime - a.totalTime);
            for (const projectNode of sortedProjects) {
                if (projectNode.totalTime === 0)
                    continue;
                const projectLine = `\_ ${projectNode.name}`;
                output += `| ${projectLine.padEnd(28)} |       | ${this.formatMinutes(projectNode.totalTime).padStart(5)} |      |\n`;
                const taskGroups = this.groupTasksByDescription(projectNode.entries);
                if (Object.keys(taskGroups).length > 1) {
                    for (const [description, taskEntries] of Object.entries(taskGroups)) {
                        const taskTime = taskEntries.reduce((sum, e) => sum + e.duration, 0);
                        const taskName = description || 'Misc';
                        const taskLine = `\_ \_ ${taskName}`;
                        output += `| ${taskLine.padEnd(28)} |       |       | ${this.formatMinutes(taskTime).padStart(4)} |\n`;
                    }
                }
            }
        }
        return output;
    }
    groupTasksByDescription(entries) {
        const groups = {};
        for (const entry of entries) {
            const key = entry.description || 'General';
            if (!groups[key]) {
                groups[key] = [];
            }
            groups[key].push(entry);
        }
        return groups;
    }
    renderTagGroupedTable(entries, el) {
        const tagTotals = {};
        const totalMinutes = entries.reduce((sum, e) => sum + e.duration, 0);
        for (const entry of entries) {
            for (const tag of entry.tags) {
                tagTotals[tag] = (tagTotals[tag] || 0) + entry.duration;
            }
            if (entry.tags.length === 0) {
                tagTotals['#untagged'] = (tagTotals['#untagged'] || 0) + entry.duration;
            }
        }
        const container = el.createEl('div', { cls: 'clocktable-container' });
        container.createEl('h4', { text: 'Clock Table (By Tags)' });
        const table = container.createEl('table', { cls: 'clocktable' });
        const thead = table.createEl('thead');
        const headerRow = thead.createEl('tr');
        headerRow.createEl('th', { text: 'Tag' });
        headerRow.createEl('th', { text: 'Time' });
        headerRow.createEl('th', { text: '%' });
        const tbody = table.createEl('tbody');
        const sortedTags = Object.entries(tagTotals).sort((a, b) => b[1] - a[1]);
        for (const [tag, minutes] of sortedTags) {
            const row = tbody.createEl('tr');
            row.createEl('td', { text: tag });
            row.createEl('td', { text: this.formatMinutes(minutes), cls: 'time-cell' });
            row.createEl('td', { text: `${((minutes / totalMinutes) * 100).toFixed(1)}%`, cls: 'percent-cell' });
        }
        const totalRow = tbody.createEl('tr', { cls: 'total-row' });
        totalRow.createEl('td', { text: 'Total' });
        totalRow.createEl('td', { text: this.formatMinutes(totalMinutes) });
        totalRow.createEl('td', { text: '100%' });
    }
    renderSimpleTable(entries, el) {
        let totalMinutes = 0;
        const dayTotals = {};
        const tagTotals = {};
        for (const entry of entries) {
            totalMinutes += entry.duration;
            dayTotals[entry.date] = (dayTotals[entry.date] || 0) + entry.duration;
            for (const tag of entry.tags) {
                tagTotals[tag] = (tagTotals[tag] || 0) + entry.duration;
            }
        }
        const container = el.createEl('div', { cls: 'clocktable-container' });
        container.createEl('h4', { text: 'Clock Table (By Date)' });
        const table = container.createEl('table', { cls: 'clocktable' });
        const thead = table.createEl('thead');
        const headerRow = thead.createEl('tr');
        ["Date", ...Object.keys(tagTotals), "Total"].forEach(h => headerRow.createEl("th", { text: h }));
        const tbody = table.createEl('tbody');
        for (const [day, minutes] of Object.entries(dayTotals)) {
            const row = tbody.createEl("tr");
            row.createEl("td", { text: day });
            for (const tag of Object.keys(tagTotals)) {
                row.createEl("td", { text: "" });
            }
            row.createEl("td", { text: this.formatMinutes(minutes) });
        }
        const totalRow = tbody.createEl("tr", { cls: 'total-row' });
        totalRow.createEl("td", { text: "Total" });
        for (const tag of Object.keys(tagTotals)) {
            totalRow.createEl("td", { text: this.formatMinutes(tagTotals[tag]) });
        }
        totalRow.createEl("td", { text: this.formatMinutes(totalMinutes) });
    }
}
exports.default = ClockPlugin;
class InputModal extends obsidian_1.Modal {
    constructor(app, prompt, onSubmit) {
        super(app);
        this.prompt = prompt;
        this.onSubmit = onSubmit;
    }
    onOpen() {
        const { contentEl } = this;
        contentEl.createEl("h3", { text: this.prompt });
        const inputEl = contentEl.createEl("input", { type: "text" });
        inputEl.addEventListener("keydown", (e) => {
            if (e.key === "Enter") {
                this.close();
                this.onSubmit(inputEl.value);
            }
        });
        inputEl.focus();
    }
    onClose() {
        let { contentEl } = this;
        contentEl.empty();
    }
}
class NoteSearchModal extends obsidian_1.Modal {
    constructor(app, onSubmit) {
        super(app);
        this.selectedIndex = 0;
        this.filteredNotes = [];
        this.onSubmit = onSubmit;
    }
    onOpen() {
        const { contentEl } = this;
        contentEl.createEl("h3", { text: "Search for a project note" });
        const inputEl = contentEl.createEl("input", {
            type: "text",
            placeholder: "Type to search notes..."
        });
        const resultsEl = contentEl.createEl("div", { cls: "note-search-results" });
        const allNotes = this.app.vault.getMarkdownFiles();
        this.filteredNotes = allNotes;
        this.renderResults(resultsEl);
        inputEl.addEventListener("input", () => {
            const query = inputEl.value.toLowerCase();
            this.filteredNotes = allNotes.filter(note => note.basename.toLowerCase().includes(query));
            this.selectedIndex = 0;
            this.renderResults(resultsEl);
        });
        inputEl.addEventListener("keydown", (e) => {
            if (e.key === "ArrowDown") {
                e.preventDefault();
                this.selectedIndex = Math.min(this.selectedIndex + 1, this.filteredNotes.length - 1);
                this.renderResults(resultsEl);
            }
            else if (e.key === "ArrowUp") {
                e.preventDefault();
                this.selectedIndex = Math.max(this.selectedIndex - 1, 0);
                this.renderResults(resultsEl);
            }
            else if (e.key === "Enter") {
                e.preventDefault();
                if (this.filteredNotes[this.selectedIndex]) {
                    this.selectNote(this.filteredNotes[this.selectedIndex]);
                }
            }
            else if (e.key === "Escape") {
                this.close();
            }
        });
        inputEl.focus();
    }
    renderResults(container) {
        container.empty();
        this.filteredNotes.slice(0, 10).forEach((note, index) => {
            const resultEl = container.createEl("div", {
                cls: `note-search-result ${index === this.selectedIndex ? 'selected' : ''}`
            });
            const titleEl = resultEl.createEl("div", { cls: "note-title" });
            titleEl.setText(note.basename);
            if (note.path.includes('/')) {
                const pathEl = resultEl.createEl("div", { cls: "note-path" });
                pathEl.setText(note.path.replace(`/${note.name}`, ''));
            }
            resultEl.addEventListener("click", () => {
                this.selectNote(note);
            });
            resultEl.addEventListener("mouseenter", () => {
                this.selectedIndex = index;
                this.renderResults(container);
            });
        });
    }
    selectNote(note) {
        this.close();
        this.onSubmit(note.path);
    }
    onClose() {
        let { contentEl } = this;
        contentEl.empty();
    }
}
