export class SaveManager {
  constructor() {
    this.history = [[]];      // initial empty state
    this.historyIndex = 0;
    this.maxHistory = 50;
    this.storageKey = 'industrial_city_v1';
  }

  // Push a new snapshot (called after every change)
  push(state) {
    // Trim any future history (after a new action, redo is cleared)
    if (this.historyIndex < this.history.length - 1) {
      this.history.splice(this.historyIndex + 1);
    }

    this.history.push(state);
    if (this.history.length > this.maxHistory) {
      this.history.shift();
      this.historyIndex--;
    } else {
      this.historyIndex++;
    }
  }

  canUndo() { return this.historyIndex > 0; }
  canRedo() { return this.historyIndex < this.history.length - 1; }

  undo() {
    if (!this.canUndo()) return null;
    this.historyIndex--;
    return this.history[this.historyIndex];
  }

  redo() {
    if (!this.canRedo()) return null;
    this.historyIndex++;
    return this.history[this.historyIndex];
  }

  getCurrent() {
    return this.historyIndex >= 0 ? this.history[this.historyIndex] : null;
  }

  // Serialize city state for snapshot
  serializeCity(placedObjects) {
    return placedObjects.map((o) => ({
      id: o.id,
      x: o.x,
      z: o.z,
      rotation: o.rotation || 0,
      footprint: o.footprint || 1,
      color: o.color || null,
    }));
  }

  // Save to localStorage
  saveLocal(placedObjects) {
    try {
      const data = {
        version: 1,
        timestamp: Date.now(),
        objects: this.serializeCity(placedObjects),
      };
      localStorage.setItem(this.storageKey, JSON.stringify(data));
      return true;
    } catch (e) {
      console.warn('localStorage save failed:', e);
      return false;
    }
  }

  // Load from localStorage
  loadLocal() {
    try {
      const raw = localStorage.getItem(this.storageKey);
      if (!raw) return null;
      const data = JSON.parse(raw);
      return data.objects || null;
    } catch (e) {
      console.warn('localStorage load failed:', e);
      return null;
    }
  }

  // Export as JSON file
  exportJSON(placedObjects) {
    const data = {
      version: 1,
      timestamp: Date.now(),
      objects: this.serializeCity(placedObjects),
    };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `city_${new Date().toISOString().slice(0, 16)}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  // Import from JSON file input
  importJSON(fileInput) {
    return new Promise((resolve, reject) => {
      const file = fileInput.files[0];
      if (!file) return resolve(null);
      const reader = new FileReader();
      reader.onload = (e) => {
        try {
          const data = JSON.parse(e.target.result);
          resolve(data.objects || null);
        } catch (err) {
          reject(err);
        }
      };
      reader.onerror = () => reject(new Error('Failed to read file'));
      reader.readAsText(file);
    });
  }

  clearCity() {
    this.history = [];
    this.historyIndex = -1;
  }
}
