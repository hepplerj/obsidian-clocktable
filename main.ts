import {
  App,
  MarkdownPostProcessorContext,
  Modal,
  Notice,
  Plugin,
  TFile,
  moment
} from "obsidian";

// Clock Plugin Interfaces and Types
// Add these to the top of your main plugin file

interface ClockSession {
  start: string;
  tags?: string[];
  desc?: string;
  note?: string; // Note path for note-based tracking
  client?: string; // Client from note frontmatter
}

interface ClockEntry {
  date: string;
  start: string;
  end: string;
  duration: number; // minutes
  tags: string[];
  description?: string;
  note?: string; // Note path for note-based entries
  client?: string; // Client from note frontmatter
}

interface ClockTableOptions {
  scope?: 'day' | 'week' | 'month' | 'all';
  groupBy?: 'date' | 'tags' | 'hierarchy';
  maxLevel?: number;
  tags?: string[];
  orgMode?: boolean;
}

interface HierarchyNode {
  name: string;
  children: Record<string, HierarchyNode>;
  totalTime: number;
  entries: ClockEntry[];
}

interface OrgHierarchyNode {
  name: string;
  children: Record<string, OrgHierarchyNode>;
  totalTime: number;
  entries: ClockEntry[];
  type: 'root' | 'date' | 'project';
}

export default class ClockPlugin extends Plugin {
  trackingFile: string = "time-tracking.md";
  currentClock: ClockSession | null = null;

  async onload() {
    // Load CSS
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
  }

  onunload() {
    // Clean up CSS when plugin is disabled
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

  // Prompt for note selection + description
  async promptClockIn() {
    if (this.currentClock) {
      new Notice("Already clocked in!");
      return;
    }

    new NoteSearchModal(this.app, async (selectedNote) => {
      new InputModal(this.app, "Enter description (optional):", async (descInput) => {
        await this.clockInWithNote(selectedNote, descInput);
      }).open();
    }).open();
  }

  async clockIn(tags: string[], desc?: string) {
    const now = moment().format("YYYY-MM-DD ddd HH:mm");
    this.currentClock = { start: now, tags, desc };

    // ensure tracking file exists
    let file = this.app.vault.getAbstractFileByPath(this.trackingFile);
    if (!file) {
      await this.app.vault.create(this.trackingFile, "# Time Tracking\n");
      file = this.app.vault.getAbstractFileByPath(this.trackingFile);
    }

    const today = moment().format("YYYY-MM-DD");
    let fileContent = await this.app.vault.read(file as TFile);

    if (!fileContent.includes(`## ${today}`)) {
      fileContent += `\n\n## ${today}\n`;
    }

    const line = `CLOCK: [${now}]-- ${tags.join(" ")} ${desc ? `"${desc}"` : ""}`;
    fileContent += line + "\n";

    await this.app.vault.modify(file as TFile, fileContent);
    new Notice(`Clocked in at ${now}`);
  }

  async clockInWithNote(notePath: string, desc?: string) {
    const now = moment().format("YYYY-MM-DD ddd HH:mm");
    
    // Get client info from note frontmatter
    const noteFile = this.app.vault.getAbstractFileByPath(notePath);
    let client = "Unknown Client";
    
    if (noteFile && noteFile instanceof TFile) {
      const noteContent = await this.app.vault.read(noteFile);
      const frontmatter = this.app.metadataCache.getFileCache(noteFile)?.frontmatter;
      client = frontmatter?.client || frontmatter?.Client || "Unknown Client";
    }
    
    this.currentClock = { start: now, note: notePath, client, desc };

    // ensure tracking file exists
    let file = this.app.vault.getAbstractFileByPath(this.trackingFile);
    if (!file) {
      await this.app.vault.create(this.trackingFile, "# Time Tracking\n");
      file = this.app.vault.getAbstractFileByPath(this.trackingFile);
    }

    const today = moment().format("YYYY-MM-DD");
    let fileContent = await this.app.vault.read(file as TFile);

    if (!fileContent.includes(`## ${today}`)) {
      fileContent += `\n\n## ${today}\n`;
    }

    const noteName = notePath.replace(/\.md$/, '');
    const line = `CLOCK: [${now}]-- [[${noteName}]] client:${client} ${desc ? `"${desc}"` : ""}`;
    fileContent += line + "\n";

    await this.app.vault.modify(file as TFile, fileContent);
    new Notice(`Clocked in to ${noteName} (${client}) at ${now}`);
  }

  async clockOut() {
    if (!this.currentClock) {
      new Notice("Not clocked in.");
      return;
    }

    const end = moment();
    const start = moment(this.currentClock.start, "YYYY-MM-DD ddd HH:mm");
    const duration = moment.duration(end.diff(start));
    const durationStr = `${duration.hours()}:${duration.minutes().toString().padStart(2, "0")}`;
    const endStr = end.format("YYYY-MM-DD ddd HH:mm");

    const file = this.app.vault.getAbstractFileByPath(this.trackingFile);
    if (!file) return;

    let content = await this.app.vault.read(file as TFile);

    // replace the last open CLOCK line
    const regex = new RegExp(`CLOCK: \\[${this.escapeRegex(this.currentClock.start)}\\]--.*`);
    
    let replacement: string;
    if (this.currentClock.note) {
      // Note-based entry
      const noteName = this.currentClock.note.replace(/\.md$/, '');
      replacement = `CLOCK: [${this.currentClock.start}]--[${endStr}] => ${durationStr} [[${noteName}]] client:${this.currentClock.client} ${this.currentClock.desc ? `"${this.currentClock.desc}"` : ""}`;
    } else {
      // Tag-based entry (legacy)
      replacement = `CLOCK: [${this.currentClock.start}]--[${endStr}] => ${durationStr} ${this.currentClock.tags?.join(" ") || ""} ${this.currentClock.desc ? `"${this.currentClock.desc}"` : ""}`;
    }
    
    content = content.replace(regex, replacement);

    await this.app.vault.modify(file as TFile, content);
    this.currentClock = null;

    new Notice(`Clocked out. Duration: ${durationStr}`);
  }

  escapeRegex(str: string) {
    return str.replace(/[-\/\\^$*+?.()|[\]{}]/g, "\\$&");
  }

  formatMinutes(mins: number): string {
    const h = Math.floor(mins / 60);
    const m = mins % 60;
    return `${h}:${m.toString().padStart(2, "0")}`;
  }

  // Enhanced clocktable rendering
  async renderClockTable(source: string, el: HTMLElement, ctx: MarkdownPostProcessorContext) {
    const options = this.parseClockTableOptions(source);

    const file = this.app.vault.getAbstractFileByPath(this.trackingFile);
    if (!file) {
      el.createEl("p", { text: "No time-tracking file found." });
      return;
    }

    const content = await this.app.vault.read(file as TFile);
    const entries = this.parseClockEntries(content);

    if (options.groupBy === 'hierarchy') {
      if (options.orgMode) {
        this.renderOrgModeTable(entries, el);
      } else {
        this.renderHierarchicalTable(entries, el);
      }
    } else if (options.groupBy === 'tags') {
      this.renderTagGroupedTable(entries, el);
    } else {
      this.renderSimpleTable(entries, el);
    }
  }

  parseClockTableOptions(source: string): ClockTableOptions {
    const options: ClockTableOptions = {
      groupBy: 'date',
      maxLevel: 3,
      orgMode: false
    };

    const lines = source.split('\n');
    for (const line of lines) {
      const trimmed = line.trim();
      if (trimmed.startsWith(':groupBy')) {
        options.groupBy = trimmed.split(' ')[1] as any;
      } else if (trimmed.startsWith(':maxLevel')) {
        options.maxLevel = parseInt(trimmed.split(' ')[1]) || 3;
      } else if (trimmed.startsWith(':orgMode') || trimmed === ':org') {
        options.orgMode = true;
      }
    }

    return options;
  }

  parseClockEntries(content: string): ClockEntry[] {
    const entries: ClockEntry[] = [];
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

        // Check if this is a note-based entry
        const noteMatch = rest.match(/\[\[(.*?)\]\]/);
        const clientMatch = rest.match(/client:([^\s]+)/);
        const tagMatches = rest.match(/(#[\w\/-]+)/g) || [];
        const descMatch = rest.match(/"([^"]+)"/);

        const entry: ClockEntry = {
          date: currentDate,
          start,
          end,
          duration,
          tags: tagMatches,
          description: descMatch?.[1]
        };

        // Add note-based data if present
        if (noteMatch) {
          entry.note = noteMatch[1] + '.md';
          entry.client = clientMatch ? clientMatch[1] : 'Unknown Client';
        }

        entries.push(entry);
      }
    }

    return entries;
  }

  // Obsidian-style hierarchical table
  renderHierarchicalTable(entries: ClockEntry[], el: HTMLElement) {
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

    // Total row
    const totalRow = tbody.createEl('tr', { cls: 'total-row' });
    totalRow.createEl('td', { text: 'Total', cls: 'total-label' });
    totalRow.createEl('td', { text: this.formatMinutes(totalMinutes), cls: 'total-time' });
    totalRow.createEl('td', { text: '100%', cls: 'total-percent' });
  }

  renderHierarchyNode(node: HierarchyNode, tbody: HTMLElement, totalMinutes: number, level: number) {
    if (level > 3) return;

    const sortedChildren = Object.values(node.children).sort((a, b) => b.totalTime - a.totalTime);

    for (const child of sortedChildren) {
      if (child.totalTime === 0) continue;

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

  buildTagHierarchy(entries: ClockEntry[]): HierarchyNode {
    const root: HierarchyNode = { name: 'Root', children: {}, totalTime: 0, entries: [] };

    for (const entry of entries) {
      if (entry.tags.length === 0) {
        this.addToHierarchy(root, ['untagged'], entry);
      } else {
        for (const tag of entry.tags) {
          const parts = tag.replace('#', '').split('/');
          this.addToHierarchy(root, parts, entry);
        }
      }
    }

    return root;
  }

  addToHierarchy(node: HierarchyNode, parts: string[], entry: ClockEntry) {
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

  // Org-mode style plain text layout
  renderOrgModeTable(entries: ClockEntry[], el: HTMLElement) {
    const hierarchy = this.buildOrgStyleHierarchy(entries);
    const totalMinutes = entries.reduce((sum, e) => sum + e.duration, 0);

    const container = el.createEl('div', { cls: 'clocktable-container org-mode' });
    
    // Create plain text output
    const textOutput = this.generateOrgModeText(hierarchy, totalMinutes);
    
    // Use a pre element to preserve formatting
    const preEl = container.createEl('pre', { cls: 'org-clocktable-text' });
    preEl.textContent = textOutput;
  }

  buildOrgStyleHierarchy(entries: ClockEntry[]): OrgHierarchyNode {
    const root: OrgHierarchyNode = {
      name: 'Root',
      children: {},
      totalTime: 0,
      entries: [],
      type: 'root'
    };

    // Group by client first (for note-based entries) or date (for tag-based entries)
    const clientGroups: Record<string, ClockEntry[]> = {};
    
    for (const entry of entries) {
      let groupKey: string;
      
      if (entry.note && entry.client) {
        // Note-based entry: group by client
        groupKey = entry.client;
      } else {
        // Tag-based entry: group by date for backward compatibility
        groupKey = entry.date || 'Unknown Date';
      }
      
      if (!clientGroups[groupKey]) {
        clientGroups[groupKey] = [];
      }
      clientGroups[groupKey].push(entry);
    }

    // Build hierarchy: Root > Client > Note/Project
    for (const [clientOrDate, clientEntries] of Object.entries(clientGroups)) {
      const clientTotalTime = clientEntries.reduce((sum, e) => sum + e.duration, 0);
      root.totalTime += clientTotalTime;

      const clientNode: OrgHierarchyNode = {
        name: clientOrDate,
        children: {},
        totalTime: clientTotalTime,
        entries: clientEntries,
        type: 'date' // Reusing 'date' type for client level
      };

      // Group entries by note (for note-based) or tag (for tag-based)
      const projectGroups: Record<string, ClockEntry[]> = {};
      for (const entry of clientEntries) {
        let projectKey: string;

        if (entry.note) {
          // Note-based entry: use note name as project
          projectKey = entry.note.replace(/\.md$/, '');
        } else if (entry.tags.length > 0) {
          // Tag-based entry: use first tag
          const primaryTag = entry.tags[0].replace('#', '');
          projectKey = primaryTag.split('/')[0];
        } else {
          projectKey = 'Untagged';
        }

        if (!projectGroups[projectKey]) {
          projectGroups[projectKey] = [];
        }
        projectGroups[projectKey].push(entry);
      }

      // Add project nodes under client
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

  generateOrgModeText(node: OrgHierarchyNode, totalMinutes: number): string {
    let output = '';
    
    // Header
    output += 'Clock summary at [' + moment().format('YYYY-MM-DD ddd HH:mm') + ']\n\n';
    
    // Column headers (org-mode style)
    output += '| Headline                     | Time  |       |      |\n';
    output += '|------------------------------|-------|-------|------|\n';
    
    // Total time
    output += `| *Total time*                 | ${this.formatMinutes(totalMinutes).padStart(5)} |       |      |\n`;
    output += '|------------------------------|-------|-------|------|\n';

    // Sort clients/dates by total time (descending)
    const sortedClients = Object.values(node.children).sort((a, b) => b.totalTime - a.totalTime);

    for (const clientNode of sortedClients) {
      if (clientNode.totalTime === 0) continue;

      // Client row (level 0) - could be client name or date for legacy entries
      output += `| ${clientNode.name.padEnd(28)} | ${this.formatMinutes(clientNode.totalTime).padStart(5)} |       |      |\n`;

      // Sort projects/notes by time (descending)
      const sortedProjects = Object.values(clientNode.children).sort((a, b) => b.totalTime - a.totalTime);

      for (const projectNode of sortedProjects) {
        if (projectNode.totalTime === 0) continue;

        // Project/Note row (level 1) - with single underscore prefix like org-mode
        const projectLine = `\_ ${projectNode.name}`;
        output += `| ${projectLine.padEnd(28)} |       | ${this.formatMinutes(projectNode.totalTime).padStart(5)} |      |\n`;

        // Show individual tasks/descriptions (level 2)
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

  // Helper to group tasks by description within a project
  groupTasksByDescription(entries: ClockEntry[]): Record<string, ClockEntry[]> {
    const groups: Record<string, ClockEntry[]> = {};

    for (const entry of entries) {
      const key = entry.description || 'General';
      if (!groups[key]) {
        groups[key] = [];
      }
      groups[key].push(entry);
    }

    return groups;
  }

  renderTagGroupedTable(entries: ClockEntry[], el: HTMLElement) {
    const tagTotals: Record<string, number> = {};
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

  renderSimpleTable(entries: ClockEntry[], el: HTMLElement) {
    // Your original table logic
    let totalMinutes = 0;
    const dayTotals: Record<string, number> = {};
    const tagTotals: Record<string, number> = {};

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

class InputModal extends Modal {
  prompt: string;
  onSubmit: (value: string) => void;

  constructor(app: App, prompt: string, onSubmit: (value: string) => void) {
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

class NoteSearchModal extends Modal {
  onSubmit: (notePath: string) => void;
  selectedIndex: number = 0;
  filteredNotes: TFile[] = [];

  constructor(app: App, onSubmit: (notePath: string) => void) {
    super(app);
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

    // Get all markdown files
    const allNotes = this.app.vault.getMarkdownFiles();
    this.filteredNotes = allNotes;
    this.renderResults(resultsEl);

    inputEl.addEventListener("input", () => {
      const query = inputEl.value.toLowerCase();
      this.filteredNotes = allNotes.filter(note => 
        note.basename.toLowerCase().includes(query)
      );
      this.selectedIndex = 0;
      this.renderResults(resultsEl);
    });

    inputEl.addEventListener("keydown", (e) => {
      if (e.key === "ArrowDown") {
        e.preventDefault();
        this.selectedIndex = Math.min(this.selectedIndex + 1, this.filteredNotes.length - 1);
        this.renderResults(resultsEl);
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        this.selectedIndex = Math.max(this.selectedIndex - 1, 0);
        this.renderResults(resultsEl);
      } else if (e.key === "Enter") {
        e.preventDefault();
        if (this.filteredNotes[this.selectedIndex]) {
          this.selectNote(this.filteredNotes[this.selectedIndex]);
        }
      } else if (e.key === "Escape") {
        this.close();
      }
    });

    inputEl.focus();
  }

  renderResults(container: HTMLElement) {
    container.empty();
    
    this.filteredNotes.slice(0, 10).forEach((note, index) => {
      const resultEl = container.createEl("div", { 
        cls: `note-search-result ${index === this.selectedIndex ? 'selected' : ''}` 
      });
      
      // Show just the note title, with path as subtitle for disambiguation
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

  selectNote(note: TFile) {
    this.close();
    this.onSubmit(note.path);
  }

  onClose() {
    let { contentEl } = this;
    contentEl.empty();
  }
}