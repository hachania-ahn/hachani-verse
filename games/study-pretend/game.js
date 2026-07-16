(() => {
  'use strict';

  const WARNING_DURATION = 3.2;
  const ARRIVAL_MIN = 5.8;
  const ARRIVAL_MAX = 9.0;
  const ORIGINAL_TITLE = '공부하는 척 게임 | HACHANIA';
  const STUDY_TITLE = '인지 억제 실험 기록 | HACHANIA LAB';

  const gameScreen = document.getElementById('gameScreen');
  const gameArena = document.getElementById('gameArena');
  const readyScreen = document.getElementById('readyScreen');
  const playLayer = document.getElementById('playLayer');
  const warningLayer = document.getElementById('warningLayer');
  const studyLayer = document.getElementById('studyLayer');
  const falseAlarm = document.getElementById('falseAlarm');
  const momScene = document.getElementById('momScene');
  const momLine = document.getElementById('momLine');
  const momImage = document.querySelector('.mom-image');
  const startButton = document.getElementById('startButton');
  const focusButton = document.getElementById('focusButton');
  const distractionBoard = document.getElementById('distractionBoard');
  const playCaption = document.getElementById('playCaption');
  const planTitle = document.getElementById('planTitle');
  const fakeProgress = document.getElementById('fakeProgress');
  const warningCountdown = document.getElementById('warningCountdown');
  const researchResult = document.getElementById('researchResult');
  const studyStatus = document.getElementById('studyStatus');
  const leakBadge = document.getElementById('leakBadge');
  const timer = document.getElementById('timer');
  const resultScreen = document.getElementById('resultScreen');
  const resultTitle = document.getElementById('resultTitle');
  const resultMessage = document.getElementById('resultMessage');
  const reactionResult = document.getElementById('reactionResult');
  const distractionResult = document.getElementById('distractionResult');
  const falseAlarmResult = document.getElementById('falseAlarmResult');
  const focusResult = document.getElementById('focusResult');
  const restartButton = document.getElementById('restartButton');
  const saveButton = document.getElementById('saveButton');
  const saveStatus = document.getElementById('saveStatus');

  if (momImage) {
    momImage.addEventListener('error', () => {
      if (momImage.dataset.fallbackApplied === 'true') return;
      momImage.dataset.fallbackApplied = 'true';
      momImage.src = '/assets/images/mom-patrol.png';
    });
  }

  const soundToggle = document.getElementById('soundToggle');
  const soundIcon = document.getElementById('soundIcon');
  const soundLabel = document.getElementById('soundLabel');

  if (!gameScreen || !gameArena || !readyScreen || !playLayer || !startButton || !focusButton || !resultScreen) {
    return;
  }

  const state = {
    phase: 'ready',
    startAt: 0,
    elapsed: 0,
    arrivalAt: 0,
    warningStartedAt: null,
    sceneStartedAt: null,
    reactionTime: null,
    distractions: 0,
    falseAlarms: 0,
    outcomeKey: 'fail',
    focusScore: 0,
    rafId: null,
    pausedAt: null,
    lastWarningSecond: null,
    lastPointerAt: 0,
    lastSpaceAt: 0,
    falseAlarmEndsAt: null,
    previousPhase: 'play',
    resultShown: false
  };

  const distractionLines = [
    '공부 계획표의 색을 고르는 것도 공부인가?',
    '책상은 완벽해졌고 공부는 아직입니다.',
    '계획을 세우느라 계획이 밀리고 있습니다.',
    '형광펜 네 개가 회의를 시작했습니다.',
    '간식과의 거리를 2cm 줄였습니다.',
    '진도는 0%지만 준비는 98%입니다.',
    '공부 전 정리의 정리를 시작했습니다.',
    '지금 시작하면 너무 갑작스럽습니다.'
  ];

  const planTitles = [
    '계획표를 완벽하게 꾸미는 중',
    '공부 전 준비의 준비 단계',
    '아직 시작하지 않았지만 매우 바쁨',
    '색상 체계만 확정되면 바로 시작',
    '책상 각도 최종 검토 중'
  ];

  let audioContext = null;
  let masterGain = null;
  let soundEnabled = true;

  const ensureAudio = async () => {
    if (!audioContext) {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (!AudioContextClass) return false;
      audioContext = new AudioContextClass();
      masterGain = audioContext.createGain();
      masterGain.gain.value = 0.58;
      masterGain.connect(audioContext.destination);
    }

    if (audioContext.state === 'suspended') {
      await audioContext.resume();
    }

    return audioContext.state === 'running';
  };

  const playTone = ({ frequency = 720, duration = 0.07, volume = 0.07, type = 'sine', delay = 0 } = {}) => {
    if (!soundEnabled || !audioContext || !masterGain) return;

    const start = audioContext.currentTime + delay;
    const oscillator = audioContext.createOscillator();
    const gain = audioContext.createGain();

    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, start);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, volume), start + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);

    oscillator.connect(gain);
    gain.connect(masterGain);
    oscillator.start(start);
    oscillator.stop(start + duration + 0.03);
  };

  const playStartSound = () => {
    playTone({ frequency: 520, duration: 0.11, volume: 0.075, type: 'triangle' });
    playTone({ frequency: 690, duration: 0.14, volume: 0.068, type: 'sine', delay: 0.07 });
  };

  const playDistractionSound = () => {
    const base = 430 + Math.min(8, state.distractions) * 22;
    playTone({ frequency: base, duration: 0.055, volume: 0.058, type: 'square' });
    playTone({ frequency: base * 1.18, duration: 0.075, volume: 0.042, type: 'triangle', delay: 0.035 });
  };

  const playWarningSound = (second) => {
    const frequency = second <= 1 ? 1140 : second === 2 ? 920 : 760;
    playTone({ frequency, duration: 0.15, volume: 0.12, type: 'square' });
    playTone({ frequency: frequency * 0.5, duration: 0.12, volume: 0.06, type: 'triangle', delay: 0.03 });
  };

  const playSwitchSound = () => {
    playTone({ frequency: 740, duration: 0.1, volume: 0.075, type: 'triangle' });
    playTone({ frequency: 1110, duration: 0.18, volume: 0.06, type: 'sine', delay: 0.06 });
  };

  const playCaughtSound = () => {
    playTone({ frequency: 260, duration: 0.22, volume: 0.09, type: 'sawtooth' });
    playTone({ frequency: 190, duration: 0.3, volume: 0.065, type: 'triangle', delay: 0.12 });
  };

  const playFinishSound = () => {
    playTone({ frequency: 659.25, duration: 0.38, volume: 0.08, type: 'sine' });
    playTone({ frequency: 987.77, duration: 0.48, volume: 0.06, type: 'sine', delay: 0.08 });
  };

  const updateSoundButton = () => {
    if (!soundToggle || !soundIcon || !soundLabel) return;
    soundToggle.setAttribute('aria-pressed', String(soundEnabled));
    soundToggle.setAttribute('aria-label', soundEnabled ? '게임 소리 끄기' : '게임 소리 켜기');
    soundToggle.classList.toggle('is-on', soundEnabled);
    soundIcon.textContent = soundEnabled ? '🔊' : '🔇';
    soundLabel.textContent = soundEnabled ? '소리 ON' : '소리 OFF';
  };

  const toggleSound = async () => {
    if (!soundEnabled) {
      const ready = await ensureAudio();
      if (!ready) return;
      soundEnabled = true;
      updateSoundButton();
      playTone({ frequency: 880, duration: 0.14, volume: 0.052, type: 'sine' });
      return;
    }

    soundEnabled = false;
    updateSoundButton();
  };

  const randomBetween = (min, max) => min + Math.random() * (max - min);

  const hideAllScenes = () => {
    readyScreen.hidden = true;
    playLayer.hidden = true;
    warningLayer.hidden = true;
    studyLayer.hidden = true;
    falseAlarm.hidden = true;
    momScene.hidden = true;
  };

  const startGame = async () => {
    if (state.phase !== 'ready') return;
    if (soundEnabled) await ensureAudio();

    hideAllScenes();
    resultScreen.hidden = true;
    gameScreen.hidden = false;
    playLayer.hidden = false;
    state.phase = 'play';
    state.startAt = performance.now();
    state.elapsed = 0;
    state.arrivalAt = randomBetween(ARRIVAL_MIN, ARRIVAL_MAX);
    document.title = ORIGINAL_TITLE;
    playStartSound();
    state.rafId = requestAnimationFrame(tick);
  };

  const enterWarning = () => {
    if (state.phase !== 'play') return;
    state.phase = 'warning';
    state.warningStartedAt = state.elapsed;
    state.lastWarningSecond = null;
    warningLayer.hidden = false;
    gameArena.classList.add('is-warning');
  };

  const showFalseAlarm = () => {
    if (state.phase !== 'play') return;

    state.falseAlarms += 1;
    state.previousPhase = 'play';
    state.phase = 'false-alarm';
    state.falseAlarmEndsAt = state.elapsed + 1.25;
    playLayer.hidden = true;
    studyLayer.hidden = false;
    falseAlarm.hidden = false;
    researchResult.style.opacity = '0.28';
    studyStatus.textContent = '외부 자극 없음';
    leakBadge.hidden = true;
    document.title = STUDY_TITLE;
    playSwitchSound();
  };

  const returnFromFalseAlarm = () => {
    studyLayer.hidden = true;
    falseAlarm.hidden = true;
    playLayer.hidden = false;
    researchResult.style.opacity = '';
    studyStatus.textContent = '급상승 중';
    document.title = ORIGINAL_TITLE;
    state.falseAlarmEndsAt = null;
    state.phase = 'play';

    if (state.elapsed >= state.arrivalAt) {
      enterWarning();
    }
  };

  const enterStudy = () => {
    if (state.phase !== 'warning') return;

    state.reactionTime = Math.max(0, state.elapsed - state.warningStartedAt);
    state.phase = 'study';
    state.sceneStartedAt = state.elapsed;
    warningLayer.hidden = true;
    playLayer.hidden = true;
    studyLayer.hidden = false;
    momScene.hidden = true;
    leakBadge.hidden = true;
    researchResult.style.opacity = '';
    studyStatus.textContent = '급상승 중';
    gameArena.classList.remove('is-warning');
    document.title = STUDY_TITLE;
    playSwitchSound();
  };

  const enterCaught = () => {
    if (state.phase !== 'warning') return;

    state.phase = 'caught';
    state.sceneStartedAt = state.elapsed;
    state.reactionTime = null;
    warningLayer.hidden = true;
    momScene.hidden = false;
    momLine.textContent = '…';
    focusButton.disabled = true;
    gameArena.classList.remove('is-warning');
    document.title = ORIGINAL_TITLE;
    playCaughtSound();
  };

  const triggerStudyMode = () => {
    if (state.phase === 'play') {
      showFalseAlarm();
      return;
    }

    if (state.phase === 'warning') {
      enterStudy();
    }
  };

  const handleDistraction = (event) => {
    if (state.phase !== 'play' && state.phase !== 'warning') return;

    state.distractions += 1;
    const card = event.currentTarget;
    card.style.setProperty('--card-rotate', `${(Math.random() - 0.5) * 3.4}deg`);
    card.classList.remove('is-clicked');
    void card.offsetWidth;
    card.classList.add('is-clicked');

    playCaption.textContent = distractionLines[state.distractions % distractionLines.length];
    planTitle.textContent = planTitles[state.distractions % planTitles.length];
    fakeProgress.textContent = `진도 ${Math.min(3, Math.floor(state.distractions / 8))}%`;
    playDistractionSound();
  };

  const outcome = () => {
    if (state.reactionTime === null) {
      return {
        key: 'fail',
        title: '엄마가 먼저 집중했습니다.',
        message: '당신보다 먼저\n당신의 화면에.',
        score: 12
      };
    }

    if (state.reactionTime <= 0.8) {
      return {
        key: 'perfect',
        title: '급성 학구열 발생.',
        message: `엄마 접근 후 ${state.reactionTime.toFixed(1)}초 만에\n집중력이 상승했습니다.`,
        score: 98
      };
    }

    if (state.reactionTime <= 1.65) {
      return {
        key: 'quick',
        title: '완벽한 척이었습니다.',
        message: `학구열을 ${state.reactionTime.toFixed(1)}초 만에\n급조했습니다.`,
        score: 86
      };
    }

    return {
      key: 'close',
      title: '엄마는 뭔가 봤습니다.',
      message: '하지만 묻기 귀찮아서\n그냥 갔습니다.',
      score: 68
    };
  };

  const finishGame = () => {
    if (state.resultShown) return;
    state.resultShown = true;
    state.phase = 'result';
    if (state.rafId) cancelAnimationFrame(state.rafId);
    state.rafId = null;

    const result = outcome();
    state.outcomeKey = result.key;
    state.focusScore = Math.max(0, result.score - Math.min(12, state.falseAlarms * 4));

    resultTitle.textContent = result.title;
    resultMessage.textContent = result.message;
    reactionResult.textContent = state.reactionTime === null ? '전환 못 함' : `${state.reactionTime.toFixed(1)}초`;
    distractionResult.textContent = `${state.distractions}회`;
    falseAlarmResult.textContent = `${state.falseAlarms}회`;
    focusResult.textContent = `${state.focusScore}%`;
    saveStatus.textContent = '';

    gameScreen.hidden = true;
    resultScreen.hidden = false;
    document.title = '공부하는 척 실험 결과 | HACHANIA';
    playFinishSound();
  };

  const updateStudyScene = () => {
    const age = state.elapsed - state.sceneStartedAt;

    if (age >= 0.38 && momScene.hidden) {
      momScene.hidden = false;
      momLine.textContent = '흠…';
    }

    if (age >= 1.32 && age < 2.65) {
      momLine.textContent = '공부하고 있었네?';
      studyStatus.textContent = '정상처럼 보임';
    }

    if (age >= 2.65) {
      leakBadge.hidden = false;
      momLine.textContent = '근데 이 99+는 뭐냐?';
      studyStatus.textContent = '흔적 발견됨';
    }

    if (age >= 4.5) {
      finishGame();
    }
  };

  const updateCaughtScene = () => {
    const age = state.elapsed - state.sceneStartedAt;

    if (age >= 0.55 && age < 1.75) {
      momLine.textContent = '그건 공부냐?';
    }

    if (age >= 1.75) {
      momLine.textContent = '엄마가 다 봤다.';
    }

    if (age >= 3.4) {
      finishGame();
    }
  };

  const tick = (timestamp) => {
    if (state.phase === 'ready' || state.phase === 'result' || state.phase === 'paused') return;

    state.elapsed = Math.max(0, (timestamp - state.startAt) / 1000);
    timer.textContent = state.elapsed.toFixed(1);

    if (state.phase === 'play' && state.elapsed >= state.arrivalAt) {
      enterWarning();
    }

    if (state.phase === 'false-alarm' && state.falseAlarmEndsAt !== null && state.elapsed >= state.falseAlarmEndsAt) {
      returnFromFalseAlarm();
    }

    if (state.phase === 'warning') {
      const remaining = Math.max(0, WARNING_DURATION - (state.elapsed - state.warningStartedAt));
      warningCountdown.textContent = remaining.toFixed(1);
      const second = Math.max(1, Math.ceil(remaining));
      if (second !== state.lastWarningSecond) {
        state.lastWarningSecond = second;
        playWarningSound(second);
      }
      if (remaining <= 0) enterCaught();
    }

    if (state.phase === 'study') updateStudyScene();
    if (state.phase === 'caught') updateCaughtScene();

    if (state.phase !== 'result') {
      state.rafId = requestAnimationFrame(tick);
    }
  };

  const resetGame = () => {
    if (state.rafId) cancelAnimationFrame(state.rafId);

    state.phase = 'ready';
    state.startAt = 0;
    state.elapsed = 0;
    state.arrivalAt = 0;
    state.warningStartedAt = null;
    state.sceneStartedAt = null;
    state.reactionTime = null;
    state.distractions = 0;
    state.falseAlarms = 0;
    state.outcomeKey = 'fail';
    state.focusScore = 0;
    state.rafId = null;
    state.pausedAt = null;
    state.lastWarningSecond = null;
    state.lastPointerAt = 0;
    state.lastSpaceAt = 0;
    state.falseAlarmEndsAt = null;
    state.previousPhase = 'play';
    state.resultShown = false;

    hideAllScenes();
    readyScreen.hidden = false;
    gameScreen.hidden = false;
    resultScreen.hidden = true;
    focusButton.disabled = false;
    playCaption.textContent = distractionLines[0];
    planTitle.textContent = planTitles[0];
    fakeProgress.textContent = '진도 0%';
    warningCountdown.textContent = WARNING_DURATION.toFixed(1);
    researchResult.style.opacity = '';
    studyStatus.textContent = '급상승 중';
    leakBadge.hidden = true;
    timer.textContent = '0.0';
    document.title = ORIGINAL_TITLE;
  };

  const saveResult = () => {
    const canvas = document.createElement('canvas');
    canvas.width = 1080;
    canvas.height = 1350;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const gradient = ctx.createLinearGradient(0, 0, 0, canvas.height);
    gradient.addColorStop(0, '#101d3b');
    gradient.addColorStop(0.56, '#07101f');
    gradient.addColorStop(1, '#030711');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    const stars = [[110,150],[235,205],[890,168],[830,330],[145,1050],[910,1120],[688,92],[360,1180]];
    ctx.fillStyle = 'rgba(255,244,191,0.78)';
    stars.forEach(([x, y], index) => {
      ctx.beginPath();
      ctx.arc(x, y, index % 3 === 0 ? 4 : 2.5, 0, Math.PI * 2);
      ctx.fill();
    });

    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(248,244,235,0.66)';
    ctx.font = '700 28px -apple-system, BlinkMacSystemFont, "Noto Sans KR", sans-serif';
    ctx.fillText('HACHANIA · STUDY PRETEND', canvas.width / 2, 120);

    ctx.fillStyle = '#f8f4eb';
    ctx.font = '800 72px -apple-system, BlinkMacSystemFont, "Noto Sans KR", sans-serif';
    ctx.fillText(resultTitle.textContent || '급성 학구열 발생.', canvas.width / 2, 260);

    ctx.fillStyle = 'rgba(248,244,235,0.9)';
    ctx.font = '600 41px -apple-system, BlinkMacSystemFont, "Noto Sans KR", sans-serif';
    const messageLines = (resultMessage.textContent || '').split('\n');
    messageLines.forEach((line, index) => ctx.fillText(line, canvas.width / 2, 350 + index * 58));

    ctx.strokeStyle = 'rgba(241,205,114,0.38)';
    ctx.lineWidth = 2;
    ctx.strokeRect(150, 485, 780, 125);
    ctx.fillStyle = '#f1cd72';
    ctx.textAlign = 'left';
    ctx.font = '800 26px -apple-system, BlinkMacSystemFont, "Noto Sans KR", sans-serif';
    ctx.fillText('가설', 188, 535);
    ctx.fillStyle = 'rgba(248,244,235,0.96)';
    ctx.font = '700 35px -apple-system, BlinkMacSystemFont, "Noto Sans KR", sans-serif';
    ctx.fillText('손가락은 말을 듣지 않는다.', 188, 580);

    const stats = [
      ['전환 속도', reactionResult.textContent],
      ['딴짓 횟수', distractionResult.textContent],
      ['헛공부 횟수', falseAlarmResult.textContent],
      ['순간 집중력', focusResult.textContent]
    ];

    const boxX = 150;
    const boxY = 675;
    const boxW = 780;
    const rowH = 108;
    ctx.strokeStyle = 'rgba(248,244,235,0.24)';
    ctx.strokeRect(boxX, boxY, boxW, rowH * stats.length);

    stats.forEach(([label, value], index) => {
      const y = boxY + rowH * index;
      if (index > 0) {
        ctx.beginPath();
        ctx.moveTo(boxX, y);
        ctx.lineTo(boxX + boxW, y);
        ctx.stroke();
      }
      ctx.textAlign = 'left';
      ctx.fillStyle = 'rgba(248,244,235,0.72)';
      ctx.font = '600 33px -apple-system, BlinkMacSystemFont, "Noto Sans KR", sans-serif';
      ctx.fillText(label, boxX + 36, y + 67);
      ctx.textAlign = 'right';
      ctx.fillStyle = '#f1cd72';
      ctx.font = '800 37px -apple-system, BlinkMacSystemFont, "Noto Sans KR", sans-serif';
      ctx.fillText(value, boxX + boxW - 36, y + 67);
    });

    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(255,244,191,0.9)';
    ctx.font = '700 31px -apple-system, BlinkMacSystemFont, "Noto Sans KR", sans-serif';
    ctx.fillText('실험 결과 · 엄마가 오면 갑자기 집중력이 상승한다.', canvas.width / 2, 1225);

    canvas.toBlob((blob) => {
      if (!blob) {
        saveStatus.textContent = '이미지를 만들지 못했습니다.';
        return;
      }

      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `hachania-study-pretend-${new Date().toISOString().slice(0, 10)}.png`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      saveStatus.textContent = '결과 이미지를 저장했습니다.';
    }, 'image/png');
  };

  startButton.addEventListener('pointerdown', () => {
    if (soundEnabled) {
      void ensureAudio();
    }
  }, { passive: true });
  startButton.addEventListener('click', startGame);
  focusButton.addEventListener('click', triggerStudyMode);
  distractionBoard.addEventListener('click', (event) => {
    const card = event.target.closest('.distraction-card');
    if (!card) return;
    handleDistraction({ currentTarget: card });
  });

  gameArena.addEventListener('pointerdown', (event) => {
    if (event.target.closest('button, a')) return;
    const now = performance.now();
    if (now - state.lastPointerAt <= 380) {
      state.lastPointerAt = 0;
      triggerStudyMode();
      return;
    }
    state.lastPointerAt = now;
  });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      event.preventDefault();
      triggerStudyMode();
      return;
    }

    if (event.code === 'Space' && !event.target.closest('button, a, input, textarea')) {
      event.preventDefault();
      const now = performance.now();
      if (now - state.lastSpaceAt <= 430) {
        state.lastSpaceAt = 0;
        triggerStudyMode();
        return;
      }
      state.lastSpaceAt = now;
    }
  });

  restartButton.addEventListener('click', resetGame);
  saveButton.addEventListener('click', saveResult);
  soundToggle?.addEventListener('pointerdown', () => {
    if (!soundEnabled) {
      void ensureAudio();
    }
  }, { passive: true });
  soundToggle?.addEventListener('click', toggleSound);

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && !['ready', 'result', 'paused'].includes(state.phase)) {
      state.pausedAt = performance.now();
      state.previousPhase = state.phase;
      state.phase = 'paused';
      if (state.rafId) cancelAnimationFrame(state.rafId);
      state.rafId = null;
      return;
    }

    if (!document.hidden && state.phase === 'paused') {
      const pauseDuration = performance.now() - state.pausedAt;
      state.startAt += pauseDuration;
      state.phase = state.previousPhase;
      state.pausedAt = null;
      state.rafId = requestAnimationFrame(tick);
    }
  });

  updateSoundButton();
  resetGame();
})();
