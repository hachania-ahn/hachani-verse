(() => {
  'use strict';

  const GAME_DURATION = 30;
  const READY_DELAY = 1100;
  const MAX_BUTTONS = 12;
  const MAX_DOTS = 30;
  const SAFE_MARGIN = 16;

  const arena = document.getElementById('arena');
  const buttonLayer = document.getElementById('buttonLayer');
  const floatingLayer = document.getElementById('floatingLayer');
  const constellation = document.getElementById('constellation');
  const temptationCopy = document.getElementById('temptationCopy');
  const timer = document.getElementById('timer');
  const progressFill = document.getElementById('progressFill');
  const readyCard = document.getElementById('readyCard');
  const playScreen = document.getElementById('playScreen');
  const resultScreen = document.getElementById('resultScreen');
  const resultTitle = document.getElementById('resultTitle');
  const resultMessage = document.getElementById('resultMessage');
  const clickCountResult = document.getElementById('clickCountResult');
  const firstClickResult = document.getElementById('firstClickResult');
  const ignoredResult = document.getElementById('ignoredResult');
  const interferenceResult = document.getElementById('interferenceResult');
  const restartButton = document.getElementById('restartButton');
  const saveButton = document.getElementById('saveButton');
  const saveStatus = document.getElementById('saveStatus');
  const soundToggle = document.getElementById('soundToggle');
  const soundIcon = document.getElementById('soundIcon');
  const soundLabel = document.getElementById('soundLabel');

  if (!arena || !buttonLayer || !floatingLayer || !constellation || !temptationCopy || !timer || !progressFill || !readyCard || !playScreen || !resultScreen) {
    return;
  }

  let audioContext = null;
  let masterGain = null;
  let soundEnabled = false;
  let tickParity = 0;

  const ensureAudio = async () => {
    if (!audioContext) {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (!AudioContextClass) return false;

      audioContext = new AudioContextClass();
      masterGain = audioContext.createGain();
      masterGain.gain.value = 0.42;
      masterGain.connect(audioContext.destination);
    }

    if (audioContext.state === 'suspended') {
      await audioContext.resume();
    }

    return audioContext.state === 'running';
  };

  const playTone = ({
    frequency = 880,
    duration = 0.05,
    volume = 0.08,
    type = 'sine',
    delay = 0
  } = {}) => {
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
    oscillator.stop(start + duration + 0.02);
  };

  const playTick = (urgent = false) => {
    tickParity = (tickParity + 1) % 2;
    const frequency = urgent
      ? (tickParity ? 1450 : 1180)
      : (tickParity ? 920 : 760);

    playTone({
      frequency,
      duration: urgent ? 0.028 : 0.035,
      volume: urgent ? 0.075 : 0.045,
      type: urgent ? 'square' : 'triangle'
    });

    if (urgent) {
      playTone({
        frequency: frequency * 0.56,
        duration: 0.02,
        volume: 0.025,
        type: 'sine',
        delay: 0.012
      });
    }
  };

  const playInterferenceSound = (clicks) => {
    const base = Math.min(980, 560 + clicks * 42);
    playTone({
      frequency: base,
      duration: 0.075,
      volume: 0.07,
      type: 'square'
    });
    playTone({
      frequency: base * 1.28,
      duration: 0.09,
      volume: 0.055,
      type: 'triangle',
      delay: 0.055
    });

    if (clicks >= 4) {
      playTone({
        frequency: base * 1.58,
        duration: 0.1,
        volume: 0.045,
        type: 'square',
        delay: 0.11
      });
    }
  };

  const playFinishDing = () => {
    playTone({
      frequency: 659.25,
      duration: 0.48,
      volume: 0.1,
      type: 'sine'
    });
    playTone({
      frequency: 987.77,
      duration: 0.58,
      volume: 0.075,
      type: 'sine',
      delay: 0.08
    });
  };

  const updateSoundButton = () => {
    if (!soundToggle || !soundIcon || !soundLabel) return;

    soundToggle.setAttribute('aria-pressed', String(soundEnabled));
    soundToggle.setAttribute(
      'aria-label',
      soundEnabled ? '게임 소리 끄기' : '게임 소리 켜기'
    );
    soundToggle.classList.toggle('is-on', soundEnabled);
    soundIcon.textContent = soundEnabled ? '🔊' : '🔇';
    soundLabel.textContent = soundEnabled ? '소리 끄기' : '소리 켜기';
  };

  const toggleSound = async () => {
    if (!soundEnabled) {
      const ready = await ensureAudio();
      if (!ready) return;

      soundEnabled = true;
      updateSoundButton();
      playTone({
        frequency: 880,
        duration: 0.14,
        volume: 0.055,
        type: 'sine'
      });
      return;
    }

    soundEnabled = false;
    updateSoundButton();
  };

  const buttonTexts = [
    '누르지 마세요',
    '정말 안 누를 거예요?',
    '딱 한 번만?',
    '중요한 내용일 수도 있어요',
    '확인만 해보세요',
    '눌러도 아무 일 없어요',
    '마지막 기회',
    '아무도 모릅니다',
    '지금 누르면 인정해드림',
    '사실 이것도 버튼',
    '아까 그 버튼은 어디 갔지?',
    '한 번쯤은 괜찮아요',
    '안 누르면 더 궁금해짐'
  ];

  const stageConfigs = {
    1: {
      badge: 1,
      buttonText: '정말 안 누를 거예요?',
      copy: ['정말 안 누를 거예요?', '가만히 있으면 더 궁금해지잖아.', '딱 한 번만 확인할까요?'],
      lures: [
        '진짜 안 누를 거예요?',
        '누르지 말라니까 더 눌러보고 싶지?',
        '놓치면 더 신경 쓰임',
        '한 번만 확인하기',
        '가만히 있는 것도 은근 힘듦',
        '지금 아니면 계속 생각남'
      ],
      lureCount: 6,
      badgeCount: 4,
      wobble: 'is-wobbling'
    },
    2: {
      badge: 19,
      buttonText: '중요한 내용일 수도 있어요',
      copy: ['중요한 내용일 수도 있어요.', '확인만 해보세요.', '안 누르면 더 커질 것 같은 느낌.'],
      lures: [
        '미확인 3건',
        '미확인 7건',
        '가만히 있으면 손이 더 심심함',
        '버튼은 원래 누르라고 있는 거잖아',
        '이상하게 안 누르면 더 궁금함',
        '한 번만 눌러 보고 다시 참자',
        '참고 있는 거 맞아?',
        '지금 아니면 더 신경 쓰일걸'
      ],
      lureCount: 10,
      badgeCount: 8,
      wobble: 'is-wobbling'
    },
    3: {
      badge: 58,
      buttonText: '지금 누르지 않으면 사라집니다',
      copy: ['지금 누르지 않으면 사라집니다.', '참으면 더 궁금해집니다.', '손가락이 먼저 움직일지도 몰라요.'],
      lures: [
        '확인하지 않은 알림이 있습니다',
        '중요한 내용일 수도 있습니다',
        '딱 한 번만 열어보자',
        '안 누르면 밤새 생각남',
        '누르지 말라는 말에 약함',
        '한 번쯤은 괜찮잖아',
        '아까 그 버튼 맞음',
        '지금 누르면 편해짐',
        '진짜 중요한 거면 어떡해',
        '손가락이 먼저 움직일지도?'
      ],
      lureCount: 14,
      badgeCount: 12,
      wobble: 'is-urgent'
    },
    4: {
      badge: 99,
      buttonText: '딱 한 번만',
      copy: ['아무도 모릅니다.', '딱 눌러 보고 후회하자.', '지금 누르면 인정해드림.', '안 누르는 쪽이 더 수상함.'],
      lures: [
        '지금 누르면 인정해드림',
        '아무도 모릅니다',
        '딱 눌러 보고 후회하자',
        '눌러도 아무 일 없어요',
        '오히려 안 누르는 게 더 수상함',
        '참으면 더 궁금해짐',
        '그냥 알림만 확인',
        '99+면 눌러봐야지',
        '누르지 마세요 (눌러보세요)',
        '버튼은 외롭습니다',
        '지금 아니면 늦어요',
        '건드리면 속 시원함',
        '한 번만. 진짜.',
        '지금 누르면 세상이 정리됨'
      ],
      lureCount: 18,
      badgeCount: 18,
      wobble: 'is-urgent'
    }
  };

  const clickBursts = [
    '이미 눌렀네요.',
    '뭐야... 더 생기잖아?',
    '왜 더 생겨?!',
    '누를수록 늘잖아!!!',
    '이쯤 되면 버튼이 아니라 번식.',
    '세상에 개입할수록 더 바빠집니다.'
  ];

  const clickLures = [
    '봤지? 늘어나잖아.',
    '아직도 누를 거예요?',
    '손이 먼저 한 거죠?',
    '또 누르면 더 복잡해짐',
    '이제 와서 멈춘다고요?',
    '방금도 참을 수 있었는데',
    '누르니까 더 많아졌죠?',
    '가만히 있기가 점점 어려워집니다'
  ];

  const anchorPositions = [
    [14, 18], [29, 15], [45, 16], [62, 15], [79, 17],
    [17, 28], [37, 28], [56, 26], [82, 29],
    [10, 42], [26, 44], [44, 40], [63, 43], [84, 45],
    [14, 57], [33, 58], [52, 55], [71, 58], [88, 58],
    [18, 71], [39, 71], [58, 70], [78, 72],
    [14, 84], [31, 84], [50, 83], [68, 85], [84, 84]
  ];

  const badgeValues = ['1', '3', '7', '12', '19', '21', '37', '58', '72', '93', '99+'];

  const state = {
    status: 'ready',
    startAt: 0,
    elapsed: 0,
    clicks: 0,
    firstClickAt: null,
    notification: 0,
    mainButton: null,
    rafId: null,
    timeouts: [],
    silenceStarted: false,
    stage: -1,
    stageToken: 0,
    lastTickKey: null,
    buttons: []
  };

  const later = (fn, ms) => {
    const id = window.setTimeout(fn, ms);
    state.timeouts.push(id);
    return id;
  };

  const clearScheduled = () => {
    state.timeouts.forEach(window.clearTimeout);
    state.timeouts = [];
    if (state.rafId) cancelAnimationFrame(state.rafId);
    state.rafId = null;
  };

  const clamp = (value, min, max) => Math.min(Math.max(value, min), max);
  const shuffle = (array) => {
    const copy = [...array];
    for (let i = copy.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  };
  const pick = (array) => array[Math.floor(Math.random() * array.length)];

  const arenaBounds = (button) => {
    const rect = arena.getBoundingClientRect();
    const width = button.offsetWidth || 154;
    const height = button.offsetHeight || 56;
    const minX = SAFE_MARGIN + width / 2;
    const maxX = Math.max(minX, rect.width - SAFE_MARGIN - width / 2);
    const minY = Math.max(122, SAFE_MARGIN + height / 2);
    const maxY = Math.max(minY, rect.height - SAFE_MARGIN - height / 2);
    return { minX, maxX, minY, maxY, width, height };
  };

  const safePosition = (button, preferredX, preferredY) => {
    const bounds = arenaBounds(button);
    const x = clamp(preferredX, bounds.minX, bounds.maxX);
    const y = clamp(preferredY, bounds.minY, bounds.maxY);
    button.style.left = `${x}px`;
    button.style.top = `${y}px`;
  };

  const randomPosition = (button, centerBias = false) => {
    const bounds = arenaBounds(button);
    const existing = state.buttons.filter((node) => node !== button).map((node) => ({
      x: parseFloat(node.style.left) || bounds.minX,
      y: parseFloat(node.style.top) || bounds.minY
    }));

    let chosenX = bounds.minX;
    let chosenY = bounds.minY;
    let bestScore = -1;

    for (let tries = 0; tries < 22; tries += 1) {
      let x;
      let y;
      if (centerBias) {
        const centerX = (bounds.minX + bounds.maxX) / 2;
        const centerY = (bounds.minY + bounds.maxY) / 2;
        x = centerX + (Math.random() - 0.5) * Math.min(220, bounds.maxX - bounds.minX);
        y = centerY + (Math.random() - 0.5) * Math.min(220, bounds.maxY - bounds.minY);
      } else {
        x = bounds.minX + Math.random() * (bounds.maxX - bounds.minX);
        y = bounds.minY + Math.random() * (bounds.maxY - bounds.minY);
      }
      x = clamp(x, bounds.minX, bounds.maxX);
      y = clamp(y, bounds.minY, bounds.maxY);
      const nearest = existing.reduce((min, point) => Math.min(min, Math.hypot(point.x - x, point.y - y)), 9999);
      if (nearest > bestScore) {
        bestScore = nearest;
        chosenX = x;
        chosenY = y;
      }
      if (nearest > 110) break;
    }

    safePosition(button, chosenX, chosenY);
  };

  const ensureBadge = (button) => {
    let badge = button.querySelector('.notification-badge');
    if (!badge) {
      badge = document.createElement('span');
      badge.className = 'notification-badge';
      badge.setAttribute('aria-hidden', 'true');
      button.appendChild(badge);
    }
    return badge;
  };

  const setNotification = (value) => {
    state.notification = value;
    state.buttons.forEach((button, index) => {
      if (index > 0 && value < 20) return;
      const badge = ensureBadge(button);
      badge.textContent = value >= 99 ? '99+' : String(value);
    });
  };

  const clearDecor = () => {
    floatingLayer.innerHTML = '';
  };

  const createButton = ({ main = false } = {}) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = `tempt-button${main ? '' : ' clone'}`;
    button.textContent = main ? '누르지 마세요' : pick(buttonTexts);
    button.addEventListener('click', handleInterference);
    buttonLayer.appendChild(button);
    state.buttons.push(button);

    requestAnimationFrame(() => {
      if (main) {
        const rect = arena.getBoundingClientRect();
        safePosition(button, rect.width / 2, rect.height * 0.58);
      } else {
        randomPosition(button);
      }
    });

    return button;
  };

  const spawnButtons = (count) => {
    for (let i = 0; i < count && state.buttons.length < MAX_BUTTONS; i += 1) {
      const clone = createButton();
      clone.classList.add(Math.random() > 0.45 ? 'is-wobbling' : 'is-urgent');
      if (state.notification >= 20) ensureBadge(clone).textContent = state.notification >= 99 ? '99+' : String(state.notification);
    }
  };

  const spawnDots = (count) => {
    const existing = floatingLayer.querySelectorAll('.chaos-dot').length;
    const allowed = Math.max(0, MAX_DOTS - existing);
    const amount = Math.min(count, allowed);

    for (let i = 0; i < amount; i += 1) {
      const dot = document.createElement('span');
      dot.className = 'chaos-dot';
      const size = 3 + Math.random() * 6;
      dot.style.setProperty('--size', `${size}px`);
      dot.style.left = `${4 + Math.random() * 92}%`;
      dot.style.top = `${12 + Math.random() * 78}%`;
      dot.style.animationDelay = `${Math.random() * 2.5}s`;
      floatingLayer.appendChild(dot);
    }
  };

  const positionSet = (count) => {
    return shuffle(anchorPositions)
      .slice(0, count)
      .map(([left, top]) => ({
        left: clamp(left + (Math.random() * 10 - 5), 8, 92),
        top: clamp(top + (Math.random() * 10 - 5), 14, 88)
      }));
  };

  const addFloatingMessage = ({ text, left, top, variant = 'bubble', badge = '', loud = false }) => {
    const message = document.createElement('span');
    message.className = `float-message ${variant}${loud ? ' loud' : ''}`;
    message.style.left = `${left}%`;
    message.style.top = `${top}%`;
    message.style.setProperty('--rotate', `${Math.random() * 8 - 4}deg`);
    message.style.setProperty('--scale', `${0.94 + Math.random() * 0.18}`);
    message.style.setProperty('--float-offset', `${2 + Math.random() * 6}px`);
    message.style.setProperty('--float-duration', `${4.2 + Math.random() * 2.1}s`);
    if (badge) {
      const badgeNode = document.createElement('span');
      badgeNode.className = 'float-badge';
      badgeNode.textContent = badge;
      message.appendChild(badgeNode);
    }
    const textNode = document.createElement('span');
    textNode.className = 'float-message-text';
    textNode.textContent = text;
    message.appendChild(textNode);
    floatingLayer.appendChild(message);
  };

  const addNotificationBurst = ({ value, left, top }) => {
    const badge = document.createElement('span');
    badge.className = 'notif-burst';
    badge.textContent = value;
    badge.style.left = `${left}%`;
    badge.style.top = `${top}%`;
    badge.style.setProperty('--drift', `${-6 + Math.random() * 12}px`);
    badge.style.animationDelay = `${Math.random() * 0.8}s`;
    floatingLayer.appendChild(badge);
  };

  const populateDecor = (config, { extra = 0 } = {}) => {
    clearDecor();
    const count = config.lureCount + extra;
    const positions = positionSet(count);
    const phrases = shuffle(config.lures);

    positions.forEach((point, index) => {
      const text = phrases[index % phrases.length];
      const variantRoll = Math.random();
      const variant = variantRoll > 0.68 ? 'whisper' : variantRoll > 0.2 ? 'bubble' : 'ghost';
      const loud = config.badge >= 58 && (index % 4 === 0 || variant === 'bubble');
      const badge = config.badge >= 19 && Math.random() > 0.52 ? pick(badgeValues.slice(Math.max(0, Math.floor(config.badge / 20) - 1))) : '';
      addFloatingMessage({ text, left: point.left, top: point.top, variant, badge, loud });
    });

    const badges = positionSet(config.badgeCount + Math.max(0, extra - 2));
    badges.forEach((point, index) => {
      addNotificationBurst({
        value: config.badge >= 99 ? '99+' : pick(badgeValues.slice(0, Math.max(3, Math.floor(config.badge / 5)))),
        left: clamp(point.left + (index % 2 ? 3 : -3), 6, 94),
        top: clamp(point.top + (index % 3 ? -4 : 4), 12, 90)
      });
    });

    spawnDots(8 + Math.min(10, config.badgeCount));
  };

  const queueCopyRotation = (texts, interval, stage, token) => {
    if (!texts.length) return;
    temptationCopy.textContent = texts[0];
    texts.slice(1).forEach((text, index) => {
      later(() => {
        if (state.status === 'playing' && state.stage === stage && state.stageToken === token && !state.silenceStarted) {
          temptationCopy.textContent = text;
        }
      }, (index + 1) * interval);
    });
  };

  const animateStageMovement = (strengths, stage, token) => {
    strengths.forEach(([delay, power]) => {
      later(() => {
        if (state.status === 'playing' && state.stage === stage && state.stageToken === token && !state.silenceStarted) {
          moveMainButton(power);
        }
      }, delay);
    });
  };

  const moveMainButton = (strength = 1) => {
    if (!state.mainButton || state.silenceStarted) return;
    const rect = arena.getBoundingClientRect();
    const currentX = parseFloat(state.mainButton.style.left) || rect.width / 2;
    const currentY = parseFloat(state.mainButton.style.top) || rect.height * 0.56;
    const dx = (Math.random() - 0.5) * 62 * strength;
    const dy = (Math.random() - 0.5) * 40 * strength;
    safePosition(state.mainButton, currentX + dx, currentY + dy);
  };

  const showInterferenceBurst = () => {
    if (state.silenceStarted) return;
    temptationCopy.textContent = clickBursts[Math.min(clickBursts.length - 1, state.clicks - 1)];
    const burstPositions = positionSet(4 + Math.min(4, state.clicks));
    burstPositions.forEach((point, index) => {
      addFloatingMessage({
        text: clickLures[(state.clicks + index) % clickLures.length],
        left: point.left,
        top: point.top,
        variant: index % 2 === 0 ? 'bubble' : 'loud-bubble',
        badge: state.notification >= 99 ? '99+' : '',
        loud: true
      });
    });
    positionSet(4).forEach((point) => addNotificationBurst({
      value: state.notification >= 99 ? '99+' : String(Math.max(12, state.notification)),
      left: point.left,
      top: point.top
    }));
  };

  const updateClockAudio = (remaining) => {
    if (!soundEnabled || state.status !== 'playing') return;

    if (remaining <= 3) {
      state.lastTickKey = 'silent';
      return;
    }

    const urgent = remaining <= 10;
    const bucket = urgent
      ? Math.floor(remaining * 2)
      : Math.floor(remaining);
    const key = `${urgent ? 'fast' : 'slow'}-${bucket}`;

    if (key === state.lastTickKey) return;

    state.lastTickKey = key;
    playTick(urgent);
  };

  const handleInterference = (event) => {
    if (state.status !== 'playing') return;

    state.clicks += 1;
    playInterferenceSound(state.clicks);

    if (state.firstClickAt === null) {
      state.firstClickAt = Math.min(GAME_DURATION, state.elapsed);
    }

    const source = event.currentTarget;
    source.textContent = state.clicks === 1 ? '이미 눌렀네요.' : buttonTexts[(state.clicks + 2) % buttonTexts.length];
    source.blur?.();

    const addedButtons = state.clicks === 1 ? 2 : state.clicks < 4 ? 3 : 2;
    spawnButtons(addedButtons);
    state.buttons.slice(1).forEach((button) => {
      if (Math.random() > 0.52) randomPosition(button);
    });

    setNotification(Math.min(99, Math.max(state.notification + 11, state.clicks * 14)));
    spawnDots(6 + Math.min(state.clicks, 5));
    showInterferenceBurst();

    if (!state.silenceStarted) {
      temptationCopy.textContent = state.clicks === 1
        ? '세상에 한 번 개입했습니다.'
        : `세상에 ${state.clicks}번 개입했습니다.`;
    }

    moveMainButton(1.3 + state.clicks * 0.18);

    arena.animate(
      [
        { transform: 'translateX(0)' },
        { transform: 'translateX(-4px)' },
        { transform: 'translateX(4px)' },
        { transform: 'translateX(-2px)' },
        { transform: 'translateX(0)' }
      ],
      { duration: 230, easing: 'ease-out' }
    );
  };

  const applyStage = (stage) => {
    if (stage === state.stage) return;
    state.stage = stage;
    state.stageToken += 1;
    const token = state.stageToken;

    const main = state.mainButton;
    if (!main) return;

    main.classList.remove('is-wobbling', 'is-urgent', 'is-silent');

    if (stage === 0) {
      temptationCopy.textContent = '';
      clearDecor();
      main.textContent = '누르지 마세요';
      return;
    }

    if (stage === 5) {
      state.silenceStarted = true;
      temptationCopy.textContent = '';
      clearDecor();
      state.buttons.forEach((button, index) => {
        button.classList.remove('is-wobbling', 'is-urgent');
        button.classList.add('is-silent');
        if (index === 0) button.textContent = '누르지 마세요';
      });
      return;
    }

    const config = stageConfigs[stage];
    if (!config) return;

    main.classList.add(config.wobble);
    main.textContent = config.buttonText;
    setNotification(config.badge);
    populateDecor(config);
    queueCopyRotation(config.copy, stage >= 4 ? 1200 : 1600, stage, token);

    if (stage === 3) {
      animateStageMovement([[700, 1.35], [1900, 1.55], [3400, 1.45], [4900, 1.25]], stage, token);
    }
    if (stage === 4) {
      animateStageMovement([[600, 1.8], [1700, 2], [3000, 2.1], [4300, 1.9], [5400, 1.7]], stage, token);
    }
  };

  const stageForElapsed = (elapsed) => {
    if (elapsed < 5) return 0;
    if (elapsed < 10) return 1;
    if (elapsed < 15) return 2;
    if (elapsed < 21) return 3;
    if (elapsed < 27) return 4;
    return 5;
  };

  const drawConstellation = () => {
    constellation.innerHTML = '';
    const rect = arena.getBoundingClientRect();
    const points = [
      [0.37, 0.58],
      [0.47, 0.49],
      [0.58, 0.57],
      [0.53, 0.69],
      [0.42, 0.71]
    ].map(([x, y]) => ({ x: rect.width * x, y: rect.height * y }));

    points.forEach((point, index) => {
      const node = document.createElement('span');
      node.className = 'constellation-node';
      node.style.left = `${point.x - 3}px`;
      node.style.top = `${point.y - 3}px`;
      node.style.animationDelay = `${index * 120}ms`;
      constellation.appendChild(node);
    });

    points.slice(0, -1).forEach((point, index) => {
      const next = points[index + 1];
      const dx = next.x - point.x;
      const dy = next.y - point.y;
      const length = Math.hypot(dx, dy);
      const angle = Math.atan2(dy, dx) * (180 / Math.PI);
      const line = document.createElement('span');
      line.className = 'constellation-line';
      line.style.left = `${point.x}px`;
      line.style.top = `${point.y}px`;
      line.style.width = `${length}px`;
      line.style.transform = `rotate(${angle}deg)`;
      line.style.animationDelay = `${350 + index * 140}ms`;
      constellation.appendChild(line);
    });
  };

  const outcome = () => {
    const clicks = state.clicks;
    const first = state.firstClickAt;

    if (clicks === 0) {
      return {
        title: '축하합니다.',
        message: '당신은 30초 동안\n세상에 참견하지 않았습니다.',
        ignored: '99+',
        index: 0
      };
    }

    if (clicks <= 2) {
      return {
        title: '거의 참았습니다.',
        message: `세상을 ${clicks}번만 건드렸습니다.`,
        ignored: Math.max(50, 99 - clicks * 14),
        index: Math.min(100, clicks * 14)
      };
    }

    if (clicks <= 5) {
      return {
        title: '버튼과 대화를 시작하셨군요.',
        message: first !== null && first >= 25
          ? `${first.toFixed(1)}초를 참다가\n마지막 정적을 믿지 못했습니다.`
          : `버튼을 ${clicks}번 확인했습니다.`,
        ignored: Math.max(22, 84 - clicks * 8),
        index: Math.min(100, 28 + clicks * 10)
      };
    }

    return {
      title: '세상에 개입하느라\n바빴습니다.',
      message: first !== null
        ? `${first.toFixed(1)}초 만에\n세상을 건드렸습니다.`
        : '30초가 버튼으로 꽉 찼습니다.',
      ignored: Math.max(0, 60 - clicks * 5),
      index: Math.min(100, 45 + clicks * 7)
    };
  };

  const finishGame = () => {
    state.status = 'result';
    clearScheduled();
    playFinishDing();
    drawConstellation();
    temptationCopy.textContent = '';

    later(() => {
      const result = outcome();
      resultTitle.textContent = result.title;
      resultMessage.textContent = result.message;
      clickCountResult.textContent = `${state.clicks}회`;
      firstClickResult.textContent = state.firstClickAt === null ? '없음' : `${state.firstClickAt.toFixed(1)}초`;
      ignoredResult.textContent = typeof result.ignored === 'number' ? `${result.ignored}개` : result.ignored;
      interferenceResult.textContent = `${result.index}%`;
      playScreen.hidden = true;
      resultScreen.hidden = false;
      saveStatus.textContent = '';
    }, 1150);
  };

  const tick = (timestamp) => {
    if (state.status !== 'playing') return;

    state.elapsed = (timestamp - state.startAt) / 1000;
    const remaining = Math.max(0, GAME_DURATION - state.elapsed);
    timer.textContent = remaining.toFixed(1);
    progressFill.style.width = `${Math.min(100, (state.elapsed / GAME_DURATION) * 100)}%`;

    updateClockAudio(remaining);
    applyStage(stageForElapsed(state.elapsed));

    if (state.elapsed >= GAME_DURATION) {
      timer.textContent = '0.0';
      progressFill.style.width = '100%';
      finishGame();
      return;
    }

    state.rafId = requestAnimationFrame(tick);
  };

  const startGame = () => {
    state.status = 'playing';
    readyCard.classList.add('is-gone');
    state.startAt = performance.now();
    state.rafId = requestAnimationFrame(tick);
  };

  const resetGame = () => {
    clearScheduled();
    state.status = 'ready';
    state.startAt = 0;
    state.elapsed = 0;
    state.clicks = 0;
    state.firstClickAt = null;
    state.notification = 0;
    state.mainButton = null;
    state.silenceStarted = false;
    state.stage = -1;
    state.stageToken = 0;
    state.lastTickKey = null;
    tickParity = 0;
    state.buttons = [];

    timer.textContent = '30.0';
    progressFill.style.width = '0%';
    temptationCopy.textContent = '';
    buttonLayer.innerHTML = '';
    floatingLayer.innerHTML = '';
    constellation.innerHTML = '';
    readyCard.classList.remove('is-gone');
    playScreen.hidden = false;
    resultScreen.hidden = true;
    saveStatus.textContent = '';

    state.mainButton = createButton({ main: true });
    later(startGame, READY_DELAY);
  };

  const wrapCanvasText = (ctx, text, x, y, maxWidth, lineHeight) => {
    const paragraphs = text.split('\n');
    let currentY = y;

    paragraphs.forEach((paragraph) => {
      const words = [...paragraph];
      let line = '';
      const lines = [];

      words.forEach((char) => {
        const test = line + char;
        if (ctx.measureText(test).width > maxWidth && line) {
          lines.push(line);
          line = char;
        } else {
          line = test;
        }
      });
      if (line) lines.push(line);

      lines.forEach((part) => {
        ctx.fillText(part, x, currentY);
        currentY += lineHeight;
      });
      currentY += 5;
    });

    return currentY;
  };

  const saveResult = async () => {
    const canvas = document.createElement('canvas');
    canvas.width = 1080;
    canvas.height = 1350;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const gradient = ctx.createLinearGradient(0, 0, 0, canvas.height);
    gradient.addColorStop(0, '#101d3b');
    gradient.addColorStop(0.55, '#07101f');
    gradient.addColorStop(1, '#030711');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    const starPoints = [[110,140],[230,210],[890,165],[820,350],[155,1010],[920,1110],[690,95],[355,1160]];
    ctx.fillStyle = 'rgba(255,244,191,0.78)';
    starPoints.forEach(([x,y], i) => {
      ctx.beginPath();
      ctx.arc(x, y, i % 3 === 0 ? 4 : 2.5, 0, Math.PI * 2);
      ctx.fill();
    });

    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(248,244,235,0.52)';
    ctx.font = '700 27px -apple-system, BlinkMacSystemFont, "Noto Sans KR", sans-serif';
    ctx.fillText('HACHANIA · STAY STILL', canvas.width / 2, 120);

    ctx.fillStyle = '#f8f4eb';
    ctx.font = '800 70px -apple-system, BlinkMacSystemFont, "Noto Sans KR", sans-serif';
    ctx.fillText(resultTitle.textContent || '오늘의 가만히 있기 기록', canvas.width / 2, 270);

    ctx.fillStyle = 'rgba(248,244,235,0.78)';
    ctx.font = '600 42px -apple-system, BlinkMacSystemFont, "Noto Sans KR", sans-serif';
    wrapCanvasText(ctx, resultMessage.textContent || '', canvas.width / 2, 370, 760, 60);

    const stats = [
      ['가만히 있기', '30.0초'],
      ['참견 횟수', clickCountResult.textContent],
      ['첫 참견 시점', firstClickResult.textContent],
      ['무시한 알림', ignoredResult.textContent],
      ['오늘의 참견지수', interferenceResult.textContent]
    ];

    const boxX = 150;
    const boxY = 590;
    const boxW = 780;
    const rowH = 105;
    ctx.strokeStyle = 'rgba(248,244,235,0.16)';
    ctx.lineWidth = 2;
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
      ctx.fillStyle = 'rgba(248,244,235,0.52)';
      ctx.font = '500 32px -apple-system, BlinkMacSystemFont, "Noto Sans KR", sans-serif';
      ctx.fillText(label, boxX + 36, y + 65);
      ctx.textAlign = 'right';
      ctx.fillStyle = '#f1cd72';
      ctx.font = '750 34px -apple-system, BlinkMacSystemFont, "Noto Sans KR", sans-serif';
      ctx.fillText(value, boxX + boxW - 36, y + 65);
    });

    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(248,244,235,0.46)';
    ctx.font = '500 28px -apple-system, BlinkMacSystemFont, "Noto Sans KR", sans-serif';
    ctx.fillText('나는 30초 동안 버튼과 나 사이를 관찰했다.', canvas.width / 2, 1235);

    canvas.toBlob((blob) => {
      if (!blob) {
        saveStatus.textContent = '이미지를 만들지 못했습니다.';
        return;
      }
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `hachania-stay-still-${new Date().toISOString().slice(0,10)}.png`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      saveStatus.textContent = '결과 이미지를 저장했습니다.';
    }, 'image/png');
  };

  const repositionAll = () => {
    state.buttons.forEach((button, index) => {
      const x = parseFloat(button.style.left) || arena.clientWidth / 2;
      const y = parseFloat(button.style.top) || arena.clientHeight * 0.56;
      safePosition(button, x, y);
      if (index === 0 && state.status === 'ready') {
        safePosition(button, arena.clientWidth / 2, arena.clientHeight * 0.58);
      }
    });
  };

  restartButton.addEventListener('click', resetGame);
  saveButton.addEventListener('click', saveResult);
  soundToggle?.addEventListener('click', toggleSound);
  updateSoundButton();
  window.addEventListener('resize', repositionAll, { passive: true });
  window.addEventListener('orientationchange', () => later(repositionAll, 120), { passive: true });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && state.status === 'playing') {
      state.status = 'paused';
      if (state.rafId) cancelAnimationFrame(state.rafId);
    } else if (!document.hidden && state.status === 'paused') {
      state.startAt = performance.now() - state.elapsed * 1000;
      state.status = 'playing';
      state.rafId = requestAnimationFrame(tick);
    }
  });

  resetGame();
})();
