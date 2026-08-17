/**
 * Graph Golf - Main Game Engine
 * Course physics (2D circular colliders: trees, water, sand), math preview,
 * floating symbols, particles, score systems, and dual mini-maps.
 */

const Game = (() => {
    let canvas = null;
    let ctx = null;

    // Mini-map canvases
    let miniMapCanvas = null;
    let miniMapCtx = null;
    let overviewCanvas = null;
    let overviewCtx = null;

    // Viewport mappings
    let zoom = 32; // Pixels per math unit
    let pan = { x: 0, y: 0 };
    let isDragging = false;
    let dragStart = { x: 0, y: 0 };
    let panStart = { x: 0, y: 0 };

    // Game stats
    let currentLevelIndex = 0;
    let strokes = 0;
    let accuracy = 0; // % accuracy
    let score = 0; // Mathemagics points
    let gameState = "aiming"; // "aiming", "launching", "resetting", "completed"

    // Trajectory details
    let currentExpressionStr = "";
    let compiledFunction = null;
    let ball = { x: 0, y: 0, vx: 0, vy: 0 };
    let flag = { x: 8, y: 2 };
    
    // Animation tracking
    let launchProgress = 0;
    let trail = [];
    let particles = [];
    let splashParticles = [];
    let humSound = null;

    // Math symbols for visual decoration along the pink curves
    const MATH_SYMBOLS = ['√x', 'π', '∫', 'sin²', 'dy/dx', 'Σ', 'λ', 'θ', 'f(x)', 'lim', '∞', 'cos', 'dx', 'e'];

    // 2D Levels course configurations (Matching the layout style of the prototype)
    let levels = [
        {
            name: "Course 1: Sand & Water",
            par: 1,
            ballStart: { x: -8, y: 0 },
            flag: { x: 8, y: 2 },
            sands: [
                { x: -2, y: 2.2, r: 2.0 }
            ],
            waters: [
                { x: 2, y: -2.2, r: 2.0 }
            ],
            trees: [
                { x: -5, y: 3 },
                { x: -6, y: 2 },
                { x: -6, y: -2 },
                { x: -5, y: -3 },
                { x: 3, y: 3.2 },
                { x: 4, y: 2.2 },
                { x: 5, y: -3 },
                { x: 6, y: -2 }
            ],
            ceilings: []
        },
        {
            name: "Course 2: Wavy Fairway",
            par: 2,
            ballStart: { x: -9, y: -2 },
            flag: { x: 9, y: 2 },
            sands: [
                { x: -4, y: 2, r: 1.8 }
            ],
            waters: [
                { x: 1, y: -2, r: 2.2 }
            ],
            trees: [
                { x: -2, y: -2.5 },
                { x: 2.5, y: 2.2 },
                { x: 4, y: 3.2 },
                { x: -7, y: 1 }
            ],
            ceilings: []
        },
        {
            name: "Course 3: Forest Gap",
            par: 2,
            ballStart: { x: -9, y: 0 },
            flag: { x: 9, y: 0 },
            sands: [],
            waters: [
                { x: -1, y: -2.5, r: 1.8 },
                { x: 3, y: 2.5, r: 1.8 }
            ],
            trees: [
                // vertical block trees
                { x: 0, y: 0.5 },
                { x: 0, y: 1.5 },
                { x: 0, y: -1.5 },
                { x: 0, y: -2.5 },
                // gap helper trees
                { x: 1, y: 4 },
                { x: -1, y: -4 }
            ],
            ceilings: []
        },
        {
            name: "Course 4: Maze Traps",
            par: 3,
            ballStart: { x: -8, y: -3 },
            flag: { x: 8, y: 3 },
            sands: [
                { x: -4, y: -1, r: 1.6 },
                { x: 4, y: 1, r: 1.6 }
            ],
            waters: [
                { x: 0, y: 0, r: 1.8 }
            ],
            trees: [
                { x: -3, y: 2.5 },
                { x: 3, y: -2.5 },
                { x: -7, y: 1 },
                { x: 7, y: -1 }
            ],
            ceilings: []
        },
        {
            name: "Course 5: Ledge Leap",
            par: 3,
            ballStart: { x: -8, y: 4 },
            flag: { x: 8, y: -3 },
            sands: [
                { x: -1, y: 1, r: 2.0 }
            ],
            waters: [
                { x: 4, y: -2, r: 2.2 }
            ],
            trees: [
                { x: 2, y: 2 },
                { x: -5, y: -1 }
            ],
            ceilings: []
        }
    ];

    function getLevel() {
        return levels[currentLevelIndex];
    }

    function setLevelIndex(idx) {
        currentLevelIndex = idx;
        loadLevel();
    }

    function init() {
        canvas = document.getElementById("game-canvas");
        ctx = canvas.getContext("2d");

        // Mini-maps
        miniMapCanvas = document.getElementById("mini-map-canvas");
        miniMapCtx = miniMapCanvas.getContext("2d");
        overviewCanvas = document.getElementById("course-overview-canvas");
        overviewCtx = overviewCanvas.getContext("2d");

        // Resizing
        resizeCanvas();
        window.addEventListener("resize", resizeCanvas);

        // Events
        canvas.addEventListener("mousedown", onMouseDown);
        window.addEventListener("mousemove", onMouseMove);
        window.addEventListener("mouseup", onMouseUp);
        canvas.addEventListener("wheel", onWheel);

        setupUI();
        loadLevel();

        // Loop
        requestAnimationFrame(updateLoop);
    }

    function resizeCanvas() {
        const dpr = window.devicePixelRatio || 1;
        const parent = canvas.parentElement;
        const width = parent.clientWidth || window.innerWidth - 300;
        const height = parent.clientHeight || window.innerHeight - 90;
        
        canvas.width = width * dpr;
        canvas.height = height * dpr;
        ctx.scale(dpr, dpr);
        canvas.style.width = width + "px";
        canvas.style.height = height + "px";

        pan.x = 0;
        pan.y = 0;
    }

    function mathToScreen(x, y) {
        const screenCenterX = canvas.width / (2 * (window.devicePixelRatio || 1)) + pan.x;
        const screenCenterY = canvas.height / (2 * (window.devicePixelRatio || 1)) + pan.y;
        return {
            x: screenCenterX + x * zoom,
            y: screenCenterY - y * zoom
        };
    }

    function screenToMath(sx, sy) {
        const screenCenterX = canvas.width / (2 * (window.devicePixelRatio || 1)) + pan.x;
        const screenCenterY = canvas.height / (2 * (window.devicePixelRatio || 1)) + pan.y;
        return {
            x: (sx - screenCenterX) / zoom,
            y: -(sy - screenCenterY) / zoom
        };
    }

    function onMouseDown(e) {
        if (LevelEditor.isOpen() && LevelEditor.onMouseDown(e, screenToMath(e.offsetX, e.offsetY))) {
            return;
        }
        isDragging = true;
        dragStart.x = e.clientX;
        dragStart.y = e.clientY;
        panStart.x = pan.x;
        panStart.y = pan.y;
        canvas.style.cursor = "grabbing";
    }

    function onMouseMove(e) {
        const mPos = { x: e.offsetX, y: e.offsetY };
        const mathPos = screenToMath(mPos.x, mPos.y);

        document.getElementById("cursor-math-coord").innerText = `x: ${mathPos.x.toFixed(2)}, y: ${mathPos.y.toFixed(2)}`;

        if (LevelEditor.isOpen()) {
            LevelEditor.onMouseMove(e, mathPos);
        }

        if (!isDragging) return;
        const dx = e.clientX - dragStart.x;
        const dy = e.clientY - dragStart.y;
        pan.x = panStart.x + dx;
        pan.y = panStart.y + dy;
    }

    function onMouseUp(e) {
        isDragging = false;
        canvas.style.cursor = "grab";
        if (LevelEditor.isOpen()) {
            LevelEditor.onMouseUp(e);
        }
    }

    function onWheel(e) {
        e.preventDefault();
        const zoomIntensity = 0.1;
        const mouseMathBefore = screenToMath(e.offsetX, e.offsetY);

        if (e.deltaY < 0) {
            zoom = Math.min(100, zoom * (1 + zoomIntensity));
        } else {
            zoom = Math.max(12, zoom * (1 - zoomIntensity));
        }

        pan.x = e.offsetX - (canvas.width / (2 * (window.devicePixelRatio || 1))) - mouseMathBefore.x * zoom;
        pan.y = e.offsetY - (canvas.height / (2 * (window.devicePixelRatio || 1))) + mouseMathBefore.y * zoom;
    }

    function loadLevel() {
        const lvl = getLevel();
        if (!lvl) return;

        strokes = 0;
        accuracy = 0;
        score = 0;
        updateScoreboard();
        
        gameState = "aiming";
        launchProgress = 0;
        trail = [];
        particles = [];
        splashParticles = [];

        ball.x = lvl.ballStart.x;
        ball.y = lvl.ballStart.y;
        ball.vx = 0;
        ball.vy = 0;

        flag.x = lvl.flag.x;
        flag.y = lvl.flag.y;

        resetView();

        // Sync inputs
        document.getElementById("par-display").innerText = lvl.par;
        document.getElementById("level-select").value = currentLevelIndex;
        document.getElementById("completion-modal").classList.add("hidden");
        document.getElementById("formula-validation").classList.add("hidden");

        validateFormula();
    }

    function resetView() {
        zoom = 32;
        const lvl = getLevel();
        const centerOffset = (lvl.flag.x + lvl.ballStart.x) / 2;
        const centerYOffset = (lvl.flag.y + lvl.ballStart.y) / 2;
        pan.x = -centerOffset * zoom;
        pan.y = centerYOffset * zoom;
    }

    function setupUI() {
        const fInput = document.getElementById("formula-input");
        fInput.addEventListener("input", validateFormula);
        fInput.addEventListener("keydown", (e) => {
            if (e.key === "Enter") {
                launchBall();
            }
        });

        document.getElementById("launch-btn").addEventListener("click", launchBall);

        document.getElementById("help-toggle").addEventListener("click", () => {
            GameAudio.playClick();
            document.getElementById("help-sidebar").classList.toggle("open");
        });
        document.getElementById("close-help").addEventListener("click", () => {
            GameAudio.playClick();
            document.getElementById("help-sidebar").classList.remove("open");
        });

        document.getElementById("editor-toggle").addEventListener("click", () => {
            GameAudio.playClick();
            const isOpen = document.getElementById("editor-sidebar").classList.toggle("open");
            if (isOpen) {
                LevelEditor.enable();
            } else {
                LevelEditor.disable();
            }
        });
        document.getElementById("close-editor").addEventListener("click", () => {
            GameAudio.playClick();
            document.getElementById("editor-sidebar").classList.remove("open");
            LevelEditor.disable();
        });

        document.getElementById("zoom-in-btn").addEventListener("click", () => { zoom = Math.min(100, zoom * 1.2); GameAudio.playClick(); });
        document.getElementById("zoom-out-btn").addEventListener("click", () => { zoom = Math.max(12, zoom * 0.85); GameAudio.playClick(); });
        document.getElementById("zoom-reset-btn").addEventListener("click", () => { resetView(); GameAudio.playClick(); });

        document.getElementById("level-select").addEventListener("change", (e) => {
            GameAudio.playClick();
            setLevelIndex(parseInt(e.target.value));
        });

        document.getElementById("reset-level-btn").addEventListener("click", () => {
            GameAudio.playClick();
            loadLevel();
        });

        document.getElementById("next-level-btn").addEventListener("click", () => {
            GameAudio.playClick();
            if (currentLevelIndex < levels.length - 1) {
                setLevelIndex(currentLevelIndex + 1);
            } else {
                setLevelIndex(0);
            }
        });
        
        document.getElementById("modal-restart-btn").addEventListener("click", () => {
            GameAudio.playClick();
            loadLevel();
        });

        const audioBtn = document.getElementById("audio-toggle");
        audioBtn.addEventListener("click", () => {
            const newState = !GameAudio.isEnabled();
            GameAudio.toggle(newState);
            document.getElementById("volume-on-icon").classList.toggle("hidden", !newState);
            document.getElementById("volume-off-icon").classList.toggle("hidden", newState);
            if (newState) GameAudio.playClick();
        });
    }

    function validateFormula() {
        const val = document.getElementById("formula-input").value;
        const formattedPreview = document.getElementById("formatted-preview");
        const valHint = document.getElementById("formula-validation");

        currentExpressionStr = val;

        if (!val.trim()) {
            formattedPreview.innerText = "y = f(x)";
            compiledFunction = null;
            valHint.classList.add("hidden");
            return;
        }

        try {
            compiledFunction = MathParser.compile(val);
            formattedPreview.innerText = MathParser.format(val);
            valHint.classList.add("hidden");
        } catch (e) {
            compiledFunction = null;
            formattedPreview.innerText = "y = [invalid]";
            valHint.innerText = e.message;
            valHint.classList.remove("hidden");
        }
    }

    // Dynamic scoring formula: based on input text complexity!
    function calculateMathemagicsScore(inputStr) {
        if (!inputStr) return 0;
        let points = 50; // base points
        
        // Add points for operators
        const addMatches = (inputStr.match(/[+\-*/]/g) || []).length;
        points += addMatches * 5;

        const powerMatches = (inputStr.match(/\^/g) || []).length;
        points += powerMatches * 15;

        const funcMatches = (inputStr.match(/(sin|cos|tan|sqrt|abs|log|ln)/g) || []).length;
        points += funcMatches * 25;

        // Multiply by level difficulty index
        points *= (currentLevelIndex + 1);

        return Math.round(points);
    }

    function launchBall() {
        if (gameState !== "aiming") return;
        
        validateFormula();
        if (!compiledFunction) {
            GameAudio.playError();
            showHUDMessage("Invalid function! Fix formula syntax.");
            return;
        }

        const yStart = compiledFunction.evaluate(ball.x);
        if (isNaN(yStart)) {
            GameAudio.playError();
            showHUDMessage("Undefined at start: x = " + ball.x);
            return;
        }

        const startDiff = Math.abs(yStart - ball.y);
        if (startDiff > 0.5) {
            showHUDMessage(`Snapping to ball (offset: ${(ball.y - yStart).toFixed(2)})`);
            const offsetVal = ball.y - yStart;
            const originalEval = compiledFunction.evaluate;
            compiledFunction.evaluate = (x) => originalEval(x) + offsetVal;
        }

        gameState = "launching";
        launchProgress = 0;
        strokes++;
        score = calculateMathemagicsScore(currentExpressionStr);
        updateScoreboard();
        trail = [];

        GameAudio.playLaunch();
        humSound = GameAudio.playHum(220);
    }

    function showHUDMessage(msg) {
        const hud = document.getElementById("hud-message");
        hud.innerText = msg;
        hud.classList.add("visible");
        setTimeout(() => {
            hud.classList.remove("visible");
        }, 3000);
    }

    function updateScoreboard() {
        document.getElementById("strokes-display").innerText = strokes;
        document.getElementById("accuracy-display").innerText = accuracy + "%";
        document.getElementById("score-display").innerText = score + " pts";
    }

    function spawnConfetti(x, y) {
        for (let i = 0; i < 60; i++) {
            particles.push({
                x: x, y: y,
                vx: (Math.random() - 0.5) * 6,
                vy: (Math.random() - 0.25) * 8,
                color: ['#ff007f', '#f9d423', '#2ce69b', '#ffffff', '#00f2fe'][Math.floor(Math.random() * 5)],
                size: Math.random() * 3 + 2,
                life: 1.0,
                decay: Math.random() * 0.02 + 0.015
            });
        }
    }

    function spawnSplash(x, y) {
        for (let i = 0; i < 25; i++) {
            splashParticles.push({
                x: x, y: y,
                vx: (Math.random() - 0.5) * 2.5,
                vy: Math.random() * 4 + 1.5,
                size: Math.random() * 2 + 1.5,
                alpha: 1.0,
                decay: Math.random() * 0.06 + 0.04
            });
        }
    }

    function updatePhysics() {
        if (gameState !== "launching") return;

        const lvl = getLevel();
        const speed = 0.12; 
        launchProgress += speed;

        const newX = lvl.ballStart.x + launchProgress;
        const newY = compiledFunction.evaluate(newX);

        if (humSound) {
            const slope = (newY - ball.y) / (newX - ball.x);
            const targetFreq = 220 + Math.min(500, Math.max(-120, slope * 65));
            humSound.updateFrequency(targetFreq);
        }

        trail.push({ x: ball.x, y: ball.y });
        if (trail.length > 60) trail.shift();

        ball.x = newX;
        ball.y = newY;

        // Calculate Accuracy dynamically based on current distance to flag
        const distToHole = Math.sqrt(Math.pow(ball.x - flag.x, 2) + Math.pow(ball.y - flag.y, 2));
        const totalStartDist = Math.sqrt(Math.pow(lvl.ballStart.x - flag.x, 2) + Math.pow(lvl.ballStart.y - flag.y, 2));
        accuracy = Math.max(0, Math.min(99, Math.round(100 * (1 - distToHole / totalStartDist))));
        updateScoreboard();

        // 1. Check out of bounds (passed flag)
        if (ball.x > flag.x + 8) {
            triggerFail("Out of Bounds!");
            return;
        }

        // 2. Check collision with Trees (radius 0.7 units)
        if (lvl.trees) {
            for (let tree of lvl.trees) {
                const dist = Math.sqrt(Math.pow(ball.x - tree.x, 2) + Math.pow(ball.y - tree.y, 2));
                if (dist < 0.7) {
                    triggerFail("Hit a tree!");
                    return;
                }
            }
        }

        // 3. Check collision with Sand Traps (gets stuck)
        if (lvl.sands) {
            for (let sand of lvl.sands) {
                const dist = Math.sqrt(Math.pow(ball.x - sand.x, 2) + Math.pow(ball.y - sand.y, 2));
                if (dist < sand.r) {
                    triggerFail("Trapped in Sand!");
                    return;
                }
            }
        }

        // 4. Check collision with Water (splashes)
        if (lvl.waters) {
            for (let water of lvl.waters) {
                const dist = Math.sqrt(Math.pow(ball.x - water.x, 2) + Math.pow(ball.y - water.y, 2));
                if (dist < water.r) {
                    triggerSplash(ball.x, ball.y);
                    return;
                }
            }
        }

        // 5. Reached finish cup!
        if (distToHole < 0.45) {
            accuracy = 100;
            score += 100; // bonus points
            updateScoreboard();
            triggerWin();
            return;
        }

        if (isNaN(ball.y)) {
            triggerFail("Math Error!");
        }
    }

    function triggerWin() {
        gameState = "completed";
        if (humSound) humSound.stop();

        GameAudio.playWin();
        spawnConfetti(ball.x, ball.y);

        document.getElementById("modal-strokes").innerText = strokes;
        document.getElementById("modal-par").innerText = getLevel().par;

        const par = getLevel().par;
        const diff = strokes - par;
        document.getElementById("completion-title").innerText = diff <= 0 ? "EXCELLENT!" : "SUCCESS!";
        document.getElementById("completion-subtitle").innerText = `Cleared in ${strokes} strokes. Mathemagics: ${score} pts.`;

        setTimeout(() => {
            document.getElementById("completion-modal").classList.remove("hidden");
        }, 800);
    }

    function triggerFail(reason) {
        gameState = "resetting";
        if (humSound) humSound.stop();

        GameAudio.playCrash();
        showHUDMessage(reason);
        setTimeout(loadLevel, 1200);
    }

    function triggerSplash(x, y) {
        gameState = "resetting";
        if (humSound) humSound.stop();

        GameAudio.playSplash();
        showHUDMessage("SPLASH! Water Penalty!");
        spawnSplash(x, y);
        setTimeout(loadLevel, 1200);
    }

    // Grid View Renderer
    function draw() {
        if (!canvas) return;

        // Fairway Green turf
        ctx.fillStyle = '#135c32';
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        drawGridLines();
        drawSands(ctx, mathToScreen, zoom);
        drawWaters(ctx, mathToScreen, zoom);
        drawFlag(ctx, mathToScreen);
        drawTrees(ctx, mathToScreen, zoom);

        // Preview dotted pink curve
        if (gameState === "aiming" && compiledFunction) {
            drawCurvePreview();
        }

        drawTrail();
        drawParticles();
        drawBall();

        if (LevelEditor.isOpen()) {
            LevelEditor.draw(ctx, mathToScreen);
        }

        // Draw side panels maps
        drawMiniMaps();
    }

    // Grid lines (White, semi-transparent)
    function drawGridLines() {
        const width = canvas.width / (window.devicePixelRatio || 1);
        const height = canvas.height / (window.devicePixelRatio || 1);
        const minCoord = screenToMath(0, height);
        const maxCoord = screenToMath(width, 0);

        const origin = mathToScreen(0, 0);

        ctx.lineWidth = 1;
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
        ctx.beginPath();

        // Ticks every 1 unit
        for (let x = Math.floor(minCoord.x); x <= maxCoord.x; x++) {
            const sx = mathToScreen(x, 0).x;
            ctx.moveTo(sx, 0);
            ctx.lineTo(sx, height);
        }
        for (let y = Math.floor(minCoord.y); y <= maxCoord.y; y++) {
            const sy = mathToScreen(0, y).y;
            ctx.moveTo(0, sy);
            ctx.lineTo(width, sy);
        }
        ctx.stroke();

        // Main central axes
        ctx.lineWidth = 2.5;
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
        ctx.beginPath();
        if (origin.y >= 0 && origin.y <= height) {
            ctx.moveTo(0, origin.y);
            ctx.lineTo(width, origin.y);
        }
        if (origin.x >= 0 && origin.x <= width) {
            ctx.moveTo(origin.x, 0);
            ctx.lineTo(origin.x, height);
        }
        ctx.stroke();
    }

    // Draw Sand Traps (Beige)
    function drawSands(c, m2s, z, isMini = false) {
        const lvl = getLevel();
        if (!lvl || !lvl.sands) return;

        lvl.sands.forEach((sand) => {
            const sCenter = m2s(sand.x, sand.y);
            
            c.beginPath();
            c.arc(sCenter.x, sCenter.y, sand.r * z, 0, 2 * Math.PI);
            c.fillStyle = '#e8d8a7';
            c.fill();
            c.strokeStyle = '#a1885f';
            c.lineWidth = isMini ? 1 : 2.5;
            c.stroke();
        });
    }

    // Draw Water Hazards (Blue)
    function drawWaters(c, m2s, z, isMini = false) {
        const lvl = getLevel();
        if (!lvl || !lvl.waters) return;

        lvl.waters.forEach((water) => {
            const sCenter = m2s(water.x, water.y);
            
            c.beginPath();
            c.arc(sCenter.x, sCenter.y, water.r * z, 0, 2 * Math.PI);
            c.fillStyle = '#a5f3fc';
            c.fill();
            c.strokeStyle = '#0288d1';
            c.lineWidth = isMini ? 1 : 2.5;
            c.stroke();

            // Tiny ripples
            if (!isMini) {
                c.strokeStyle = 'rgba(2, 136, 209, 0.3)';
                c.beginPath();
                c.arc(sCenter.x, sCenter.y, water.r * z * 0.6, 0.2, 1.8);
                c.stroke();
            }
        });
    }

    // Draw Pine trees
    function drawTrees(c, m2s, z, isMini = false) {
        const lvl = getLevel();
        if (!lvl || !lvl.trees) return;

        lvl.trees.forEach((tree) => {
            const sBase = m2s(tree.x, tree.y);

            const trunkW = isMini ? 2 : 5;
            const trunkH = isMini ? 4 : 10;
            const leafW = isMini ? 8 : 22;
            const leafH = isMini ? 8 : 16;

            // Draw Trunk
            c.fillStyle = '#5d4037';
            c.fillRect(sBase.x - trunkW / 2, sBase.y - trunkH / 2, trunkW, trunkH);

            // Draw 3 layers of triangular needles
            c.fillStyle = '#1b5e20';
            c.strokeStyle = '#0a2e10';
            c.lineWidth = isMini ? 0.75 : 1.5;

            // Layer 1 (bottom leaves)
            c.beginPath();
            c.moveTo(sBase.x - leafW / 2, sBase.y - trunkH / 2);
            c.lineTo(sBase.x + leafW / 2, sBase.y - trunkH / 2);
            c.lineTo(sBase.x, sBase.y - trunkH / 2 - leafH);
            c.closePath();
            c.fill();
            c.stroke();

            // Layer 2
            const l2W = leafW * 0.8;
            const l2H = leafH * 0.9;
            const l2Y = sBase.y - trunkH / 2 - leafH * 0.45;
            c.beginPath();
            c.moveTo(sBase.x - l2W / 2, l2Y);
            c.lineTo(sBase.x + l2W / 2, l2Y);
            c.lineTo(sBase.x, l2Y - l2H);
            c.closePath();
            c.fill();
            c.stroke();

            // Layer 3 (top leaves)
            const l3W = leafW * 0.6;
            const l3H = leafH * 0.8;
            const l3Y = sBase.y - trunkH / 2 - leafH * 0.85;
            c.beginPath();
            c.moveTo(sBase.x - l3W / 2, l3Y);
            c.lineTo(sBase.x + l3W / 2, l3Y);
            c.lineTo(sBase.x, l3Y - l3H);
            c.closePath();
            c.fill();
            c.stroke();
        });
    }

    // Draw Flag
    function drawFlag(c, m2s, isMini = false) {
        const sFlag = m2s(flag.x, flag.y);
        const pinH = isMini ? 18 : 45;

        // Pole
        c.strokeStyle = '#ffffff';
        c.lineWidth = isMini ? 1.5 : 2.5;
        c.beginPath();
        c.moveTo(sFlag.x, sFlag.y);
        c.lineTo(sFlag.x, sFlag.y - pinH);
        c.stroke();

        // Red Flag
        c.fillStyle = '#ff0033';
        c.beginPath();
        c.moveTo(sFlag.x, sFlag.y - pinH);
        c.lineTo(sFlag.x + (isMini ? 6 : 14), sFlag.y - pinH + (isMini ? 35 : 8));
        c.lineTo(sFlag.x, sFlag.y - pinH + (isMini ? 7 : 16));
        c.closePath();
        c.fill();

        // Hole target cup circle
        c.fillStyle = '#092514';
        c.beginPath();
        c.ellipse(sFlag.x, sFlag.y, isMini ? 3 : 7, isMini ? 1 : 2.5, 0, 0, 2 * Math.PI);
        c.fill();
        c.strokeStyle = '#ffffff';
        c.lineWidth = 1;
        c.stroke();

        if (!isMini) {
            c.fillStyle = '#ffffff';
            c.font = '800 9px Outfit';
            c.textAlign = 'center';
            c.fillText('FINISH', sFlag.x, sFlag.y + 12);
        }
    }

    function drawBall() {
        const sBall = mathToScreen(ball.x, ball.y);
        ctx.beginPath();
        ctx.arc(sBall.x, sBall.y, 6, 0, 2 * Math.PI);
        ctx.fillStyle = '#ffffff';
        ctx.strokeStyle = '#000000';
        ctx.lineWidth = 1.5;
        ctx.fill();
        ctx.stroke();

        // Draw "START" text
        if (gameState === "aiming") {
            const startNode = mathToScreen(getLevel().ballStart.x, getLevel().ballStart.y);
            ctx.fillStyle = '#ffffff';
            ctx.font = '800 9px Outfit';
            ctx.textAlign = 'center';
            ctx.fillText('START', startNode.x, startNode.y + 16);
        }
    }

    // Preview neon curve with math symbols spaced along it
    function drawCurvePreview() {
        const width = canvas.width / (window.devicePixelRatio || 1);
        const height = canvas.height / (window.devicePixelRatio || 1);
        const minCoord = screenToMath(0, height);
        const maxCoord = screenToMath(width, 0);

        ctx.beginPath();
        let first = true;
        const step = 0.05;

        // Draw the main pink line
        for (let x = ball.x; x <= flag.x + 3; x += step) {
            const y = compiledFunction.evaluate(x);
            if (isNaN(y)) continue;
            const sPt = mathToScreen(x, y);
            if (first) {
                ctx.moveTo(sPt.x, sPt.y);
                first = false;
            } else {
                ctx.lineTo(sPt.x, sPt.y);
            }
        }
        ctx.lineWidth = 3;
        ctx.strokeStyle = 'rgba(255, 0, 127, 0.75)';
        ctx.shadowColor = '#ff007f';
        ctx.shadowBlur = 8;
        ctx.stroke();
        ctx.shadowBlur = 0; // reset

        // Draw floating math symbols along the curve preview
        ctx.fillStyle = '#ff007f';
        ctx.font = '700 11px "JetBrains Mono"';
        ctx.textAlign = 'center';

        const symbolStep = 2.5; // space in math coordinates
        for (let x = Math.ceil(ball.x / symbolStep) * symbolStep; x <= flag.x + 1; x += symbolStep) {
            const y = compiledFunction.evaluate(x);
            if (isNaN(y)) continue;

            // Float offset
            const floatOffset = Math.sin(Date.now() / 250 + x * 2) * 6;
            const sPt = mathToScreen(x, y);

            const symIndex = Math.abs(Math.floor(x * 17)) % MATH_SYMBOLS.length;
            const sym = MATH_SYMBOLS[symIndex];

            ctx.fillText(sym, sPt.x, sPt.y - 12 + floatOffset);
        }
    }

    function drawTrail() {
        if (trail.length < 2) return;
        ctx.beginPath();
        ctx.moveTo(mathToScreen(trail[0].x, trail[0].y).x, mathToScreen(trail[0].x, trail[0].y).y);
        for (let i = 1; i < trail.length; i++) {
            const sPt = mathToScreen(trail[i].x, trail[i].y);
            ctx.lineTo(sPt.x, sPt.y);
        }
        ctx.lineWidth = 4;
        ctx.strokeStyle = '#ff007f';
        ctx.stroke();
    }

    function drawParticles() {
        particles.forEach((p, idx) => {
            p.x += p.vx * 0.06;
            p.y += p.vy * 0.06;
            p.vy -= 0.12;
            p.life -= p.decay;
            if (p.life <= 0) {
                particles.splice(idx, 1);
                return;
            }
            const sPt = mathToScreen(p.x, p.y);
            ctx.fillStyle = p.color;
            ctx.globalAlpha = p.life;
            ctx.beginPath();
            ctx.arc(sPt.x, sPt.y, p.size, 0, 2 * Math.PI);
            ctx.fill();
        });
        ctx.globalAlpha = 1.0;

        splashParticles.forEach((sp, idx) => {
            sp.x += sp.vx * 0.06;
            sp.y += sp.vy * 0.06;
            sp.vy -= 0.2;
            sp.alpha -= sp.decay;
            if (sp.alpha <= 0) {
                splashParticles.splice(idx, 1);
                return;
            }
            const sPt = mathToScreen(sp.x, sp.y);
            ctx.fillStyle = 'rgba(165, 243, 252, 0.8)';
            ctx.globalAlpha = sp.alpha;
            ctx.beginPath();
            ctx.arc(sPt.x, sPt.y, sp.size, 0, 2 * Math.PI);
            ctx.fill();
        });
        ctx.globalAlpha = 1.0;
    }

    // Render tiny sidebar canvases (mini-maps)
    function drawMiniMaps() {
        if (!miniMapCanvas || !overviewCanvas) return;

        const lvl = getLevel();
        if (!lvl) return;

        // Clear Map 1 (COURSE MAP)
        miniMapCtx.fillStyle = '#135c32';
        miniMapCtx.fillRect(0, 0, miniMapCanvas.width, miniMapCanvas.height);

        // Clear Map 2 (CURRENT FUNCTION / PREVIEW)
        overviewCtx.fillStyle = '#135c32';
        overviewCtx.fillRect(0, 0, overviewCanvas.width, overviewCanvas.height);

        // Simple math space coordinate bounds for mini-map centering
        // Lets set a static boundary box from -12 to 12 x, and -6 to 6 y
        const xMin = -12, xMax = 12, yMin = -6, yMax = 6;
        const zoomX = miniMapCanvas.width / (xMax - xMin);
        const zoomY = miniMapCanvas.height / (yMax - yMin);

        // Helper to map math point to mini canvas pixel
        function map2Mini(mx, my, canvasRef) {
            return {
                x: ((mx - xMin) * (canvasRef.width / (xMax - xMin))),
                y: (canvasRef.height - (my - yMin) * (canvasRef.height / (yMax - yMin)))
            };
        }

        // Draw grid lines on Map 1
        miniMapCtx.strokeStyle = 'rgba(255, 255, 255, 0.06)';
        miniMapCtx.lineWidth = 0.5;
        miniMapCtx.beginPath();
        for (let x = xMin; x <= xMax; x += 2) {
            const p = map2Mini(x, 0, miniMapCanvas);
            miniMapCtx.moveTo(p.x, 0);
            miniMapCtx.lineTo(p.x, miniMapCanvas.height);
        }
        for (let y = yMin; y <= yMax; y += 2) {
            const p = map2Mini(0, y, miniMapCanvas);
            miniMapCtx.moveTo(0, p.y);
            miniMapCtx.lineTo(miniMapCanvas.width, p.y);
        }
        miniMapCtx.stroke();

        // Draw Sand/Water/Flag on Map 1
        const map2MiniMap = (x, y) => map2Mini(x, y, miniMapCanvas);
        drawSands(miniMapCtx, map2MiniMap, zoomX, true);
        drawWaters(miniMapCtx, map2MiniMap, zoomX, true);
        drawTrees(miniMapCtx, map2MiniMap, zoomX, true);
        drawFlag(miniMapCtx, map2MiniMap, true);

        // Draw Ball on Map 1
        const mBall = map2Mini(ball.x, ball.y, miniMapCanvas);
        miniMapCtx.fillStyle = '#ffffff';
        miniMapCtx.beginPath();
        miniMapCtx.arc(mBall.x, mBall.y, 3, 0, 2 * Math.PI);
        miniMapCtx.fill();

        // Draw starting marker on Map 1
        const mStart = map2Mini(lvl.ballStart.x, lvl.ballStart.y, miniMapCanvas);
        miniMapCtx.fillStyle = '#f9d423';
        miniMapCtx.beginPath();
        miniMapCtx.arc(mStart.x, mStart.y, 2, 0, 2 * Math.PI);
        miniMapCtx.fill();

        // Draw Trail preview on Map 2
        const map2Overview = (x, y) => map2Mini(x, y, overviewCanvas);
        drawFlag(overviewCtx, map2Overview, true);
        
        // Draw the obstacles on Map 2
        drawSands(overviewCtx, map2Overview, zoomX, true);
        drawWaters(overviewCtx, map2Overview, zoomX, true);
        drawTrees(overviewCtx, map2Overview, zoomX, true);

        // Draw parsed curve preview on Map 2
        if (compiledFunction) {
            overviewCtx.beginPath();
            let first = true;
            for (let x = lvl.ballStart.x; x <= flag.x + 1; x += 0.2) {
                const y = compiledFunction.evaluate(x);
                if (isNaN(y)) continue;
                const p = map2Mini(x, y, overviewCanvas);
                if (p.x < 0 || p.x > overviewCanvas.width) continue;
                
                if (first) {
                    overviewCtx.moveTo(p.x, p.y);
                    first = false;
                } else {
                    overviewCtx.lineTo(p.x, p.y);
                }
            }
            overviewCtx.strokeStyle = '#ff007f';
            overviewCtx.lineWidth = 1.5;
            overviewCtx.stroke();
        }

        // Draw Ball on Map 2
        const oBall = map2Mini(ball.x, ball.y, overviewCanvas);
        overviewCtx.fillStyle = '#ffffff';
        overviewCtx.beginPath();
        overviewCtx.arc(oBall.x, oBall.y, 3.5, 0, 2 * Math.PI);
        overviewCtx.fill();
    }

    function updateLoop() {
        updatePhysics();
        draw();
        requestAnimationFrame(updateLoop);
    }

    return {
        init,
        setLevelIndex,
        getLevel,
        loadLevel,
        levels,
        mathToScreen,
        screenToMath,
        resetView,
        triggerWin,
        triggerFail,
        triggerSplash
    };
})();

window.addEventListener("DOMContentLoaded", () => {
    Game.init();
});
