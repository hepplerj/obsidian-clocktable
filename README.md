# Obsidian Clock Plugin

A time-tracking plugin for Obsidian inspired by Org-mode's clocking system. Clock in and out of tasks with tags and descriptions, then generate beautiful time reports with hierarchical views.

## Features

### ⏱️ Simple Clock In/Out
- **Clock In**: `Ctrl/Cmd + P` → "Clock In" - prompts for tags and optional description
- **Clock Out**: `Ctrl/Cmd + P` → "Clock Out" - automatically calculates duration
- Stores all time entries in a single `time-tracking.md` file
- Org-mode compatible CLOCK line format

### 📊 Flexible Time Reports
Generate clocktables with multiple view modes:
- **Hierarchical**: Organize by tag structure (e.g., `client > project`)
- **Tag Summary**: Flat view grouped by individual tags  
- **Date View**: Traditional daily breakdown

### 🏷️ Hierarchical Tag Organization
Use forward slashes in tags to create nested structures:
```
#work/client1/project-a
#work/client1/project-b  
#work/client2/consulting
#personal/learning/obsidian
```

Automatically generates reports like:
```
work (8:45) 73%
  client1 (5:30) 46%
    project-a (3:30) 29%
    project-b (2:00) 17%
  client2 (3:15) 27%
    consulting (3:15) 27%
personal (3:15) 27%
  learning (3:15) 27%
    obsidian (3:15) 27%
```

## Installation

### Manual Installation
1. Download the plugin files
2. Create folder `.obsidian/plugins/clock-plugin/` in your vault
3. Copy `main.js` and `manifest.json` to the folder
4. Enable the plugin in Obsidian Settings → Community Plugins

### Development
```bash
git clone https://github.com/yourusername/obsidian-clock-plugin
cd obsidian-clock-plugin
npm install
npm run build
```

## Usage

### Basic Time Tracking

1. **Start tracking**: Use command "Clock In"
   - Enter tags: `work, client1, urgent` (commas optional)
   - Add description: `"Working on homepage redesign"` (optional)

2. **Stop tracking**: Use command "Clock Out"
   - Automatically calculates duration
   - Updates the CLOCK line with end time

### Generated Time Data
Clock entries are stored in `time-tracking.md`:

```markdown
# Time Tracking

## 2024-03-15

CLOCK: [2024-03-15 Fri 09:30]--[2024-03-15 Fri 11:45] => 2:15 #work #client1 "Project planning"
CLOCK: [2024-03-15 Fri 14:00]--[2024-03-15 Fri 16:30] => 2:30 #work #client1 "Implementation"
```

### Creating Time Reports

Add clocktable code blocks to any note:

#### Hierarchical View (Recommended)
````markdown
```clocktable
:groupBy hierarchy
:maxLevel 3
```
````

#### Tag Summary
````markdown
```clocktable
:groupBy tags
```
````

#### Simple Date View
````markdown
```clocktable
```
````

## Configuration Options

### ClockTable Parameters
- `:groupBy hierarchy` - Create nested view based on tag structure
- `:groupBy tags` - Flat summary by individual tags  
- `:groupBy date` - Group by date (default)
- `:maxLevel 3` - Maximum nesting depth for hierarchy view
- `:org` - Render the table like an org clocktable layout

### File Location
The plugin creates `time-tracking.md` in your vault root. You can change the filename by modifying the `trackingFile` property in the plugin code.

## Contributing

Found a bug or have a feature request? Please open an issue on GitHub!

### Development Setup
```bash
npm install
npm run dev  # Watch mode for development
npm run build  # Production build
```

## Changelog

### v1.0.0
- Initial release
- Basic clock in/out functionality
- Hierarchical clocktable views
- Note-based organization
