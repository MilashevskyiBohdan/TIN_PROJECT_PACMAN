window.addEventListener("load", () => {
    const TILE = 24;

    const LEVELS = [
        [
            "####################",
            "#........##........#",
            "#.####.#.##.#.####.#",
            "#........##........#",
            "####.###.####.###.###",
            "#........##........#",
            "#.####.######.####.#",
            "#..................#",
            "####################"
        ],
        [
            "####################",
            "#........##........#",
            "#.####.######.####.#",
            "#........##........#",
            "###.############.###",
            "#........##........#",
            "#.####.#.##.#.####.#",
            "#..................#",
            "####################"
        ]
    ];

    const canvas = document.getElementById("game");
    const ctx = canvas.getContext("2d");

    const menu = document.getElementById("menu");
    const leaderboardDiv = document.getElementById("leaderboard");
    const leaderList = document.getElementById("leaderList");
    const gameUI = document.getElementById("gameUI");
    const nicknameOverlay = document.getElementById("nicknameOverlay");
    const nicknameInput = document.getElementById("nicknameInput");
    const submitNicknameBtn = document.getElementById("submitNickname");
    const nicknameError = document.getElementById("nicknameError");

    // SOund
    const sounds = {
        music: new Audio("assets/sounds/music.wav"),
        coin: new Audio("assets/sounds/coin.wav"),
        death: new Audio("assets/sounds/death.wav")
    };
    sounds.music.loop = true;
    sounds.music.volume = 0.5;

    let musicEnabled = true;
    let sfxEnabled = true;

    const SoundManager = {
        play(sound) {
            if (sfxEnabled) {
                sound.currentTime = 0;
                sound.play();
            }
        },
        toggleMusic() {
            musicEnabled = !musicEnabled;
            if (!musicEnabled) sounds.music.pause();
            else if (GameState.state === "playing") sounds.music.play();
        }
    };

    const GameState = {
        state: "menu",
        set(state) {
            this.state = state;
            renderUI(state);
        }
    };

    function renderUI(state) {
        menu.classList.toggle("hidden", state !== "menu");
        leaderboardDiv.classList.toggle("hidden", state !== "leaderboard");
        canvas.classList.toggle("hidden", state !== "playing");
        gameUI.classList.toggle("hidden", state !== "playing");
        nicknameOverlay.classList.toggle("hidden", state !== "over");
    }

    const LevelManager = {
        levels: LEVELS,
        current: 0,
        getMap() { return this.levels[this.current]; },
        nextLevel() {
            this.current = (this.current + 1) % this.levels.length;
            return this.getMap();
        }
    };

    let MAP = LevelManager.getMap();

    const CoinManager = {
        coins: [],
        reset(map) {
            this.coins = [];
            map.forEach((row, y) =>
                [...row].forEach((c, x) => c === "." && this.coins.push({ x, y }))
            );
        },
        eatAt(x, y) {
            const index = this.coins.findIndex(c => c.x === x && c.y === y);
            if (index !== -1) {
                this.coins.splice(index, 1);
                return true;
            }
            return false;
        }
    };

    // Pacman and ghosts
    const pacmanFrames = { up: [], down: [], left: [], right: [] };
    for (let i = 1; i <= 3; i++) {
        ["up", "down", "left", "right"].forEach(dir => {
            const img = new Image();
            img.src = `assets/pacman-${dir}/${i}.png`;
            pacmanFrames[dir].push(img);
        });
    }

    const ghostImages = [
        Object.assign(new Image(), { src: "assets/ghosts/blinky.png" }),
        Object.assign(new Image(), { src: "assets/ghosts/clyde.png" })
    ];

    const coinImg = new Image();
    coinImg.src = "assets/other/dot.png";

    const pacman = {
        px: TILE, py: TILE,
        dx: 1, dy: 0,
        nextDx: 1, nextDy: 0,
        dir: "right",
        speed: 1,
        frame: 0,
        frameTimer: 0,
        frameInterval: 12
    };

    const ghosts = [
        { px: 18*TILE, py: TILE, dx: -1, dy: 0, nextDx: -1, nextDy: 0, speed: 1 },
        { px: 18*TILE, py: 7*TILE, dx: 0, dy: -1, nextDx: 0, nextDy: -1, speed: 1 }
    ];

    function isWall(x, y) {
        return MAP[y]?.[x] === "#";
    }

    function canMove(px, py) {
        const corners = [
            [px, py],
            [px + TILE - 1, py],
            [px, py + TILE - 1],
            [px + TILE - 1, py + TILE - 1]
        ];
        return !corners.some(([x, y]) =>
            isWall(Math.floor(x / TILE), Math.floor(y / TILE))
        );
    }

    function moveEntity(e) {
        if (e.px % TILE === 0 && e.py % TILE === 0) {
            const gx = e.px / TILE;
            const gy = e.py / TILE;
            if (!isWall(gx + e.nextDx, gy + e.nextDy)) {
                e.dx = e.nextDx;
                e.dy = e.nextDy;
            }
        }
        const nx = e.px + e.dx * e.speed;
        const ny = e.py + e.dy * e.speed;
        if (canMove(nx, ny)) {
            e.px = nx;
            e.py = ny;
        }
    }

    function movePacman() {
        moveEntity(pacman);

        if (pacman.dx === 1) pacman.dir = "right";
        else if (pacman.dx === -1) pacman.dir = "left";
        else if (pacman.dy === -1) pacman.dir = "up";
        else if (pacman.dy === 1) pacman.dir = "down";

        pacman.frameTimer++;
        if (pacman.frameTimer >= pacman.frameInterval) {
            pacman.frameTimer = 0;
            pacman.frame = (pacman.frame + 1) % 3;
        }

        if (pacman.px % TILE === 0 && pacman.py % TILE === 0) {
            const gx = pacman.px / TILE;
            const gy = pacman.py / TILE;
            if (CoinManager.eatAt(gx, gy)) {
                score += 10;
                SoundManager.play(sounds.coin);
            }

            if (!CoinManager.coins.length) {
                MAP = LevelManager.nextLevel();
                resetEntities();
                CoinManager.reset(MAP);
            }
        }
    }

    function moveGhosts() {
        ghosts.forEach(g => {
            if (g.px % TILE === 0 && g.py % TILE === 0) {
                const dirs = [
                    { x: 1, y: 0 },
                    { x: -1, y: 0 },
                    { x: 0, y: 1 },
                    { x: 0, y: -1 }
                ].filter(d => !isWall(g.px / TILE + d.x, g.py / TILE + d.y));

                if (dirs.length) {
                    const d = dirs[Math.floor(Math.random() * dirs.length)];
                    g.nextDx = d.x;
                    g.nextDy = d.y;
                }
            }
            moveEntity(g);
        });
    }

    function rectsIntersect(a, b) {
        return a.px < b.px + TILE &&
            a.px + TILE > b.px &&
            a.py < b.py + TILE &&
            a.py + TILE > b.py;
    }

    function checkPacmanDeath() {
        if (ghosts.some(g => rectsIntersect(pacman, g))) {
            GameState.set("over");
            sounds.music.pause();
            SoundManager.play(sounds.death);
        }
    }

    function resetEntities() {
        Object.assign(pacman, { px: TILE, py: TILE, dx: 1, dy: 0, nextDx: 1, nextDy: 0 });
        ghosts[0].px = 18*TILE; ghosts[0].py = TILE; ghosts[0].dx = -1; ghosts[0].dy = 0;
        ghosts[1].px = 18*TILE; ghosts[1].py = 7*TILE; ghosts[1].dx = 0; ghosts[1].dy = -1;
    }

    // Rendering
    function drawMap() {
        MAP.forEach((row, y) =>
            [...row].forEach((c, x) => {
                if (c === "#") {
                    ctx.fillStyle = "#0015ff";
                    ctx.fillRect(x*TILE, y*TILE, TILE, TILE);
                }
            })
        );
    }

    function drawCoins() {
        CoinManager.coins.forEach(c =>
            ctx.drawImage(coinImg, c.x*TILE + 6, c.y*TILE + 6, 12, 12)
        );
    }

    function drawEntities() {
        ctx.drawImage(pacmanFrames[pacman.dir][pacman.frame], pacman.px, pacman.py, TILE, TILE);
        ghosts.forEach((g, i) =>
            ctx.drawImage(ghostImages[i], g.px, g.py, TILE, TILE)
        );
    }

    function drawUI() {
        ctx.fillStyle = "white";
        ctx.fillText(`Score: ${score}`, 10, 18);
    }

    function draw() {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        drawMap();
        drawCoins();
        drawEntities();
        drawUI();
    }

    let score = 0;
    function gameLoop() {
        if (GameState.state === "playing") {
            movePacman();
            moveGhosts();
            checkPacmanDeath();
            draw();
        }
        requestAnimationFrame(gameLoop);
    }

    document.addEventListener("keydown", e => {
        if (e.key === "ArrowUp") pacman.nextDx = 0, pacman.nextDy = -1;
        if (e.key === "ArrowDown") pacman.nextDx = 0, pacman.nextDy = 1;
        if (e.key === "ArrowLeft") pacman.nextDx = -1, pacman.nextDy = 0;
        if (e.key === "ArrowRight") pacman.nextDx = 1, pacman.nextDy = 0;
    });

    // UI BUTTONS
    document.getElementById("startBtn").onclick = () => startGame();
    document.getElementById("leaderBtn").onclick = () => showLeaderboard();
    document.getElementById("exitBtn").onclick = () => window.close();
    document.getElementById("backBtn").onclick = () => GameState.set("menu");
    document.getElementById("musicBtn").onclick = e => {
        SoundManager.toggleMusic();
        e.target.textContent = musicEnabled ? "Music: On" : "Music: Off";
    };
    document.getElementById("sfxBtn").onclick = e => {
        sfxEnabled = !sfxEnabled;
        e.target.textContent = sfxEnabled ? "SFX: On" : "SFX: Off";
    };

    submitNicknameBtn.onclick = async () => {
        const name = nicknameInput.value.trim();
        nicknameError.textContent = "";
        if (name.length < 1 || name.length > 12) {
            nicknameError.textContent = "Nickname must be 1–12 characters.";
            return;
        }
        try {
            const res = await fetch("/api/highscores", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ name, score })
            });
            if (!res.ok) {
                nicknameError.textContent = "Failed to submit score.";
                return;
            }
            nicknameInput.value = "";
            showLeaderboard();
        } catch {
            nicknameError.textContent = "Server unavailable. Try again.";
        }
    };

    // Game functions
    function startGame() {
        score = 0;
        GameState.set("playing");
        MAP = LevelManager.getMap();
        resetEntities();
        CoinManager.reset(MAP);

        sounds.music.currentTime = 0;
        if (musicEnabled) sounds.music.play();
    }

    async function showLeaderboard() {
        GameState.set("leaderboard");
        leaderList.innerHTML = "Loading...";
        const res = await fetch("/api/highscores");
        const scores = await res.json();
        leaderList.innerHTML = "";
        scores.forEach(s => {
            const li = document.createElement("li");
            li.textContent = `${s.name} - ${s.score}`;
            leaderList.appendChild(li);
        });
    }

    canvas.width = MAP[0].length * TILE;
    canvas.height = MAP.length * TILE;

    renderUI(GameState.state);
    requestAnimationFrame(gameLoop);
});
