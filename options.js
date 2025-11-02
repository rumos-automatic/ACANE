document.addEventListener('DOMContentLoaded', () => {
    // タブ切り替え機能
    function setupTabNavigation() {
      const navItems = document.querySelectorAll('.nav-item');
      const tabContents = document.querySelectorAll('.tab-content');
      
      navItems.forEach(navItem => {
        navItem.addEventListener('click', () => {
          const targetTab = navItem.getAttribute('data-tab');
          
          // アクティブなナビを更新
          navItems.forEach(item => item.classList.remove('active'));
          navItem.classList.add('active');
          
          // タブコンテンツを切り替え
          tabContents.forEach(content => {
            content.classList.remove('active');
            if (content.getAttribute('data-tab') === targetTab) {
              content.classList.add('active');
            }
          });
          
          // タブ切り替え時の処理
          if (targetTab === 'buttons') {
            setTimeout(() => {
              updateButtonPreview();
            }, 100);
          }
        });
      });
    }
    
    // 初期化
    setupTabNavigation();
    
    // デフォルトのボタン設定
    const defaultButtons = [
      {
        name: 'JP',
        urlPrefix: 'https://www.amazon.co.jp/dp/',
        urlSuffix: '?th=1&psc=1',
        icon: '🇯🇵'
      },
      {
        name: 'US',
        urlPrefix: 'https://www.amazon.com/dp/',
        urlSuffix: '?th=1&psc=1',
        icon: '🇺🇸'
      },
      {
        name: 'Yahoo!',
        urlPrefix: 'https://shopping.yahoo.co.jp/search?p=',
        urlSuffix: '&prom=1&X=2&sc_i=shp_pc_search_sort_sortitem',
        icon: 'Y!'
      },
      {
        name: 'Keepa',
        urlPrefix: 'https://keepa.com/#!product/1-',
        urlSuffix: '',
        icon: '📊'
      }
    ];
  
    // デフォルトのスタイル設定
    const defaultStyles = {
      backgroundColor: '#293E47',
      textColor: '#FFFFFF',
      borderRadius: 4,
      buttonSize: 'medium'
    };
    
    // デフォルトのASIN表示ウィンドウ設定
    const defaultAsinDisplay = {
      enabled: true,
      left: 20,
      top: 60,
      theme: 'classic'
    };
  
    // 設定を読み込む
    chrome.storage.sync.get(['buttons', 'buttonStyles', 'asinDisplaySettings'], (data) => {
    const buttons = data.buttons || defaultButtons;
    const styles = data.buttonStyles || defaultStyles;
    const asinDisplaySettings = data.asinDisplaySettings || defaultAsinDisplay;
      
    // デバッグ用：読み込まれたデータをログ出力
    console.log('読み込まれたボタンデータ:', buttons);
    
    // ボタン設定を表示
    const buttonsContainer = document.getElementById('buttons-container');
    buttons.forEach((button, index) => {
      const buttonElement = createButtonElement(button, index);
      buttonsContainer.appendChild(buttonElement);
    });
  
  
  // スライダーの値を更新する関数
  function setupSliders() {
    const sliders = [
      { id: 'hover-opacity', suffix: '%', multiplier: 100 },
      { id: 'shadow-intensity', suffix: 'px', multiplier: 1 },
      { id: 'hover-lift', suffix: 'px', multiplier: 1 }
    ];
    
    sliders.forEach(slider => {
      const input = document.getElementById(slider.id);
      if (input) {
        const updateValue = () => {
          const value = Math.round(input.value * slider.multiplier);
          const valueDisplay = input.parentElement.querySelector('.slider-value');
          if (valueDisplay) {
            valueDisplay.textContent = value + slider.suffix;
          }
        };
        
        input.addEventListener('input', updateValue);
        updateValue(); // 初期値を設定
      }
    });
  }
  
      // スタイル設定を表示
      document.getElementById('background-color').value = styles.backgroundColor;
      document.getElementById('text-color').value = styles.textColor;
      document.getElementById('border-radius').value = styles.borderRadius;
      document.getElementById('button-size').value = styles.buttonSize;
      
      // ASIN表示ウィンドウ設定を表示
      document.getElementById('asin-display-enabled').value = asinDisplaySettings.enabled.toString();
      document.getElementById('asin-display-left').value = asinDisplaySettings.left;
      document.getElementById('asin-display-top').value = asinDisplaySettings.top;
      
      // テーマ設定を表示
      const themeRadio = document.querySelector(`input[name="asin-theme"][value="${asinDisplaySettings.theme || 'classic'}"]`);
      if (themeRadio) {
        themeRadio.checked = true;
      }
  
      // スライダーをセットアップ
      setupSliders();
      
      // テーマ選択機能をセットアップ
      setupThemeSelection();
      
      // ボタンプレビューを初期表示
      updateButtonPreview();
    });
  
    // ボタン追加イベント
    document.getElementById('add-button').addEventListener('click', () => {
      const buttonsContainer = document.getElementById('buttons-container');
      const newButton = {
        name: '',
        urlPrefix: '',
        urlSuffix: '',
        icon: ''
      };
      const buttonElement = createButtonElement(newButton, buttonsContainer.children.length);
      buttonsContainer.appendChild(buttonElement);
      updateButtonPreview();
    });
  
    // リセットボタンイベント
    document.getElementById('reset-defaults').addEventListener('click', () => {
      if (confirm('設定をデフォルトに戻しますか？')) {
        chrome.storage.sync.set({
          buttons: defaultButtons,
          buttonStyles: defaultStyles,
          asinDisplaySettings: defaultAsinDisplay
        }, () => {
          location.reload();
        });
      }
    });
  
    // 保存ボタンイベント
    document.getElementById('save-settings').addEventListener('click', saveSettings);
  
    // スタイル変更イベント（プレビュー機能は削除済み）
    // document.querySelectorAll('.style-input').forEach...

  });
  
  // 入力値のサニタイズ関数
  function sanitizeInput(input) {
    // HTML特殊文字をエスケープ
    return input
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  }
  
  // URL用のサニタイズ関数（基本的なXSS対策のみ）
  function sanitizeUrl(url) {
    // scriptタグやjavascript:スキームを除去
    return url
      .replace(/<script[^>]*>.*?<\/script>/gi, '')
      .replace(/javascript:/gi, '')
      .replace(/on\w+\s*=/gi, '');
  }
  
  // HTMLエンティティをデコードする関数
  function decodeHtmlEntities(str) {
    const textarea = document.createElement('textarea');
    textarea.innerHTML = str;
    return textarea.value;
  }
  
  // ボタン要素作成関数
  function createButtonElement(button, index) {
    const div = document.createElement('div');
    div.className = 'button-config';
    div.setAttribute('data-index', index);
    
    // HTMLを直接設定する代わりに、要素を個別に作成
    const buttonHeader = document.createElement('div');
    buttonHeader.className = 'button-header';
    
    const span = document.createElement('span');
    span.textContent = `ボタン ${index + 1}`;
    buttonHeader.appendChild(span);
    
    const deleteBtn = document.createElement('button');
    deleteBtn.className = 'delete-button';
    deleteBtn.setAttribute('data-index', index);
    deleteBtn.textContent = '削除';
    buttonHeader.appendChild(deleteBtn);
    
    div.appendChild(buttonHeader);
    
    // 各入力フィールドを作成
    const fields = [
      { label: '名前:', className: 'name-input', value: button.name, placeholder: 'ボタン名', sanitize: true },
      { label: 'アイコン:', className: 'icon-input', value: button.icon, placeholder: '絵文字やテキスト', sanitize: true },
      { label: 'URL前半:', className: 'url-prefix-input', value: button.urlPrefix, placeholder: 'https://example.com/', sanitize: false },
      { label: 'URL後半:', className: 'url-suffix-input', value: button.urlSuffix, placeholder: '?param=value', sanitize: false }
    ];
    
    fields.forEach(field => {
      const inputGroup = document.createElement('div');
      inputGroup.className = 'input-group';
      
      const label = document.createElement('label');
      label.textContent = field.label;
      inputGroup.appendChild(label);
      
      const input = document.createElement('input');
      input.type = 'text';
      input.className = field.className;
      // URLフィールドはエスケープせずに直接値を設定
      input.value = field.sanitize ? sanitizeInput(field.value || '') : decodeHtmlEntities(field.value || '');
      input.placeholder = field.placeholder;
      inputGroup.appendChild(input);
      
      div.appendChild(inputGroup);
    });
    
    // 削除ボタンイベント
    deleteBtn.addEventListener('click', () => {
      if (document.querySelectorAll('.button-config').length > 1) {
        div.remove();
        updateButtonIndices();
        updateButtonPreview();
      } else {
        alert('少なくとも1つのボタンが必要です。');
      }
    });
    
    // 入力変更イベント（ボタンプレビューのみ更新）
    div.querySelectorAll('input').forEach(input => {
      input.addEventListener('input', updateButtonPreview);
    });
    
    return div;
  }
  
  // ボタンのインデックスを更新
  function updateButtonIndices() {
    const buttons = document.querySelectorAll('.button-config');
    buttons.forEach((button, index) => {
      button.setAttribute('data-index', index);
      const header = button.querySelector('.button-header span');
      if (header) {
        header.textContent = `ボタン ${index + 1}`;
      }
    });
  }
  
  // ボタンプレビュー更新関数（ボタン設定タブ専用）
  function updateButtonPreview() {
    const preview = document.getElementById('button-preview');
    if (!preview) return; // プレビュー要素がない場合は何もしない
    
    const backgroundColor = document.getElementById('background-color').value;
    const textColor = document.getElementById('text-color').value;
    const borderRadius = document.getElementById('border-radius').value;
    const buttonSize = document.getElementById('button-size').value;
    
    // 現在選択されているテーマを取得
    const selectedTheme = document.querySelector('input[name="asin-theme"]:checked');
    const currentTheme = selectedTheme ? selectedTheme.value : 'classic';
  
    preview.innerHTML = '';
    
    const buttonConfigs = document.querySelectorAll('.button-config');
    if (buttonConfigs.length === 0) {
      preview.innerHTML = '<p style="color: rgba(255, 255, 255, 0.6); font-style: italic;">ボタンが設定されていません</p>';
      return;
    }
    
    buttonConfigs.forEach((config, index) => {
      const name = config.querySelector('.name-input').value || 'ボタン名未設定';
      const icon = config.querySelector('.icon-input').value || '🔗';
      const urlPrefix = config.querySelector('.url-prefix-input').value || '';
      const urlSuffix = config.querySelector('.url-suffix-input').value || '';

      const button = document.createElement('button');
      button.className = 'preview-button';
      button.setAttribute('data-config-index', index);
      button.setAttribute('data-url-prefix', urlPrefix);
      button.setAttribute('data-url-suffix', urlSuffix);
      button.draggable = true;
      
      // URL情報とドラッグ可能であることをtooltipで表示
      const urlInfo = (urlPrefix || urlSuffix) ? `URL前半: ${urlPrefix}\nURL後半: ${urlSuffix}\n例: ${urlPrefix}B07XXXXX${urlSuffix}\n\n` : '';
      button.title = `${urlInfo}ドラッグして並び順を変更できます`;
      
      button.innerHTML = `
        <span class="preview-icon">${icon}</span>
        <span class="preview-text">${name}</span>
      `;
      
      // テーマに応じたスタイル適用
      if (currentTheme === 'classic') {
        // Classicテーマ：カスタム設定を完全に適用
        button.style.backgroundColor = backgroundColor;
        button.style.color = textColor;
        button.style.borderRadius = `${borderRadius}px`;
      } else {
        // その他のテーマ：テーマベースのスタイル
        applyThemeToPreviewButton(button, currentTheme);
        
        // 角丸のみカスタマイズ適用
        if (borderRadius != 4) {
          button.style.borderRadius = `${borderRadius}px`;
        }
      }
  
      // サイズは全テーマ共通で適用
      switch (buttonSize) {
        case 'small':
          button.style.padding = '6px 10px';
          button.style.fontSize = '12px';
          break;
        case 'large':
          button.style.padding = '10px 16px';
          button.style.fontSize = '16px';
          break;
        default:
          button.style.padding = '8px 12px';
          button.style.fontSize = '14px';
      }
  
      preview.appendChild(button);
    });
    
    // プレビューボタンにドラッグイベントを設定（ハンドルなし版）
    setupPreviewDragEvents();
  }
  
  // プレビューボタンのドラッグ＆ドロップ機能（感度改善版）
  function setupPreviewDragEvents() {
    const preview = document.getElementById('button-preview');
    if (!preview) return;
    
    let draggedElement = null;
    let draggedIndex = null;
    let dragThrottleTimeout = null;
    
    // 感度設定：この値を調整することで感度をコントロール
    const DRAG_SENSITIVITY_DELAY = 120; // ミリ秒（元は0ms）
    const DRAG_THRESHOLD_RATIO = 0.25; // 判定範囲（元は0.5）
    
    const buttons = preview.querySelectorAll('.preview-button');
    
    buttons.forEach(button => {
      button.addEventListener('dragstart', (e) => {
        draggedElement = button;
        draggedIndex = parseInt(button.getAttribute('data-config-index'));
        button.classList.add('dragging');
        e.dataTransfer.effectAllowed = 'move';
        e.dataTransfer.setDragImage(button, e.offsetX, e.offsetY);
        
        // ドラッグ開始時にスロットルをクリア
        if (dragThrottleTimeout) {
          clearTimeout(dragThrottleTimeout);
          dragThrottleTimeout = null;
        }
      });
      
      button.addEventListener('dragend', (e) => {
        button.classList.remove('dragging');
        // ドラッグ終了時にスロットルをクリア
        if (dragThrottleTimeout) {
          clearTimeout(dragThrottleTimeout);
          dragThrottleTimeout = null;
        }
      });
      
      button.addEventListener('dragover', (e) => {
        if (e.preventDefault) {
          e.preventDefault();
        }
        e.dataTransfer.dropEffect = 'move';
        
        // スロットリング処理：前回の処理がまだ完了していない場合はスキップ
        if (dragThrottleTimeout) {
          return;
        }
        
        // 遅延処理で感度を下げる
        dragThrottleTimeout = setTimeout(() => {
          const afterElement = getDragAfterElement(preview, e.clientX);
          if (afterElement == null) {
            preview.appendChild(draggedElement);
          } else {
            preview.insertBefore(draggedElement, afterElement);
          }
          dragThrottleTimeout = null;
        }, DRAG_SENSITIVITY_DELAY);
      });
      
      button.addEventListener('drop', (e) => {
        if (e.stopPropagation) {
          e.stopPropagation();
        }
        
        // ドロップ時にスロットルをクリア
        if (dragThrottleTimeout) {
          clearTimeout(dragThrottleTimeout);
          dragThrottleTimeout = null;
        }
        
        // プレビューの並び順に合わせて設定パネルを並び替え
        reorderButtonConfigs();
        
        // 並び替え後に自動保存のオプション（コメントアウトされているので必要に応じて有効化）
        // saveSettings();
      });
    });
  }
  
  // ドラッグ中の要素の位置を取得（水平方向・感度改善版）
  function getDragAfterElement(container, x) {
    const draggableElements = [...container.querySelectorAll('.preview-button:not(.dragging)')];
    
    // より厳しい判定を使用（端により近づかないと入れ替わらない）
    const DRAG_THRESHOLD_RATIO = 0.25; // 元は0.5
    
    return draggableElements.reduce((closest, child) => {
      const box = child.getBoundingClientRect();
      const offset = x - box.left - box.width * DRAG_THRESHOLD_RATIO;
      
      if (offset < 0 && offset > closest.offset) {
        return { offset: offset, element: child };
      } else {
        return closest;
      }
    }, { offset: Number.NEGATIVE_INFINITY }).element;
  }
  
  // プレビューの並び順に合わせて設定パネルを並び替え
  function reorderButtonConfigs() {
    const preview = document.getElementById('button-preview');
    const container = document.getElementById('buttons-container');
    
    if (!preview || !container) return;
    
    const previewButtons = preview.querySelectorAll('.preview-button');
    const configElements = [...container.querySelectorAll('.button-config')];
    
    // 現在の設定値を保持
    const configData = configElements.map(element => ({
      name: element.querySelector('.name-input').value,
      icon: element.querySelector('.icon-input').value,
      urlPrefix: element.querySelector('.url-prefix-input').value,
      urlSuffix: element.querySelector('.url-suffix-input').value
    }));
    
    // プレビューボタンの順番に従って設定データを並び替え
    const reorderedData = [];
    previewButtons.forEach(button => {
      const index = parseInt(button.getAttribute('data-config-index'));
      if (!isNaN(index) && configData[index]) {
        reorderedData.push(configData[index]);
      }
    });
    
    // 設定パネルをクリアして再作成
    container.innerHTML = '';
    reorderedData.forEach((data, index) => {
      const buttonElement = createButtonElement(data, index);
      container.appendChild(buttonElement);
    });
    
    // プレビューを更新（インデックスを再設定）
    updateButtonPreview();
    
    // デバッグ用
    console.log('並び替え後の設定:', reorderedData);
  }
  
  // プレビューボタンにテーマを適用する関数
  function applyThemeToPreviewButton(button, theme) {
    // 既存のテーマクラスを削除
    button.className = 'preview-button';
    
    switch(theme) {
      case 'modern':
        button.style.background = 'linear-gradient(135deg, #667eea, #764ba2)';
        button.style.color = 'white';
        button.style.border = '1px solid rgba(255, 255, 255, 0.25)';
        button.style.boxShadow = '0 4px 12px rgba(0, 0, 0, 0.2)';
        break;
      case 'dark':
        button.style.background = '#495057';
        button.style.color = '#f8f9fa';
        button.style.border = '1px solid #6c757d';
        button.style.boxShadow = '0 4px 12px rgba(0, 0, 0, 0.3)';
        break;
      case 'glass':
        button.style.background = 'rgba(255, 255, 255, 0.2)';
        button.style.color = '#333';
        button.style.border = '1px solid rgba(255, 255, 255, 0.3)';
        button.style.backdropFilter = 'blur(10px)';
        button.style.boxShadow = '0 4px 16px rgba(0, 0, 0, 0.1)';
        break;
      case 'neon':
        button.style.background = 'rgba(0, 255, 255, 0.1)';
        button.style.color = '#00ffff';
        button.style.border = '1px solid #00ffff';
        button.style.textShadow = '0 0 5px rgba(0, 255, 255, 0.8)';
        button.style.boxShadow = '0 0 10px rgba(0, 255, 255, 0.3)';
        break;
      case 'colorful':
        button.style.background = 'linear-gradient(135deg, #ff6b6b, #4ecdc4)';
        button.style.color = 'white';
        button.style.border = '1px solid rgba(255, 255, 255, 0.4)';
        button.style.textShadow = '0 1px 2px rgba(0, 0, 0, 0.3)';
        button.style.boxShadow = '0 4px 12px rgba(0, 0, 0, 0.2)';
        break;
      case 'material':
        button.style.background = '#2196F3';
        button.style.color = 'white';
        button.style.border = 'none';
        button.style.borderRadius = '4px';
        button.style.boxShadow = '0 2px 4px rgba(0, 0, 0, 0.2)';
        button.style.fontWeight = '500';
        button.style.textTransform = 'uppercase';
        button.style.letterSpacing = '0.5px';
        break;
      case 'ocean':
        button.style.background = 'linear-gradient(135deg, #40E0FF, #4682B4)';
        button.style.color = 'white';
        button.style.border = '1px solid rgba(255, 255, 255, 0.2)';
        button.style.textShadow = '0 1px 2px rgba(0, 0, 0, 0.2)';
        button.style.boxShadow = '0 4px 20px rgba(70, 130, 180, 0.15)';
        break;
      case 'nature':
        button.style.background = 'linear-gradient(135deg, #4CAF50, #8BC34A)';
        button.style.color = 'white';
        button.style.border = '1px solid rgba(255, 255, 255, 0.25)';
        button.style.textShadow = '0 1px 2px rgba(0, 0, 0, 0.2)';
        button.style.boxShadow = '0 4px 16px rgba(76, 175, 80, 0.15)';
        break;
      case 'retro':
      button.style.background = 'linear-gradient(135deg, #FFB74D, #FF8A65)';
      button.style.color = '#3E2723';
      button.style.border = '1px solid #BF360C';
      button.style.borderRadius = '4px';
      button.style.textShadow = '0 1px 1px rgba(255, 255, 255, 0.5)';
      button.style.fontWeight = '700';
      button.style.fontFamily = 'Arial Black, Arial, sans-serif';
      button.style.boxShadow = '0 2px 4px rgba(0, 0, 0, 0.2), inset 0 1px 0 rgba(255, 255, 255, 0.3)';
      break;
      case 'sakura':
        button.style.background = 'linear-gradient(135deg, rgba(255, 192, 203, 0.8), rgba(255, 182, 193, 0.9))';
        button.style.color = '#8B4B6B';
        button.style.border = '1px solid rgba(255, 192, 203, 0.6)';
        button.style.borderRadius = '12px';
        button.style.textShadow = '0 1px 2px rgba(255, 255, 255, 0.8)';
        button.style.fontWeight = '600';
        button.style.boxShadow = '0 4px 16px rgba(255, 192, 203, 0.3)';
        button.style.backdropFilter = 'blur(8px)';
        break;
      case 'rosegold':
        button.style.background = 'linear-gradient(135deg, rgba(212, 165, 116, 0.9), rgba(244, 194, 161, 0.9))';
        button.style.color = '#8B4B6B';
        button.style.border = '1px solid rgba(212, 165, 116, 0.7)';
        button.style.borderRadius = '10px';
        button.style.textShadow = '0 1px 2px rgba(255, 255, 255, 0.7), 0 0 8px rgba(232, 180, 184, 0.3)';
        button.style.fontWeight = '600';
        button.style.boxShadow = '0 4px 16px rgba(212, 165, 116, 0.4), 0 1px 0 rgba(255, 255, 255, 0.4) inset';
        button.style.backdropFilter = 'blur(8px)';
        break;

        default:
          // classic or fallback
          button.style.background = '#f8f9fa';
          button.style.color = '#333';
          button.style.border = '1px solid #dee2e6';
      }
    }
  

  
  // 設定保存関数
  function saveSettings() {
    const buttons = Array.from(document.querySelectorAll('.button-config')).map((config, index) => {
      const buttonData = {
        name: sanitizeInput(config.querySelector('.name-input').value),
        icon: sanitizeInput(config.querySelector('.icon-input').value),
        urlPrefix: sanitizeUrl(config.querySelector('.url-prefix-input').value),
        urlSuffix: sanitizeUrl(config.querySelector('.url-suffix-input').value)
      };
      console.log(`保存順序 ${index + 1}:`, buttonData.name || '未設定');
      return buttonData;
    });
    
    // デバッグ用：保存前のデータをログ出力
    console.log('保存するボタンデータ:', buttons);
  
    const buttonStyles = {
      backgroundColor: document.getElementById('background-color').value,
      textColor: document.getElementById('text-color').value,
      borderRadius: parseInt(document.getElementById('border-radius').value),
      buttonSize: document.getElementById('button-size').value
    };
    
    // テーマ選択の取得
    const selectedTheme = document.querySelector('input[name="asin-theme"]:checked');
    const asinDisplaySettings = {
      enabled: document.getElementById('asin-display-enabled').value === 'true',
      left: parseInt(document.getElementById('asin-display-left').value),
      top: parseInt(document.getElementById('asin-display-top').value),
      theme: selectedTheme ? selectedTheme.value : 'classic'
    };
  
    chrome.storage.sync.set({
      buttons: buttons,
      buttonStyles: buttonStyles,
      asinDisplaySettings: asinDisplaySettings
    }, () => {
      showSavedMessage();
    });
  }
  
  // テーマ選択機能セットアップ関数
  function setupThemeSelection() {
    const themeOptions = document.querySelectorAll('input[name="asin-theme"]');
    
    themeOptions.forEach(radio => {
      radio.addEventListener('change', () => {
        if (radio.checked) {
          console.log(`テーマ選択: ${radio.value}`);
          // ボタンプレビューを更新（テーマに応じたスタイル適用のため）
          updateButtonPreview();
        }
      });
    });
    
    // 初期テーマの選択状態のみ設定（プレビュー更新は不要）
    const checkedTheme = document.querySelector('input[name="asin-theme"]:checked');
    if (checkedTheme) {
      console.log(`初期テーマ: ${checkedTheme.value}`);
    }
  }
  
  // テーマプレビュー関連関数は削除済み（テーマは常時表示）
  
  // 保存メッセージ表示関数
  function showSavedMessage() {
    const message = document.getElementById('saved-message');
    message.style.display = 'block';
    setTimeout(() => {
      message.style.display = 'none';
    }, 2000);
  }