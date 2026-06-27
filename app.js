  let currentMode = 'tsumitate';
  let chartInstance = null;
  let simMode = 'accumulate';
  let drawdownMode = 'fixed';
  // tax-compare と savings-banner の原型HTMLを保存（モード切替で復元）
  const originalTaxCompareHTML = (function(){
    const el = document.querySelector('.tax-compare');
    return el ? el.innerHTML : '';
  })();
  const originalSavingsBannerHTML = (function(){
    const el = document.querySelector('.savings-banner');
    return el ? el.innerHTML : '';
  })();

  let flDrawMode = 'fixed';

  function setSimMode(mode) {
    simMode = mode;
    ['accumulate','goal','drawdown','fulllife','ideco'].forEach(m => {
      document.getElementById('mt-' + m).classList.toggle('active', mode === m);
      document.getElementById('mode-' + m).classList.toggle('hidden', mode !== m);
    });
    document.getElementById('results-area').classList.add('hidden');
  }

  function setFlDrawMode(mode) {
    flDrawMode = mode;
    document.getElementById('fl-tab-fixed').classList.toggle('active', mode === 'fixed');
    document.getElementById('fl-tab-rate').classList.toggle('active', mode === 'rate');
    document.getElementById('fl-group-fixed').classList.toggle('hidden', mode !== 'fixed');
    document.getElementById('fl-group-rate').classList.toggle('hidden', mode !== 'rate');
  }

  function setDrawdownMode(mode) {
    drawdownMode = mode;
    document.getElementById('dd-tab-fixed').classList.toggle('active', mode === 'fixed');
    document.getElementById('dd-tab-rate').classList.toggle('active', mode === 'rate');
    document.getElementById('dd-group-fixed').classList.toggle('hidden', mode !== 'fixed');
    document.getElementById('dd-group-rate').classList.toggle('hidden', mode !== 'rate');
  }

  function setMode(mode) {
    currentMode = mode;
    document.getElementById('tab-tsumitate').classList.toggle('active', mode === 'tsumitate');
    document.getElementById('tab-seichou').classList.toggle('active', mode === 'seichou');
    document.getElementById('tab-both').classList.toggle('active', mode === 'both');

    document.getElementById('group-tsumitate').classList.toggle('hidden', mode === 'seichou');
    document.getElementById('group-seichou').classList.toggle('hidden', mode === 'tsumitate');
    updateLimits();
  }

  function getMonthly() {
    const t = parseFloat(document.getElementById('monthly-tsumitate').value) || 0;
    const s = parseFloat(document.getElementById('monthly-seichou').value) || 0;
    if (currentMode === 'tsumitate') return { tsumitate: t, seichou: 0, total: t };
    if (currentMode === 'seichou') return { tsumitate: 0, seichou: s, total: s };
    return { tsumitate: t, seichou: s, total: t + s };
  }

  function updateLimits() {
    const m = getMonthly();
    const annualT = m.tsumitate * 12;
    const annualS = m.seichou * 12;
    const years = parseFloat(document.getElementById('years').value) || 0;
    const existingPrincipal = (parseFloat(document.getElementById('current-principal').value) || 0) * 10000;
    const lifetimeUsed = Math.min(existingPrincipal + (m.tsumitate + m.seichou) * 12 * years, 18000000);

    const fmtMan = v => (v / 10000).toFixed(0) + '万円';

    document.getElementById('lim-tsumitate').textContent = fmtMan(annualT);
    document.getElementById('bar-tsumitate').style.width = Math.min(annualT / 1200000 * 100, 100) + '%';

    document.getElementById('lim-seichou').textContent = fmtMan(annualS);
    document.getElementById('bar-seichou').style.width = Math.min(annualS / 2400000 * 100, 100) + '%';

    document.getElementById('lim-lifetime').textContent = fmtMan(lifetimeUsed);
    document.getElementById('bar-lifetime').style.width = Math.min(lifetimeUsed / 18000000 * 100, 100) + '%';

    // 警告色
    const tExceeds = annualT > 1200000;
    const sExceeds = annualS > 2400000;
    document.getElementById('lim-tsumitate').style.color = tExceeds ? '#e53e3e' : '';
    document.getElementById('lim-seichou').style.color = sExceeds ? '#e53e3e' : '';
  }

  // 入力変更でリアルタイム更新
  ['monthly-tsumitate','monthly-seichou','years','current-principal','current-balance'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.addEventListener('input', updateLimits);
  });

  // 評価額入力時に元本を自動同期（元本が未入力 or 評価額より小さい場合）
  function setupBalancePrincipalSync(balanceId, principalId, onUpdate) {
    const balEl = document.getElementById(balanceId);
    const prinEl = document.getElementById(principalId);
    if (!balEl || !prinEl) return;
    balEl.addEventListener('input', () => {
      const bal = parseFloat(balEl.value) || 0;
      const prin = parseFloat(prinEl.value) || 0;
      if (prin === 0 || prin > bal) {
        prinEl.value = bal;
        updateConversion(principalId);
        if (onUpdate) onUpdate();
      }
    });
  }
  setupBalancePrincipalSync('current-balance', 'current-principal', updateLimits);
  setupBalancePrincipalSync('goal-current', 'goal-current-principal');
  setupBalancePrincipalSync('fl-current', 'fl-current-principal');

  // 万円入力欄のリアルタイム円併記
  function updateConversion(inputId) {
    const input = document.getElementById(inputId);
    const conv = document.getElementById('conv-' + inputId);
    if (!input || !conv) return;
    const manValue = parseFloat(input.value) || 0;
    if (manValue === 0) {
      conv.innerHTML = '&nbsp;';
      conv.classList.add('empty');
    } else {
      const yenValue = manValue * 10000;
      let yokuPart = '';
      if (yenValue >= 100000000) {
        const oku = Math.floor(yenValue / 100000000);
        const remain = (yenValue % 100000000) / 10000;
        yokuPart = ` (${oku}億${remain > 0 ? Math.round(remain).toLocaleString() + '万' : ''}円)`;
      }
      conv.textContent = '= ' + yenValue.toLocaleString() + '円' + yokuPart;
      conv.classList.remove('empty');
    }
  }

  ['current-balance', 'current-principal', 'goal-target', 'goal-current', 'goal-current-principal', 'dd-balance', 'fl-current', 'fl-current-principal'].forEach(id => {
    const el = document.getElementById(id);
    if (el) {
      el.addEventListener('input', () => updateConversion(id));
      updateConversion(id);
    }
  });

  function fmt(v) {
    if (v >= 100000000) return (v / 100000000).toFixed(2) + '億円';
    if (v >= 10000) return Math.round(v / 10000) + '万円';
    return Math.round(v).toLocaleString() + '円';
  }
  function fmtFull(v) {
    return Math.round(v).toLocaleString() + '円';
  }
  // 万円表記（テーブル・比較ボックス用）
  // 1億円以上は「億円」、100万円以上は整数の「万円」、それ未満は小数1桁の「万円」
  function fmtMan(v) {
    if (v === 0) return '0万円';
    const abs = Math.abs(v);
    const sign = v < 0 ? '-' : '';
    if (abs >= 100000000) {
      return sign + (abs / 100000000).toFixed(2) + '億円';
    }
    const man = abs / 10000;
    if (man >= 100) {
      return sign + Math.round(man).toLocaleString() + '万円';
    }
    return sign + man.toFixed(1) + '万円';
  }

  // インフレ率を取得（年率、小数）
  function getInflationRate() {
    const el = document.getElementById('inflation-rate');
    if (!el) return 0;
    return (parseFloat(el.value) || 0) / 100;
  }

  // 信託報酬を取得（年率、小数）
  function getExpenseRatio() {
    const el = document.getElementById('expense-ratio');
    if (!el) return 0;
    return (parseFloat(el.value) || 0) / 100;
  }

  // 名目利回り → 実効利回り（信託報酬控除後）
  function applyExpense(nominalAnnualRate) {
    return nominalAnnualRate - getExpenseRatio();
  }

  // 名目額 → 実質額（現在価値）に換算
  function toRealValue(nominal, years) {
    const inflation = getInflationRate();
    if (inflation === 0 || years === 0) return nominal;
    return nominal / Math.pow(1 + inflation, years);
  }

  // 結果カードに実質額を併記
  function setRealValue(elementId, nominalValue, years) {
    const el = document.getElementById(elementId);
    if (!el) return;
    const inflation = getInflationRate();
    if (inflation === 0 || years === 0 || !isFinite(nominalValue)) {
      el.textContent = '';
      return;
    }
    const real = toRealValue(nominalValue, years);
    el.textContent = `≈ 実質 ${fmt(real)}`;
  }

  // 主要用語の辞書（ツールチップ用）
  const TOOLTIPS = {
    'principal': {
      title: '投資元本（簿価）',
      body: 'これまで実際に投資した累計金額のこと。運用益（含み益）は含みません。NISAの生涯非課税枠1,800万円は、この「元本」ベースで計算されます。',
      example: '例：月5万円×12ヶ月×2年＝120万円が「元本」'
    },
    'valuation': {
      title: '評価額（時価）',
      body: '今この瞬間の口座残高のこと。元本＋運用益（含み益）の合計。証券会社のアプリで「資産残高」と表示される金額です。',
      example: '例：元本120万円が運用で140万円に増えていれば、評価額＝140万円'
    },
    'lifetime-limit': {
      title: '生涯非課税枠（1,800万円）',
      body: '新NISAで一生のうちに非課税で運用できる元本の上限。うち成長投資枠は1,200万円まで。この枠を超えた分は課税口座（特定口座）扱いとなり、運用益に20.315%の税金がかかります。',
      example: '例：1,800万円のうち1,200万円使ったら、残り600万円'
    },
    'tax-rate': {
      title: '譲渡益課税 20.315%',
      body: '通常の課税口座で投資すると、売却して得た利益に対して20.315%の税金がかかります（所得税15.315%＋住民税5%）。NISAではこれが非課税になるのが最大のメリット。',
      example: '例：100万円の利益→約20.3万円が税金で引かれる'
    },
    'expense-ratio': {
      title: '信託報酬',
      body: '投資信託を持っているだけで毎年自動的に引かれる手数料。年率で表示され、ファンドの基準価額から日々差し引かれます。低いほど投資家有利。',
      example: '例：eMAXIS Slim 全世界株式 0.058% / アクティブファンド 1.5〜2%'
    },
    'real-value': {
      title: '実質額（現在価値）',
      body: '将来の金額を、今の購買力に換算した値。インフレで物価が上がると、同じ金額でも買えるものは減ります。「30年後の3,000万円」が現在価値で「1,800万円」相当、というような換算。',
      example: '例：年2%インフレなら、30年後の1万円≒現在の5,521円相当'
    },
    'income-deduction': {
      title: '所得控除（iDeCo）',
      body: 'iDeCo独自のメリット。掛金が全額「所得控除」になり、毎年の所得税・住民税が安くなります。年収500万円なら所得税10%＋住民税10%＝合計20%が即座に戻る計算。',
      example: '例：月2.3万円拠出→年27.6万円控除→税率20%なら年5.5万円節税'
    },
    'four-percent-rule': {
      title: '4%ルール',
      body: '米国の研究で「資産を年4%ずつ取り崩しても30年以上持つ」という退職戦略。FIREムーブメントの基本指針として知られています。',
      example: '例：3,000万円→月10万円取り崩しで30年以上維持できる目安'
    },
    'tsumitate-quota': {
      title: 'つみたて投資枠',
      body: '新NISAの2つの枠のうち、長期積立向け。年間120万円（月10万円）まで。対象は金融庁が認可した低コストの長期分散投資向け投資信託のみ。',
      example: '例：eMAXIS Slim、楽天VTIなど初心者でも安心の商品'
    },
    'growth-quota': {
      title: '成長投資枠',
      body: '新NISAのもう一方の枠で、個別株・ETF・幅広い投資信託に対応。年間240万円（月20万円）まで。投資の自由度が高い分、商品選びの責任も自分に。',
      example: '例：日本株、米国個別株、REIT、アクティブファンドなど'
    },
    'inflation': {
      title: 'インフレ率',
      body: '物価が毎年どれくらい上昇するかの想定値。日銀は2%を目標としています。インフレが続くと、現金や預金の購買力は目減りします。',
      example: '例：年2%インフレが30年続くと、物価は約1.8倍に'
    },
    'taxable-account': {
      title: '課税口座（特定口座）',
      body: 'NISA・iDeCo以外の通常の証券口座のこと。運用益に20.315%の税金がかかります。「特定口座（源泉徴収あり）」を選べば確定申告は不要。',
      example: '例：NISA枠を使い切った後、追加投資する受け皿として'
    },
    'compound-rate': {
      title: '想定年利回り',
      body: '1年間でどれくらい資産が増えるかの想定。過去実績：S&P500の長期平均が約8〜10%、全世界株式が約7%程度。シミュレーションでは保守的に5%前後が無難。',
      example: '例：100万円が年5%で運用→1年後105万円、10年後約163万円'
    },
    'overflow': {
      title: '上限超過分（課税口座扱い）',
      body: '生涯非課税枠1,800万円を超えた投資元本は、課税口座（特定口座）扱いになります。その分の運用益には20.315%の税金がかかります。',
      example: '例：合計2,400万円投資なら600万円分が課税口座扱い'
    }
  };

  // ツールチップ表示
  function showTooltip(termId, anchorEl) {
    const def = TOOLTIPS[termId];
    if (!def) return;
    const popup = document.getElementById('tooltip-popup');
    document.getElementById('tt-title').textContent = def.title;
    document.getElementById('tt-body').textContent = def.body;
    const exEl = document.getElementById('tt-example');
    if (def.example) {
      exEl.textContent = def.example;
      exEl.classList.remove('hidden');
    } else {
      exEl.classList.add('hidden');
    }
    // 一旦表示してサイズを取得
    popup.classList.remove('hidden');
    const rect = anchorEl.getBoundingClientRect();
    const popupRect = popup.getBoundingClientRect();
    const margin = 8;
    // 基本：アイコンの下に表示
    let top = rect.bottom + margin;
    let left = rect.left + rect.width / 2 - popupRect.width / 2;
    // 画面右端からはみ出さないように調整
    if (left + popupRect.width > window.innerWidth - 10) {
      left = window.innerWidth - popupRect.width - 10;
    }
    if (left < 10) left = 10;
    // 下に入りきらなければ上に
    if (top + popupRect.height > window.innerHeight - 10) {
      top = rect.top - popupRect.height - margin;
    }
    popup.style.top = top + 'px';
    popup.style.left = left + 'px';
    // ?アイコンをアクティブ表示
    document.querySelectorAll('.tip.active').forEach(t => t.classList.remove('active'));
    anchorEl.classList.add('active');
  }

  function hideTooltip() {
    document.getElementById('tooltip-popup').classList.add('hidden');
    document.querySelectorAll('.tip.active').forEach(t => t.classList.remove('active'));
  }

  // ?アイコンのクリック処理（イベント委譲）
  document.addEventListener('click', (e) => {
    const tip = e.target.closest('.tip');
    if (tip) {
      // label[for] 内の tip はクリックが関連 input へ合成転送され、
      // その2回目のクリックで即 hideTooltip されてしまうため抑止する
      e.preventDefault();
      e.stopPropagation();
      const termId = tip.dataset.term;
      const popup = document.getElementById('tooltip-popup');
      if (popup.classList.contains('hidden') || !tip.classList.contains('active')) {
        showTooltip(termId, tip);
      } else {
        hideTooltip();
      }
      return;
    }
    // ツールチップ外のクリックで閉じる
    if (!e.target.closest('#tooltip-popup')) {
      hideTooltip();
    }
  });
  // 閉じるボタン
  document.querySelector('#tooltip-popup .tt-close').addEventListener('click', hideTooltip);
  // ESCで閉じる
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') hideTooltip();
  });
  // スクロール時も閉じる（位置がずれるため）
  window.addEventListener('scroll', hideTooltip, { passive: true });

  // 結果エリアの実効利回りバナー更新
  function setEffectiveRateBanner(nominalRate, label) {
    const el = document.getElementById('effective-rate-banner');
    if (!el) return;
    if (nominalRate === undefined) {
      el.innerHTML = '';
      return;
    }
    const expense = getExpenseRatio();
    const inflation = getInflationRate();
    const lbl = label || '想定利回り';
    const parts = [];
    // 想定利回り（信託報酬がある場合は実効利回りまで表示）
    if (expense > 0) {
      const effective = nominalRate - expense;
      parts.push(`${lbl} <strong>${(nominalRate * 100).toFixed(2)}%</strong> − 信託報酬 <strong>${(expense * 100).toFixed(2)}%</strong> = <span class="rate-strong">実効利回り ${(effective * 100).toFixed(2)}%</span>`);
    } else {
      parts.push(`${lbl} <strong>${(nominalRate * 100).toFixed(2)}%</strong>`);
    }
    // 想定インフレ率（設定時のみ。実質額換算の前提として併記）
    if (inflation > 0) {
      parts.push(`想定インフレ率 <strong>${(inflation * 100).toFixed(2)}%</strong>`);
    }
    let html = `📊 <span>${parts.join('　｜　')} で計算</span>`;
    // 実効利回りがマイナス（信託報酬 > 利回り）の場合は警告
    if ((nominalRate - expense) < 0) {
      html += `<span class="rate-warning">⚠️ 実効利回りがマイナスです（信託報酬が利回りを上回っており、資産が目減りする計算になっています）</span>`;
    }
    el.innerHTML = html;
  }

  // 共通設定の要約（実効利回りの式）を更新
  function updateCommonSummary() {
    const el = document.getElementById('cs-summary');
    if (!el) return;
    const expense = getExpenseRatio() * 100;
    const inflation = getInflationRate() * 100;
    const parts = [];
    if (expense > 0) {
      parts.push(`💡 利回りから <strong>信託報酬 ${expense.toFixed(2)}%</strong> を差し引いて計算 → 例：利回り5%入力 → <span class="effective-rate">実効 ${(5 - expense).toFixed(2)}%</span>`);
    }
    if (inflation > 0) {
      parts.push(`📊 名目額の隣に「実質額（現在価値）」を併記`);
    }
    el.innerHTML = parts.join('<br>');
  }

  // プリセットボタン（インフレ率・信託報酬共通）
  document.querySelectorAll('.cs-preset').forEach(btn => {
    btn.addEventListener('click', () => {
      const targetId = btn.dataset.target;
      const rate = btn.dataset.rate;
      document.getElementById(targetId).value = rate;
      // 同じターゲットのプリセットのみactiveを切り替え
      document.querySelectorAll(`.cs-preset[data-target="${targetId}"]`).forEach(b => {
        b.classList.toggle('active', b === btn);
      });
      updateCommonSummary();
    });
  });
  // 手動で変更したらプリセット選択を外し、要約も更新
  ['inflation-rate', 'expense-ratio'].forEach(id => {
    const inp = document.getElementById(id);
    if (!inp) return;
    inp.addEventListener('input', (e) => {
      const v = e.target.value;
      document.querySelectorAll(`.cs-preset[data-target="${id}"]`).forEach(b => {
        b.classList.toggle('active', b.dataset.rate === v);
      });
      updateCommonSummary();
    });
  });
  updateCommonSummary();

  // =========================
  // 積立フェーズの共通シミュレーション（純粋関数・DOM非依存）
  // 月次で複利を掛け、NISA枠（生涯1,800万・うち成長枠1,200万）に収まる分を非課税、
  // 超過分を課税口座（特定口座）として運用益に課税する。
  // calculate / calculateGoal / calculateFullLife から共通利用。
  // =========================
  function simulateAccumulation(opts) {
    const NISA_LIMIT = 18000000;   // 生涯非課税枠（簿価ベース）
    const GROWTH_LIMIT = 12000000; // 成長投資枠の生涯上限（1,200万円）
    const monthlyTsumitate = opts.monthlyTsumitate || 0;
    const monthlySeichou = opts.monthlySeichou || 0;
    const years = opts.years;
    const monthlyRate = opts.monthlyRate;
    const startBalance = opts.startBalance || 0;
    const startPrincipal = opts.startPrincipal || 0;
    const trackPureTaxable = opts.trackPureTaxable || false;
    const taxRate = (opts.taxRate != null) ? opts.taxRate : 0.20315;
    const monthlyTotal = monthlyTsumitate + monthlySeichou;

    let nisaBalance = startBalance;
    let nisaPrincipalUsed = Math.min(startPrincipal, NISA_LIMIT);
    let seichouPrincipalUsed = 0; // 成長投資枠の使用元本（既存元本は内訳不明のため0から）
    let overflowBalance = 0;
    let overflowPrincipal = 0;
    // 既存元本が既に1,800万円を超えている場合、按分して超過分をオーバーフローに
    if (startPrincipal > NISA_LIMIT && startPrincipal > 0) {
      const nisaRatio = NISA_LIMIT / startPrincipal;
      nisaBalance = startBalance * nisaRatio;
      overflowBalance = startBalance * (1 - nisaRatio);
      overflowPrincipal = startPrincipal - NISA_LIMIT;
    }
    let pureTaxableBalance = startBalance;
    let overflowStartYear = null; // 超過が発生し始めた年

    const yearly = [];
    for (let y = 1; y <= years; y++) {
      for (let mo = 0; mo < 12; mo++) {
        // 成長投資枠：成長枠(1,200万)と全体枠(1,800万)の小さい方まで非課税
        const growthSpace = Math.min(
          Math.max(0, GROWTH_LIMIT - seichouPrincipalUsed),
          Math.max(0, NISA_LIMIT - nisaPrincipalUsed)
        );
        const seichouToNisa = Math.min(monthlySeichou, growthSpace);
        const seichouOverflow = monthlySeichou - seichouToNisa;
        nisaPrincipalUsed += seichouToNisa;
        seichouPrincipalUsed += seichouToNisa;
        // つみたて投資枠：全体枠(1,800万)の残りまで非課税
        const tsumitateSpace = Math.max(0, NISA_LIMIT - nisaPrincipalUsed);
        const tsumitateToNisa = Math.min(monthlyTsumitate, tsumitateSpace);
        const tsumitateOverflow = monthlyTsumitate - tsumitateToNisa;
        nisaPrincipalUsed += tsumitateToNisa;

        const toNisa = seichouToNisa + tsumitateToNisa;
        const toOverflow = seichouOverflow + tsumitateOverflow;
        if (toOverflow > 0 && overflowStartYear === null) overflowStartYear = y;
        nisaBalance = nisaBalance * (1 + monthlyRate) + toNisa;
        overflowBalance = overflowBalance * (1 + monthlyRate) + toOverflow;
        overflowPrincipal += toOverflow;
        if (trackPureTaxable) {
          pureTaxableBalance = pureTaxableBalance * (1 + monthlyRate) + monthlyTotal;
        }
      }

      const principal = startPrincipal + monthlyTotal * 12 * y;
      const overflowProfit = Math.max(0, overflowBalance - overflowPrincipal);
      const overflowTax = overflowProfit * taxRate;
      const overflowNet = overflowBalance - overflowTax;
      const yourPlanNet = nisaBalance + overflowNet;
      const pureTaxableProfit = Math.max(0, pureTaxableBalance - principal);
      const pureTaxableNet = pureTaxableBalance - pureTaxableProfit * taxRate;

      yearly.push({
        year: y,
        principal,
        nisaBalance,
        overflowBalance,
        overflowNet,
        yourPlanNet,
        pureTaxableNet,
        lifetimeUsed: nisaPrincipalUsed,
        hasOverflow: overflowPrincipal > 0
      });
    }

    return {
      yearly,
      nisaBalance,
      overflowBalance,
      overflowPrincipal,
      seichouPrincipalUsed,
      nisaPrincipalUsed,
      pureTaxableBalance,
      overflowStartYear,
      hasOverflow: overflowPrincipal > 0
    };
  }

  // =========================
  // 取り崩しフェーズの共通シミュレーション（純粋関数・DOM非依存）
  // 定額（mode='fixed'）または定率（mode='rate'：毎年の年初残高×率）で月次取り崩し。
  // calculateDrawdown / calculateFullLife(取り崩し期) から共通利用。
  // =========================
  function simulateDrawdown(opts) {
    const startBalance = opts.startBalance || 0;
    const years = opts.years;
    const monthlyRate = opts.monthlyRate;
    const mode = opts.mode; // 'fixed' | 'rate'
    const annualRate = opts.annualRate || 0; // 定率（小数）
    const fixedMonthly = opts.fixedMonthly || 0;

    let balance = startBalance;
    let monthlyWithdraw = (mode === 'rate') ? startBalance * annualRate / 12 : fixedMonthly;
    const firstYearMonthly = monthlyWithdraw; // サマリー表示用（定率は初年度の月額）
    let totalWithdrawn = 0;
    let depletedYear = null;
    const yearly = [];

    for (let y = 1; y <= years; y++) {
      // 定率は毎年の年初残高に率を掛け直す（残高の増減に応じて取り崩し額が変動）
      if (mode === 'rate') {
        monthlyWithdraw = balance * annualRate / 12;
      }
      let yearlyWithdraw = 0;
      for (let mo = 0; mo < 12; mo++) {
        balance = balance * (1 + monthlyRate);
        const w = Math.min(monthlyWithdraw, balance);
        balance -= w;
        yearlyWithdraw += w;
        totalWithdrawn += w;
        if (balance <= 0 && depletedYear === null) depletedYear = y;
      }
      yearly.push({
        year: y,
        balance: Math.max(0, balance),
        withdrawn: yearlyWithdraw,
        totalWithdrawn
      });
    }

    return { yearly, firstYearMonthly, totalWithdrawn, depletedYear };
  }

  function calculate() {
    const m = getMonthly();
    const monthlyTotal = m.total;
    const nominalRate = (parseFloat(document.getElementById('annual-rate').value) || 5) / 100;
    const rate = applyExpense(nominalRate);
    setEffectiveRateBanner(nominalRate, '想定利回り');
    const years = parseInt(document.getElementById('years').value) || 20;
    const monthlyRate = rate / 12;
    const TAX_RATE = 0.20315;

    // 既存残高（万円→円に変換）
    const startBalance = (parseFloat(document.getElementById('current-balance').value) || 0) * 10000;
    const startPrincipal = (parseFloat(document.getElementById('current-principal').value) || 0) * 10000;

    // 検証
    if (m.tsumitate * 12 > 1200000) {
      alert('つみたて投資枠の上限は年120万円（月10万円）です。');
      return;
    }
    if (m.seichou * 12 > 2400000) {
      alert('成長投資枠の上限は年240万円（月20万円）です。');
      return;
    }

    const labels = [];
    const principalData = [];
    const yourPlanNetData = [];   // NISA + 課税口座(税引後)
    const pureTaxableData = [];   // 比較用：全額課税口座(税引後)
    const tableRows = [];

    // 積立シミュレーションは共通関数に委譲（計算結果は従来と同一）
    const sim = simulateAccumulation({
      monthlyTsumitate: m.tsumitate,
      monthlySeichou: m.seichou,
      years,
      monthlyRate,
      startBalance,
      startPrincipal,
      trackPureTaxable: true,
      taxRate: TAX_RATE
    });
    sim.yearly.forEach(r => {
      labels.push(r.year + '年後');
      principalData.push(Math.round(r.principal));
      yourPlanNetData.push(Math.round(r.yourPlanNet));
      pureTaxableData.push(Math.round(r.pureTaxableNet));
      tableRows.push(r);
    });
    const nisaBalance = sim.nisaBalance;
    const overflowBalance = sim.overflowBalance;
    const overflowPrincipal = sim.overflowPrincipal;
    const pureTaxableBalance = sim.pureTaxableBalance;
    const overflowStartYear = sim.overflowStartYear;
    const overflowOccurred = sim.hasOverflow;

    // 最終値の計算
    const finalPrincipal = principalData[years - 1];
    const finalNisa = nisaBalance;
    const finalOverflowBalance = overflowBalance;
    const finalOverflowProfit = Math.max(0, finalOverflowBalance - overflowPrincipal);
    const finalOverflowTax = finalOverflowProfit * TAX_RATE;
    const finalOverflowNet = finalOverflowBalance - finalOverflowTax;
    const finalYourPlanNet = finalNisa + finalOverflowNet;
    const finalPureTaxable = pureTaxableData[years - 1];
    const finalProfit = finalYourPlanNet - finalPrincipal;
    const taxSaved = finalYourPlanNet - finalPureTaxable;

    // 互換用エイリアス
    const finalTaxable = finalPureTaxable;
    const taxAmount = (pureTaxableBalance - finalPrincipal) * TAX_RATE;
    const nisaData = yourPlanNetData;
    const taxableData = pureTaxableData;

    // ラベル復元（他モードで書き換えられている可能性）
    document.getElementById('res-total').previousElementSibling.textContent = overflowOccurred ? '実質手取り資産' : '最終資産額（NISA）';
    document.getElementById('res-total').nextElementSibling.textContent = overflowOccurred ? 'NISA + 課税口座（税引後）' : '元本＋運用益';
    document.getElementById('res-principal').previousElementSibling.textContent = '投資元本合計';
    document.getElementById('res-principal').nextElementSibling.textContent = '積み立て総額';
    document.getElementById('res-profit').previousElementSibling.textContent = overflowOccurred ? '運用益（手取り）' : '運用益';
    document.getElementById('res-profit').nextElementSibling.textContent = overflowOccurred ? '税引後の運用益' : '非課税で受取';
    document.getElementById('res-tax-saved').previousElementSibling.textContent = '節税メリット';
    document.getElementById('res-tax-saved').nextElementSibling.textContent = '全額課税口座との差';
    document.querySelector('.tax-compare').parentElement.style.display = '';

    // 比較ボックスのHTML（上限超過の有無で出し分け）
    const tcEl = document.querySelector('.tax-compare');
    const sbEl = document.querySelector('.savings-banner');
    if (overflowOccurred && tcEl) {
      // 上限超過あり：NISA分と課税口座分の内訳を表示
      tcEl.innerHTML = `
        <h3 style="margin:0 0 10px;font-size:1rem;color:#2d3748;">あなたのプラン vs 全額課税口座</h3>
        <div style="margin:0 0 14px;padding:10px 12px;background:#fef9c3;border-left:4px solid #f59e0b;border-radius:6px;font-size:0.78rem;color:#713f12;">
          ⚠️ ${overflowStartYear ? overflowStartYear + '年目から' : '開始時から'}NISA生涯枠1,800万円を使い切ったため、超過分は課税口座（特定口座）扱いで計算しています
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:14px;">
          <div style="padding:16px;background:linear-gradient(135deg,#ebf4ff,#e0f2fe);border-radius:12px;border:2px solid #1a56db;">
            <div style="font-size:0.95rem;font-weight:800;color:#1e3a8a;margin-bottom:10px;">🌟 あなたのプラン</div>
            <div style="font-size:0.78rem;display:flex;justify-content:space-between;padding:4px 0;">
              <span>NISA分（非課税）</span><span style="font-weight:600">${fmtMan(finalNisa)}</span>
            </div>
            <div style="font-size:0.78rem;display:flex;justify-content:space-between;padding:4px 0;color:#c05621;">
              <span>課税口座分（評価額）</span><span style="font-weight:600">${fmtMan(finalOverflowBalance)}</span>
            </div>
            <div style="font-size:0.78rem;display:flex;justify-content:space-between;padding:4px 0;color:#c53030;">
              <span>− 課税口座の税金</span><span style="font-weight:600">-${fmtMan(finalOverflowTax)}</span>
            </div>
            <div style="margin-top:10px;padding-top:10px;border-top:2px solid #93c5fd;">
              <div style="font-size:0.72rem;color:#1a56db;font-weight:600;">実質手取り</div>
              <div style="font-size:1.4rem;font-weight:800;color:#1e3a8a;">${fmt(finalYourPlanNet)}</div>
            </div>
          </div>
          <div style="padding:16px;background:linear-gradient(135deg,#fef2f2,#fee2e2);border-radius:12px;border:2px solid #dc2626;">
            <div style="font-size:0.95rem;font-weight:800;color:#7f1d1d;margin-bottom:10px;">💸 全額課税口座</div>
            <div style="font-size:0.78rem;display:flex;justify-content:space-between;padding:4px 0;">
              <span>投資元本</span><span style="font-weight:600">${fmtMan(finalPrincipal)}</span>
            </div>
            <div style="font-size:0.78rem;display:flex;justify-content:space-between;padding:4px 0;">
              <span>運用益（税引前）</span><span style="font-weight:600">+${fmtMan(Math.max(0, pureTaxableBalance - finalPrincipal))}</span>
            </div>
            <div style="font-size:0.78rem;display:flex;justify-content:space-between;padding:4px 0;color:#c53030;">
              <span>− 税金（20.315%）</span><span style="font-weight:600">-${fmtMan(taxAmount)}</span>
            </div>
            <div style="margin-top:10px;padding-top:10px;border-top:2px solid #fca5a5;">
              <div style="font-size:0.72rem;color:#dc2626;font-weight:600;">税引後残高</div>
              <div style="font-size:1.4rem;font-weight:800;color:#7f1d1d;">${fmt(finalPureTaxable)}</div>
            </div>
          </div>
        </div>
      `;
      if (sbEl) {
        sbEl.innerHTML = `NISA活用で<br><span class="big">+${fmt(taxSaved)}</span><br>お得になります`;
      }
    } else if (tcEl) {
      // 上限超過なし：オリジナルの2カラム構造を復元して値を埋める
      if (originalTaxCompareHTML) tcEl.innerHTML = originalTaxCompareHTML;
      if (sbEl && originalSavingsBannerHTML) sbEl.innerHTML = originalSavingsBannerHTML;
      document.getElementById('c-nisa-principal').textContent = fmtMan(finalPrincipal);
      document.getElementById('c-nisa-profit').textContent = fmtMan(finalProfit);
      document.getElementById('c-nisa-total').textContent = fmtMan(finalNisa);
      document.getElementById('c-tax-principal').textContent = fmtMan(finalPrincipal);
      document.getElementById('c-tax-profit').textContent = fmtMan(Math.max(0, pureTaxableBalance - finalPrincipal));
      document.getElementById('c-tax-amount').textContent = '-' + fmtMan(taxAmount);
      document.getElementById('c-tax-total').textContent = fmtMan(finalTaxable);
      document.getElementById('savings-big').textContent = fmt(taxSaved);
    }

    // テーブルヘッダー（上限超過の有無で出し分け）
    if (overflowOccurred) {
      document.querySelector('#yearly-table thead tr').innerHTML = '<th>年</th><th>積立元本</th><th>NISA残高</th><th>課税口座残高<br><span style="font-weight:400;font-size:0.7rem;color:#718096">(税引後)</span></th><th>合計手取り</th><th>生涯枠使用</th>';
    } else {
      document.querySelector('#yearly-table thead tr').innerHTML = '<th>年</th><th>積立元本</th><th>資産評価額</th><th>運用益</th><th>生涯枠使用</th>';
    }

    // サマリー
    document.getElementById('res-total').textContent = fmt(overflowOccurred ? finalYourPlanNet : finalNisa);
    document.getElementById('res-principal').textContent = fmt(finalPrincipal);
    document.getElementById('res-profit').textContent = fmt(finalProfit);
    document.getElementById('res-tax-saved').textContent = fmt(taxSaved);

    // 実質額（現在価値）の併記
    setRealValue('res-total-real', overflowOccurred ? finalYourPlanNet : finalNisa, years);
    setRealValue('res-principal-real', finalPrincipal, years);
    setRealValue('res-profit-real', finalProfit, years);
    setRealValue('res-tax-saved-real', taxSaved, years);

    // テーブル
    const tbody = document.getElementById('table-body');
    tbody.innerHTML = '';
    tableRows.forEach(r => {
      const tr = document.createElement('tr');
      if (overflowOccurred) {
        const overflowStyle = r.overflowBalance > 0 ? 'color:#c05621;font-weight:600' : 'color:#a0aec0';
        const limitNote = r.lifetimeUsed >= 18000000 ? '<span style="color:#dc2626;font-size:0.7rem">満額</span>' : fmtMan(r.lifetimeUsed);
        tr.innerHTML = `
          <td>${r.year}年後</td>
          <td>${fmtMan(r.principal)}</td>
          <td style="color:#1a56db;font-weight:600">${fmtMan(r.nisaBalance)}</td>
          <td style="${overflowStyle}">${r.overflowBalance > 0 ? fmtMan(r.overflowNet) : '-'}</td>
          <td style="font-weight:700">${fmtMan(r.yourPlanNet)}</td>
          <td>${limitNote}</td>
        `;
      } else {
        const nisaProfit = r.nisaBalance - r.principal;
        tr.innerHTML = `
          <td>${r.year}年後</td>
          <td>${fmtMan(r.principal)}</td>
          <td>${fmtMan(r.nisaBalance)}</td>
          <td>+${fmtMan(nisaProfit)}</td>
          <td>${fmtMan(r.lifetimeUsed)}</td>
        `;
      }
      tbody.appendChild(tr);
    });

    // グラフ
    if (chartInstance) chartInstance.destroy();
    const ctx = document.getElementById('main-chart').getContext('2d');
    chartInstance = new Chart(ctx, {
      type: 'line',
      data: {
        labels,
        datasets: [
          {
            label: '積み立て元本',
            data: principalData,
            borderColor: '#a0aec0',
            backgroundColor: 'rgba(160,174,192,0.15)',
            borderWidth: 2,
            fill: true,
            tension: 0.3,
            pointRadius: 3,
          },
          {
            label: overflowOccurred ? 'あなたのプラン（NISA + 課税口座手取り）' : 'NISA（非課税）',
            data: nisaData,
            borderColor: '#1a56db',
            backgroundColor: 'rgba(26,86,219,0.12)',
            borderWidth: 2.5,
            fill: true,
            tension: 0.3,
            pointRadius: 3,
          },
          {
            label: overflowOccurred ? '全額課税口座だった場合（税引後）' : '課税口座（手取り）',
            data: taxableData,
            borderColor: '#e53e3e',
            backgroundColor: 'rgba(229,62,62,0.08)',
            borderWidth: 2,
            fill: true,
            tension: 0.3,
            borderDash: [6, 3],
            pointRadius: 3,
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        interaction: { mode: 'index', intersect: false },
        plugins: {
          legend: { position: 'top', labels: { font: { size: 12 }, usePointStyle: true } },
          tooltip: {
            callbacks: {
              label: ctx => ` ${ctx.dataset.label}: ${Math.round(ctx.raw).toLocaleString()}円`
            }
          }
        },
        scales: {
          y: {
            ticks: {
              callback: v => v >= 100000000 ? (v/100000000).toFixed(1)+'億' : v >= 10000 ? (v/10000)+'万' : v
            },
            grid: { color: 'rgba(0,0,0,0.05)' }
          },
          x: { grid: { display: false } }
        }
      }
    });

    document.getElementById('results-area').classList.remove('hidden');
    document.getElementById('results-area').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  // =========================
  // 目標逆算モード
  // =========================
  function calculateGoal() {
    const target = (parseFloat(document.getElementById('goal-target').value) || 0) * 10000;
    const years = parseInt(document.getElementById('goal-years').value) || 25;
    const nominalRate = (parseFloat(document.getElementById('goal-rate').value) || 5) / 100;
    const rate = applyExpense(nominalRate);
    setEffectiveRateBanner(nominalRate, '想定利回り');
    const current = (parseFloat(document.getElementById('goal-current').value) || 0) * 10000;
    let currentPrincipal = (parseFloat(document.getElementById('goal-current-principal').value) || 0) * 10000;
    // 元本未入力なら評価額を元本として扱う（簡略化）
    if (currentPrincipal === 0 && current > 0) currentPrincipal = current;
    // 元本が評価額を超える場合は評価額に揃える
    if (currentPrincipal > current) currentPrincipal = current;
    const monthlyRate = rate / 12;
    const n = years * 12;
    const NISA_LIMIT = 18000000;
    const TAX_RATE = 0.20315;

    // ヘルパー：与えられた月額でシミュレート（共通関数 simulateAccumulation を利用）
    // 目標逆算は枠の内訳を持たないため、全額つみたて枠扱い（生涯1,800万のみで管理）
    function simulate(pmt) {
      const s = simulateAccumulation({
        monthlyTsumitate: pmt,
        monthlySeichou: 0,
        years,
        monthlyRate,
        startBalance: current,
        startPrincipal: currentPrincipal,
        trackPureTaxable: false,
        taxRate: TAX_RATE
      });
      const lastY = s.yearly[s.yearly.length - 1];
      const overflowTax = lastY ? (lastY.overflowBalance - lastY.overflowNet) : 0;
      return {
        net: lastY ? lastY.yourPlanNet : s.nisaBalance,
        nisaBal: s.nisaBalance,
        overflowBal: s.overflowBalance,
        overflowNet: lastY ? lastY.overflowNet : 0,
        overflowTax,
        yearly: s.yearly.map(r => ({
          year: r.year,
          principal: r.principal,
          nisaBalance: r.nisaBalance,
          overflowBalance: r.overflowBalance,
          overflowNet: r.overflowNet,
          totalNet: r.yourPlanNet,
          lifetimeUsed: r.lifetimeUsed
        })),
        overflowStart: s.overflowStartYear,
        hasOverflow: s.hasOverflow
      };
    }

    // Step 1: ナイーブな必要積立額（全額NISA仮定）
    const growthFactor = Math.pow(1 + monthlyRate, n);
    const futureFromCurrent = current * growthFactor;
    const remaining = target - futureFromCurrent;
    let requiredMonthly;
    if (monthlyRate === 0) {
      requiredMonthly = remaining / n;
    } else {
      requiredMonthly = remaining * monthlyRate / (growthFactor - 1);
    }

    if (requiredMonthly <= 0) {
      alert('現在の残高だけで目標達成可能です（追加積立不要）！');
      requiredMonthly = 0;
    }

    // Step 2: 上限超過する場合は、目標達成のために必要な月額を二分探索で調整
    let adjusted = false;
    if (requiredMonthly > 0) {
      const naiveResult = simulate(requiredMonthly);
      if (naiveResult.hasOverflow && naiveResult.net < target - 1) {
        // 二分探索で目標達成する月額を求める
        let lo = requiredMonthly;
        let hi = requiredMonthly * 3;
        let safetyCounter = 0;
        while (simulate(hi).net < target && safetyCounter < 20) { hi *= 1.5; safetyCounter++; }
        for (let i = 0; i < 60; i++) {
          const mid = (lo + hi) / 2;
          if (simulate(mid).net < target) lo = mid; else hi = mid;
        }
        requiredMonthly = hi;
        adjusted = true;
      }
    }

    // Step 3: 最終シミュレーション
    const result = simulate(requiredMonthly);
    const labels = [];
    const principalData = [];
    const balanceData = []; // 手取り合計
    const nisaOnlyData = [];
    const tableRows = [];
    result.yearly.forEach(r => {
      labels.push(r.year + '年後');
      principalData.push(Math.round(r.principal));
      balanceData.push(Math.round(r.totalNet));
      nisaOnlyData.push(Math.round(r.nisaBalance));
      tableRows.push(r);
    });

    const finalPrincipal = currentPrincipal + requiredMonthly * 12 * years;
    const finalBalance = result.net;
    const finalProfit = finalBalance - finalPrincipal;
    const taxSaved = finalProfit * TAX_RATE; // 全額課税口座と比較した時の節税分の概算

    const overflowOccurred = result.hasOverflow;

    // 警告メッセージ
    let warning = '';
    if (overflowOccurred && adjusted) {
      warning = `※ ${result.overflowStart}年目から課税口座扱い。税負担を考慮して月額を上方調整しました`;
    } else if (overflowOccurred) {
      warning = `※ ${result.overflowStart}年目以降の積立は課税口座扱い（運用益に20.315%課税）`;
    } else if (requiredMonthly > 100000 && requiredMonthly <= 300000) {
      warning = '※ つみたて投資枠（月10万円）超。成長投資枠との併用が必要です';
    } else if (requiredMonthly > 300000) {
      warning = '※ NISA月額上限（30万円）超。目標を見直すか期間を延ばしてください';
    }

    // テーブルヘッダー
    if (overflowOccurred) {
      document.querySelector('#yearly-table thead tr').innerHTML = '<th>年</th><th>積立元本</th><th>NISA残高</th><th>課税口座残高<br><span style="font-weight:400;font-size:0.7rem;color:#718096">(税引後)</span></th><th>合計手取り</th><th>生涯枠使用</th>';
    } else {
      document.querySelector('#yearly-table thead tr').innerHTML = '<th>年</th><th>積立元本</th><th>資産評価額</th><th>運用益</th><th>生涯枠使用</th>';
    }

    // サマリー表示
    document.getElementById('res-total').textContent = Math.round(requiredMonthly).toLocaleString() + '円';
    document.getElementById('res-total').previousElementSibling.textContent = '必要な毎月積立額';
    document.getElementById('res-total').nextElementSibling.textContent = warning || '目標達成に必要な金額';

    document.getElementById('res-principal').textContent = fmt(finalPrincipal);
    document.getElementById('res-principal').previousElementSibling.textContent = '投資元本合計';

    document.getElementById('res-profit').textContent = fmt(finalProfit);
    document.getElementById('res-profit').previousElementSibling.textContent = overflowOccurred ? '運用益（手取り）' : '運用益';

    document.getElementById('res-tax-saved').textContent = fmt(taxSaved);
    document.getElementById('res-tax-saved').previousElementSibling.textContent = '節税メリット';

    // 実質額の併記
    // 必要月額（今の感覚で投資する額）は変換しない
    document.getElementById('res-total-real').textContent = '';
    // 投資元本合計（積み上げ）も変換しない
    document.getElementById('res-principal-real').textContent = '';
    setRealValue('res-profit-real', finalProfit, years);
    setRealValue('res-tax-saved-real', taxSaved, years);
    // 警告サブタイトルに「目標額の現在価値」を追記（インフレ率0より大きい場合のみ）
    if (getInflationRate() > 0) {
      const targetReal = toRealValue(target, years);
      const extraNote = `（目標額${fmt(target)}の現在価値 ≈ ${fmt(targetReal)}）`;
      const subEl = document.getElementById('res-total').nextElementSibling;
      subEl.textContent = (warning || '目標達成に必要な金額') + ' ' + extraNote;
    }

    // テーブル
    const tbody = document.getElementById('table-body');
    tbody.innerHTML = '';
    tableRows.forEach(r => {
      const tr = document.createElement('tr');
      if (overflowOccurred) {
        const overflowStyle = r.overflowBalance > 0 ? 'color:#c05621;font-weight:600' : 'color:#a0aec0';
        const limitNote = r.lifetimeUsed >= NISA_LIMIT ? '<span style="color:#dc2626;font-size:0.7rem">満額</span>' : fmtMan(r.lifetimeUsed);
        tr.innerHTML = `<td>${r.year}年後</td><td>${fmtMan(r.principal)}</td><td style="color:#1a56db;font-weight:600">${fmtMan(r.nisaBalance)}</td><td style="${overflowStyle}">${r.overflowBalance > 0 ? fmtMan(r.overflowNet) : '-'}</td><td style="font-weight:700">${fmtMan(r.totalNet)}</td><td>${limitNote}</td>`;
      } else {
        const profit = r.nisaBalance - r.principal;
        tr.innerHTML = `<td>${r.year}年後</td><td>${fmtMan(r.principal)}</td><td>${fmtMan(r.nisaBalance)}</td><td>+${fmtMan(profit)}</td><td>${fmtMan(r.lifetimeUsed)}</td>`;
      }
      tbody.appendChild(tr);
    });

    // グラフ
    if (chartInstance) chartInstance.destroy();
    const ctx = document.getElementById('main-chart').getContext('2d');
    const datasets = [
      { label: '積み立て元本', data: principalData, borderColor: '#a0aec0', backgroundColor: 'rgba(160,174,192,0.15)', borderWidth: 2, fill: true, tension: 0.3 },
      { label: overflowOccurred ? '手取り合計（NISA + 課税口座税引後）' : '資産推移', data: balanceData, borderColor: '#1a56db', backgroundColor: 'rgba(26,86,219,0.12)', borderWidth: 2.5, fill: true, tension: 0.3 },
      { label: '目標金額', data: new Array(years).fill(target), borderColor: '#ed8936', backgroundColor: 'transparent', borderWidth: 2, borderDash: [8, 4], fill: false, pointRadius: 0 }
    ];
    if (overflowOccurred) {
      datasets.splice(2, 0, { label: 'うちNISA分', data: nisaOnlyData, borderColor: '#16a34a', backgroundColor: 'transparent', borderWidth: 1.5, borderDash: [4, 3], fill: false, tension: 0.3, pointRadius: 0 });
    }
    chartInstance = new Chart(ctx, {
      type: 'line',
      data: { labels, datasets },
      options: {
        responsive: true, maintainAspectRatio: false,
        interaction: { mode: 'index', intersect: false },
        plugins: {
          legend: { position: 'top', labels: { usePointStyle: true } },
          tooltip: { callbacks: { label: ctx => ` ${ctx.dataset.label}: ${Math.round(ctx.raw).toLocaleString()}円` } }
        },
        scales: {
          y: { ticks: { callback: v => v >= 100000000 ? (v/100000000).toFixed(1)+'億' : v >= 10000 ? (v/10000)+'万' : v } },
          x: { grid: { display: false } }
        }
      }
    });

    // 課税口座比較ボックスは非表示にする（目標逆算では不要）
    document.querySelector('.tax-compare').parentElement.style.display = 'none';

    document.getElementById('results-area').classList.remove('hidden');
    document.getElementById('results-area').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  // =========================
  // 取り崩しモード
  // =========================
  function calculateDrawdown() {
    const startBalance = (parseFloat(document.getElementById('dd-balance').value) || 0) * 10000;
    const nominalRate = (parseFloat(document.getElementById('dd-return').value) || 3) / 100;
    const rate = applyExpense(nominalRate);
    setEffectiveRateBanner(nominalRate, '取り崩し中の利回り');
    const years = parseInt(document.getElementById('dd-years').value) || 30;
    const monthlyRate = rate / 12;

    const drawSim = simulateDrawdown({
      startBalance,
      years,
      monthlyRate,
      mode: drawdownMode,
      fixedMonthly: (drawdownMode === 'fixed') ? (parseFloat(document.getElementById('dd-monthly').value) || 0) : 0,
      annualRate: (drawdownMode === 'rate') ? ((parseFloat(document.getElementById('dd-rate').value) || 4) / 100) : 0
    });
    const firstYearMonthly = drawSim.firstYearMonthly; // サマリー表示用（定率は初年度の月額）
    const totalWithdrawn = drawSim.totalWithdrawn;
    const depletedYear = drawSim.depletedYear;

    const labels = [];
    const balanceData = [];
    const withdrawData = [];
    const tableRows = [];
    drawSim.yearly.forEach(r => {
      labels.push(r.year + '年目');
      balanceData.push(Math.round(r.balance));
      withdrawData.push(Math.round(r.totalWithdrawn));
      tableRows.push({ year: r.year, balance: r.balance, withdrawn: r.withdrawn, totalWithdrawn: r.totalWithdrawn });
    });

    const finalBalance = balanceData[years - 1];

    // サマリー表示
    document.getElementById('res-total').textContent = depletedYear ? `${depletedYear}年で枯渇` : fmt(finalBalance);
    document.getElementById('res-total').previousElementSibling.textContent = depletedYear ? '資産枯渇までの年数' : `${years}年後の残高`;
    document.getElementById('res-total').nextElementSibling.textContent = depletedYear ? '想定期間より早く資産が尽きます' : '想定期間後も残ります';

    document.getElementById('res-principal').textContent = Math.round(firstYearMonthly).toLocaleString() + '円';
    document.getElementById('res-principal').previousElementSibling.textContent = drawdownMode === 'rate' ? '初年度の月取り崩し' : '月あたり取り崩し';

    document.getElementById('res-profit').textContent = fmt(totalWithdrawn);
    document.getElementById('res-profit').previousElementSibling.textContent = '累計取り崩し額';

    const initialReturn = startBalance * rate;
    document.getElementById('res-tax-saved').textContent = fmt(initialReturn);
    document.getElementById('res-tax-saved').previousElementSibling.textContent = '初年度の運用益（参考）';

    // 実質額の併記
    document.getElementById('res-total-real').textContent = '';
    // 月取り崩し額：取り崩し期間末の実質購買力を併記（定率は初年度月額ベース）
    if (getInflationRate() > 0 && years > 0) {
      const realMonthly = toRealValue(firstYearMonthly, years);
      document.getElementById('res-principal-real').textContent = `${years}年後の購買力 ≈ 月${Math.round(realMonthly).toLocaleString()}円相当`;
    } else {
      document.getElementById('res-principal-real').textContent = '';
    }
    setRealValue('res-profit-real', totalWithdrawn, years);
    document.getElementById('res-tax-saved-real').textContent = '';

    // テーブル（ヘッダー差し替え）
    const thead = document.querySelector('#yearly-table thead tr');
    thead.innerHTML = '<th>年</th><th>年間取り崩し</th><th>年末残高</th><th>累計取り崩し</th><th>状態</th>';
    const tbody = document.getElementById('table-body');
    tbody.innerHTML = '';
    tableRows.forEach(r => {
      const status = r.balance <= 0 ? '<span style="color:#e53e3e">枯渇</span>' : r.balance < startBalance * 0.2 ? '<span style="color:#ed8936">残少</span>' : '<span style="color:#38a169">健全</span>';
      const tr = document.createElement('tr');
      tr.innerHTML = `<td>${r.year}年目</td><td>${fmtMan(r.withdrawn)}</td><td>${fmtMan(r.balance)}</td><td>${fmtMan(r.totalWithdrawn)}</td><td>${status}</td>`;
      tbody.appendChild(tr);
    });

    // グラフ
    if (chartInstance) chartInstance.destroy();
    const ctx = document.getElementById('main-chart').getContext('2d');
    chartInstance = new Chart(ctx, {
      type: 'line',
      data: {
        labels,
        datasets: [
          { label: '残高推移', data: balanceData, borderColor: '#1a56db', backgroundColor: 'rgba(26,86,219,0.15)', borderWidth: 2.5, fill: true, tension: 0.3 },
          { label: '累計取り崩し額', data: withdrawData, borderColor: '#ed8936', backgroundColor: 'rgba(237,137,54,0.1)', borderWidth: 2, fill: false, tension: 0.3, borderDash: [6, 3] }
        ]
      },
      options: {
        responsive: true, maintainAspectRatio: false,
        interaction: { mode: 'index', intersect: false },
        plugins: {
          legend: { position: 'top', labels: { usePointStyle: true } },
          tooltip: { callbacks: { label: ctx => ` ${ctx.dataset.label}: ${Math.round(ctx.raw).toLocaleString()}円` } }
        },
        scales: {
          y: { ticks: { callback: v => v >= 100000000 ? (v/100000000).toFixed(1)+'億' : v >= 10000 ? (v/10000)+'万' : v } },
          x: { grid: { display: false } }
        }
      }
    });

    // 課税比較セクション非表示
    document.querySelector('.tax-compare').parentElement.style.display = 'none';

    document.getElementById('results-area').classList.remove('hidden');
    document.getElementById('results-area').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  // =========================
  // iDeCo比較モード
  // =========================

  // iDeCo一時金受取時の退職所得控除額（加入年数ベース）
  function calcRetirementDeduction(years) {
    if (years <= 20) return Math.max(800000, 400000 * years);
    return 8000000 + 700000 * (years - 20);
  }

  // 退職所得に対する所得税（分離課税・超過累進）
  function calcRetirementIncomeTax(retirementIncome) {
    if (retirementIncome <= 0) return 0;
    const brackets = [
      [1950000,  0.05,       0],
      [3300000,  0.10,   97500],
      [6950000,  0.20,  427500],
      [9000000,  0.23,  636000],
      [18000000, 0.33, 1536000],
      [40000000, 0.40, 2796000],
      [Infinity, 0.45, 4796000],
    ];
    for (const [limit, rate, deduction] of brackets) {
      if (retirementIncome <= limit) return Math.max(0, retirementIncome * rate - deduction);
    }
    return 0;
  }

  // iDeCo一時金の受取時税引後手取り計算
  // 退職所得 = (一時金 − 退職所得控除) × 1/2  ※マイナスは 0 扱い
  function calcIdecoLumpSumNet(balance, years) {
    const deduction = calcRetirementDeduction(years);
    const retirementIncome = Math.max(0, (balance - deduction) / 2);
    const incomeTax = calcRetirementIncomeTax(retirementIncome);
    const residentTax = retirementIncome * 0.10;
    const totalTax = incomeTax + residentTax;
    return { deduction, retirementIncome, incomeTax, residentTax, totalTax, net: Math.max(0, balance - totalTax) };
  }

  // 年収から所得税の限界税率を推定（給与所得控除・社会保険料・基礎控除を概算）
  function estimateMarginalTaxRate(grossIncome) {
    let employmentDeduction;
    if (grossIncome <= 1625000) employmentDeduction = 550000;
    else if (grossIncome <= 1800000) employmentDeduction = grossIncome * 0.4 - 100000;
    else if (grossIncome <= 3600000) employmentDeduction = grossIncome * 0.3 + 80000;
    else if (grossIncome <= 6600000) employmentDeduction = grossIncome * 0.2 + 440000;
    else if (grossIncome <= 8500000) employmentDeduction = grossIncome * 0.1 + 1100000;
    else employmentDeduction = 1950000;
    const socialInsurance = grossIncome * 0.15;
    const basicDeduction = 480000;
    const taxableIncome = Math.max(0, grossIncome - employmentDeduction - socialInsurance - basicDeduction);
    if (taxableIncome <= 1950000) return 0.05;
    if (taxableIncome <= 3300000) return 0.10;
    if (taxableIncome <= 6950000) return 0.20;
    if (taxableIncome <= 9000000) return 0.23;
    if (taxableIncome <= 18000000) return 0.33;
    if (taxableIncome <= 40000000) return 0.40;
    return 0.45;
  }

  // 職業区分変更時に上限とヒントを更新
  function updateIdecoLimits() {
    const jobSelect = document.getElementById('id-job');
    if (!jobSelect) return;
    const limit = parseInt(jobSelect.value);
    document.getElementById('id-job-hint').textContent = `月額上限：${limit.toLocaleString()}円`;
    document.getElementById('id-ideco-hint').textContent = `上限 ${limit.toLocaleString()}円`;
    const idecoInput = document.getElementById('id-monthly-ideco');
    idecoInput.max = limit;
    if (parseFloat(idecoInput.value) > limit) {
      idecoInput.value = limit;
    }
  }

  // 年収変更時に税率表示を更新
  function updateIdecoTaxRate() {
    const incomeInput = document.getElementById('id-income');
    if (!incomeInput) return;
    const income = (parseFloat(incomeInput.value) || 0) * 10000;
    const incomeTaxRate = estimateMarginalTaxRate(income);
    const totalRate = incomeTaxRate + 0.10;
    document.getElementById('id-rate-display').innerHTML =
      `所得税率 ${(incomeTaxRate * 100).toFixed(0)}% + 住民税 10% = <span style="font-size:1rem">合計 ${(totalRate * 100).toFixed(0)}%</span>`;
  }

  // イベントリスナーを設定（DOM読み込み済みのタイミングで実行）
  (function bindIdecoEvents() {
    try {
      const jobSel = document.getElementById('id-job');
      const incomeInp = document.getElementById('id-income');
      if (jobSel) jobSel.addEventListener('change', updateIdecoLimits);
      if (incomeInp) incomeInp.addEventListener('input', updateIdecoTaxRate);
      updateIdecoLimits();
      updateIdecoTaxRate();
    } catch(e) {
      console.warn('iDeCo init skipped:', e.message);
    }
  })();

  function calculateIdeco() {
    const idecoLimit = parseInt(document.getElementById('id-job').value);
    const income = (parseFloat(document.getElementById('id-income').value) || 0) * 10000;
    let idecoMonthly = parseFloat(document.getElementById('id-monthly-ideco').value) || 0;
    const nisaMonthly = parseFloat(document.getElementById('id-monthly-nisa').value) || 0;
    const nominalRate = (parseFloat(document.getElementById('id-rate').value) || 5) / 100;
    const rate = applyExpense(nominalRate);
    setEffectiveRateBanner(nominalRate, '想定利回り');
    const years = parseInt(document.getElementById('id-years').value) || 25;
    const monthlyRate = rate / 12;
    const CAPITAL_TAX = 0.20315;

    // 上限チェック
    if (idecoMonthly > idecoLimit) {
      alert(`iDeCo月額が上限（${idecoLimit.toLocaleString()}円）を超えています。上限に修正します。`);
      idecoMonthly = idecoLimit;
      document.getElementById('id-monthly-ideco').value = idecoLimit;
    }

    const incomeTaxRate = estimateMarginalTaxRate(income);
    const totalTaxRate = incomeTaxRate + 0.10; // 所得税 + 住民税

    // 年間節税額（iDeCo拠出による）
    const annualIdecoContribution = idecoMonthly * 12;
    const annualTaxSaving = annualIdecoContribution * totalTaxRate;

    // 各口座の月次複利シミュレーション（NISA 1,800万円上限考慮）
    const NISA_LIMIT = 18000000;
    let idecoBalance = 0;
    let nisaBalance = 0;
    let nisaUsed = 0;
    let nisaOverflowBalance = 0;
    let nisaOverflowPrincipal = 0;
    let nisaOverflowStartYear = null;
    let taxableBalance = 0; // 全額課税口座に入れた場合の比較用
    const totalMonthly = idecoMonthly + nisaMonthly;
    let cumulativeTaxSaving = 0;

    const labels = [];
    const idecoData = [];
    const nisaData = [];
    const nisaOverflowData = []; // 課税口座(オーバーフロー)税引後
    const taxableData = [];
    const savingData = [];
    const tableRows = [];

    for (let y = 1; y <= years; y++) {
      for (let mo = 0; mo < 12; mo++) {
        idecoBalance = idecoBalance * (1 + monthlyRate) + idecoMonthly;
        // NISA枠を確認
        const space = Math.max(0, NISA_LIMIT - nisaUsed);
        const toNisa = Math.min(nisaMonthly, space);
        const toOverflow = nisaMonthly - toNisa;
        if (toOverflow > 0 && nisaOverflowStartYear === null) nisaOverflowStartYear = y;
        nisaBalance = nisaBalance * (1 + monthlyRate) + toNisa;
        nisaUsed += toNisa;
        nisaOverflowBalance = nisaOverflowBalance * (1 + monthlyRate) + toOverflow;
        nisaOverflowPrincipal += toOverflow;
        taxableBalance = taxableBalance * (1 + monthlyRate) + totalMonthly;
      }
      cumulativeTaxSaving += annualTaxSaving;

      const idecoPrincipal = idecoMonthly * 12 * y;
      const nisaPrincipal = nisaMonthly * 12 * y;
      const totalPrincipal = idecoPrincipal + nisaPrincipal;
      const overflowProfit = Math.max(0, nisaOverflowBalance - nisaOverflowPrincipal);
      const overflowNet = nisaOverflowBalance - overflowProfit * CAPITAL_TAX;
      const taxableProfit = Math.max(0, taxableBalance - totalPrincipal);
      const taxableNet = taxableBalance - taxableProfit * CAPITAL_TAX;

      labels.push(y + '年後');
      idecoData.push(Math.round(idecoBalance));
      nisaData.push(Math.round(nisaBalance));
      nisaOverflowData.push(Math.round(overflowNet));
      taxableData.push(Math.round(taxableNet));
      savingData.push(Math.round(cumulativeTaxSaving));

      tableRows.push({
        year: y,
        ideco: idecoBalance,
        nisa: nisaBalance,
        nisaOverflow: nisaOverflowBalance,
        nisaOverflowNet: overflowNet,
        saving: cumulativeTaxSaving,
        total: idecoBalance + nisaBalance + overflowNet + cumulativeTaxSaving,
        taxable: taxableNet
      });
    }

    const overflowOccurred = nisaOverflowPrincipal > 0;
    const finalIdeco = idecoBalance;
    const finalNisa = nisaBalance;
    const finalOverflowBalance = nisaOverflowBalance;
    const finalOverflowProfit = Math.max(0, finalOverflowBalance - nisaOverflowPrincipal);
    const finalOverflowTax = finalOverflowProfit * CAPITAL_TAX;
    const finalOverflowNet = finalOverflowBalance - finalOverflowTax;
    const finalTaxable = taxableData[years - 1];

    // iDeCo一時金受取時の退職所得控除・課税計算
    const idecoTax = calcIdecoLumpSumNet(finalIdeco, years);
    const finalIdecoNet = idecoTax.net;

    const yourPlanTotal = finalIdecoNet + finalNisa + finalOverflowNet + cumulativeTaxSaving;
    const totalAdvantage = yourPlanTotal - finalTaxable;

    const totalPrincipal = (idecoMonthly + nisaMonthly) * 12 * years;
    const taxablePrincipal = totalPrincipal;
    const taxableGrossProfit = Math.max(0, taxableBalance - taxablePrincipal);
    const taxablePaid = taxableGrossProfit * CAPITAL_TAX;

    // 結果カードのラベルと値設定（2軸比較）
    document.getElementById('res-total').previousElementSibling.textContent = 'あなたのプラン合計';
    document.getElementById('res-total').textContent = fmt(yourPlanTotal);
    document.getElementById('res-total').nextElementSibling.textContent = `iDeCo（税引後）+ NISA + 節税`;

    document.getElementById('res-principal').previousElementSibling.textContent = '課税口座のみの場合';
    document.getElementById('res-principal').textContent = fmt(finalTaxable);
    document.getElementById('res-principal').nextElementSibling.textContent = '同額を全部課税口座へ';

    document.getElementById('res-profit').previousElementSibling.textContent = '差額（あなたのメリット）';
    document.getElementById('res-profit').textContent = '+' + fmt(totalAdvantage);
    document.getElementById('res-profit').nextElementSibling.textContent = 'プランの方がお得';

    document.getElementById('res-tax-saved').previousElementSibling.textContent = 'うち節税効果（拠出時）';
    document.getElementById('res-tax-saved').textContent = fmt(cumulativeTaxSaving);
    document.getElementById('res-tax-saved').nextElementSibling.textContent = `所得控除 ${(totalTaxRate*100).toFixed(0)}% × iDeCo拠出`;

    // 実質額の併記
    setRealValue('res-total-real', yourPlanTotal, years);
    setRealValue('res-principal-real', finalTaxable, years);
    setRealValue('res-profit-real', totalAdvantage, years);
    setRealValue('res-tax-saved-real', cumulativeTaxSaving, Math.floor(years / 2));

    // iDeCoの受取時税計算の内訳テキスト
    const idecoTaxNote = idecoTax.totalTax > 0
      ? `退職所得控除 ${fmtMan(idecoTax.deduction)}／受取時税 ${fmtMan(idecoTax.totalTax)}`
      : `退職所得控除 ${fmtMan(idecoTax.deduction)}（全額非課税）`;

    // 2カラム比較ボックス（あなたのプラン vs 課税口座のみ）
    const taxCompareSection = document.querySelector('.tax-compare');
    if (taxCompareSection) {
      taxCompareSection.parentElement.style.display = '';
      const banner = taxCompareSection.parentElement.querySelector('.savings-banner');
      if (banner) {
        banner.innerHTML = `iDeCoとNISAを使うと<br><span class="big">+${fmt(totalAdvantage)}</span><br>お得になります`;
      }
      const overflowNotice = overflowOccurred
        ? `<div style="margin:0 0 12px;padding:9px 12px;background:#fef9c3;border-left:4px solid #f59e0b;border-radius:6px;font-size:0.74rem;color:#713f12;">⚠️ ${nisaOverflowStartYear}年目からNISA生涯枠を使い切ったため、超過分は課税口座扱い</div>`
        : '';
      const overflowRow = overflowOccurred
        ? `<div style="font-size:0.78rem;display:flex;justify-content:space-between;padding:5px 0;color:#c05621;">
              <span>NISA課税口座分（税引後）</span><span style="font-weight:600">${fmt(finalOverflowNet)}</span>
            </div>`
        : '';
      // 「あなたのプラン合計」の構成割合（iDeCo手取り / NISA / 拠出時節税）
      const compNisa = finalNisa + finalOverflowNet; // NISA分（非課税＋超過分の課税口座手取り）
      const compTotal = yourPlanTotal > 0 ? yourPlanTotal : 1;
      const pctIdeco = finalIdecoNet / compTotal * 100;
      const pctNisa = compNisa / compTotal * 100;
      const pctSaving = cumulativeTaxSaving / compTotal * 100;
      taxCompareSection.innerHTML = `
        <h3 style="margin:0 0 16px;font-size:1rem;color:#2d3748;">${years}年後の最終資産の比較</h3>
        <p style="font-size:0.78rem;color:#718096;margin:-8px 0 14px;">同じ月${(idecoMonthly+nisaMonthly).toLocaleString()}円を投資した場合の比較</p>
        ${overflowNotice}
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:14px;">
          <!-- あなたのプラン -->
          <div style="padding:18px;background:linear-gradient(135deg,#ebf4ff,#e0f2fe);border-radius:12px;border:2px solid #1a56db;position:relative;">
            <div style="position:absolute;top:-10px;left:14px;background:#1a56db;color:white;padding:3px 10px;border-radius:6px;font-size:0.7rem;font-weight:700;">🌟 おすすめ</div>
            <div style="font-size:0.95rem;font-weight:800;color:#1e3a8a;margin-bottom:4px;">あなたのプラン</div>
            <div style="font-size:0.72rem;color:#718096;margin-bottom:12px;">iDeCo + NISA 併用</div>
            <div style="font-size:0.78rem;display:flex;justify-content:space-between;padding:5px 0;color:#4a5568;">
              <span>iDeCo残高（運用後）</span><span style="font-weight:600">${fmt(finalIdeco)}</span>
            </div>
            <div style="font-size:0.78rem;display:flex;justify-content:space-between;padding:5px 0;color:#c53030;background:#fef2f2;margin:2px -4px;padding:4px 4px;border-radius:4px;">
              <span>− 受取時税金（退職所得課税）</span><span style="font-weight:600">-${fmt(idecoTax.totalTax)}</span>
            </div>
            <div style="font-size:0.68rem;color:#718096;padding:2px 0 6px;border-bottom:1px dashed #cbd5e0;">
              ${idecoTaxNote}
            </div>
            <div style="font-size:0.78rem;display:flex;justify-content:space-between;padding:5px 0;color:#4a5568;margin-top:4px;">
              <span>iDeCo手取り</span><span style="font-weight:700;color:#1e3a8a">${fmt(finalIdecoNet)}</span>
            </div>
            <div style="font-size:0.78rem;display:flex;justify-content:space-between;padding:5px 0;color:#4a5568;">
              <span>NISA残高（非課税）</span><span style="font-weight:600">${fmt(finalNisa)}</span>
            </div>
            ${overflowRow}
            <div style="font-size:0.78rem;display:flex;justify-content:space-between;padding:5px 0;color:#1a56db;background:#dbeafe;margin:4px -4px;padding:5px 4px;border-radius:4px;">
              <span>+ 累計節税額（拠出時）</span><span style="font-weight:700">+${fmt(cumulativeTaxSaving)}</span>
            </div>
            <div style="margin-top:12px;padding-top:12px;border-top:2px solid #93c5fd;">
              <div style="font-size:0.72rem;color:#1a56db;font-weight:600;">実質合計</div>
              <div style="font-size:1.4rem;font-weight:800;color:#1e3a8a;">${fmt(yourPlanTotal)}</div>
            </div>
          </div>

          <!-- 課税口座のみ -->
          <div style="padding:18px;background:linear-gradient(135deg,#fef2f2,#fee2e2);border-radius:12px;border:2px solid #dc2626;">
            <div style="font-size:0.95rem;font-weight:800;color:#7f1d1d;margin-bottom:4px;">課税口座のみ</div>
            <div style="font-size:0.72rem;color:#718096;margin-bottom:12px;">iDeCo・NISAを使わない場合</div>
            <div style="font-size:0.78rem;display:flex;justify-content:space-between;padding:5px 0;color:#4a5568;">
              <span>投資元本（同額）</span><span style="font-weight:600">${fmt(taxablePrincipal)}</span>
            </div>
            <div style="font-size:0.78rem;display:flex;justify-content:space-between;padding:5px 0;color:#4a5568;">
              <span>運用益</span><span style="font-weight:600">+${fmt(taxableGrossProfit)}</span>
            </div>
            <div style="font-size:0.78rem;display:flex;justify-content:space-between;padding:5px 0;color:#c53030;background:#fee2e2;margin:4px -4px;padding:5px 4px;border-radius:4px;">
              <span>- 税金（20.315%）</span><span style="font-weight:700">-${fmt(taxablePaid)}</span>
            </div>
            <div style="margin-top:12px;padding-top:12px;border-top:2px solid #fca5a5;">
              <div style="font-size:0.72rem;color:#dc2626;font-weight:600;">税引後残高</div>
              <div style="font-size:1.4rem;font-weight:800;color:#7f1d1d;">${fmt(finalTaxable)}</div>
            </div>
          </div>
        </div>
        <div style="margin-top:16px;padding:14px 16px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;">
          <div style="font-size:0.8rem;font-weight:700;color:#334155;margin-bottom:10px;">あなたのプラン合計の内訳（構成割合）</div>
          <div style="display:flex;height:16px;border-radius:8px;overflow:hidden;background:#e2e8f0;">
            <div style="width:${pctIdeco}%;background:#0e9f6e;"></div>
            <div style="width:${pctNisa}%;background:#1a56db;"></div>
            <div style="width:${pctSaving}%;background:#f59e0b;"></div>
          </div>
          <div style="display:flex;flex-wrap:wrap;gap:12px;margin-top:8px;font-size:0.74rem;color:#475569;">
            <span><span style="display:inline-block;width:9px;height:9px;background:#0e9f6e;border-radius:2px;"></span> iDeCo（税引後） <strong>${pctIdeco.toFixed(0)}%</strong>（${fmt(finalIdecoNet)}）</span>
            <span><span style="display:inline-block;width:9px;height:9px;background:#1a56db;border-radius:2px;"></span> NISA <strong>${pctNisa.toFixed(0)}%</strong>（${fmt(compNisa)}）</span>
            <span><span style="display:inline-block;width:9px;height:9px;background:#f59e0b;border-radius:2px;"></span> 節税 <strong>${pctSaving.toFixed(0)}%</strong>（${fmt(cumulativeTaxSaving)}）</span>
          </div>
        </div>
        <div style="margin-top:12px;padding:14px;background:linear-gradient(135deg,#fef9c3,#fef3c7);border-radius:10px;text-align:center;border:1.5px solid #fbbf24;">
          <div style="font-size:0.8rem;color:#713f12;margin-bottom:4px;">💡 iDeCo・NISA活用で</div>
          <div style="font-size:1.4rem;font-weight:800;color:#92400e;">+ ${fmt(totalAdvantage)} お得</div>
          <div style="font-size:0.72rem;color:#a16207;margin-top:4px;">拠出時節税 ${fmt(cumulativeTaxSaving)} + 運用益優遇 ${fmt(totalAdvantage - cumulativeTaxSaving)}</div>
        </div>
        <div style="margin-top:10px;padding:10px 12px;background:#f1f5f9;border-radius:8px;font-size:0.72rem;color:#64748b;line-height:1.6;">
          ※ iDeCoは一時金受取を想定。退職所得控除（加入${years}年：${fmtMan(idecoTax.deduction)}）適用後、超過分の1/2が退職所得として分離課税。実際の受取方法（年金 / 一時金 / 併用）や他の退職金との合算により税額は異なります。
        </div>
      `;
    }

    // テーブルヘッダーと内容（各年のiDeCo税引後を反映）
    document.querySelector('#yearly-table thead tr').innerHTML = '<th>年</th><th>あなたのプラン<br><span style="font-weight:400;font-size:0.7rem;color:#718096">(iDeCo税引後+NISA+節税)</span></th><th>課税口座のみ</th><th>差額</th><th>内訳：節税</th>';
    const tbody = document.getElementById('table-body');
    tbody.innerHTML = '';
    tableRows.forEach(r => {
      // 各年時点で一時金受取した場合のiDeCo税引後を算出
      const idecoNetY = calcIdecoLumpSumNet(r.ideco, r.year).net;
      const totalY = idecoNetY + r.nisa + r.nisaOverflowNet + r.saving;
      const diff = totalY - r.taxable;
      const diffStyle = diff >= 0 ? 'color:#16a34a;font-weight:700' : 'color:#dc2626;font-weight:700';
      const tr = document.createElement('tr');
      tr.innerHTML = `<td>${r.year}年後</td><td style="font-weight:600">${fmtMan(totalY)}</td><td>${fmtMan(r.taxable)}</td><td style="${diffStyle}">+${fmtMan(diff)}</td><td style="color:#1a56db">+${fmtMan(r.saving)}</td>`;
      tbody.appendChild(tr);
    });

    // グラフ（各年のiDeCo税引後で描画）
    if (chartInstance) chartInstance.destroy();
    const ctx = document.getElementById('main-chart').getContext('2d');
    const yourPlanData = idecoData.map((v, i) => calcIdecoLumpSumNet(v, i + 1).net + nisaData[i] + savingData[i]);
    chartInstance = new Chart(ctx, {
      type: 'line',
      data: {
        labels,
        datasets: [
          { label: 'あなたのプラン（iDeCo+NISA+節税）', data: yourPlanData, borderColor: '#1a56db', backgroundColor: 'rgba(26,86,219,0.18)', borderWidth: 3, fill: true, tension: 0.3 },
          { label: '課税口座のみ（税引後）', data: taxableData, borderColor: '#dc2626', backgroundColor: 'rgba(220,38,38,0.12)', borderWidth: 3, fill: true, tension: 0.3 },
          { label: 'うち節税効果（累計）', data: savingData, borderColor: '#f59e0b', backgroundColor: 'transparent', borderWidth: 1.5, borderDash: [4, 3], fill: false, tension: 0, pointRadius: 0 }
        ]
      },
      options: {
        responsive: true, maintainAspectRatio: false,
        interaction: { mode: 'index', intersect: false },
        plugins: {
          legend: { position: 'top', labels: { usePointStyle: true } },
          tooltip: { callbacks: { label: ctx => ` ${ctx.dataset.label}: ${Math.round(ctx.raw).toLocaleString()}円` } }
        },
        scales: {
          y: { ticks: { callback: v => v >= 100000000 ? (v/100000000).toFixed(1)+'億' : v >= 10000 ? (v/10000)+'万' : v } },
          x: { grid: { display: false } }
        }
      }
    });

    document.getElementById('results-area').classList.remove('hidden');
    document.getElementById('results-area').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  // =========================
  // ライフプラン全体モード
  // =========================
  function calculateFullLife() {
    const ageStart = parseInt(document.getElementById('fl-age-start').value) || 40;
    const ageRetire = parseInt(document.getElementById('fl-age-retire').value) || 65;
    const ageEnd = parseInt(document.getElementById('fl-age-end').value) || 95;

    if (ageRetire <= ageStart) {
      alert('取り崩し開始年齢は現在の年齢より後にしてください。');
      return;
    }
    if (ageEnd <= ageRetire) {
      alert('終了年齢は取り崩し開始年齢より後にしてください。');
      return;
    }

    const monthlyAcc = parseFloat(document.getElementById('fl-monthly').value) || 0;
    const nominalRateAcc = (parseFloat(document.getElementById('fl-rate-acc').value) || 5) / 100;
    const rateAcc = applyExpense(nominalRateAcc);
    setEffectiveRateBanner(nominalRateAcc, '積立期の利回り');
    const currentBalance = (parseFloat(document.getElementById('fl-current').value) || 0) * 10000;
    let currentPrincipal = (parseFloat(document.getElementById('fl-current-principal').value) || 0) * 10000;
    if (currentPrincipal === 0 && currentBalance > 0) currentPrincipal = currentBalance;
    if (currentPrincipal > currentBalance) currentPrincipal = currentBalance;
    const nominalRateDraw = (parseFloat(document.getElementById('fl-rate-draw').value) || 3) / 100;
    const rateDraw = applyExpense(nominalRateDraw);
    const monthlyRateAcc = rateAcc / 12;
    const monthlyRateDraw = rateDraw / 12;
    const TAX_RATE = 0.20315;

    const accYears = ageRetire - ageStart;
    const drawYears = ageEnd - ageRetire;

    // フェーズ1：積立期（共通関数 simulateAccumulation に委譲）
    // ライフプランは枠の内訳を持たないため、全額つみたて枠扱い（生涯1,800万のみで管理）
    const accSim = simulateAccumulation({
      monthlyTsumitate: monthlyAcc,
      monthlySeichou: 0,
      years: accYears,
      monthlyRate: monthlyRateAcc,
      startBalance: currentBalance,
      startPrincipal: currentPrincipal,
      trackPureTaxable: false,
      taxRate: TAX_RATE
    });

    const labels = [];
    const balanceData = []; // 手取り合計
    const nisaOnlyData = [];
    const overflowOnlyData = [];
    const principalData = [];
    const phaseData = [];
    const tableRows = [];

    accSim.yearly.forEach(r => {
      const age = ageStart + r.year;
      labels.push(age + '歳');
      balanceData.push(Math.round(r.yourPlanNet));
      nisaOnlyData.push(Math.round(r.nisaBalance));
      overflowOnlyData.push(Math.round(r.overflowNet));
      principalData.push(Math.round(r.principal));
      phaseData.push('積立');
      tableRows.push({
        age, phase: '積立',
        nisaBalance: r.nisaBalance, overflowBalance: r.overflowBalance, overflowNet: r.overflowNet,
        balance: r.yourPlanNet,
        principal: r.principal,
        cashFlow: monthlyAcc * 12,
        totalWithdrawn: 0
      });
    });

    let nisaBalance = accSim.nisaBalance;
    const overflowBalance = accSim.overflowBalance;
    const overflowPrincipal = accSim.overflowPrincipal;
    const overflowStartAge = (accSim.overflowStartYear != null) ? ageStart + accSim.overflowStartYear : null;
    const totalInvested = accSim.yearly.length ? accSim.yearly[accSim.yearly.length - 1].principal : currentPrincipal;

    const overflowOccurred = overflowPrincipal > 0;
    const balanceAtRetire = balanceData[accYears - 1] || nisaBalance;
    const totalInvestedFinal = totalInvested;

    // フェーズ2：取り崩し期（共通関数 simulateDrawdown に委譲）
    const drawSim = simulateDrawdown({
      startBalance: balanceAtRetire,
      years: drawYears,
      monthlyRate: monthlyRateDraw,
      mode: flDrawMode,
      fixedMonthly: (flDrawMode === 'fixed') ? (parseFloat(document.getElementById('fl-monthly-draw').value) || 0) : 0,
      annualRate: (flDrawMode === 'rate') ? ((parseFloat(document.getElementById('fl-draw-rate').value) || 4) / 100) : 0
    });
    const firstYearMonthlyDraw = drawSim.firstYearMonthly; // サマリー表示用（定率は初年度の月額）
    const totalWithdrawn = drawSim.totalWithdrawn;
    const depletedAge = (drawSim.depletedYear != null) ? (ageRetire + drawSim.depletedYear) : null;
    drawSim.yearly.forEach(r => {
      const age = ageRetire + r.year;
      labels.push(age + '歳');
      balanceData.push(Math.round(r.balance));
      nisaOnlyData.push(null);
      overflowOnlyData.push(null);
      principalData.push(Math.round(totalInvestedFinal));
      phaseData.push('取り崩し');
      tableRows.push({
        age, phase: '取り崩し',
        nisaBalance: null, overflowBalance: null, overflowNet: null,
        balance: r.balance,
        principal: totalInvestedFinal,
        cashFlow: -r.withdrawn,
        totalWithdrawn: r.totalWithdrawn
      });
    });

    const finalBalance = balanceData[balanceData.length - 1];

    // 結果カードのラベルと値を設定
    document.getElementById('res-total').previousElementSibling.textContent = '退職時の資産';
    document.getElementById('res-total').textContent = fmt(balanceAtRetire);
    document.getElementById('res-total').nextElementSibling.textContent = overflowOccurred ? `${ageRetire}歳時点（税引後）` : `${ageRetire}歳時点`;

    document.getElementById('res-principal').previousElementSibling.textContent = depletedAge ? '資産枯渇年齢' : `${ageEnd}歳時点の残高`;
    document.getElementById('res-principal').textContent = depletedAge ? `${depletedAge}歳で枯渇` : fmt(finalBalance);
    document.getElementById('res-principal').nextElementSibling.textContent = depletedAge ? '想定より早く尽きます' : '想定期間を生き延びます';

    document.getElementById('res-profit').previousElementSibling.textContent = '累計取り崩し額';
    document.getElementById('res-profit').textContent = fmt(totalWithdrawn);
    document.getElementById('res-profit').nextElementSibling.textContent = '老後の生活資金として';

    document.getElementById('res-tax-saved').previousElementSibling.textContent = flDrawMode === 'rate' ? '初年度の月取り崩し' : '月あたり取り崩し';
    document.getElementById('res-tax-saved').textContent = Math.round(firstYearMonthlyDraw).toLocaleString() + '円';
    document.getElementById('res-tax-saved').nextElementSibling.textContent = '取り崩し額';

    // 実質額の併記
    setRealValue('res-total-real', balanceAtRetire, accYears); // 退職時の購買力
    if (depletedAge) {
      document.getElementById('res-principal-real').textContent = '';
    } else {
      setRealValue('res-principal-real', finalBalance, accYears + drawYears);
    }
    setRealValue('res-profit-real', totalWithdrawn, accYears + Math.floor(drawYears / 2));
    // 月取り崩し額：取り崩し開始時の実質購買力（定率は初年度月額ベース）
    if (getInflationRate() > 0 && accYears > 0) {
      const realMonthly = toRealValue(firstYearMonthlyDraw, accYears);
      document.getElementById('res-tax-saved-real').textContent = `${ageRetire}歳時の購買力 ≈ 月${Math.round(realMonthly).toLocaleString()}円相当`;
    } else {
      document.getElementById('res-tax-saved-real').textContent = '';
    }

    // 上限超過の警告バナー（オーバーフロー発生時）
    const tcEl = document.querySelector('.tax-compare');
    if (tcEl) {
      if (overflowOccurred) {
        tcEl.parentElement.style.display = '';
        const sbEl = document.querySelector('.savings-banner');
        if (sbEl) sbEl.innerHTML = `積立期に<br><span class="big">${fmt(overflowPrincipal)}</span><br>が課税口座扱いになりました`;
        tcEl.innerHTML = `
          <h3 style="margin:0 0 10px;font-size:1rem;color:#2d3748;">積立期のNISA上限超過について</h3>
          <div style="margin:0 0 14px;padding:10px 12px;background:#fef9c3;border-left:4px solid #f59e0b;border-radius:6px;font-size:0.8rem;color:#713f12;">
            ⚠️ ${overflowStartAge ? overflowStartAge + '歳から' : '開始時から'}NISA生涯枠1,800万円を使い切ったため、超過分は課税口座（特定口座）扱いで計算しています
          </div>
          <div style="display:grid;grid-template-columns:repeat(2,1fr);gap:12px;">
            <div style="padding:14px;background:#ebf4ff;border-radius:10px;border:2px solid #1a56db;">
              <div style="font-size:0.78rem;color:#1a56db;font-weight:700;margin-bottom:6px;">NISA分（${ageRetire}歳時点）</div>
              <div style="font-size:1.1rem;font-weight:800;color:#1e3a8a;">${fmt(nisaBalance)}</div>
              <div style="font-size:0.7rem;color:#718096;margin-top:4px;">運用益も非課税</div>
            </div>
            <div style="padding:14px;background:#fef2f2;border-radius:10px;border:2px solid #dc2626;">
              <div style="font-size:0.78rem;color:#dc2626;font-weight:700;margin-bottom:6px;">課税口座分（${ageRetire}歳時点・税引後）</div>
              <div style="font-size:1.1rem;font-weight:800;color:#7f1d1d;">${fmt(balanceAtRetire - nisaBalance)}</div>
              <div style="font-size:0.7rem;color:#718096;margin-top:4px;">運用益に20.315%課税</div>
            </div>
          </div>
        `;
      } else {
        tcEl.parentElement.style.display = 'none';
      }
    }

    // テーブルヘッダー差し替え
    document.querySelector('#yearly-table thead tr').innerHTML = overflowOccurred
      ? '<th>年齢</th><th>フェーズ</th><th>収支</th><th>NISA</th><th>課税口座<br><span style="font-weight:400;font-size:0.7rem;color:#718096">(税引後)</span></th><th>合計手取り</th>'
      : '<th>年齢</th><th>フェーズ</th><th>収支</th><th>資産残高</th><th>累計取り崩し</th>';
    const tbody = document.getElementById('table-body');
    tbody.innerHTML = '';
    tableRows.forEach(r => {
      const phaseStyle = r.phase === '積立' ? 'style="color:#1a56db;font-weight:600"' : 'style="color:#c05621;font-weight:600"';
      const cashStyle = r.cashFlow >= 0 ? 'style="color:#38a169"' : 'style="color:#e53e3e"';
      const cashFmt = (r.cashFlow >= 0 ? '+' : '') + fmtMan(r.cashFlow);
      const balanceStyle = r.balance <= 0 ? 'style="color:#e53e3e;font-weight:700"' : '';
      const tr = document.createElement('tr');
      if (overflowOccurred) {
        const nisaCell = r.phase === '積立' ? `<td style="color:#1a56db">${fmtMan(r.nisaBalance)}</td>` : '<td style="color:#a0aec0">-</td>';
        const overCell = r.phase === '積立' ? `<td style="color:${r.overflowBalance > 0 ? '#c05621' : '#a0aec0'}">${r.overflowBalance > 0 ? fmtMan(r.overflowNet) : '-'}</td>` : '<td style="color:#a0aec0">-</td>';
        tr.innerHTML = `<td>${r.age}歳</td><td ${phaseStyle}>${r.phase}</td><td ${cashStyle}>${cashFmt}</td>${nisaCell}${overCell}<td ${balanceStyle} style="font-weight:700">${fmtMan(r.balance)}</td>`;
      } else {
        tr.innerHTML = `<td>${r.age}歳</td><td ${phaseStyle}>${r.phase}</td><td ${cashStyle}>${cashFmt}</td><td ${balanceStyle}>${fmtMan(r.balance)}</td><td>${fmtMan(r.totalWithdrawn)}</td>`;
      }
      tbody.appendChild(tr);
    });

    // グラフ：積立期と取り崩し期で色を分ける
    if (chartInstance) chartInstance.destroy();
    const ctx = document.getElementById('main-chart').getContext('2d');

    // データを2フェーズに分割（重なる転換点を共有）
    const accBalanceData = balanceData.map((v, i) => phaseData[i] === '積立' ? v : (i === accYears ? v : null));
    const drawBalanceData = balanceData.map((v, i) => phaseData[i] === '取り崩し' ? v : (i === accYears - 1 ? v : null));

    chartInstance = new Chart(ctx, {
      type: 'line',
      data: {
        labels,
        datasets: [
          {
            label: '積立期の資産',
            data: accBalanceData,
            borderColor: '#1a56db',
            backgroundColor: 'rgba(26,86,219,0.15)',
            borderWidth: 2.5,
            fill: true,
            tension: 0.3,
            spanGaps: false
          },
          {
            label: '取り崩し期の資産',
            data: drawBalanceData,
            borderColor: '#c05621',
            backgroundColor: 'rgba(237,137,54,0.15)',
            borderWidth: 2.5,
            fill: true,
            tension: 0.3,
            spanGaps: false
          },
          {
            label: '累計投資元本',
            data: principalData,
            borderColor: '#a0aec0',
            backgroundColor: 'transparent',
            borderWidth: 1.5,
            borderDash: [4, 3],
            fill: false,
            tension: 0,
            pointRadius: 0
          }
        ]
      },
      options: {
        responsive: true, maintainAspectRatio: false,
        interaction: { mode: 'index', intersect: false },
        plugins: {
          legend: { position: 'top', labels: { usePointStyle: true, font: { size: 12 } } },
          tooltip: {
            callbacks: {
              label: ctx => ctx.raw === null ? null : ` ${ctx.dataset.label}: ${Math.round(ctx.raw).toLocaleString()}円`,
              title: items => items[0].label + `（${phaseData[items[0].dataIndex]}期）`
            }
          }
        },
        scales: {
          y: { ticks: { callback: v => v >= 100000000 ? (v/100000000).toFixed(1)+'億' : v >= 10000 ? (v/10000)+'万' : v } },
          x: { grid: { display: false } }
        }
      }
    });

    // 注：tax-compareの表示制御は上部のoverflow判定で済んでいるためここでは触らない

    document.getElementById('results-area').classList.remove('hidden');
    document.getElementById('results-area').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  // 初期枠表示
  updateLimits();

  // ===== イベントバインド =====
  // 旧 onclick 属性を data-* 属性 + addEventListener に置き換え
  // （CSP の script-src から 'unsafe-inline' を排除するため）
  document.querySelectorAll('[data-sim-mode]').forEach(el => {
    el.addEventListener('click', () => setSimMode(el.dataset.simMode));
  });
  document.querySelectorAll('[data-mode]').forEach(el => {
    el.addEventListener('click', () => setMode(el.dataset.mode));
  });
  document.querySelectorAll('[data-dd-mode]').forEach(el => {
    el.addEventListener('click', (e) => {
      if (e.target.closest('.tip')) return; // ツールチップ（?）のクリックは無視
      setDrawdownMode(el.dataset.ddMode);
    });
  });
  document.querySelectorAll('[data-fl-mode]').forEach(el => {
    el.addEventListener('click', () => setFlDrawMode(el.dataset.flMode));
  });
  const CALC_ACTIONS = { calculate, calculateGoal, calculateDrawdown, calculateFullLife, calculateIdeco };
  document.querySelectorAll('[data-action]').forEach(el => {
    el.addEventListener('click', () => {
      const fn = CALC_ACTIONS[el.dataset.action];
      if (typeof fn === 'function') fn();
    });
  });

  // ===== 入力値の保存・復元（localStorage）=====
  // 全 input / select の値を保存し、次回アクセス時に復元する。
  const STORAGE_KEY = 'nisa-simulator-inputs-v1';
  function saveInputs() {
    try {
      const data = {};
      document.querySelectorAll('input, select').forEach(el => {
        if (el.id) data[el.id] = el.value;
      });
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch (e) { /* localStorage 不可環境（プライベートbrowsing等）は無視 */ }
  }
  function restoreInputs() {
    let data;
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      data = JSON.parse(raw);
    } catch (e) { return; }
    if (!data) return;
    Object.keys(data).forEach(id => {
      const el = document.getElementById(id);
      if (el && data[id] != null) el.value = data[id];
    });
    // 復元値で各種表示（枠・円換算・プリセット選択・iDeCo上限など）を同期
    document.querySelectorAll('input, select').forEach(el => {
      el.dispatchEvent(new Event('input', { bubbles: true }));
      el.dispatchEvent(new Event('change', { bubbles: true }));
    });
  }
  document.querySelectorAll('input, select').forEach(el => {
    el.addEventListener('change', saveInputs);
  });
  restoreInputs();
