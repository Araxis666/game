const express = require('express');
const http = require('http');
const WebSocket = require('ws');
const path = require('path');

const app = express();
const server = http.createServer(app);
const wss = new WebSocket.Server({ server });

app.use(express.static(path.join(__dirname, 'public')));

let players = {};
let foods = [];
let nextId = 1;

const WIDTH = 3000;
const HEIGHT = 2200;

// Создаём начальную еду
for (let i = 0; i < 150; i++) {
    let value = 10;
    let size = 6;
    let color = '#44ffaa';

    const rand = Math.random();
    if (rand < 0.6) {
        value = 10;
        size = 6;
        color = '#44ffaa';
    } else if (rand < 0.8) {
        value = 25;
        size = 8;
        color = '#ffd700';
    } else if (rand < 0.95) {
        value = 50;
        size = 10;
        color = '#ff6644';
    } else {
        value = 100;
        size = 12;
        color = '#ff44ff';
    }

    foods.push({
        x: 100 + Math.random() * (WIDTH - 200),
        y: 100 + Math.random() * (HEIGHT - 200),
        value: value,
        size: size,
        color: color
    });
}

function createFoodFromSnake(snake) {
    const foodCount = Math.min(snake.length, 20);
    for (let i = 0; i < foodCount; i++) {
        const angle = Math.random() * Math.PI * 2;
        const distance = 30 + Math.random() * 80;
        foods.push({
            x: snake.body[0].x + Math.cos(angle) * distance,
            y: snake.body[0].y + Math.sin(angle) * distance,
            value: Math.max(5, Math.floor(snake.score / foodCount)),
            size: 7,
            color: snake.color
        });
    }
}

wss.on('connection', (ws) => {
    console.log('Клиент подключился');

    ws.on('message', (message) => {
        try {
            const data = JSON.parse(message);

            if (data.type === 'start') {
                const id = nextId++;
                const startX = WIDTH / 2 + (Math.random() - 0.5) * 400;
                const startY = HEIGHT / 2 + (Math.random() - 0.5) * 400;
                const startAngle = Math.random() * Math.PI * 2;

                const body = [];
                for (let i = 0; i < 3; i++) {
                    body.push({
                        x: startX - Math.cos(startAngle) * i * 16,
                        y: startY - Math.sin(startAngle) * i * 16
                    });
                }

                players[id] = {
                    id: id,
                    name: data.name,
                    body: body,
                    angle: startAngle,
                    length: 3,
                    score: 0,
                    alive: true,
                    boosting: false,
                    ws: ws,
                    color: data.color,
                    skin: data.skin
                };

                console.log(`Игрок ${data.name} присоединился. Всего: ${Object.keys(players).length}`);

                ws.send(JSON.stringify({
                    type: 'init',
                    id: id,
                    foods: foods,
                    players: players,
                    width: WIDTH,
                    height: HEIGHT
                }));
            }

            if (data.type === 'move') {
                const p = players[data.id];
                if (p && p.alive) {
                    p.angle = data.angle;
                }
            }

            if (data.type === 'boost') {
                const p = players[data.id];
                if (p && p.alive && p.score >= 30 && p.length > 3) {
                    p.boosting = true;
                    p.length--;
                    p.score -= 30;
                    setTimeout(() => {
                        if(players[data.id]) players[data.id].boosting = false;
                    }, 2000);
                }
            }

            if (data.type === 'respawn') {
                const p = players[data.id];
                if (p && !p.alive) {
                    const startX = WIDTH / 2 + (Math.random() - 0.5) * 400;
                    const startY = HEIGHT / 2 + (Math.random() - 0.5) * 400;
                    const startAngle = Math.random() * Math.PI * 2;
                    const body = [];
                    for (let i = 0; i < 3; i++) {
                        body.push({
                            x: startX - Math.cos(startAngle) * i * 16,
                            y: startY - Math.sin(startAngle) * i * 16
                        });
                    }
                    p.body = body;
                    p.angle = startAngle;
                    p.length = 3;
                    p.alive = true;
                    p.boosting = false;
                    p.score = 0;
                }
            }
        } catch(e) { console.log('Ошибка:', e); }
    });

    ws.on('close', () => {
        for (let id in players) {
            if (players[id].ws === ws) {
                delete players[id];
                console.log(`Игрок покинул игру. Всего: ${Object.keys(players).length}`);
                break;
            }
        }
    });
});

setInterval(() => {
    for (let id in players) {
        const p = players[id];
        if (!p.alive) continue;

        const speed = p.boosting ? 7.5 : 4;
        const newX = p.body[0].x + Math.cos(p.angle) * speed;
        const newY = p.body[0].y + Math.sin(p.angle) * speed;

        if (newX < 25 || newX > WIDTH - 25 || newY < 25 || newY > HEIGHT - 25) {
            createFoodFromSnake(p);
            p.alive = false;
            continue;
        }

        p.body.unshift({ x: newX, y: newY });
        while (p.body.length > p.length) p.body.pop();
    }

    const list = Object.values(players);
    for (let i = 0; i < list.length; i++) {
        const p1 = list[i];
        if (!p1.alive) continue;
        for (let j = 0; j < list.length; j++) {
            if (i === j) continue;
            const p2 = list[j];
            if (!p2.alive) continue;
            for (let k = 0; k < p2.body.length; k++) {
                const dx = p1.body[0].x - p2.body[k].x;
                const dy = p1.body[0].y - p2.body[k].y;
                if (Math.sqrt(dx*dx + dy*dy) < 14) {
                    if (k === 0) {
                        if (p1.length > p2.length + 2) {
                            createFoodFromSnake(p2);
                            p2.alive = false;
                            p1.score += p2.score;
                        } else {
                            createFoodFromSnake(p1);
                            p1.alive = false;
                        }
                    } else {
                        createFoodFromSnake(p1);
                        p1.alive = false;
                    }
                    break;
                }
            }
        }
    }

    for (let id in players) {
        const p = players[id];
        if (!p.alive) continue;
        for (let i = 0; i < foods.length; i++) {
            const f = foods[i];
            const dx = p.body[0].x - f.x;
            const dy = p.body[0].y - f.y;
            if (Math.sqrt(dx*dx + dy*dy) < 16) {
                p.length++;
                p.score += f.value;
                foods.splice(i, 1);

                const rand = Math.random();
                let value = 10, size = 6, color = '#44ffaa';
                if (rand < 0.6) { value = 10; size = 6; color = '#44ffaa'; }
                else if (rand < 0.8) { value = 25; size = 8; color = '#ffd700'; }
                else if (rand < 0.95) { value = 50; size = 10; color = '#ff6644'; }
                else { value = 100; size = 12; color = '#ff44ff'; }

                foods.push({
                    x: 50 + Math.random() * (WIDTH - 100),
                    y: 50 + Math.random() * (HEIGHT - 100),
                    value: value,
                    size: size,
                    color: color
                });
                break;
            }
        }
    }

    const state = { type: 'state', players: players, foods: foods };
    for (let id in players) {
        if (players[id].ws && players[id].ws.readyState === WebSocket.OPEN) {
            players[id].ws.send(JSON.stringify(state));
        }
    }
}, 1000 / 60);

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
    console.log(`Сервер запущен на http://localhost:${PORT}`);
});