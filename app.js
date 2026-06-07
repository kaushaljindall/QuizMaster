/* ── app.js ── QuizMaster Logic ── */

/* ─── STATE ─────────────────────────────────── */
let questions   = [];
let current     = 0;
let score       = 0;
let userAnswers = [];
let answered    = false;

/* ─── DOM REFS ──────────────────────────────── */
const screenUpload  = document.getElementById('screen-upload');
const screenQuiz    = document.getElementById('screen-quiz');
const screenResult  = document.getElementById('screen-result');

const dropZone      = document.getElementById('dropZone');
const fileInput     = document.getElementById('fileInput');
const uploadError   = document.getElementById('uploadError');

const questionCounter = document.getElementById('questionCounter');
const progressBar     = document.getElementById('progressBar');
const qNumber         = document.getElementById('qNumber');
const questionText    = document.getElementById('questionText');
const optionsList     = document.getElementById('optionsList');
const feedbackBar     = document.getElementById('feedbackBar');
const feedbackIcon    = document.getElementById('feedbackIcon');
const feedbackText    = document.getElementById('feedbackText');
const btnNext         = document.getElementById('btnNext');
const btnRestart      = document.getElementById('btnRestart');

const ringFill    = document.getElementById('ringFill');
const ringScore   = document.getElementById('ringScore');
const ringTotal   = document.getElementById('ringTotal');
const resultTitle = document.getElementById('resultTitle');
const resultMsg   = document.getElementById('resultMsg');
const statCorrect = document.getElementById('statCorrect');
const statWrong   = document.getElementById('statWrong');
const statPct     = document.getElementById('statPct');
const reviewList  = document.getElementById('reviewList');
const btnRetake   = document.getElementById('btnRetake');
const btnNewFile  = document.getElementById('btnNewFile');

/* ─── FILE PARSING ──────────────────────────── */
/**
 * Parses questions.txt into array of question objects.
 * Supported formats:
 *
 * Format 1 (Q: prefix):
 *   Q: Question text
 *   A) Option A
 *   B) Option B
 *   C) Option C
 *   D) Option D
 *   Answer: B
 *
 * Format 2 (numbered):
 *   1. Question text
 *   A) Option A
 *   B) Option B
 *   C) Option C
 *   D) Option D
 *   Answer: B
 *
 * Format 3 (plain question):
 *   Question text?
 *   A) Option A
 *   B) Option B
 *   C) Option C
 *   D) Option D
 *   Answer: B
 */
function parseQuestions(text) {
  const parsed   = [];
  const rawBlocks = text.split(/\n\s*\n/).map(b => b.trim()).filter(Boolean);

  for (const block of rawBlocks) {
    const lines = block.split('\n').map(l => l.trim()).filter(Boolean);
    if (lines.length < 6) continue;

    let questionLine = '';
    let optionLines  = [];
    let answerLine   = '';

    for (const line of lines) {
      if (/^Q\s*:/i.test(line)) {
        questionLine = line.replace(/^Q\s*:\s*/i, '').trim();
      } else if (/^\d+[\.\)]\s/.test(line)) {
        questionLine = line.replace(/^\d+[\.\)]\s*/, '').trim();
      } else if (/^[A-Da-d][\.\)]\s/.test(line)) {
        optionLines.push(line);
      } else if (/^ans(wer)?\s*:/i.test(line)) {
        answerLine = line.replace(/^ans(wer)?\s*:\s*/i, '').trim().toUpperCase();
      } else if (!questionLine) {
        questionLine = line;
      }
    }

    if (!questionLine || optionLines.length < 2 || !answerLine) continue;

    const options = optionLines.map(o => ({
      letter: o.slice(0, 1).toUpperCase(),
      text:   o.slice(2).trim()
    }));

    const correctLetter = answerLine.slice(0, 1);

    parsed.push({ question: questionLine, options, answer: correctLetter });
  }

  return parsed;
}

/* ─── FILE INPUT HANDLING ───────────────────── */
function handleFile(file) {
  if (!file || !file.name.endsWith('.txt')) {
    showError('Please upload a valid .txt file.');
    return;
  }
  const reader = new FileReader();
  reader.onload = e => {
    const text = e.target.result;
    const parsed = parseQuestions(text);
    if (parsed.length === 0) {
      showError('No valid questions found. Check the format in the hint below.');
      return;
    }
    startQuiz(parsed);
  };
  reader.readAsText(file);
}

function showError(msg) {
  uploadError.textContent = msg;
  uploadError.classList.remove('hidden');
  setTimeout(() => uploadError.classList.add('hidden'), 4000);
}

fileInput.addEventListener('change', () => {
  if (fileInput.files.length) handleFile(fileInput.files[0]);
});

dropZone.addEventListener('click', e => {
  if (!e.target.closest('label')) fileInput.click();
});
dropZone.addEventListener('dragover', e => {
  e.preventDefault();
  dropZone.classList.add('dragging');
});
dropZone.addEventListener('dragleave', () => dropZone.classList.remove('dragging'));
dropZone.addEventListener('drop', e => {
  e.preventDefault();
  dropZone.classList.remove('dragging');
  const file = e.dataTransfer.files[0];
  handleFile(file);
});

/* ─── QUIZ FLOW ─────────────────────────────── */
function startQuiz(parsedQuestions) {
  questions   = parsedQuestions;
  current     = 0;
  score       = 0;
  userAnswers = [];
  answered    = false;

  showScreen(screenQuiz);
  renderQuestion();
}

function renderQuestion() {
  answered = false;
  const q  = questions[current];

  // Header counter + progress
  questionCounter.textContent = `${current + 1} / ${questions.length}`;
  progressBar.style.width     = `${((current) / questions.length) * 100}%`;

  // Question
  qNumber.textContent    = `Question ${current + 1}`;
  questionText.textContent = q.question;

  // Options
  optionsList.innerHTML = '';
  for (const opt of q.options) {
    const li = document.createElement('li');
    li.className = 'option-item';
    li.dataset.letter = opt.letter;
    li.innerHTML = `
      <span class="option-letter">${opt.letter}</span>
      <span class="option-text">${opt.text}</span>
    `;
    li.addEventListener('click', () => selectOption(li, opt.letter));
    optionsList.appendChild(li);
  }

  // Reset feedback & button
  feedbackBar.className = 'feedback-bar hidden';
  feedbackIcon.textContent = '';
  feedbackText.textContent = '';
  btnNext.disabled = true;

  // Animate card
  const card = document.getElementById('questionCard');
  card.style.animation = 'none';
  requestAnimationFrame(() => { card.style.animation = ''; });
}

function selectOption(selectedLi, chosenLetter) {
  if (answered) return;
  answered = true;

  const q       = questions[current];
  const correct = q.answer;
  const isRight = chosenLetter === correct;

  // Record
  userAnswers.push({ chosen: chosenLetter, correct });

  // Score
  if (isRight) score++;

  // Mark all options
  const allOpts = optionsList.querySelectorAll('.option-item');
  allOpts.forEach(opt => {
    const letter = opt.dataset.letter;
    opt.classList.add('disabled');
    if (letter === correct) {
      opt.classList.add('correct');
    } else if (letter === chosenLetter && !isRight) {
      opt.classList.add('wrong');
    } else {
      opt.classList.add('dimmed');
    }
  });

  // Feedback
  feedbackBar.className = `feedback-bar ${isRight ? 'is-correct' : 'is-wrong'}`;
  feedbackIcon.textContent = isRight ? '✓' : '✗';
  feedbackText.textContent = isRight
    ? 'Correct! Well done.'
    : `Incorrect. The correct answer is (${correct}).`;

  btnNext.disabled = false;

  // If last question, change button label
  if (current === questions.length - 1) {
    btnNext.textContent = 'See Results ✦';
  } else {
    btnNext.textContent = 'Next →';
  }
}

btnNext.addEventListener('click', () => {
  if (current < questions.length - 1) {
    current++;
    renderQuestion();
  } else {
    showResults();
  }
});

btnRestart.addEventListener('click', () => retake());

/* ─── RESULTS ───────────────────────────────── */
function showResults() {
  showScreen(screenResult);

  const total   = questions.length;
  const pct     = Math.round((score / total) * 100);
  const wrong   = total - score;
  const circumference = 326.7;

  // Animate ring
  ringScore.textContent = score;
  ringTotal.textContent = `/ ${total}`;
  setTimeout(() => {
    const offset = circumference - (pct / 100) * circumference;
    ringFill.style.strokeDashoffset = offset;
  }, 200);

  // Change ring color based on score
  if (pct >= 80) {
    ringFill.style.stroke = '#22c55e';
    ringFill.style.filter = 'drop-shadow(0 0 8px rgba(34,197,94,0.5))';
  } else if (pct >= 50) {
    ringFill.style.stroke = '#ffffff';
  } else {
    ringFill.style.stroke = '#ef4444';
    ringFill.style.filter = 'drop-shadow(0 0 8px rgba(239,68,68,0.5))';
  }

  // Stats
  statCorrect.textContent = score;
  statWrong.textContent   = wrong;
  statPct.textContent     = `${pct}%`;

  // Title & message
  if (pct === 100) {
    resultTitle.textContent = '🏆 Perfect Score!';
    resultMsg.textContent   = "Outstanding! You got every question right. Absolutely flawless!";
  } else if (pct >= 80) {
    resultTitle.textContent = '🎉 Great Job!';
    resultMsg.textContent   = `You scored ${pct}%. Excellent work — you clearly know your stuff!`;
  } else if (pct >= 50) {
    resultTitle.textContent = '📚 Good Effort';
    resultMsg.textContent   = `You scored ${pct}%. Solid attempt! Review the missed questions and try again.`;
  } else {
    resultTitle.textContent = '💡 Keep Practicing';
    resultMsg.textContent   = `You scored ${pct}%. Don't worry — revisit the material and give it another go!`;
  }

  // Progress bar to 100%
  progressBar.style.width = '100%';

  // Review
  renderReview();
}

function renderReview() {
  reviewList.innerHTML = '';
  questions.forEach((q, i) => {
    const ua      = userAnswers[i];
    const isRight = ua.chosen === ua.correct;

    const chosenOpt  = q.options.find(o => o.letter === ua.chosen);
    const correctOpt = q.options.find(o => o.letter === ua.correct);

    const div = document.createElement('div');
    div.className = `review-item ${isRight ? 'r-correct' : 'r-wrong'}`;
    div.innerHTML = `
      <div class="review-q">${i + 1}. ${q.question}</div>
      <div class="review-answers">
        <span class="review-pill your-ans ${isRight ? 'is-correct' : 'is-wrong'}">
          ${isRight ? '✓' : '✗'} Your: (${ua.chosen}) ${chosenOpt ? chosenOpt.text : '—'}
        </span>
        ${!isRight ? `
          <span class="review-pill right-ans">
            ✓ Correct: (${ua.correct}) ${correctOpt ? correctOpt.text : '—'}
          </span>
        ` : ''}
      </div>
    `;
    reviewList.appendChild(div);
  });
}

/* ─── SCREEN SWITCHING ──────────────────────── */
function showScreen(target) {
  [screenUpload, screenQuiz, screenResult].forEach(s => {
    s.classList.remove('active');
    s.style.display = 'none';
  });
  target.classList.add('active');
  target.style.display = 'flex';
}

function retake() {
  // Replay same questions
  startQuiz([...questions]);
}

btnRetake.addEventListener('click', retake);
btnNewFile.addEventListener('click', () => {
  questions = [];
  fileInput.value = '';
  showScreen(screenUpload);
  // Reset progress bar
  progressBar.style.width = '0%';
  // Reset ring
  ringFill.style.strokeDashoffset = 326.7;
  ringFill.style.stroke = '#ffffff';
  ringFill.style.filter = '';
});

/* ─── INIT ──────────────────────────────────── */
showScreen(screenUpload);
