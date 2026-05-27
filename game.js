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
    screen: 'splash',
    wordLevel: 'prePrimer',
    speechRate: 0.85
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
    _key: 'jwa-progress-v1',
    _data: null,

    load() {
      try {
        const raw = localStorage.getItem(this._key);
        this._data = raw ? JSON.parse(raw) : { words: {}, dailyGames: 0, lastDate: null };
      } catch {
        this._data = { words: {}, dailyGames: 0, lastDate: null };
      }
      this._checkDate();
      return this._data;
    },

    save() {
      try { localStorage.setItem(this._key, JSON.stringify(this._data)); } catch {}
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
  }

  // --- Splash Screen ---
  function initSplash() {
    $('#splash-mascot').innerHTML = MASCOTS.star(130);
    $('#btn-start').addEventListener('click', () => {
      initAudio();
      Progress.load();
      showScreen('home');
      initHome();
      setTimeout(() => speakInstruction("Welcome to Jameson's Word Adventure!"), 300);
    });
  }

  // --- Home Screen ---
  function initHome() {
    updateHomeStats();
    $('#home-avatar').innerHTML = MASCOTS.star(40);
    $('#goal-mascot').innerHTML = MASCOTS.star(70);
    $('#play-mascot').innerHTML = MASCOTS.octopus(50);
    $('#progress-mascot').innerHTML = MASCOTS.star(40);

    $('#card-play').onclick = () => {
      speakInstruction('Pick a game!');
      showScreen('game-select');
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
  function initGameSelect() {
    $$('.game-select-card').forEach(card => {
      card.onclick = () => {
        const mode = card.dataset.mode;
        lastMode = mode;
        if (mode === 'find-word') FindWord.start();
        else if (mode === 'spelling') SpellingBee.start();
        else if (mode === 'word-pop') WordPop.start();
      };
    });
  }

  // --- Words Screen ---
  function renderWords() {
    const level = state.wordLevel === 'all' ? 'prePrimer' : state.wordLevel;
    renderWordGrid(level);

    $$('.level-tab').forEach(tab => {
      tab.classList.toggle('active', tab.dataset.level === level);
      tab.onclick = () => {
        $$('.level-tab').forEach(t => t.classList.remove('active'));
        tab.classList.add('active');
        renderWordGrid(tab.dataset.level);
      };
    });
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
    Progress.load();
    initSplash();
    initGameSelect();
    initBackButtons();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

})();
