export class UI {
  constructor() {
    this.dockItems = document.getElementById('dock-items');
    this.dockCategories = document.getElementById('dock-categories');
    this.toolName = document.getElementById('tool-name');
    this.toolHints = document.getElementById('tool-hints');
    this.counters = {
      buildings: document.getElementById('counter-buildings'),
      height: document.getElementById('counter-height'),
    };
    this.helpOverlay = document.getElementById('help-overlay');
    this.btnHelp = document.getElementById('btn-help');
    this.btnCloseHelp = document.getElementById('btn-close-help');
    this.btnDayNight = document.getElementById('btn-daynight');
    this.btnUndo = document.getElementById('btn-undo');
    this.btnRedo = document.getElementById('btn-redo');
    this.btnSave = document.getElementById('btn-save');
    this.btnLoad = document.getElementById('btn-load');
    this.btnExport = document.getElementById('btn-export');
    this.btnClear = document.getElementById('btn-clear');

    this.selectedCategory = 'buildings';
    this.selectedItemId = null;
    this.itemElements = new Map(); // id -> DOM element
    this.categoryButtons = new Map();

    this.onItemSelect = null;
    this.onToolChange = null;
    this.onUndo = null;
    this.onRedo = null;
    this.onSave = null;
    this.onLoad = null;
    this.onExport = null;
    this.onClear = null;
    this.onDayNight = null;
    this.onToggleHelp = null;

    this._bind();
  }

  _bind() {
    this.btnHelp.addEventListener('click', () => this.onToggleHelp && this.onToggleHelp());
    this.btnCloseHelp.addEventListener('click', () => this.onToggleHelp && this.onToggleHelp());
    this.btnDayNight.addEventListener('click', () => this.onDayNight && this.onDayNight());
    this.btnUndo.addEventListener('click', () => this.onUndo && this.onUndo());
    this.btnRedo.addEventListener('click', () => this.onRedo && this.onRedo());
    this.btnSave.addEventListener('click', () => this.onSave && this.onSave());
    this.btnLoad.addEventListener('click', () => this.onLoad && this.onLoad());
    this.btnExport.addEventListener('click', () => this.onExport && this.onExport());
    this.btnClear.addEventListener('click', () => this.onClear && this.onClear());

    // Close help on Escape
    document.addEventListener('keydown', (e) => {
      if (e.key === 'h' || e.key === 'H') {
        if (this.onToggleHelp) this.onToggleHelp();
      }
    });
  }

  setCounters(buildings, maxHeight) {
    this.counters.buildings.textContent = buildings;
    this.counters.height.textContent = maxHeight;
  }

  setTool(name, hints) {
    this.toolName.textContent = name;
    if (hints) this.toolHints.textContent = hints;
  }

  // Build category tabs
  renderCategories(categories, onCategoryClick) {
    this.dockCategories.innerHTML = '';
    this.categoryButtons.clear();
    categories.forEach((cat) => {
      const btn = document.createElement('button');
      btn.className = `cat-btn ${cat.key === this.selectedCategory ? 'active' : ''}`;
      btn.textContent = cat.label;
      btn.addEventListener('click', () => {
        this.selectedCategory = cat.key;
        this.updateCategoryButtons();
        onCategoryClick(cat.key);
      });
      this.dockCategories.appendChild(btn);
      this.categoryButtons.set(cat.key, btn);
    });
  }

  updateCategoryButtons() {
    this.categoryButtons.forEach((btn, key) => {
      btn.classList.toggle('active', key === this.selectedCategory);
    });
  }

  // Build item cards with thumbnails
  renderItems(items, thumbnails, onItemClick) {
    this.dockItems.innerHTML = '';
    this.itemElements.clear();
    items.forEach((item) => {
      const card = document.createElement('div');
      card.className = `item-card ${item.id === this.selectedItemId ? 'selected' : ''}`;
      card.addEventListener('click', () => {
        this.selectedItemId = item.id;
        this.updateItemSelection();
        onItemClick(item);
      });

      const thumb = document.createElement('div');
      thumb.className = 'item-thumb';
      const img = document.createElement('img');
      img.src = thumbnails.get(item.id) || 'data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMjU2IiBoZWlnaHQ9IjI1NiIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj48cmVjdCB3aWR0aD0iMTAwJSIgaGVpZ2h0PSIxMDAlIiBmaWxsPSIjZThlOGU4Ii8+PC9zdmc+';
      img.alt = item.name;
      img.onerror = () => {
        img.style.display = 'none';
        thumb.textContent = '?';
        thumb.style.display = 'flex';
        thumb.style.alignItems = 'center';
        thumb.style.justifyContent = 'center';
        thumb.style.fontSize = '24px';
      };
      thumb.appendChild(img);

      const name = document.createElement('div');
      name.className = 'item-name';
      name.textContent = item.name;

      card.appendChild(thumb);
      card.appendChild(name);
      this.dockItems.appendChild(card);
      this.itemElements.set(item.id, card);
    });
  }

  updateItemSelection() {
    this.itemElements.forEach((el, id) => {
      el.classList.toggle('selected', id === this.selectedItemId);
    });
  }

  showHelp(show) {
    this.helpOverlay.style.display = show ? 'flex' : 'none';
  }

  setDayNightIcon(isNight) {
    this.btnDayNight.textContent = isNight ? '🌙' : '☀';
    this.btnDayNight.title = isNight ? 'Switch to Day' : 'Switch to Night';
  }

  setUndoRedoState(canUndo, canRedo) {
    this.btnUndo.disabled = !canUndo;
    this.btnRedo.disabled = !canRedo;
  }

  showLoading(show, progress, status) {
    const screen = document.getElementById('loading-screen');
    if (show) {
      screen.classList.remove('hidden');
      if (progress !== undefined) document.getElementById('loading-progress').textContent = progress + '%';
      if (status) document.getElementById('loading-status').textContent = status;
    } else {
      screen.classList.add('hidden');
    }
  }
}
