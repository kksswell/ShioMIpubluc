const express = require('express');
const session = require('express-session');
const passport = require('passport');
const SteamStrategy = require('passport-steam').Strategy;
const { GameDig } = require('gamedig');
const cors = require('cors');
const path = require('path');

const app = express();
// Render автоматически выдает порт через переменную окружения PORT, если её нет — берем 5000
const PORT = process.env.PORT || 5000; 
// Сюда автоматически подставится адрес твоего сайта на Render после деплоя
const BASE_URL = process.env.RENDER_EXTERNAL_URL || `http://localhost:${PORT}`;

app.use(cors({ origin: true, credentials: true })); 

app.use(session({
    secret: 'shiomi_secret_key',
    resave: true,
    saveUninitialized: true
}));

passport.serializeUser((user, done) => done(null, user));
passport.deserializeUser((obj, done) => done(null, obj));

passport.use(new SteamStrategy({
    returnURL: `${BASE_URL}/auth/steam/return`,
    realm: `${BASE_URL}/`,
    apiKey: 'CFD9C7353F93011A7FAC7CD6FBE973E4' // Получи на https://steamcommunity.com/dev/apikey
}, (identifier, profile, done) => {
    process.nextTick(() => {
        profile.identifier = identifier;
        return done(null, profile);
    });
}));

app.use(passport.initialize());
app.use(passport.session());

// --- РАЗДАЧА ФРОНТЕНДА ---
// Этот код заставляет сервер раздавать index.html и style.css из этой же папки
app.use(express.static(__dirname));

app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'index.html'));
});

// --- МАРШРУТЫ АВТОРИЗАЦИИ ---
app.get('/auth/steam', passport.authenticate('steam', { failureRedirect: '/' }));

app.get('/auth/steam/return', passport.authenticate('steam', { failureRedirect: '/' }), (req, res) => {
    res.redirect('/'); 
});

app.get('/api/user', (req, res) => {
    if (req.isAuthenticated()) {
        res.json({
            logged: true,
            username: req.user.displayName,
            avatar: req.user.photos[2].value,
            steamid: req.user.id
        });
    } else {
        res.json({ logged: false });
    }
});

app.get('/auth/logout', (req, res) => {
    req.logout(() => {
        res.redirect('/');
    });
});

// --- МОНИТОРИНГ С ХОСТА CS2 ---
app.get('/api/server-stats', async (req, res) => {
    try {
        const state = await GameDig.query({
            type: 'cs2',
            host: '95.213.255.80', // Укажи IP сервера БЕЗ порта
            port: 3306 // Игровой порт сервера
        });

        res.json({
            online: state.players.length,
            maxPlayers: state.maxplayers,
            bans: 87606 
        });
    } catch (error) {
        res.json({ online: 0, maxPlayers: 32, bans: 87606, error: "Сервер недоступен" });
    }
});

app.listen(PORT, () => console.log(`Сервер ShioMI запущен на порту ${PORT}`));