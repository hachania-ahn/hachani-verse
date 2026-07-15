(() => {
  const TEST_MODE = false;
  const INTRO_LINE_DURATION = 2200;
  const ENDING_LINE_DURATION = 2200;
  // false: 실제 운영 로직 (두 번째 방문부터, 하루 1회)

  const startButton = document.querySelector('.start-button');
  const whisper = document.querySelector('.button-whisper');

  if (startButton && whisper) {
    let whisperTimer;
    const showWhisperBriefly = () => {
      window.clearTimeout(whisperTimer);
      whisper.style.opacity = '1';
      whisper.style.transform = 'translateY(0) rotate(4deg)';
      whisperTimer = window.setTimeout(() => {
        whisper.style.opacity = '';
        whisper.style.transform = '';
      }, 950);
    };
    startButton.addEventListener('touchstart', showWhisperBriefly, { passive: true });
  }

  const event = document.getElementById('patrolEvent');
  const line = document.getElementById('patrolLine');
  const answerActions = document.getElementById('patrolAnswerActions');
  const momButton = document.getElementById('patrolMomButton');
  const badgeText = document.getElementById('patrolBadgeText');
  const answerButtons = document.querySelectorAll('.patrol-answer-actions .patrol-action');

  if (!event || !line || !answerActions || !momButton || !badgeText || answerButtons.length === 0) return;

  const VISIT_KEY = 'hachania_home_visit_count_v5';
  const LAST_SHOWN_KEY = 'hachania_patrol_last_shown_v5';
  const SESSION_KEY = 'hachania_patrol_session_v5';

  const today = new Date().toLocaleDateString('en-CA');
  let currentText = '';
  let previousText = '';
  let isVisible = false;
  let phase = 'idle';
  let sequenceTimer = null;
  let exitTimer = null;

  const setLine = (text) => {
    currentText = text;
    line.textContent = text;
  };

  const clearTimers = () => {
    window.clearTimeout(sequenceTimer);
    window.clearTimeout(exitTimer);
  };

  const hideAnswers = () => {
    answerActions.hidden = true;
  };

  const leave = () => {
    clearTimers();
    hideAnswers();
    badgeText.textContent = '엄마 순찰 중';
    event.classList.remove('is-visible');
    event.classList.add('is-leaving');
    event.setAttribute('aria-hidden', 'true');
    isVisible = false;
    phase = 'idle';

    window.setTimeout(() => {
      event.hidden = true;
      event.classList.remove('is-leaving');
    }, 380);
  };

  const runCommonEnding = () => {
    hideAnswers();
    sequenceTimer = window.setTimeout(() => {
      setLine('온 김에 게임 하나만 하고 가.');
      sequenceTimer = window.setTimeout(() => {
        setLine('두 개는 절대 안 돼.');
        exitTimer = window.setTimeout(leave, ENDING_LINE_DURATION);
      }, ENDING_LINE_DURATION);
    }, ENDING_LINE_DURATION);
  };

  const handleAnswer = (answer) => {
    if (!isVisible || phase !== 'question') return;
    phase = 'ending';
    hideAnswers();

    if (answer === 'adult') {
      setLine('어른도 오래 있진 마!');
    } else {
      setLine('30초만 놀다 가라!');
    }

    runCommonEnding();
  };

  answerButtons.forEach((button) => {
    button.addEventListener('click', () => handleAnswer(button.dataset.answer));
  });

  momButton.addEventListener('click', () => {
    if (!isVisible) return;

    previousText = currentText;
    clearTimers();
    hideAnswers();
    setLine('어딜 눌러!');
    momButton.classList.remove('is-scolding');
    void momButton.offsetWidth;
    momButton.classList.add('is-scolding');

    window.setTimeout(() => {
      momButton.classList.remove('is-scolding');
      if (!isVisible) return;
      setLine(previousText);

      if (phase === 'question') {
        answerActions.hidden = false;
      } else if (phase === 'intro') {
        // intro를 다시 처음부터 이어서 자연스럽게 복구
        startIntroSequence();
      } else if (phase === 'ending') {
        runCommonEnding();
      }
    }, 820);
  });

  const startIntroSequence = () => {
    phase = 'intro';
    hideAnswers();
    setLine('야! 너 또 왔냐?');

    sequenceTimer = window.setTimeout(() => {
      setLine('애들은 가라.');
      sequenceTimer = window.setTimeout(() => {
        setLine('너 중학생이지?');
        phase = 'question';
        answerActions.hidden = false;
      }, INTRO_LINE_DURATION);
    }, INTRO_LINE_DURATION);
  };

  const openPatrol = () => {
    clearTimers();
    isVisible = true;
    badgeText.textContent = '엄마 출동 중';
    hideAnswers();

    if (!TEST_MODE) {
      localStorage.setItem(LAST_SHOWN_KEY, today);
      sessionStorage.setItem(SESSION_KEY, '1');
    }

    event.hidden = false;
    event.classList.remove('is-leaving');
    requestAnimationFrame(() => {
      event.classList.add('is-visible');
      event.setAttribute('aria-hidden', 'false');
    });

    startIntroSequence();
  };

  const count = Number(localStorage.getItem(VISIT_KEY) || '0') + 1;
  localStorage.setItem(VISIT_KEY, String(count));

  if (TEST_MODE) {
    window.setTimeout(openPatrol, 3000);
    return;
  }

  const shownToday = localStorage.getItem(LAST_SHOWN_KEY) === today;
  const shownThisSession = sessionStorage.getItem(SESSION_KEY) === '1';
  const eligible = count >= 2 && !shownToday && !shownThisSession;

  if (!eligible) return;

  window.setTimeout(() => {
    if (!document.hidden) openPatrol();
  }, 10000);
})();
