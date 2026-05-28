(function() {
  'use strict';

  const $ = s => document.querySelector(s);
  const $$ = s => document.querySelectorAll(s);

  const CONFIG = {
    MASTERY_THRESHOLD: 3,
    FIND_ROUNDS: 10,
    SPELL_ROUNDS: 8,
    SPELL_SHOW_MS: 2500,
    SPELL_HINT_MS: 1500,
    ADVANCE_MS: 1800,
    POP_BASE_SPEED: 7,
    POP_MIN_SPEED: 4,
    POP_SPAWN_MS: 1800,
    POP_TARGET_MS: 10000,
    POP_MAX_BUBBLES: 8,
    CONFETTI_COUNT: 40
  };

  const COLORS = ['#FF6B6B','#4ECDC4','#45B7D1','#FF8A65','#BA68C8','#FFD54F','#81C784','#F06292'];
  const ENCOURAGEMENTS = ['Great job!', 'Awesome!', 'You got it!', 'Superstar!', 'Amazing!', 'Wonderful!'];
  const ACHIEVEMENTS = [
    { id: 'first_word', icon: '🌟', name: 'First Star', desc: 'Master your first word', check: p => p.masteredCount >= 1 },
    { id: 'five_words', icon: '🔥', name: 'On Fire', desc: 'Master 5 words', check: p => p.masteredCount >= 5 },
    { id: 'ten_words', icon: '🚀', name: 'Rocket Reader', desc: 'Master 10 words', check: p => p.masteredCount >= 10 },
    { id: 'twenty_words', icon: '👑', name: 'Word King', desc: 'Master 20 words', check: p => p.masteredCount >= 20 },
    { id: 'all_pre', icon: '🎓', name: 'Pre-Primer Pro', desc: 'Master all easy words', check: p => p.prePrimerMastered >= WORD_DATA.prePrimer.length },
    { id: 'fifty_words', icon: '🏆', name: 'Champion', desc: 'Master 50 words', check: p => p.masteredCount >= 50 },
    { id: 'all_words', icon: '💎', name: 'Word Wizard', desc: 'Master every word!', check: p => p.masteredCount >= getAllWords().length },
    { id: 'play_three', icon: '🎮', name: 'Game Lover', desc: 'Play 3 games today', check: p => p.dailyGames >= 3 }
  ];

  // --- State ---
  let state = {
    screen: 'profile',
    profile: null, // 'jameson' or 'booshie'
    wordLevel: 'prePrimer',
    speechRate: 0.85
  };

  const PROFILES = {
    jameson: {
      name: 'Jameson',
      theme: 'kid',
      games: [
        { mode: 'find-word', icon: '\u{1F3AF}', name: 'Find the Word', desc: 'Hear it, find it!', cls: 'gs-find' },
        { mode: 'spelling', icon: '\u{1F41D}', name: 'Spelling Bee', desc: 'Build the word!', cls: 'gs-spell' },
        { mode: 'word-pop', icon: '\u{1F388}', name: 'Word Pop', desc: 'Pop the bubbles!', cls: 'gs-pop' }
      ]
    },
    booshie: {
      name: 'Booshie',
      theme: 'advanced',
      games: [
        { mode: 'vocab', icon: '\u{1F4D6}', name: 'Word Meaning', desc: 'Match words to definitions', cls: 'gs-vocab' },
        { mode: 'homophone', icon: '\u{1F500}', name: 'Tricky Words', desc: 'Their, there, they’re...', cls: 'gs-homo' },
        { mode: 'sentence', icon: '\u{1F4DD}', name: 'Sentence Builder', desc: 'Fill in the blank', cls: 'gs-sent' },
        { mode: 'spell-advanced', icon: '\u{270D}\u{FE0F}', name: 'Spelling Test', desc: 'Listen and type', cls: 'gs-spella' }
      ]
    }
  };

  let fw = { round: 0, stars: 0, target: '', words: [], results: [], disabled: false };
  let sp = { round: 0, stars: 0, word: '', letterIdx: 0, words: [], results: [], usedHint: false };
  let wp = { score: 0, target: '', bubbleInterval: null, targetInterval: null, speed: CONFIG.POP_BASE_SPEED, used: [], bubbleId: 0, active: [] };
  let pendingResults = null;
  let lastMode = 'find-word';
  let resetTaps = 0;
  let resetTimer = null;

  // --- Progress ---
  const Progress = {
    _data: null,

    _key() {
      return 'jwa-progress-' + (state.profile || 'jameson') + '-v1';
    },

    load() {
      try {
        const raw = localStorage.getItem(this._key());
        this._data = raw ? JSON.parse(raw) : { words: {}, dailyGames: 0, lastDate: null };
      } catch {
        this._data = { words: {}, dailyGames: 0, lastDate: null };
      }
      this._checkDate();
      return this._data;
    },

    save() {
      try { localStorage.setItem(this._key(), JSON.stringify(this._data)); } catch {}
    },

    _checkDate() {
      const today = new Date().toDateString();
      if (this._data.lastDate !== today) {
        this._data.dailyGames = 0;
        this._data.lastDate = today;
        this.save();
      }
    },

    recordCorrect(word) {
      if (!this._data) this.load();
      if (!this._data.words[word]) this._data.words[word] = { correct: 0, seen: 0 };
      this._data.words[word].correct++;
      this._data.words[word].seen++;
      this.save();
    },

    recordSeen(word) {
      if (!this._data) this.load();
      if (!this._data.words[word]) this._data.words[word] = { correct: 0, seen: 0 };
      this._data.words[word].seen++;
      this.save();
    },

    recordGame() {
      if (!this._data) this.load();
      this._checkDate();
      this._data.dailyGames++;
      this.save();
    },

    getMastery(word) {
      if (!this._data) this.load();
      const w = this._data.words[word];
      if (!w) return 0;
      if (w.correct >= CONFIG.MASTERY_THRESHOLD) return 3;
      return Math.min(w.correct, 2);
    },

    getCorrect(word) {
      if (!this._data) this.load();
      return (this._data.words[word] || {}).correct || 0;
    },

    getTotalStars() {
      if (!this._data) this.load();
      let stars = 0;
      for (const w of Object.values(this._data.words)) {
        stars += Math.min(w.correct, CONFIG.MASTERY_THRESHOLD);
      }
      return stars;
    },

    getMasteredCount() {
      if (!this._data) this.load();
      let count = 0;
      for (const w of Object.values(this._data.words)) {
        if (w.correct >= CONFIG.MASTERY_THRESHOLD) count++;
      }
      return count;
    },

    getMasteredForLevel(level) {
      if (!this._data) this.load();
      const words = WORD_DATA[level] || [];
      let count = 0;
      for (const entry of words) {
        const w = this._data.words[entry.word];
        if (w && w.correct >= CONFIG.MASTERY_THRESHOLD) count++;
      }
      return count;
    },

    getDailyGames() {
      if (!this._data) this.load();
      this._checkDate();
      return this._data.dailyGames;
    },

    getStats() {
      return {
        totalStars: this.getTotalStars(),
        masteredCount: this.getMasteredCount(),
        prePrimerMastered: this.getMasteredForLevel('prePrimer'),
        primerMastered: this.getMasteredForLevel('primer'),
        dailyGames: this.getDailyGames()
      };
    },

    reset() {
      this._data = { words: {}, dailyGames: 0, lastDate: null };
      this.save();
    }
  };

  // --- Helpers ---
  function el(tag, cls, text) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text !== undefined) e.textContent = text;
    return e;
  }

  function rand(arr) { return arr[Math.floor(Math.random() * arr.length)]; }

  function shuffle(arr) {
    const a = [...arr];
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  function getActiveWords() {
    const level = state.wordLevel;
    if (level === 'all') return getAllWords();
    return getWordsByLevel(level);
  }

  function wordList() {
    return getActiveWords().map(w => w.word);
  }

  function pickWeighted(words, count) {
    const weighted = words.map(w => {
      const c = Progress.getCorrect(w);
      let weight;
      if (c === 0) weight = 5;
      else if (c === 1) weight = 3;
      else if (c === 2) weight = 2;
      else weight = 1;
      return { word: w, weight };
    });

    const pool = [];
    for (const { word, weight } of weighted) {
      for (let i = 0; i < weight; i++) pool.push(word);
    }

    const picked = new Set();
    while (picked.size < Math.min(count, words.length)) {
      picked.add(rand(pool));
    }
    return [...picked];
  }

  function getDistractors(target, count, pool) {
    const candidates = pool.filter(w => w !== target);
    const similar = candidates.filter(w => w[0] === target[0] || Math.abs(w.length - target.length) <= 1);
    const others = candidates.filter(w => w[0] !== target[0]);

    const result = [];
    const shuffledSimilar = shuffle(similar);
    const shuffledOthers = shuffle(others);

    for (const w of shuffledSimilar) {
      if (result.length >= count) break;
      if (w !== target) result.push(w);
    }
    for (const w of shuffledOthers) {
      if (result.length >= count) break;
      if (!result.includes(w)) result.push(w);
    }
    for (const w of shuffle(candidates)) {
      if (result.length >= count) break;
      if (!result.includes(w)) result.push(w);
    }

    return result.slice(0, count);
  }

  function confetti(x, y) {
    const container = $('#confetti-container');
    const pieces = [];
    for (let i = 0; i < CONFIG.CONFETTI_COUNT; i++) {
      const piece = el('div', 'confetti-piece');
      piece.style.setProperty('--left', x + 'px');
      piece.style.setProperty('--top', y + 'px');
      piece.style.setProperty('--drift', (Math.random() * 200 - 100) + 'px');
      piece.style.setProperty('--spin', (Math.random() * 1080) + 'deg');
      piece.style.setProperty('--duration', (1 + Math.random() * 1.5) + 's');
      piece.style.background = rand(COLORS);
      piece.style.width = (6 + Math.random() * 8) + 'px';
      piece.style.height = (6 + Math.random() * 8) + 'px';
      if (Math.random() > 0.5) piece.style.borderRadius = '50%';
      container.appendChild(piece);
      pieces.push(piece);
    }
    setTimeout(() => pieces.forEach(p => p.remove()), 3000);
  }

  function celebrate() {
    confetti(window.innerWidth / 2, 0);
    playCorrectSound();
  }

  function updateDots(containerId, total, current, completed) {
    const container = $(containerId);
    container.innerHTML = '';
    for (let i = 0; i < total; i++) {
      const dot = el('div', 'dot');
      if (i < completed) dot.classList.add('completed');
      if (i === current) dot.classList.add('current');
      container.appendChild(dot);
    }
  }

  // --- Screen Navigation ---
  function showScreen(id) {
    cleanup();
    $$('.screen').forEach(s => s.classList.remove('active'));
    const target = $('#screen-' + id);
    if (target) {
      target.classList.add('active');
      state.screen = id;
    }
  }

  function cleanup() {
    if (state.screen === 'word-pop') WordPop.cleanup();
    else if (state.screen === 'vocab') Vocab.cleanup();
    else if (state.screen === 'homophone') Homophone.cleanup();
    else if (state.screen === 'sentence') Sentence.cleanup();
    else if (state.screen === 'spell-advanced') SpellAdvanced.cleanup();
  }

  // --- Profile Picker ---
  function initProfilePicker() {
    $('#profile-avatar-jameson').innerHTML = MASCOTS.star(60);
    $('#profile-avatar-booshie').innerHTML = '\u{1F9DA}';
    $('#profile-avatar-booshie').style.fontSize = '3rem';

    $$('.profile-card').forEach(card => {
      card.onclick = () => {
        const profileId = card.dataset.profile;
        selectProfile(profileId);
      };
    });
  }

  function selectProfile(profileId) {
    initAudio();
    state.profile = profileId;
    try { localStorage.setItem('jwa-lastProfile', profileId); } catch {}
    applyTheme();
    Progress.load();
    if (profileId === 'jameson') {
      showScreen('splash');
      setTimeout(() => $('#btn-start').focus(), 100);
    } else {
      showScreen('home');
      initHome();
      setTimeout(() => speakInstruction('Welcome back, Booshie!'), 300);
    }
  }

  function applyTheme() {
    const profile = PROFILES[state.profile];
    if (!profile) return;
    document.body.classList.remove('theme-kid', 'theme-advanced');
    document.body.classList.add('theme-' + profile.theme);
  }

  function switchProfile() {
    state.profile = null;
    document.body.classList.remove('theme-kid', 'theme-advanced');
    try { localStorage.removeItem('jwa-lastProfile'); } catch {}
    showScreen('profile');
  }

  // --- Splash Screen ---
  function initSplash() {
    $('#splash-mascot').innerHTML = MASCOTS.star(130);
    const startBtn = $('#btn-start');
    const newBtn = startBtn.cloneNode(true);
    startBtn.parentNode.replaceChild(newBtn, startBtn);
    newBtn.addEventListener('click', () => {
      initAudio();
      showScreen('home');
      initHome();
      setTimeout(() => speakInstruction("Welcome, Jameson!"), 300);
    });
  }

  // --- Home Screen ---
  function initHome() {
    const profile = PROFILES[state.profile] || PROFILES.jameson;
    updateHomeStats();
    $('#home-greeting').textContent = 'Hi, ' + profile.name + '!';

    if (state.profile === 'booshie') {
      $('#home-avatar').innerHTML = '\u{1F9DA}';
      $('#home-avatar').style.fontSize = '1.6rem';
      $('#goal-mascot').innerHTML = '\u{1F4AB}';
      $('#goal-mascot').style.fontSize = '3rem';
      $('#play-mascot').innerHTML = '\u{1F3AE}';
      $('#play-mascot').style.fontSize = '2.5rem';
      $('#progress-mascot').innerHTML = '\u{1F3C6}';
      $('#progress-mascot').style.fontSize = '2rem';
      $('#home-star-icon').textContent = '\u{1F48E}';
    } else {
      $('#home-avatar').innerHTML = MASCOTS.star(40);
      $('#home-avatar').style.fontSize = '';
      $('#goal-mascot').innerHTML = MASCOTS.star(70);
      $('#goal-mascot').style.fontSize = '';
      $('#play-mascot').innerHTML = MASCOTS.octopus(50);
      $('#play-mascot').style.fontSize = '';
      $('#progress-mascot').innerHTML = MASCOTS.star(40);
      $('#progress-mascot').style.fontSize = '';
      $('#home-star-icon').textContent = '\u{2B50}';
    }

    $('#profile-switch').onclick = switchProfile;

    $('#card-play').onclick = () => {
      speakInstruction('Pick a game!');
      showScreen('game-select');
      renderGameSelect();
    };
    $('#card-learn').onclick = () => {
      speakInstruction('Words!');
      showScreen('words');
      renderWords();
    };
    $('#card-progress').onclick = () => {
      showScreen('rewards');
      renderRewards();
    };

    $$('.nav-btn').forEach(btn => {
      btn.onclick = () => {
        const tab = btn.dataset.tab;
        $$('.nav-btn').forEach(b => b.classList.remove('nav-active'));
        btn.classList.add('nav-active');
        if (tab === 'home') { showScreen('home'); initHome(); }
        else if (tab === 'words') { showScreen('words'); renderWords(); }
        else if (tab === 'rewards') { showScreen('rewards'); renderRewards(); }
        else if (tab === 'settings') { showScreen('settings'); initSettings(); }
      };
    });
  }

  function updateHomeStats() {
    const stats = Progress.getStats();
    $('#home-stars').textContent = stats.totalStars;
    const daily = Math.min(stats.dailyGames, 3);
    $('#goal-text').textContent = daily + ' / 3 games';
    $('#goal-fill').style.width = (daily / 3 * 100) + '%';
  }

  // --- Game Select ---
  function renderGameSelect() {
    const profile = PROFILES[state.profile] || PROFILES.jameson;
    const grid = $('#game-select-grid');
    grid.innerHTML = '';
    profile.games.forEach(game => {
      const card = el('button', 'game-select-card ' + game.cls);
      card.dataset.mode = game.mode;
      card.innerHTML = `
        <span class="gs-icon">${game.icon}</span>
        <span class="gs-name">${game.name}</span>
        <span class="gs-desc">${game.desc}</span>
      `;
      card.onclick = () => launchGame(game.mode);
      grid.appendChild(card);
    });
  }

  function launchGame(mode) {
    lastMode = mode;
    if (mode === 'find-word') FindWord.start();
    else if (mode === 'spelling') SpellingBee.start();
    else if (mode === 'word-pop') WordPop.start();
    else if (mode === 'vocab') Vocab.start();
    else if (mode === 'homophone') Homophone.start();
    else if (mode === 'sentence') Sentence.start();
    else if (mode === 'spell-advanced') SpellAdvanced.start();
  }

  // --- Words Screen ---
  function renderWords() {
    if (state.profile === 'booshie') {
      renderVocabList();
      return;
    }
    const level = state.wordLevel === 'all' ? 'prePrimer' : state.wordLevel;
    renderWordGrid(level);

    $$('.level-tab').forEach(tab => {
      tab.style.display = '';
      tab.classList.toggle('active', tab.dataset.level === level);
      tab.onclick = () => {
        $$('.level-tab').forEach(t => t.classList.remove('active'));
        tab.classList.add('active');
        renderWordGrid(tab.dataset.level);
      };
    });
  }

  function renderVocabList() {
    $$('.level-tab').forEach(tab => { tab.style.display = 'none'; });
    const grid = $('#words-grid');
    grid.innerHTML = '';
    VOCAB_WORDS.forEach(entry => {
      const card = el('button', 'word-card');
      const mastery = Progress.getMastery(entry.word);
      if (mastery >= CONFIG.MASTERY_THRESHOLD) card.classList.add('mastered');
      const wordText = el('span', 'word-text', entry.word);
      const badge = el('span', 'star-badge', '💎');
      card.appendChild(wordText);
      card.appendChild(badge);
      card.onclick = () => {
        speak(entry.word, state.speechRate);
        card.classList.add('spoken');
        card.addEventListener('animationend', () => card.classList.remove('spoken'), { once: true });
        Progress.recordSeen(entry.word);
        setTimeout(() => showVocabDetail(entry), 400);
      };
      grid.appendChild(card);
    });
  }

  function showVocabDetail(entry) {
    showScreen('word-detail');
    $('#detail-word').textContent = entry.word;
    $('#detail-mascot').innerHTML = '\u{1F4D6}';
    $('#detail-mascot').style.fontSize = '2.5rem';

    const example = entry.example;
    const highlighted = example.replace(
      new RegExp('\\b' + entry.word + '\\b', 'gi'),
      `<span class="highlight">${entry.word}</span>`
    );
    const synAnt = `
      <div style="margin-top:12px; font-size:0.95rem;">
        <strong style="color:#7C4DFF;">Definition:</strong> ${entry.def}<br>
        ${entry.syn ? `<strong style="color:#4CAF50;">Synonyms:</strong> ${entry.syn.join(', ')}<br>` : ''}
        ${entry.ant ? `<strong style="color:#FF6B6B;">Opposites:</strong> ${entry.ant.join(', ')}` : ''}
      </div>
    `;
    $('#detail-sentence').innerHTML = highlighted + synAnt;

    $('#btn-speak-detail').onclick = () => speak(entry.word, state.speechRate);
    $('#btn-play-game').onclick = () => {
      showScreen('game-select');
      renderGameSelect();
    };
    speak(entry.word, state.speechRate);
  }

  function renderWordGrid(level) {
    const grid = $('#words-grid');
    grid.innerHTML = '';
    const words = WORD_DATA[level] || WORD_DATA.prePrimer;

    words.forEach(entry => {
      const card = el('button', 'word-card');
      const mastery = Progress.getMastery(entry.word);
      if (mastery >= CONFIG.MASTERY_THRESHOLD) card.classList.add('mastered');

      const wordText = el('span', 'word-text', entry.word);
      const badge = el('span', 'star-badge', '⭐');
      card.appendChild(wordText);
      card.appendChild(badge);

      card.onclick = () => {
        speak(entry.word, state.speechRate);
        card.classList.add('spoken');
        card.addEventListener('animationend', () => card.classList.remove('spoken'), { once: true });
        Progress.recordSeen(entry.word);
        setTimeout(() => showWordDetail(entry), 400);
      };

      grid.appendChild(card);
    });
  }

  // --- Word Detail ---
  function showWordDetail(entry) {
    showScreen('word-detail');
    $('#detail-word').textContent = entry.word;
    $('#detail-mascot').innerHTML = MASCOTS.hedgehog(55);

    const sentence = entry.sentence;
    const highlighted = sentence.replace(
      new RegExp('\\b' + entry.word + '\\b', 'gi'),
      `<span class="highlight">${entry.word}</span>`
    );
    $('#detail-sentence').innerHTML = highlighted;

    $('#btn-speak-detail').onclick = () => speak(entry.word, state.speechRate);
    $('#btn-play-game').onclick = () => {
      showScreen('game-select');
    };

    speak(entry.word, state.speechRate);
  }

  // --- Find the Word ---
  const FindWord = {
    _timeout: null,

    start() {
      fw = { round: 0, stars: 0, target: '', words: [], results: [], disabled: false };
      const pool = wordList();
      fw.words = pickWeighted(pool, CONFIG.FIND_ROUNDS);
      showScreen('find-word');
      updateDots('#fw-dots', CONFIG.FIND_ROUNDS, 0, 0);
      $('#fw-stars').textContent = '0';
      speakInstruction('Find the word!');
      setTimeout(() => this.nextRound(), 1200);

      $('#fw-speaker').onclick = () => speak(fw.target, state.speechRate);
    },

    cleanup() {
      clearTimeout(this._timeout);
    },

    nextRound() {
      if (fw.round >= CONFIG.FIND_ROUNDS) {
        this.finish();
        return;
      }
      fw.target = fw.words[fw.round];
      fw.disabled = false;
      updateDots('#fw-dots', CONFIG.FIND_ROUNDS, fw.round, fw.round);
      $('#fw-target').textContent = fw.target;
      $('#fw-celebration').innerHTML = '';

      const pool = wordList();
      const distractors = getDistractors(fw.target, 3, pool);
      const choices = shuffle([fw.target, ...distractors]);

      const grid = $('#fw-choices');
      grid.innerHTML = '';
      choices.forEach(word => {
        const btn = el('button', 'choice-btn', word);
        btn.onclick = () => this.onChoice(word, btn);
        grid.appendChild(btn);
      });

      speak(fw.target, state.speechRate);
    },

    onChoice(word, btn) {
      if (fw.disabled) return;

      if (word === fw.target) {
        fw.disabled = true;
        btn.classList.add('correct');
        Progress.recordCorrect(fw.target);
        fw.stars++;
        fw.results.push({ word: fw.target, correct: true });
        $('#fw-stars').textContent = fw.stars;

        celebrate();
        const encouragement = rand(ENCOURAGEMENTS);
        speakInstruction(encouragement);

        const celArea = $('#fw-celebration');
        celArea.innerHTML = '<div class="mascot-celebration">' + MASCOTS.fox(100) + '</div>';

        fw.round++;
        this._timeout = setTimeout(() => this.nextRound(), CONFIG.ADVANCE_MS);
      } else {
        btn.classList.add('wrong');
        btn.addEventListener('animationend', () => btn.classList.remove('wrong'), { once: true });
        playWrongSound();
        speakInstruction('Try again!');
        setTimeout(() => speak(fw.target, state.speechRate), 1000);
      }
    },

    finish() {
      Progress.recordGame();
      pendingResults = {
        mode: 'Find the Word',
        icon: '🎯',
        stars: fw.stars,
        total: CONFIG.FIND_ROUNDS,
        results: fw.results,
        replayMode: 'find-word'
      };
      showScreen('results');
      renderResults();
    }
  };

  // --- Spelling Bee ---
  const SpellingBee = {
    _showTimeout: null,
    _hintTimeout: null,
    _advanceTimeout: null,

    start() {
      sp = { round: 0, stars: 0, word: '', letterIdx: 0, words: [], results: [], usedHint: false };
      const pool = wordList().filter(w => w.length >= 2 && w.length <= 6);
      sp.words = pickWeighted(pool, CONFIG.SPELL_ROUNDS);
      showScreen('spelling');
      updateDots('#sp-dots', sp.words.length, 0, 0);
      $('#sp-stars').textContent = '0';
      speakInstruction('Spell the word!');
      setTimeout(() => this.nextRound(), 1200);

      $('#sp-hint').onclick = () => this.onHint();
    },

    cleanup() {
      clearTimeout(this._showTimeout);
      clearTimeout(this._hintTimeout);
      clearTimeout(this._advanceTimeout);
    },

    nextRound() {
      if (sp.round >= sp.words.length) {
        this.finish();
        return;
      }
      sp.word = sp.words[sp.round];
      sp.letterIdx = 0;
      sp.usedHint = false;
      updateDots('#sp-dots', sp.words.length, sp.round, sp.round);

      const display = $('#sp-word-display');
      const wordSpan = $('#sp-word');
      wordSpan.textContent = sp.word;
      display.classList.remove('hidden');
      speak(sp.word, state.speechRate);

      $('#sp-blanks').innerHTML = '';
      $('#sp-tiles').innerHTML = '';

      this._showTimeout = setTimeout(() => {
        display.classList.add('hidden');
        this.renderPuzzle();
      }, CONFIG.SPELL_SHOW_MS);
    },

    renderPuzzle() {
      const blanks = $('#sp-blanks');
      blanks.innerHTML = '';
      for (let i = 0; i < sp.word.length; i++) {
        blanks.appendChild(el('span', 'blank-slot'));
      }

      const tiles = $('#sp-tiles');
      tiles.innerHTML = '';
      let letters = shuffle(sp.word.split(''));
      if (letters.join('') === sp.word && sp.word.length > 1) {
        letters = shuffle(letters);
      }

      letters.forEach((letter, i) => {
        const tile = el('button', 'tile', letter.toUpperCase());
        tile.dataset.letter = letter;
        tile.dataset.idx = i;
        tile.onclick = () => this.onTile(tile, letter);
        tiles.appendChild(tile);
      });
    },

    onTile(tileEl, letter) {
      const expected = sp.word[sp.letterIdx];
      if (letter === expected) {
        tileEl.classList.add('used');
        const slots = $$('#sp-blanks .blank-slot');
        const slot = slots[sp.letterIdx];
        slot.textContent = letter.toUpperCase();
        slot.classList.add('filled');
        playCorrectSound();
        sp.letterIdx++;

        if (sp.letterIdx >= sp.word.length) {
          if (!sp.usedHint) {
            sp.stars++;
            sp.results.push({ word: sp.word, correct: true });
            Progress.recordCorrect(sp.word);
          } else {
            sp.results.push({ word: sp.word, correct: false });
          }
          $('#sp-stars').textContent = sp.stars;
          celebrate();
          speakInstruction(rand(ENCOURAGEMENTS));
          sp.round++;
          this._advanceTimeout = setTimeout(() => this.nextRound(), CONFIG.ADVANCE_MS);
        }
      } else {
        tileEl.classList.add('wrong-tile');
        tileEl.addEventListener('animationend', () => tileEl.classList.remove('wrong-tile'), { once: true });
        playWrongSound();
      }
    },

    onHint() {
      sp.usedHint = true;
      const display = $('#sp-word-display');
      display.classList.remove('hidden');
      speak(sp.word, state.speechRate);
      clearTimeout(this._hintTimeout);
      this._hintTimeout = setTimeout(() => display.classList.add('hidden'), CONFIG.SPELL_HINT_MS);
    },

    finish() {
      Progress.recordGame();
      pendingResults = {
        mode: 'Spelling Bee',
        icon: '🐝',
        stars: sp.stars,
        total: sp.words.length,
        results: sp.results,
        replayMode: 'spelling'
      };
      showScreen('results');
      renderResults();
    }
  };

  // --- Word Pop ---
  const WordPop = {
    start() {
      wp = { score: 0, target: '', bubbleInterval: null, targetInterval: null, speed: CONFIG.POP_BASE_SPEED, used: [], bubbleId: 0, active: [] };
      showScreen('word-pop');
      $('#wp-score').textContent = '0';
      const arena = $('#wp-arena');
      arena.innerHTML = '';

      speakInstruction('Pop the word!');
      setTimeout(() => {
        this.pickTarget();
        this.startSpawning();
      }, 1200);

      $('#wp-speaker').onclick = () => speak(wp.target, state.speechRate);
    },

    cleanup() {
      clearInterval(wp.bubbleInterval);
      clearInterval(wp.targetInterval);
      wp.bubbleInterval = null;
      wp.targetInterval = null;
    },

    pickTarget() {
      const pool = wordList();
      const candidates = pool.filter(w => !wp.used.slice(-5).includes(w));
      wp.target = rand(candidates.length > 0 ? candidates : pool);
      wp.used.push(wp.target);
      $('#wp-target').textContent = wp.target;
      speak(wp.target, state.speechRate);

      clearInterval(wp.targetInterval);
      wp.targetInterval = setInterval(() => this.pickTarget(), CONFIG.POP_TARGET_MS);
    },

    startSpawning() {
      wp.bubbleInterval = setInterval(() => {
        if (wp.active.length < CONFIG.POP_MAX_BUBBLES) {
          this.spawnBubble();
        }
      }, CONFIG.POP_SPAWN_MS);
      this.spawnBubble();
    },

    spawnBubble() {
      const arena = $('#wp-arena');
      if (!arena) return;
      const arenaW = arena.clientWidth;
      const pool = wordList();

      const isTarget = Math.random() < 0.35;
      const word = isTarget ? wp.target : rand(pool.filter(w => w !== wp.target));

      const size = 80 + Math.floor(Math.random() * 30);
      const fontSize = word.length <= 3 ? '1.2rem' : word.length <= 5 ? '1rem' : '0.85rem';
      const maxLeft = Math.max(0, arenaW - size - 10);
      const left = 5 + Math.floor(Math.random() * maxLeft);
      const speed = wp.speed + Math.random() * 2;
      const color = rand(COLORS);

      const bubble = el('button', 'bubble', word);
      const id = wp.bubbleId++;
      bubble.dataset.id = id;
      bubble.dataset.word = word;
      bubble.style.width = size + 'px';
      bubble.style.height = size + 'px';
      bubble.style.fontSize = fontSize;
      bubble.style.left = left + 'px';
      bubble.style.bottom = '-' + (size + 10) + 'px';
      bubble.style.background = color;
      bubble.style.animation = `rise ${speed}s linear forwards`;

      bubble.onclick = () => this.onBubble(bubble, word, id);
      bubble.addEventListener('animationend', (e) => {
        if (e.animationName === 'rise') this.removeBubble(bubble, id);
      });

      arena.appendChild(bubble);
      wp.active.push({ id, el: bubble });
    },

    onBubble(bubble, word, id) {
      if (word === wp.target) {
        wp.score += 10;
        Progress.recordCorrect(word);
        $('#wp-score').textContent = wp.score;
        playPopSound();

        bubble.classList.add('popped');
        setTimeout(() => this.removeBubble(bubble, id), 400);

        if (wp.speed > CONFIG.POP_MIN_SPEED) wp.speed -= 0.15;
        this.pickTarget();
      } else {
        bubble.classList.add('wobble');
        bubble.addEventListener('animationend', () => bubble.classList.remove('wobble'), { once: true });
        playWrongSound();
      }
    },

    removeBubble(bubble, id) {
      wp.active = wp.active.filter(b => b.id !== id);
      if (bubble.parentNode) bubble.remove();
    }
  };

  // --- Results Screen ---
  function renderResults() {
    if (!pendingResults) return;
    const data = pendingResults;

    $('#results-mascot').innerHTML = MASCOTS.fox(100);
    $('#results-star-count').textContent = data.stars + ' / ' + data.total + ' ⭐';

    const wordsDiv = $('#results-words');
    wordsDiv.innerHTML = '';
    data.results.forEach(r => {
      const pill = el('span', 'result-word ' + (r.correct ? 'correct' : 'missed'));
      pill.textContent = (r.correct ? '✓ ' : '✗ ') + r.word;
      wordsDiv.appendChild(pill);
    });

    $('#btn-results-home').onclick = () => {
      showScreen('home');
      initHome();
      updateBottomNav('home');
    };

    $('#btn-results-replay').onclick = () => {
      if (data.replayMode === 'find-word') FindWord.start();
      else if (data.replayMode === 'spelling') SpellingBee.start();
      else if (data.replayMode === 'word-pop') WordPop.start();
    };

    celebrate();
    const msg = data.stars >= data.total ? 'Perfect score!' : 'You earned ' + data.stars + ' stars!';
    speakInstruction(msg);
    pendingResults = null;
  }

  // --- Rewards Screen ---
  function renderRewards() {
    const stats = Progress.getStats();
    $('#rewards-stars').textContent = stats.totalStars;
    $('#rewards-mastered').textContent = stats.masteredCount;

    const grid = $('#achievements-grid');
    grid.innerHTML = '';
    ACHIEVEMENTS.forEach(ach => {
      const unlocked = ach.check(stats);
      const card = el('div', 'achievement' + (unlocked ? '' : ' locked'));
      card.innerHTML = `
        <span class="achievement-icon">${ach.icon}</span>
        <span class="achievement-name">${ach.name}</span>
        <span class="achievement-desc">${ach.desc}</span>
      `;
      grid.appendChild(card);
    });
  }

  // --- Settings ---
  function initSettings() {
    const toggle = $('#sound-toggle');
    toggle.checked = soundEnabled;
    toggle.onchange = () => {
      soundEnabled = toggle.checked;
      toggleSound();
    };

    $$('.speed-btn').forEach(btn => {
      btn.classList.toggle('active',
        (btn.dataset.speed === 'slow' && state.speechRate < 0.9) ||
        (btn.dataset.speed === 'normal' && state.speechRate >= 0.9)
      );
      btn.onclick = () => {
        state.speechRate = btn.dataset.speed === 'slow' ? 0.85 : 1.0;
        $$('.speed-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        try { localStorage.setItem('jwa-speechRate', state.speechRate); } catch {}
      };
    });

    $$('.level-btn').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.wlevel === state.wordLevel);
      btn.onclick = () => {
        state.wordLevel = btn.dataset.wlevel;
        $$('.level-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        try { localStorage.setItem('jwa-wordLevel', state.wordLevel); } catch {}
      };
    });

    $('#btn-reset').onclick = () => {
      resetTaps++;
      if (resetTaps >= 2) {
        Progress.reset();
        resetTaps = 0;
        clearTimeout(resetTimer);
        speakInstruction('Progress reset!');
        showScreen('home');
        initHome();
        updateBottomNav('home');
      } else {
        $('#btn-reset').textContent = 'Tap again to confirm!';
        resetTimer = setTimeout(() => {
          resetTaps = 0;
          $('#btn-reset').textContent = 'Reset Progress';
        }, 3000);
      }
    };
  }

  function updateBottomNav(tab) {
    $$('.nav-btn').forEach(b => {
      b.classList.toggle('nav-active', b.dataset.tab === tab);
    });
  }

  // === ADVANCED GAME MODES ===

  // --- Vocab Match ---
  const Vocab = {
    _timeout: null,
    state: { round: 0, stars: 0, target: null, items: [], results: [], mode: 'def', disabled: false },

    start() {
      this.state = { round: 0, stars: 0, target: null, items: [], results: [], mode: 'def', disabled: false };
      const total = 10;
      this.state.items = getRandomVocab(total);
      showScreen('vocab');
      $('#vocab-stars').textContent = '0';
      updateDots('#vocab-dots', total, 0, 0);
      speakInstruction('What does this word mean?');
      setTimeout(() => this.nextRound(), 1200);

      $('#vocab-speaker').onclick = () => {
        if (this.state.target) speak(this.state.target.word, state.speechRate);
      };
    },

    cleanup() { clearTimeout(this._timeout); },

    nextRound() {
      if (this.state.round >= this.state.items.length) {
        this.finish();
        return;
      }
      this.state.target = this.state.items[this.state.round];
      this.state.disabled = false;
      const modes = ['def', 'syn', 'ant'];
      const validModes = modes.filter(m => {
        if (m === 'def') return true;
        if (m === 'syn') return this.state.target.syn && this.state.target.syn.length > 0;
        if (m === 'ant') return this.state.target.ant && this.state.target.ant.length > 0;
      });
      this.state.mode = rand(validModes);

      updateDots('#vocab-dots', this.state.items.length, this.state.round, this.state.round);
      $('#vocab-target').textContent = this.state.target.word;

      let instruction, correct, distractors;
      if (this.state.mode === 'def') {
        instruction = 'What does this word mean?';
        correct = this.state.target.def;
        const others = VOCAB_WORDS.filter(w => w.word !== this.state.target.word);
        distractors = shuffle(others).slice(0, 3).map(w => w.def);
      } else if (this.state.mode === 'syn') {
        instruction = 'Pick a word that means the same';
        correct = rand(this.state.target.syn);
        const others = VOCAB_WORDS.filter(w => w.word !== this.state.target.word).flatMap(w => w.ant);
        distractors = shuffle(others).slice(0, 3);
      } else {
        instruction = 'Pick the opposite';
        correct = rand(this.state.target.ant);
        const others = VOCAB_WORDS.filter(w => w.word !== this.state.target.word).flatMap(w => w.syn);
        distractors = shuffle(others).slice(0, 3);
      }

      $('#vocab-instruction').textContent = instruction;
      const choices = shuffle([correct, ...distractors]);
      const grid = $('#vocab-choices');
      grid.innerHTML = '';
      choices.forEach(text => {
        const btn = el('button', 'vocab-choice-btn', text);
        btn.onclick = () => this.onChoice(text, btn, correct);
        grid.appendChild(btn);
      });

      speak(this.state.target.word, state.speechRate);
    },

    onChoice(chosen, btn, correct) {
      if (this.state.disabled) return;
      if (chosen === correct) {
        this.state.disabled = true;
        btn.classList.add('correct');
        Progress.recordCorrect(this.state.target.word);
        this.state.stars++;
        this.state.results.push({ word: this.state.target.word, correct: true });
        $('#vocab-stars').textContent = this.state.stars;
        celebrate();
        speakInstruction(rand(ENCOURAGEMENTS));
        this.state.round++;
        this._timeout = setTimeout(() => this.nextRound(), CONFIG.ADVANCE_MS);
      } else {
        btn.classList.add('wrong');
        btn.addEventListener('animationend', () => btn.classList.remove('wrong'), { once: true });
        playWrongSound();
        speakInstruction('Try again!');
      }
    },

    finish() {
      Progress.recordGame();
      pendingResults = {
        mode: 'Word Meaning',
        icon: '📖',
        stars: this.state.stars,
        total: this.state.items.length,
        results: this.state.results,
        replayMode: 'vocab'
      };
      showScreen('results');
      renderResults();
    }
  };

  // --- Homophone ---
  const Homophone = {
    _timeout: null,
    state: { round: 0, stars: 0, target: null, items: [], results: [], disabled: false },

    start() {
      const total = 10;
      this.state = { round: 0, stars: 0, target: null, items: shuffle(HOMOPHONES).slice(0, total), results: [], disabled: false };
      showScreen('homophone');
      $('#hp-stars').textContent = '0';
      updateDots('#hp-dots', total, 0, 0);
      speakInstruction('Pick the right word!');
      setTimeout(() => this.nextRound(), 1200);

      $('#hp-speaker').onclick = () => {
        if (this.state.target) speakSentence(this.state.target.speak);
      };
    },

    cleanup() { clearTimeout(this._timeout); },

    nextRound() {
      if (this.state.round >= this.state.items.length) {
        this.finish();
        return;
      }
      this.state.target = this.state.items[this.state.round];
      this.state.disabled = false;
      updateDots('#hp-dots', this.state.items.length, this.state.round, this.state.round);

      const sentenceHtml = this.state.target.sentence.replace('___', '<span class="blank">_____</span>');
      $('#hp-sentence').innerHTML = sentenceHtml;

      const choices = shuffle([...this.state.target.options]);
      const grid = $('#hp-choices');
      grid.innerHTML = '';
      choices.forEach(opt => {
        const btn = el('button', 'choice-btn', opt);
        btn.onclick = () => this.onChoice(opt, btn);
        grid.appendChild(btn);
      });

      speakSentence(this.state.target.speak);
    },

    onChoice(chosen, btn) {
      if (this.state.disabled) return;
      if (chosen === this.state.target.answer) {
        this.state.disabled = true;
        btn.classList.add('correct');
        this.state.stars++;
        this.state.results.push({ word: this.state.target.answer, correct: true });
        $('#hp-stars').textContent = this.state.stars;
        Progress.recordCorrect('hp_' + this.state.target.answer);
        celebrate();
        speakSentence(this.state.target.sentence.replace('___', this.state.target.answer));
        this.state.round++;
        this._timeout = setTimeout(() => this.nextRound(), 2500);
      } else {
        btn.classList.add('wrong');
        btn.addEventListener('animationend', () => btn.classList.remove('wrong'), { once: true });
        playWrongSound();
        speakInstruction('Try again!');
      }
    },

    finish() {
      Progress.recordGame();
      pendingResults = {
        mode: 'Tricky Words',
        icon: '🔀',
        stars: this.state.stars,
        total: this.state.items.length,
        results: this.state.results,
        replayMode: 'homophone'
      };
      showScreen('results');
      renderResults();
    }
  };

  // --- Sentence Completion ---
  const Sentence = {
    _timeout: null,
    state: { round: 0, stars: 0, target: null, items: [], results: [], disabled: false, hintUsed: false },

    start() {
      const total = 10;
      this.state = { round: 0, stars: 0, target: null, items: shuffle(SENTENCE_COMPLETION).slice(0, total), results: [], disabled: false, hintUsed: false };
      showScreen('sentence');
      $('#sc-stars').textContent = '0';
      updateDots('#sc-dots', total, 0, 0);
      speakInstruction('Complete the sentence!');
      setTimeout(() => this.nextRound(), 1200);

      $('#sc-speaker').onclick = () => {
        if (this.state.target) speakSentence(this.state.target.sentence.replace('___', 'blank'));
      };

      $('#sc-hint-btn').onclick = () => {
        this.state.hintUsed = true;
        $('#sc-hint').textContent = '💡 ' + this.state.target.hint;
      };
    },

    cleanup() { clearTimeout(this._timeout); },

    nextRound() {
      if (this.state.round >= this.state.items.length) {
        this.finish();
        return;
      }
      this.state.target = this.state.items[this.state.round];
      this.state.disabled = false;
      this.state.hintUsed = false;
      $('#sc-hint').textContent = '';
      updateDots('#sc-dots', this.state.items.length, this.state.round, this.state.round);

      const sentenceHtml = this.state.target.sentence.replace('___', '<span class="blank">_____</span>');
      $('#sc-sentence').innerHTML = sentenceHtml;

      const choices = shuffle([...this.state.target.options]);
      const grid = $('#sc-choices');
      grid.innerHTML = '';
      choices.forEach(opt => {
        const btn = el('button', 'vocab-choice-btn', opt);
        btn.onclick = () => this.onChoice(opt, btn);
        grid.appendChild(btn);
      });

      speakSentence(this.state.target.sentence.replace('___', 'blank'));
    },

    onChoice(chosen, btn) {
      if (this.state.disabled) return;
      if (chosen === this.state.target.answer) {
        this.state.disabled = true;
        btn.classList.add('correct');
        if (!this.state.hintUsed) {
          this.state.stars++;
          this.state.results.push({ word: this.state.target.answer, correct: true });
        } else {
          this.state.results.push({ word: this.state.target.answer, correct: false });
        }
        Progress.recordCorrect(this.state.target.answer);
        $('#sc-stars').textContent = this.state.stars;
        celebrate();
        speakSentence(this.state.target.sentence.replace('___', this.state.target.answer));
        this.state.round++;
        this._timeout = setTimeout(() => this.nextRound(), 2800);
      } else {
        btn.classList.add('wrong');
        btn.addEventListener('animationend', () => btn.classList.remove('wrong'), { once: true });
        playWrongSound();
        speakInstruction('Try again!');
      }
    },

    finish() {
      Progress.recordGame();
      pendingResults = {
        mode: 'Sentence Builder',
        icon: '📝',
        stars: this.state.stars,
        total: this.state.items.length,
        results: this.state.results,
        replayMode: 'sentence'
      };
      showScreen('results');
      renderResults();
    }
  };

  // --- Advanced Spelling ---
  const SpellAdvanced = {
    state: { round: 0, stars: 0, word: '', words: [], results: [] },

    start() {
      const total = 10;
      this.state = { round: 0, stars: 0, word: '', words: shuffle(SPELL_WORDS_ADV).slice(0, total), results: [] };
      showScreen('spell-advanced');
      $('#spa-stars').textContent = '0';
      $('#spa-feedback').textContent = '';
      $('#spa-feedback').className = 'spa-feedback';
      $('#spa-input').value = '';
      updateDots('#spa-dots', total, 0, 0);
      speakInstruction('Listen and spell the word!');
      setTimeout(() => this.nextRound(), 1200);

      $('#spa-replay').onclick = () => speak(this.state.word, state.speechRate);
      $('#spa-check').onclick = () => this.checkAnswer();
      $('#spa-input').onkeydown = (e) => {
        if (e.key === 'Enter') this.checkAnswer();
      };
    },

    cleanup() {},

    nextRound() {
      if (this.state.round >= this.state.words.length) {
        this.finish();
        return;
      }
      this.state.word = this.state.words[this.state.round];
      updateDots('#spa-dots', this.state.words.length, this.state.round, this.state.round);
      $('#spa-input').value = '';
      $('#spa-feedback').textContent = '';
      $('#spa-feedback').className = 'spa-feedback';
      $('#spa-input').focus();
      setTimeout(() => speak(this.state.word, state.speechRate), 200);
    },

    checkAnswer() {
      const input = $('#spa-input').value.trim().toLowerCase();
      if (!input) return;
      const fb = $('#spa-feedback');
      if (input === this.state.word.toLowerCase()) {
        fb.textContent = '✓ Correct!';
        fb.className = 'spa-feedback correct';
        Progress.recordCorrect(this.state.word);
        this.state.stars++;
        this.state.results.push({ word: this.state.word, correct: true });
        $('#spa-stars').textContent = this.state.stars;
        celebrate();
        this.state.round++;
        setTimeout(() => this.nextRound(), 1800);
      } else {
        fb.textContent = '✗ The word is: ' + this.state.word;
        fb.className = 'spa-feedback wrong';
        playWrongSound();
        this.state.results.push({ word: this.state.word, correct: false });
        this.state.round++;
        setTimeout(() => this.nextRound(), 3000);
      }
    },

    finish() {
      Progress.recordGame();
      pendingResults = {
        mode: 'Spelling Test',
        icon: '✍️',
        stars: this.state.stars,
        total: this.state.words.length,
        results: this.state.results,
        replayMode: 'spell-advanced'
      };
      showScreen('results');
      renderResults();
    }
  };

  // --- Back buttons ---
  function initBackButtons() {
    $$('.back-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const target = btn.dataset.target;
        if (target === 'home') {
          showScreen('home');
          initHome();
          updateBottomNav('home');
        } else if (target === 'words') {
          showScreen('words');
          renderWords();
        } else if (target === 'game-select') {
          showScreen('game-select');
          renderGameSelect();
        } else {
          showScreen('home');
          initHome();
          updateBottomNav('home');
        }
      });
    });
  }

  // --- Load saved settings ---
  function loadSettings() {
    try {
      const rate = localStorage.getItem('jwa-speechRate');
      if (rate) state.speechRate = parseFloat(rate);
      const level = localStorage.getItem('jwa-wordLevel');
      if (level) state.wordLevel = level;
    } catch {}
  }

  // --- Init ---
  function init() {
    loadVoices();
    loadSettings();
    initProfilePicker();
    initSplash();
    initBackButtons();

    // Remember last profile and skip picker
    try {
      const last = localStorage.getItem('jwa-lastProfile');
      if (last && PROFILES[last]) {
        // Still show picker - just makes it easier to switch
      }
    } catch {}
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

})();
