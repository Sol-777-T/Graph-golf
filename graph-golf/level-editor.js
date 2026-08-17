/**
 * Graph Golf - Level Editor Module (Prototype Grid Version)
 * Mouse actions, collision handles, and properties panels for Course Designer
 * placing Trees, Sand traps, Water hazards, Balls, and Flags.
 */

const LevelEditor = (() => {
    let active = false;
    let currentTool = "select"; // "select", "hill" (Tree), "water", "sand", "ball", "flag"
    let selectedItem = null; // { type, index }
    let isDragging = false;

    // DOM Elements
    let editorSidebar = null;
    let nameInput = null;
    let parInput = null;
    let toolButtons = [];
    let exportBtn = null;
    let importBtn = null;
    let shareBox = null;
    let propertiesPanel = null;

    function isOpen() {
        return active;
    }

    function enable() {
        active = true;
        setupDOM();
        Game.loadLevel();
        console.log("Course Designer Mode Enabled.");
    }

    function disable() {
        active = false;
        selectedItem = null;
        isDragging = false;
        console.log("Course Designer Mode Disabled.");
    }

    function setupDOM() {
        if (editorSidebar) return;

        editorSidebar = document.getElementById("editor-sidebar");
        nameInput = document.getElementById("editor-level-name");
        parInput = document.getElementById("editor-level-par");
        shareBox = document.getElementById("editor-share-box");
        propertiesPanel = document.getElementById("item-properties-panel");

        // Sync initial values
        nameInput.value = Game.getLevel().name;
        parInput.value = Game.getLevel().par;

        nameInput.addEventListener("input", (e) => {
            Game.getLevel().name = e.target.value;
            document.getElementById("level-display").innerText = e.target.value;
        });

        parInput.addEventListener("input", (e) => {
            Game.getLevel().par = parseInt(e.target.value) || 2;
            document.getElementById("par-display").innerText = e.target.value;
        });

        // Tool buttons
        toolButtons = document.querySelectorAll(".btn-tool");
        toolButtons.forEach((btn) => {
            btn.addEventListener("click", () => {
                toolButtons.forEach((b) => b.classList.remove("active"));
                btn.classList.add("active");
                currentTool = btn.getAttribute("data-tool");
                selectedItem = null;
                updatePropertiesPanel();
                GameAudio.playClick();
            });
        });

        // Buttons bindings
        exportBtn = document.getElementById("editor-export-btn");
        exportBtn.addEventListener("click", exportLevel);

        importBtn = document.getElementById("editor-import-btn");
        importBtn.addEventListener("click", importLevel);
    }

    function exportLevel() {
        const lvl = Game.getLevel();
        const codeData = {
            name: lvl.name || "Custom Course",
            par: lvl.par || 2,
            ballStart: lvl.ballStart,
            flag: lvl.flag,
            trees: lvl.trees || [],
            sands: lvl.sands || [],
            waters: lvl.waters || []
        };
        const jsonStr = JSON.stringify(codeData);
        const b64Str = btoa(unescape(encodeURIComponent(jsonStr)));
        shareBox.value = b64Str;
        shareBox.select();
        document.execCommand("copy");
        alert("Course code copied! Send it to a friend.");
        GameAudio.playWin();
    }

    function importLevel() {
        const code = prompt("Paste your Graph Golf Course Code here:");
        if (!code) return;

        try {
            const decoded = decodeURIComponent(escape(atob(code)));
            const data = JSON.parse(decoded);

            if (!data.ballStart || !data.flag) {
                throw new Error("Invalid course structure.");
            }

            const customLvl = {
                name: data.name || "Imported Course",
                par: data.par || 2,
                ballStart: data.ballStart,
                flag: data.flag,
                trees: data.trees || [],
                sands: data.sands || [],
                waters: data.waters || []
            };

            Game.levels[Game.levels.length - 1] = customLvl;
            Game.setLevelIndex(Game.levels.length - 1);

            setupDOM();
            nameInput.value = customLvl.name;
            parInput.value = customLvl.par;

            GameAudio.playWin();
            alert("Course loaded successfully!");
        } catch (e) {
            GameAudio.playError();
            alert("Failed to load course code. Error: " + e.message);
        }
    }

    function onMouseDown(e, mathPos) {
        if (!active) return false;

        const lvl = Game.getLevel();
        const clickRadius = 0.6; // math unit tolerance

        // Tool placements
        if (currentTool !== "select") {
            handleEditorPlacement(mathPos);
            return true;
        }

        // 1. Check Ball Start
        let dist = Math.sqrt(Math.pow(mathPos.x - lvl.ballStart.x, 2) + Math.pow(mathPos.y - lvl.ballStart.y, 2));
        if (dist < clickRadius) {
            selectedItem = { type: 'ball' };
            isDragging = true;
            updatePropertiesPanel();
            GameAudio.playClick();
            return true;
        }

        // 2. Check Flag
        dist = Math.sqrt(Math.pow(mathPos.x - lvl.flag.x, 2) + Math.pow(mathPos.y - lvl.flag.y, 2));
        if (dist < clickRadius) {
            selectedItem = { type: 'flag' };
            isDragging = true;
            updatePropertiesPanel();
            GameAudio.playClick();
            return true;
        }

        // 3. Check Trees
        if (lvl.trees) {
            for (let i = 0; i < lvl.trees.length; i++) {
                const tree = lvl.trees[i];
                dist = Math.sqrt(Math.pow(mathPos.x - tree.x, 2) + Math.pow(mathPos.y - tree.y, 2));
                if (dist < clickRadius) {
                    selectedItem = { type: 'tree', index: i };
                    isDragging = true;
                    updatePropertiesPanel();
                    GameAudio.playClick();
                    return true;
                }
            }
        }

        // 4. Check Sands
        if (lvl.sands) {
            for (let i = 0; i < lvl.sands.length; i++) {
                const sand = lvl.sands[i];
                dist = Math.sqrt(Math.pow(mathPos.x - sand.x, 2) + Math.pow(mathPos.y - sand.y, 2));
                if (dist < clickRadius * 1.5) {
                    selectedItem = { type: 'sand', index: i };
                    isDragging = true;
                    updatePropertiesPanel();
                    GameAudio.playClick();
                    return true;
                }
            }
        }

        // 5. Check Waters
        if (lvl.waters) {
            for (let i = 0; i < lvl.waters.length; i++) {
                const water = lvl.waters[i];
                dist = Math.sqrt(Math.pow(mathPos.x - water.x, 2) + Math.pow(mathPos.y - water.y, 2));
                if (dist < clickRadius * 1.5) {
                    selectedItem = { type: 'water', index: i };
                    isDragging = true;
                    updatePropertiesPanel();
                    GameAudio.playClick();
                    return true;
                }
            }
        }

        selectedItem = null;
        updatePropertiesPanel();
        return false;
    }

    function handleEditorPlacement(mathPos) {
        const lvl = Game.getLevel();

        const gridSnap = (v) => Math.round(v * 2) / 2;

        if (currentTool === "ball") {
            lvl.ballStart.x = gridSnap(mathPos.x);
            lvl.ballStart.y = gridSnap(mathPos.y);
            Game.loadLevel();
            GameAudio.playClick();
        } 
        else if (currentTool === "flag") {
            lvl.flag.x = gridSnap(mathPos.x);
            lvl.flag.y = gridSnap(mathPos.y);
            Game.loadLevel();
            GameAudio.playClick();
        } 
        else if (currentTool === "hill") { // Add Tree
            if (!lvl.trees) lvl.trees = [];
            lvl.trees.push({
                x: gridSnap(mathPos.x),
                y: gridSnap(mathPos.y)
            });
            Game.loadLevel();
            GameAudio.playClick();
            selectedItem = { type: 'tree', index: lvl.trees.length - 1 };
            triggerToolSwitch("select");
        } 
        else if (currentTool === "sand") { // Add Sand
            if (!lvl.sands) lvl.sands = [];
            lvl.sands.push({
                x: gridSnap(mathPos.x),
                y: gridSnap(mathPos.y),
                r: 2.0
            });
            Game.loadLevel();
            GameAudio.playClick();
            selectedItem = { type: 'sand', index: lvl.sands.length - 1 };
            triggerToolSwitch("select");
        } 
        else if (currentTool === "water") { // Add Water
            if (!lvl.waters) lvl.waters = [];
            lvl.waters.push({
                x: gridSnap(mathPos.x),
                y: gridSnap(mathPos.y),
                r: 2.0
            });
            Game.loadLevel();
            GameAudio.playClick();
            selectedItem = { type: 'water', index: lvl.waters.length - 1 };
            triggerToolSwitch("select");
        }
    }

    function triggerToolSwitch(toolName) {
        toolButtons.forEach((btn) => {
            if (btn.getAttribute("data-tool") === toolName) {
                btn.classList.add("active");
                currentTool = toolName;
            } else {
                btn.classList.remove("active");
            }
        });
        updatePropertiesPanel();
    }

    function onMouseMove(e, mathPos) {
        if (!active || !isDragging || !selectedItem) return;

        const lvl = Game.getLevel();
        const gridSnap = (v) => Math.round(v * 10) / 10;

        if (selectedItem.type === 'ball') {
            lvl.ballStart.x = gridSnap(mathPos.x);
            lvl.ballStart.y = gridSnap(mathPos.y);
            Game.loadLevel();
        } 
        else if (selectedItem.type === 'flag') {
            lvl.flag.x = gridSnap(mathPos.x);
            lvl.flag.y = gridSnap(mathPos.y);
            Game.loadLevel();
        } 
        else if (selectedItem.type === 'tree') {
            const tree = lvl.trees[selectedItem.index];
            tree.x = gridSnap(mathPos.x);
            tree.y = gridSnap(mathPos.y);
            Game.loadLevel();
            updatePropertiesFields();
        } 
        else if (selectedItem.type === 'sand') {
            const sand = lvl.sands[selectedItem.index];
            sand.x = gridSnap(mathPos.x);
            sand.y = gridSnap(mathPos.y);
            Game.loadLevel();
            updatePropertiesFields();
        } 
        else if (selectedItem.type === 'water') {
            const water = lvl.waters[selectedItem.index];
            water.x = gridSnap(mathPos.x);
            water.y = gridSnap(mathPos.y);
            Game.loadLevel();
            updatePropertiesFields();
        }
    }

    function onMouseUp(e) {
        isDragging = false;
    }

    function updatePropertiesPanel() {
        if (!selectedItem) {
            propertiesPanel.classList.add("hidden");
            return;
        }
        propertiesPanel.classList.remove("hidden");
        updatePropertiesFields();
    }

    function updatePropertiesFields() {
        const fieldsDiv = document.getElementById("editor-properties-fields");
        fieldsDiv.innerHTML = "";
        const lvl = Game.getLevel();

        if (selectedItem.type === 'tree') {
            const index = selectedItem.index;
            const tree = lvl.trees[index];
            fieldsDiv.innerHTML = `
                <div class="input-row">
                    <div class="input-group">
                        <label>Tree X</label>
                        <input type="number" step="0.1" id="prop-tree-x" value="${tree.x.toFixed(1)}">
                    </div>
                    <div class="input-group">
                        <label>Tree Y</label>
                        <input type="number" step="0.1" id="prop-tree-y" value="${tree.y.toFixed(1)}">
                    </div>
                </div>
                <button class="btn btn-danger btn-full btn-sm" id="prop-delete-btn">DELETE TREE</button>
            `;
            document.getElementById("prop-tree-x").addEventListener("input", (e) => {
                tree.x = parseFloat(e.target.value) || 0;
                Game.loadLevel();
            });
            document.getElementById("prop-tree-y").addEventListener("input", (e) => {
                tree.y = parseFloat(e.target.value) || 0;
                Game.loadLevel();
            });
            document.getElementById("prop-delete-btn").addEventListener("click", () => {
                lvl.trees.splice(index, 1);
                selectedItem = null;
                updatePropertiesPanel();
                Game.loadLevel();
                GameAudio.playError();
            });
        }
        else if (selectedItem.type === 'sand') {
            const index = selectedItem.index;
            const sand = lvl.sands[index];
            fieldsDiv.innerHTML = `
                <div class="input-row">
                    <div class="input-group">
                        <label>Sand X</label>
                        <input type="number" step="0.1" id="prop-sand-x" value="${sand.x.toFixed(1)}">
                    </div>
                    <div class="input-group">
                        <label>Radius R</label>
                        <input type="number" step="0.1" min="0.5" id="prop-sand-r" value="${sand.r.toFixed(1)}">
                    </div>
                </div>
                <button class="btn btn-danger btn-full btn-sm" id="prop-delete-btn">DELETE SAND</button>
            `;
            document.getElementById("prop-sand-x").addEventListener("input", (e) => {
                sand.x = parseFloat(e.target.value) || 0;
                Game.loadLevel();
            });
            document.getElementById("prop-sand-r").addEventListener("input", (e) => {
                sand.r = Math.max(0.5, parseFloat(e.target.value) || 1);
                Game.loadLevel();
            });
            document.getElementById("prop-delete-btn").addEventListener("click", () => {
                lvl.sands.splice(index, 1);
                selectedItem = null;
                updatePropertiesPanel();
                Game.loadLevel();
                GameAudio.playError();
            });
        }
        else if (selectedItem.type === 'water') {
            const index = selectedItem.index;
            const water = lvl.waters[index];
            fieldsDiv.innerHTML = `
                <div class="input-row">
                    <div class="input-group">
                        <label>Water X</label>
                        <input type="number" step="0.1" id="prop-water-x" value="${water.x.toFixed(1)}">
                    </div>
                    <div class="input-group">
                        <label>Radius R</label>
                        <input type="number" step="0.1" min="0.5" id="prop-water-r" value="${water.r.toFixed(1)}">
                    </div>
                </div>
                <button class="btn btn-danger btn-full btn-sm" id="prop-delete-btn">DELETE WATER</button>
            `;
            document.getElementById("prop-water-x").addEventListener("input", (e) => {
                water.x = parseFloat(e.target.value) || 0;
                Game.loadLevel();
            });
            document.getElementById("prop-water-r").addEventListener("input", (e) => {
                water.r = Math.max(0.5, parseFloat(e.target.value) || 1);
                Game.loadLevel();
            });
            document.getElementById("prop-delete-btn").addEventListener("click", () => {
                lvl.waters.splice(index, 1);
                selectedItem = null;
                updatePropertiesPanel();
                Game.loadLevel();
                GameAudio.playError();
            });
        }
        else if (selectedItem.type === 'ball') {
            fieldsDiv.innerHTML = `
                <div class="input-row">
                    <div class="input-group">
                        <label>Ball X</label>
                        <input type="number" step="0.5" id="prop-ball-x" value="${lvl.ballStart.x}">
                    </div>
                    <div class="input-group">
                        <label>Ball Y</label>
                        <input type="number" step="0.5" id="prop-ball-y" value="${lvl.ballStart.y}">
                    </div>
                </div>
            `;
            document.getElementById("prop-ball-x").addEventListener("input", (e) => {
                lvl.ballStart.x = parseFloat(e.target.value) || 0;
                Game.loadLevel();
            });
            document.getElementById("prop-ball-y").addEventListener("input", (e) => {
                lvl.ballStart.y = parseFloat(e.target.value) || 0;
                Game.loadLevel();
            });
        }
        else if (selectedItem.type === 'flag') {
            fieldsDiv.innerHTML = `
                <div class="input-row">
                    <div class="input-group">
                        <label>Flag X</label>
                        <input type="number" step="0.5" id="prop-flag-x" value="${lvl.flag.x}">
                    </div>
                    <div class="input-group">
                        <label>Flag Y</label>
                        <input type="number" step="0.5" id="prop-flag-y" value="${lvl.flag.y}">
                    </div>
                </div>
            `;
            document.getElementById("prop-flag-x").addEventListener("input", (e) => {
                lvl.flag.x = parseFloat(e.target.value) || 0;
                Game.loadLevel();
            });
            document.getElementById("prop-flag-y").addEventListener("input", (e) => {
                lvl.flag.y = parseFloat(e.target.value) || 0;
                Game.loadLevel();
            });
        }
    }

    // Draw designer editor overlay handles
    function draw(ctx, mathToScreen) {
        if (!active) return;
        const lvl = Game.getLevel();

        // 1. Ball halo
        const sBall = mathToScreen(lvl.ballStart.x, lvl.ballStart.y);
        ctx.strokeStyle = '#f9d423';
        ctx.lineWidth = 1.5;
        ctx.setLineDash([4, 2]);
        ctx.beginPath();
        ctx.arc(sBall.x, sBall.y, 12, 0, 2 * Math.PI);
        ctx.stroke();
        ctx.setLineDash([]);

        // 2. Flag halo
        const sFlag = mathToScreen(lvl.flag.x, lvl.flag.y);
        ctx.strokeStyle = '#ff0033';
        ctx.lineWidth = 1.5;
        ctx.setLineDash([4, 2]);
        ctx.beginPath();
        ctx.arc(sFlag.x, sFlag.y, 12, 0, 2 * Math.PI);
        ctx.stroke();
        ctx.setLineDash([]);

        // 3. Tree Selected Highlights
        if (lvl.trees) {
            lvl.trees.forEach((tree, idx) => {
                const isSel = selectedItem && selectedItem.type === 'tree' && selectedItem.index === idx;
                if (isSel) {
                    const sPos = mathToScreen(tree.x, tree.y);
                    ctx.strokeStyle = '#f9d423';
                    ctx.lineWidth = 2;
                    ctx.beginPath();
                    ctx.arc(sPos.x, sPos.y - 12, 18, 0, 2 * Math.PI);
                    ctx.stroke();
                }
            });
        }

        // 4. Sand Selected Highlights
        if (lvl.sands) {
            lvl.sands.forEach((sand, idx) => {
                const isSel = selectedItem && selectedItem.type === 'sand' && selectedItem.index === idx;
                if (isSel) {
                    const sPos = mathToScreen(sand.x, sand.y);
                    ctx.strokeStyle = '#f9d423';
                    ctx.lineWidth = 2;
                    ctx.beginPath();
                    ctx.arc(sPos.x, sPos.y, sand.r * Game.zoom, 0, 2 * Math.PI);
                    ctx.stroke();
                }
            });
        }

        // 5. Water Selected Highlights
        if (lvl.waters) {
            lvl.waters.forEach((water, idx) => {
                const isSel = selectedItem && selectedItem.type === 'water' && selectedItem.index === idx;
                if (isSel) {
                    const sPos = mathToScreen(water.x, water.y);
                    ctx.strokeStyle = '#f9d423';
                    ctx.lineWidth = 2;
                    ctx.beginPath();
                    ctx.arc(sPos.x, sPos.y, water.r * Game.zoom, 0, 2 * Math.PI);
                    ctx.stroke();
                }
            });
        }
    }

    return {
        enable,
        disable,
        isOpen,
        onMouseDown,
        onMouseMove,
        onMouseUp,
        draw
    };
})();
