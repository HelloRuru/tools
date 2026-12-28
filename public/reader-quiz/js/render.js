/**
 * render.js - UI 渲染
 * 匹配 main.js 的 import 介面
 */

import { icons } from './icons.js';
import { getReasonText, getLibrarySupport } from './recommendation.js?v=20261228a';

function icon(name) {
  return icons[name] || '';
}

// ========== renderQuiz ==========
export function renderQuiz(app, quizData, currentQuestion, answers, callbacks) {
  const { onSelect, onNext, onPrev } = callbacks;
  const question = quizData.questions[currentQuestion];
  const total = quizData.questions.length;
  const progress = ((currentQuestion + 1) / total) * 100;
  const isMultiple = question.multiple === true;
  const currentAnswer = answers[question.id];
  const hasAnswer = isMultiple
    ? (Array.isArray(currentAnswer) && currentAnswer.length > 0)
    : (currentAnswer !== undefined && currentAnswer !== null);

  app.innerHTML = `
    <header class="header">
      <div class="header__logo">${icon('book')}</div>
      <h1 class="header__title">${quizData.meta?.title || '電子書閱讀器選購測驗'}</h1>
      <p class="header__subtitle">${quizData.meta?.subtitle || '找到最適合你的閱讀器'}</p>
      <a href="brands.html" class="header__link">${icon('book-open')} 查看收錄品牌</a>
    </header>

    <div class="progress">
      <div class="progress__bar">
        <div class="progress__fill" style="width: ${progress}%"></div>
      </div>
      <p class="progress__text">第 ${currentQuestion + 1} / ${total} 題</p>
    </div>

    <div class="quiz fade-in">
      <div class="question">
        <h2 class="question__title">${question.question}</h2>
        ${question.description ? `<p class="question__desc">${question.description}</p>` : ''}
        ${isMultiple ? '<p class="question__hint">可複選</p>' : ''}
      </div>

      <div class="options">
        ${question.options.map(opt => {
          const selected = isMultiple
            ? (Array.isArray(currentAnswer) && currentAnswer.includes(opt.id))
            : (currentAnswer === opt.id);
          return `
            <button class="option${selected ? ' selected' : ''}" data-qid="${question.id}" data-oid="${opt.id}" data-multiple="${isMultiple}">
              <div class="option__icon">${icon(opt.icon)}</div>
              <div class="option__content">
                <div class="option__text">${opt.text}</div>
                ${opt.description ? `<div class="option__desc">${opt.description}</div>` : ''}
              </div>
            </button>
          `;
        }).join('')}
      </div>

      <div class="nav">
        <button class="btn btn--secondary" ${currentQuestion === 0 ? 'disabled' : ''} data-action="prev">上一題</button>
        <button class="btn btn--primary" ${!hasAnswer ? 'disabled' : ''} data-action="next">
          ${currentQuestion === total - 1 ? '查看推薦' : '下一題'}
        </button>
      </div>
    </div>
  `;

  // 綁定事件
  app.querySelectorAll('.option').forEach(btn => {
    btn.addEventListener('click', () => {
      const qid = btn.dataset.qid;
      const oid = btn.dataset.oid;
      const multi = btn.dataset.multiple === 'true';
      onSelect(qid, oid, multi);

      if (!multi) {
        const nextBtn = app.querySelector('[data-action="next"]');
        if (nextBtn) nextBtn.disabled = false;
      }
    });
  });

  const prevBtn = app.querySelector('[data-action="prev"]');
  const nextBtn = app.querySelector('[data-action="next"]');
  if (prevBtn) prevBtn.addEventListener('click', onPrev);
  if (nextBtn) nextBtn.addEventListener('click', () => {
    const ca = answers[question.id];
    const ha = isMultiple
      ? (Array.isArray(ca) && ca.length > 0)
      : (ca !== undefined && ca !== null);
    if (ha) onNext();
  });
}

// ========== updateOptionUI ==========
export function updateOptionUI(app, questionId, answers, isMultiple) {
  const currentAnswer = answers[questionId];

  app.querySelectorAll('.option').forEach(btn => {
    if (btn.dataset.qid !== questionId) return;
    const oid = btn.dataset.oid;
    const selected = isMultiple
      ? (Array.isArray(currentAnswer) && currentAnswer.includes(oid))
      : (currentAnswer === oid);

    if (selected) {
      btn.classList.add('selected');
    } else {
      btn.classList.remove('selected');
    }
  });

  const hasAnswer = isMultiple
    ? (Array.isArray(currentAnswer) && currentAnswer.length > 0)
    : (currentAnswer !== undefined && currentAnswer !== null);
  const nextBtn = app.querySelector('[data-action="next"]');
  if (nextBtn) nextBtn.disabled = !hasAnswer;
}

// ========== 共用：裝置規格標籤 ==========
function deviceTags(d) {
  const tags = [];
  if (d.displayType) tags.push(d.displayType);
  if (d.screenSize) tags.push(`${d.screenSize} 吋`);
  if (d.storage) tags.push(d.storage);
  if (d.waterproof) tags.push('防水');
  if (d.stylus) tags.push('手寫筆');
  if (d.hasPhysicalButtons) tags.push('實體按鍵');
  // 系統類型標籤
  if (d.openSystem === true || d.openSystem === 'open') {
    tags.push('開放系統');
  } else if (d.openSystem === 'semi-open') {
    tags.push('半開放系統');
  }
  const librarySupport = getLibrarySupport(d);
  if (librarySupport === 'native') tags.push('HyRead 借閱');
  else if (librarySupport === 'app') tags.push('借閱 APP 須確認');
  else if (librarySupport === 'conditional') tags.push('借閱 APK 須確認');
  if (d.customFont) tags.push('自訂字體');
  return tags;
}

// ========== 排名標籤 ==========
function rankLabel(index) {
  const labels = [
    { icon: 'award-gold', text: '最佳推薦' },
    { icon: 'award-silver', text: '第二推薦' },
    { icon: 'award-bronze', text: '第三推薦' }
  ];
  const label = labels[index];
  return label ? `${icon(label.icon)} ${label.text}` : '';
}

// ========== renderResult ==========
export function renderResult(app, quizData, recommendation, answers, tip, conflict, callbacks) {
  const { onRestart } = callbacks;
  const topThree = [recommendation.primary, ...recommendation.alternatives].filter(Boolean);
  const needsLibrary = (answers.platform || []).includes('library');

  app.innerHTML = `
    <header class="header">
      <div class="header__logo">${icon('trophy')}</div>
      <h1 class="header__title">推薦結果</h1>
      <p class="header__subtitle">${topThree.length === 0 ? '目前沒有符合必要條件的機型' : topThree.length < 3 ? `根據你的回答，找到 ${topThree.length} 款候選機型` : '根據你的回答，以下是最適合的前三名'}</p>
    </header>

    <div class="result fade-in">
      ${recommendation.libraryNotice ? `
        <div class="conflict-warning" role="status">
          <div class="conflict-warning__icon">${icon('info')}</div>
          <div class="conflict-warning__content">
            <h3 class="conflict-warning__title">${recommendation.libraryNotice.title}</h3>
            <p class="conflict-warning__text">${recommendation.libraryNotice.message}</p>
          </div>
        </div>
      ` : ''}
      ${topThree.map((device, index) => {
        const tags = deviceTags(device);
        const reasons = getReasonText(device, answers);
        const isFirst = index === 0;

        return `
          <div class="ranking-card${isFirst ? ' ranking-card--first' : ''}" data-rank="${index + 1}">
            <div class="ranking-card__header">
              <span class="ranking-card__badge${isFirst ? ' ranking-card__badge--first' : ''}">${rankLabel(index)}</span>
            </div>

            <div class="ranking-card__body">
              <div class="ranking-card__info">
                <p class="ranking-card__brand">${device.brand}</p>
                <h2 class="ranking-card__name">${device.name}</h2>
                <p class="ranking-card__price">NT$ ${device.price.toLocaleString()}</p>
              </div>

              <div class="ranking-card__tags">
                ${tags.map((t, i) => `<span class="tag${i % 2 === 1 ? ' tag--secondary' : ''}">${t}</span>`).join('')}
              </div>

              ${isFirst ? `
                <div class="specs">
                  <div class="spec">
                    <div class="spec__icon">${icon('monitor')}</div>
                    <div>
                      <div class="spec__label">螢幕</div>
                      <div class="spec__value">${device.screenSize} 吋 ${device.displayType}</div>
                    </div>
                  </div>
                  <div class="spec">
                    <div class="spec__icon">${icon('layers')}</div>
                    <div>
                      <div class="spec__label">容量</div>
                      <div class="spec__value">${device.storage}</div>
                    </div>
                  </div>
                  <div class="spec">
                    <div class="spec__icon">${icon('droplet')}</div>
                    <div>
                      <div class="spec__label">防水</div>
                      <div class="spec__value">${device.waterproof ? '支援' : '無'}</div>
                    </div>
                  </div>
                  <div class="spec">
                    <div class="spec__icon">${icon('type')}</div>
                    <div>
                      <div class="spec__label">直排支援</div>
                      <div class="spec__value">${device.verticalText === 'excellent' ? '優秀' : device.verticalText === 'good' ? '良好' : '較差'}</div>
                    </div>
                  </div>
                </div>
              ` : ''}

              ${reasons.length > 0 ? `
                <div class="reasons">
                  <h3 class="reasons__title">${icon('star')} 為什麼適合你</h3>
                  <ul class="reasons__list">
                    ${reasons.map(r => `<li class="reasons__item">${icon('check')} ${r}</li>`).join('')}
                  </ul>
                </div>
              ` : ''}

              ${device.url ? `
                <a href="${device.url}" target="_blank" rel="noopener noreferrer" class="btn btn--primary btn--full${isFirst ? ' btn--buy' : ''}">
                  前往官網了解更多 ${icon('external-link')}
                </a>
              ` : ''}
            </div>
          </div>
        `;
      }).join('')}

      ${conflict ? `
        <div class="conflict-warning">
          <div class="conflict-warning__icon">${icon('alert-triangle')}</div>
          <div class="conflict-warning__content">
            <h3 class="conflict-warning__title">${icon('flag')} 台灣品牌偏好提醒</h3>
            <p class="conflict-warning__text">${conflict.message}</p>
          </div>
        </div>
      ` : ''}

      ${!needsLibrary && (answers.experience === 'none' || answers.experience === 'app-only') ? `
        <div class="newbie-tip">
          <p class="newbie-tip__text">${icon('lightbulb')} 假如是閱讀器新手，建議先從封閉平台、操作單純的機型入手，上手會比較快喔！</p>
        </div>
      ` : ''}

      <div class="brands-link">
        <a href="brands.html" class="btn btn--secondary">${icon('book-open')} 查看所有收錄品牌</a>
      </div>

      <div class="disclaimer">
        <p class="disclaimer__text">${icon('info')} 本測驗價格與規格資料以 2026 年 2 月 5 日為基準，實際售價可能因通路、促銷活動或產品改版而異，購買前請以各品牌官網或銷售平台公告為準。</p>
        ${topThree.some(d => d.preorder) ? `<p class="disclaimer__text">${icon('clock')} 推薦結果中包含預購中的機型，預購商品的到貨時間可能有變動，確切的取貨日期請以官方公告為準喔！</p>` : ''}
        <p class="disclaimer__text">${icon('heart')} 本測驗僅作為初步探索的參考，幫助你縮小選擇範圍。每個人的閱讀習慣和喜好不同，最實在的方式還是親自去試用看看喔！</p>
      </div>

      ${tip ? `
        <div class="tips">
          <h3 class="tips__title">${icon('lightbulb')} ${tip.title}</h3>
          <p class="tips__content">${tip.content}</p>
        </div>
      ` : ''}

      <div class="actions">
        <button class="btn btn--secondary btn--full" data-action="restart">
          ${icon('refresh')} 重新測驗
        </button>
      </div>
    </div>
  `;

  const restartBtn = app.querySelector('[data-action="restart"]');
  if (restartBtn) restartBtn.addEventListener('click', onRestart);
}

// ========== renderError ==========
export function renderError(app) {
  app.innerHTML = `
    <div class="error">
      ${icon('alert-circle')}
      <h2>載入失敗</h2>
      <p>很抱歉，測驗資料載入時發生錯誤。</p>
      <button onclick="location.reload()">重新整理</button>
    </div>
  `;
}
