const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

let ws = null;
let myId = null;
let players = {};
let foods = [];
let worldWidth = 3000;
let worldHeight = 2200;
let camera = { x: 0, y: 0 };
let mouse = { x: 0, y: 0 };
let angle = 0;
let gameStarted = false;
let selectedSkin = 'green';

const skins = {
    green: { name: 'ЗЕЛЁНАЯ', gradient: ['#4CAF50', '#1B5E20'], color: '#4CAF50' },
    red: { name: 'КРАСНАЯ', gradient: ['#ff4444', '#aa0000'], color: '#ff4444' },
    blue: { name: 'СИНЯЯ', gradient: ['#4488ff', '#0044aa'], color: '#4488ff' },
    purple: { name: 'ФИОЛЕТОВАЯ', gradient: ['#aa44ff', '#4400aa'], color: '#aa44ff' },
    gold: { name: 'ЗОЛОТАЯ', gradient: ['#ffd700', '#aa8800'], color: '#ffd700' },
    cyan: { name: 'БИРЮЗОВАЯ', gradient: ['#44ffcc', '#008866'], color: '#44ffcc' },
    orange: { name: 'ОРАНЖЕВАЯ', gradient: ['#ff8844', '#aa4400'], color: '#ff8844' },
    pink: { name: 'РОЗОВАЯ', gradient: ['#ff66cc', '#aa2288'], color: '#ff66cc' }
};

function resize() {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
}
resize();
window.addEventListener('resize', resize);

function selectSkin(skinId) {
    selectedSkin = skinId;
    document.querySelectorAll('.skin-item').forEach(el => el.classList.remove('selected'));
    document.querySelector(`.skin-item[data-skin="${skinId}"]`).classList.add('selected');
}

function openCustomization() {
    document.getElementById('customizationMenu').style.display = 'flex';
}

function closeCustomization() {
    document.getElementById('customizationMenu').style.display = 'none';
}

function startGame() {
    const name = document.getElementById('playerNameMenu').value.trim();
    if (!name) {
        alert('Введите ваше имя!');
        return;
    }

    document.getElementById('startMenu').style.display = 'none';
    document.getElementById('hud').style.display = 'block';
    document.getElementById('deathScreen').style.display = 'none';

    ws = new WebSocket(`${window.location.protocol === 'https:' ? 'wss:' : 'ws:'}//${window.location.host}`);

    ws.onopen = () => {
        ws.send(JSON.stringify({
            type: 'start',
            name: name,
            skin: selectedSkin,
            color: skins[selectedSkin].color
        }));
    };

    ws.onmessage = (event) => {
        const data = JSON.parse(event.data);

        if (data.type === 'init') {
            myId = data.id;
            players = data.players;
            foods = data.foods;
            worldWidth = data.width;
            worldHeight = data.height;
            gameStarted = true;
        }

        if (data.type === 'state') {
            players = data.players;
            foods = data.foods;
            updateUI();
        }
    };

    ws.onclose = () => {};
}

function updateUI() {
    const me = players[myId];
    if (!me) return;

    document.getElementById('score').textContent = me.score;
    document.getElementById('length').textContent = me.length;

    if (me.boosting) {
        document.getElementById('boostStatus').classList.add('active');
        document.getElementById('boostStatus').innerHTML = 'УСКОРЕНИЕ АКТИВНО';
    } else {
        document.getElementById('boostStatus').classList.remove('active');
        document.getElementById('boostStatus').innerHTML = 'ЛКМ - УСКОРЕНИЕ';
    }

    if (!me.alive) {
        document.getElementById('deathScreen').style.display = 'flex';
        document.getElementById('deathScore').textContent = me.score;
        document.getElementById('deathLength').textContent = me.length;
    } else {
        document.getElementById('deathScreen').style.display = 'none';
    }

    const sorted = Object.values(players)
        .filter(p => p.alive)
        .sort((a, b) => b.score - a.score)
        .slice(0, 10);

    const lb = document.getElementById('leaderboard');
    lb.innerHTML = sorted.map((p, i) => {
        let rankClass = '';
        if (i === 0) rankClass = 'top';
        else if (i === 1) rankClass = 'second';
        else if (i === 2) rankClass = 'third';

        return `
            <div class="leaderboard-item ${rankClass} ${p.id === myId ? 'me' : ''}">
                <span class="leaderboard-rank">${i + 1}</span>
                <span class="leaderboard-name">${p.name}</span>
                <span class="leaderboard-score">${p.score}</span>
                <span class="leaderboard-length">${p.length}</span>
            </div>
        `;
    }).join('');

    document.getElementById('playerCount').textContent = Object.keys(players).length;
}

function sendMove() {
    if (!ws || ws.readyState !== WebSocket.OPEN) return;
    if (!gameStarted) return;
    if (!players[myId] || !players[myId].alive) return;
    ws.send(JSON.stringify({ type: 'move', id: myId, angle: angle }));
}

function sendBoost() {
    if (!ws || ws.readyState !== WebSocket.OPEN) return;
    if (!players[myId] || !players[myId].alive) return;
    ws.send(JSON.stringify({ type: 'boost', id: myId }));
}

function respawn() {
    if (!ws || ws.readyState !== WebSocket.OPEN) return;
    ws.send(JSON.stringify({ type: 'respawn', id: myId }));
}

function exitToMenu() {
    if (ws) {
        ws.close();
    }
    gameStarted = false;
    document.getElementById('deathScreen').style.display = 'none';
    document.getElementById('hud').style.display = 'none';
    document.getElementById('startMenu').style.display = 'flex';
}

setInterval(sendMove, 16);

function draw() {
    if (!gameStarted || !players[myId]) {
        requestAnimationFrame(draw);
        return;
    }

    const me = players[myId];
    if (me && me.body && me.body.length > 0) {
        const targetX = me.body[0].x - canvas.width / 2;
        const targetY = me.body[0].y - canvas.height / 2;
        camera.x += (targetX - camera.x) * 0.15;
        camera.y += (targetY - camera.y) * 0.15;
    }

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.save();
    ctx.translate(-camera.x, -camera.y);

    const gradient = ctx.createLinearGradient(0, 0, worldWidth, worldHeight);
    gradient.addColorStop(0, '#0a0a2a');
    gradient.addColorStop(1, '#15153a');
    ctx.fillStyle = gradient;
    ctx.fillRect(camera.x - 100, camera.y - 100, canvas.width + 200, canvas.height + 200);

    ctx.strokeStyle = '#44ffaa';
    ctx.lineWidth = 3;
    ctx.strokeRect(25, 25, worldWidth - 50, worldHeight - 50);

    for (const food of foods) {
        ctx.beginPath();
        ctx.arc(food.x, food.y, food.size, 0, Math.PI * 2);
        ctx.fillStyle = food.color;
        ctx.shadowBlur = 8;
        ctx.shadowColor = food.color;
        ctx.fill();
    }
    ctx.shadowBlur = 0;

    for (const id in players) {
        const p = players[id];
        const isMe = (id == myId);

        for (let i = 0; i < p.body.length; i++) {
            const seg = p.body[i];
            const size = 9;

            let color;
            if (isMe) {
                const skin = skins[selectedSkin];
                const grad = ctx.createRadialGradient(seg.x - 3, seg.y - 3, 2, seg.x, seg.y, size);
                grad.addColorStop(0, skin.gradient[0]);
                grad.addColorStop(1, skin.gradient[1]);
                color = grad;
            } else {
                color = p.color;
            }

            if (p.boosting && i < 3) {
                color = '#ff6644';
            }

            ctx.fillStyle = color;
            ctx.shadowBlur = isMe ? 10 : 4;
            ctx.shadowColor = isMe ? '#4CAF50' : p.color;
            ctx.beginPath();
            ctx.arc(seg.x, seg.y, size, 0, Math.PI * 2);
            ctx.fill();

            if (i === 0) {
                const eyeAngle = p.angle;
                const eyeOffset = 7;
                const eyeSideOffset = 5;

                const leftEyeX = seg.x + Math.cos(eyeAngle) * eyeOffset + Math.sin(eyeAngle) * eyeSideOffset;
                const leftEyeY = seg.y + Math.sin(eyeAngle) * eyeOffset - Math.cos(eyeAngle) * eyeSideOffset;
                const rightEyeX = seg.x + Math.cos(eyeAngle) * eyeOffset - Math.sin(eyeAngle) * eyeSideOffset;
                const rightEyeY = seg.y + Math.sin(eyeAngle) * eyeOffset + Math.cos(eyeAngle) * eyeSideOffset;

                ctx.fillStyle = 'white';
                ctx.beginPath();
                ctx.arc(leftEyeX, leftEyeY, 3, 0, Math.PI * 2);
                ctx.fill();
                ctx.beginPath();
                ctx.arc(rightEyeX, rightEyeY, 3, 0, Math.PI * 2);
                ctx.fill();

                ctx.fillStyle = '#111111';
                ctx.beginPath();
                ctx.arc(leftEyeX + 1, leftEyeY + 1, 1.5, 0, Math.PI * 2);
                ctx.fill();
                ctx.beginPath();
                ctx.arc(rightEyeX + 1, rightEyeY + 1, 1.5, 0, Math.PI * 2);
                ctx.fill();
            }
        }

        ctx.shadowBlur = 0;
        ctx.font = 'bold 14px "Segoe UI"';
        ctx.fillStyle = 'white';
        ctx.fillText(p.name, p.body[0].x - 30, p.body[0].y - 18);
        ctx.font = 'bold 12px monospace';
        ctx.fillStyle = '#ffd700';
        ctx.fillText(p.score, p.body[0].x - 12, p.body[0].y + 20);

        if (isMe && !p.alive) {
            ctx.font = 'bold 28px "Segoe UI"';
            ctx.fillStyle = '#ff4444';
            ctx.fillText('ВЫ УМЕРЛИ', p.body[0].x - 80, p.body[0].y - 50);
        }
    }

    ctx.restore();
    requestAnimationFrame(draw);
}

document.addEventListener('mousemove', (e) => {
    const rect = canvas.getBoundingClientRect();
    const worldX = ((e.clientX - rect.left) / rect.width) * canvas.width + camera.x;
    const worldY = ((e.clientY - rect.top) / rect.height) * canvas.height + camera.y;
    const me = players[myId];
    if (me && me.body && me.body.length > 0) {
        const dx = worldX - me.body[0].x;
        const dy = worldY - me.body[0].y;
        angle = Math.atan2(dy, dx);
    }
});

document.addEventListener('mousedown', (e) => {
    if (e.button === 0) sendBoost();
});

document.getElementById('startBtn').addEventListener('click', startGame);
document.getElementById('playerNameMenu').addEventListener('keypress', (e) => {
    if (e.key === 'Enter') startGame();
});

document.getElementById('respawnBtn').addEventListener('click', () => {
    respawn();
});

document.getElementById('exitBtn').addEventListener('click', () => {
    exitToMenu();
});

document.addEventListener('keydown', (e) => {
    if (e.code === 'KeyR') respawn();
    if (e.code === 'Escape') exitToMenu();
});

draw();