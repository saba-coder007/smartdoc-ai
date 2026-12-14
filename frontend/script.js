(function () {
  const state = {
    activeView: 'chat',
    lang: 'EN',
    activeDocId: null,
    documents: [],
    currentChatId: null,
    currentChatTitle: '',
    savedChats: [],
    chatInitialized: false,
    chatHistory: [],
    chatMessages: [],
    quizConfig: {
      count: 5,
      difficulty: 'medium',
      format: 'MCQ',
    },
    quizQuestions: [
      {
        question: 'During oxidative phosphorylation, what directly drives ATP synthase to phosphorylate ADP into ATP?',
        options: [
          'Direct substrate-level transfer of a phosphate group from pyruvate',
          'The electrochemical proton (H⁺) gradient flowing across the inner mitochondrial membrane',
          'Release of carbon dioxide molecules during the Citric Acid Cycle',
          'Hydrolysis of NADH directly inside the mitochondrial matrix',
        ],
        correct_index: 1,
        explanation:
          'Electron transport pumps H⁺ ions into the intermembrane space, creating a proton-motive force. As H⁺ flows back down its gradient through ATP synthase, the enzyme catalyzes ATP synthesis.',
      },
    ],
    quizIndex: 0,
    quizSelectedOption: 1,
    quizChecked: false,
    quizScore: 0,
    quizAnswered: 0,
    cards: [
      {
        front: 'What is the Proton-Motive Force?',
        back: 'The electrochemical gradient of H⁺ ions built across the inner mitochondrial membrane by the electron transport chain.',
        hint: 'Think about potential energy stored across a membrane that powers ATP synthase.',
      },
      {
        front: 'What is the role of Oxygen in cellular respiration?',
        back: 'Oxygen acts as the final electron acceptor at Complex IV, combining with electrons and H⁺ ions to form water (H₂O).',
        hint: 'Without this molecule, the electron transport chain backs up immediately.',
      },
      {
        front: 'Where does Glycolysis take place and what is its net ATP yield?',
        back: 'Glycolysis occurs in the cytosol and yields a net gain of 2 ATP and 2 NADH per glucose molecule.',
        hint: 'It happens outside the mitochondria and does not require oxygen.',
      },
    ],
    cardIndex: 0,
    cardFlipped: false,
    masteredSet: new Set(),
    activeTechnique: 'feynman',
    techniqueHistory: [],
  };

  const i18n = {
    EN: {
      brandSubtitle: 'Student Study Hub',
      studySource: 'Study Source',
      optional: 'Optional',
      uploadPdfOptional: 'Upload PDF (optional)',
      uploadPdfShort: 'Upload PDF',
      manageDocs: 'Manage Docs',
      subjectFocus: 'Subject focus',
      navChat: 'Chat Tutor',
      navQuiz: 'Practice Quiz',
      navFlashcards: 'Flashcards',
      navTechniques: 'Study Techniques',
      navUploader: 'Document Uploader',
      recentChats: 'Recent Chats',
      newChat: 'New',
      noSavedChats: 'No saved chats yet',
      clearChat: 'New Chat',
      signInGoogle: 'Sign in with Google',
      signInShort: 'Sign in',
      sendBtn: 'Send',
      chatPlaceholder: 'Ask anything about your subject or uploaded PDF...',
      docMode: 'Document Mode',
      openMode: 'Open Subject Mode',
      quizHeading: 'Practice Quiz Generator',
      quizSubtitle: 'Build a custom self-check quiz from your active study source or open subject.',
      generateQuiz: 'Generate Quiz',
      questionsLabel: 'Questions',
      difficultyLabel: 'Difficulty',
      formatLabel: 'Format',
      skipQuestion: 'Skip Question',
      checkAnswer: 'Check Answer',
      nextQuestion: 'Next Question',
      flashcardsHeading: 'Flashcards Deck',
      generateDeck: 'Generate Deck',
      flipCard: 'Flip Card',
      techniquesHeading: 'Study Techniques',
      uploaderHeading: 'Document Uploader & Study Sources',
      apiLanguage: 'English',
    },
    GE: {
      brandSubtitle: 'სტუდენტური სასწავლო ჰაბი',
      studySource: 'სასწავლო წყარო',
      optional: 'არასავალდებულო',
      uploadPdfOptional: 'PDF-ის ატვირთვა (არასავალდებულო)',
      uploadPdfShort: 'PDF ატვირთვა',
      manageDocs: 'დოკუმენტები',
      subjectFocus: 'საგნის ფოკუსი',
      navChat: 'ჩატ-რეპეტიტორი',
      navQuiz: 'პრაქტიკული ქვიზი',
      navFlashcards: 'ფლეშქარდები',
      navTechniques: 'სწავლის მეთოდები',
      navUploader: 'დოკუმენტების ატვირთვა',
      recentChats: 'ბოლო ჩატები',
      newChat: 'ახალი',
      noSavedChats: 'შენახული ჩატები ჯერ არ არის',
      clearChat: 'ახალი ჩატი',
      signInGoogle: 'Google-ით შესვლა',
      signInShort: 'შესვლა',
      sendBtn: 'გაგზავნა',
      chatPlaceholder: 'დასვით კითხვა თემაზე ან ატვირთულ PDF-ზე...',
      docMode: 'დოკუმენტის რეჟიმი',
      openMode: 'თავისუფალი თემის რეჟიმი',
      quizHeading: 'პრაქტიკული ქვიზის გენერატორი',
      quizSubtitle: 'შექმენი თვითშემოწმების ტესტი ატვირთული PDF-იდან ან ნებისმიერი თემიდან.',
      generateQuiz: 'ქვიზის შექმნა',
      questionsLabel: 'კითხვები',
      difficultyLabel: 'სირთულე',
      formatLabel: 'ფორმატი',
      skipQuestion: 'გამოტოვება',
      checkAnswer: 'პასუხის შემოწმება',
      nextQuestion: 'შემდეგი კითხვა',
      flashcardsHeading: 'ფლეშქარდების დასტა',
      generateDeck: 'დასტის შექმნა',
      flipCard: 'ბარათის ამობრუნება',
      techniquesHeading: 'სწავლის მეთოდები',
      uploaderHeading: 'დოკუმენტების ატვირთვა და წყაროები',
      apiLanguage: 'ქართული',
    },
  };

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function formatInlineMarkdown(escapedLine) {
    return escapedLine
      .replace(/\*\*(.+?)\*\*/g, '<strong class="font-semibold">$1</strong>')
      .replace(/`([^`]+)`/g, '<code class="font-mono text-mono-sm bg-cream border border-warm-border rounded px-xs text-terracotta-deep">$1</code>');
  }

  function formatMarkdownToHtml(rawText) {
    const lines = String(rawText || '').split('\n');
    const htmlParts = [];
    let inList = false;

    for (const rawLine of lines) {
      const trimmed = rawLine.trim();
      if (!trimmed) {
        if (inList) {
          htmlParts.push('</ul>');
          inList = false;
        }
        continue;
      }

      const bulletMatch = trimmed.match(/^([*\-•]|\d+\.)\s+(.*)$/);
      if (bulletMatch) {
        if (!inList) {
          htmlParts.push('<ul class="flex flex-col gap-xs pl-lg list-disc marker:text-terracotta">');
          inList = true;
        }
        htmlParts.push(`<li class="font-body text-body-md text-charcoal">${formatInlineMarkdown(escapeHtml(bulletMatch[2]))}</li>`);
      } else {
        if (inList) {
          htmlParts.push('</ul>');
          inList = false;
        }
        htmlParts.push(`<p class="font-body text-body-md text-charcoal text-pretty">${formatInlineMarkdown(escapeHtml(trimmed))}</p>`);
      }
    }

    if (inList) htmlParts.push('</ul>');
    return htmlParts.join('');
  }

  function getActiveDocument() {
    return state.documents.find((d) => d.id === state.activeDocId) || null;
  }

  function getSubjectValue() {
    const input = document.getElementById('desktop-subject-input') || document.getElementById('mobile-subject-input');
    const val = input ? input.value.trim() : '';
    return val || 'General Study / Any Subject';
  }

  function setSubjectValue(value) {
    const nextVal = value || 'General Study / Any Subject';
    document.querySelectorAll('[data-subject-input]').forEach((input) => {
      input.value = nextVal;
    });
  }

  function getEffectiveTopic() {
    const subject = getSubjectValue();
    const isDefault = subject === 'General Study / Any Subject';
    if (state.activeDocId) {
      return isDefault ? '' : subject;
    }
    return isDefault ? (state.lang === 'GE' ? 'ზოგადი ცოდნა და მეცნიერება' : 'General Science & Study Concepts') : subject;
  }

  function bindCopyButton(btn, textToCopy) {
    if (!btn) return;
    btn.addEventListener('click', () => {
      if (!navigator.clipboard) return;
      navigator.clipboard
        .writeText(textToCopy)
        .then(() => {
          const label = btn.querySelector('[data-copy-label]');
          if (label) {
            const prev = label.textContent;
            label.textContent = 'Copied!';
            setTimeout(() => {
              label.textContent = prev;
            }, 1500);
          }
        })
        .catch(() => {});
    });
  }

  // =========================================================
  // AUTH STATE & SHARED CHAT DOM REFS
  // =========================================================
  const AUTH_STORAGE_KEY = 'smartdoc_google_user';
  let currentUser = null;
  let googleTokenClient = null;
  let googleClientId = '';

  const chatForm = document.getElementById('chat-form');
  const chatInput = document.getElementById('chat-input');
  const chatThread = document.getElementById('chat-thread');
  const chatSendBtn = document.getElementById('chat-send-btn');

  function getCurrentUserId() {
    return currentUser && currentUser.sub ? currentUser.sub : 'guest';
  }

  // =========================================================
  // NAVIGATION & DRAWER
  // =========================================================
  function switchView(viewName) {
    state.activeView = viewName;
    ['chat', 'quiz', 'flashcards', 'techniques', 'uploader'].forEach((name) => {
      const panel = document.getElementById(`view-${name}`);
      if (panel) panel.hidden = name !== viewName;
    });

    document.querySelectorAll('.desktop-nav-btn').forEach((btn) => {
      const isActive = btn.dataset.navTarget === viewName;
      const icon = btn.querySelector('.material-symbols-outlined');
      btn.setAttribute('aria-current', isActive ? 'page' : 'false');
      btn.className = isActive
        ? 'desktop-nav-btn w-full text-left flex items-center gap-md px-md py-md rounded-md bg-terracotta-tint text-light-on-primary-container font-label text-label-lg transition-colors'
        : 'desktop-nav-btn w-full text-left flex items-center gap-md px-md py-md rounded-md text-warm-gray hover:bg-cream hover:text-charcoal font-label text-label-lg transition-colors';
      if (icon) {
        icon.className = isActive
          ? 'material-symbols-outlined text-terracotta-deep text-headline-md shrink-0'
          : 'material-symbols-outlined text-warm-gray text-headline-md shrink-0';
        icon.style.fontVariationSettings = isActive ? "'FILL' 1" : "'FILL' 0";
      }
    });

    document.querySelectorAll('.mobile-nav-btn').forEach((btn) => {
      const isActive = btn.dataset.navTarget === viewName;
      const icon = btn.querySelector('.material-symbols-outlined');
      btn.setAttribute('aria-current', isActive ? 'page' : 'false');
      btn.className = isActive
        ? 'mobile-nav-btn flex flex-col items-center gap-xs py-xs rounded-sm bg-terracotta-tint text-light-on-primary-container transition-colors'
        : 'mobile-nav-btn flex flex-col items-center gap-xs py-xs rounded-sm text-warm-gray transition-colors';
      if (icon) {
        icon.style.fontVariationSettings = isActive ? "'FILL' 1" : "'FILL' 0";
      }
    });

    const mobileDrawer = document.getElementById('mobile-source-drawer');
    const mobileMenuBtn = document.getElementById('mobile-menu-btn');
    if (mobileDrawer && !mobileDrawer.hidden) {
      mobileDrawer.hidden = true;
      if (mobileMenuBtn) mobileMenuBtn.setAttribute('aria-expanded', 'false');
    }
  }

  document.querySelectorAll('[data-nav-target]').forEach((el) => {
    el.addEventListener('click', () => switchView(el.dataset.navTarget));
  });

  const mobileMenuBtn = document.getElementById('mobile-menu-btn');
  const mobileDrawer = document.getElementById('mobile-source-drawer');
  if (mobileMenuBtn && mobileDrawer) {
    mobileMenuBtn.addEventListener('click', () => {
      const willOpen = mobileDrawer.hidden;
      mobileDrawer.hidden = !willOpen;
      mobileMenuBtn.setAttribute('aria-expanded', willOpen ? 'true' : 'false');
    });
  }

  const subjectInputs = document.querySelectorAll('[data-subject-input]');
  subjectInputs.forEach((input) => {
    input.addEventListener('input', (e) => {
      subjectInputs.forEach((other) => {
        if (other !== e.target) other.value = e.target.value;
      });
    });
  });

  // =========================================================
  // PDF UPLOAD & PERSISTENT DOCUMENT LIBRARY (/upload-pdf, /documents)
  // =========================================================
  function upsertDocumentInState(doc) {
    if (!doc || !doc.id) return;
    const exists = state.documents.some((d) => d.id === doc.id);
    if (!exists) {
      state.documents.unshift(doc);
    }
  }

  async function loadDocuments() {
    try {
      const res = await fetch(`/documents?user_id=${encodeURIComponent(getCurrentUserId())}`);
      if (!res.ok) return;
      const data = await res.json();
      state.documents = Array.isArray(data.documents) ? data.documents : [];
      if (state.activeDocId && !state.documents.some((d) => d.id === state.activeDocId)) {
        state.activeDocId = null;
      }
      renderDocuments();
    } catch (_) {
      renderDocuments();
    }
  }

  function renderDocuments() {
    const activeDoc = getActiveDocument();
    const desktopPill = document.getElementById('desktop-active-doc-pill');
    const mobilePill = document.getElementById('mobile-active-doc-pill');

    if (desktopPill) desktopPill.hidden = !activeDoc;
    if (mobilePill) mobilePill.hidden = !activeDoc;

    document.querySelectorAll('[data-active-doc-label]').forEach((el) => {
      el.textContent = activeDoc ? `${activeDoc.name} • ${activeDoc.pages} pages` : '';
    });

    const dict = i18n[state.lang];
    document.querySelectorAll('[data-mode-badge-text]').forEach((el) => {
      el.textContent = activeDoc ? dict.docMode : dict.openMode;
    });

    const flashcardsSub = document.getElementById('flashcards-subtitle');
    if (flashcardsSub) {
      flashcardsSub.textContent = activeDoc
        ? `Active recall cards generated from ${activeDoc.name}`
        : `Active recall cards for ${getSubjectValue()}`;
    }

    const list = document.getElementById('uploaded-docs-list');
    const countBadge = document.getElementById('library-count-badge');
    if (countBadge) countBadge.textContent = `${state.documents.length} ${state.documents.length === 1 ? 'file' : 'files'}`;
    if (!list) return;

    if (state.documents.length === 0) {
      list.innerHTML = `
        <div class="rounded-lg border border-warm-border bg-cream p-lg text-center flex flex-col items-center gap-xs">
          <span class="font-title text-title-md text-charcoal">No PDF uploaded yet</span>
          <span class="font-body text-body-md text-warm-gray">Upload a PDF above to study in Document Mode, or continue right away in Open Subject Mode.</span>
        </div>
      `;
      return;
    }

    list.innerHTML = state.documents
      .map((doc) => {
        const isActive = doc.id === state.activeDocId;
        if (isActive) {
          return `
            <div class="flex flex-wrap items-center justify-between gap-md p-md rounded-lg bg-terracotta-tint border border-terracotta">
              <div class="flex items-center gap-md min-w-0">
                <div class="w-10 h-10 rounded-md bg-light-surface border border-warm-border flex items-center justify-center shrink-0">
                  <span class="material-symbols-outlined text-terracotta-deep text-headline-md">description</span>
                </div>
                <div class="flex flex-col min-w-0">
                  <span class="font-title text-title-md text-light-on-primary-container truncate">${escapeHtml(doc.name)}</span>
                  <span class="font-mono text-mono-sm text-light-on-primary-container">${doc.pages} pages • ${doc.size} • ID: ${doc.id}</span>
                </div>
              </div>
              <span class="font-label text-label-sm px-md py-xs rounded-full bg-light-surface border border-warm-border text-charcoal shrink-0">Active Source</span>
            </div>
          `;
        }
        return `
          <div class="flex flex-wrap items-center justify-between gap-md p-md rounded-lg bg-cream border border-warm-border">
            <div class="flex items-center gap-md min-w-0">
              <div class="w-10 h-10 rounded-md bg-light-surface border border-warm-border flex items-center justify-center shrink-0">
                <span class="material-symbols-outlined text-warm-gray text-headline-md">description</span>
              </div>
              <div class="flex flex-col min-w-0">
                <span class="font-title text-title-md text-charcoal truncate">${escapeHtml(doc.name)}</span>
                <span class="font-mono text-mono-sm text-warm-gray">${doc.pages} pages • ${doc.size}</span>
              </div>
            </div>
            <button type="button" data-select-doc="${doc.id}" class="px-md py-xs rounded-md bg-light-surface border border-warm-border text-charcoal hover:bg-neutral-tint font-label text-label-md transition-colors shrink-0">
              Set Active
            </button>
          </div>
        `;
      })
      .join('');

    list.querySelectorAll('[data-select-doc]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.activeDocId = btn.dataset.selectDoc;
        renderDocuments();
        if (state.currentChatId && state.chatMessages.length > 0) {
          void saveCurrentChat();
        }
      });
    });
  }

  document.querySelectorAll('[data-remove-doc]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.activeDocId = null;
      renderDocuments();
      if (state.currentChatId && state.chatMessages.length > 0) {
        void saveCurrentChat();
      }
    });
  });

  const fileInput = document.getElementById('pdf-file-input');
  const dropzone = document.getElementById('pdf-dropzone');

  document.querySelectorAll('[data-trigger-upload]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      if (fileInput) fileInput.click();
    });
  });

  if (dropzone && fileInput) {
    dropzone.addEventListener('click', () => fileInput.click());
    dropzone.addEventListener('dragover', (e) => {
      e.preventDefault();
      dropzone.classList.add('dropzone-active');
    });
    dropzone.addEventListener('dragleave', () => dropzone.classList.remove('dropzone-active'));
    dropzone.addEventListener('drop', (e) => {
      e.preventDefault();
      dropzone.classList.remove('dropzone-active');
      const file = e.dataTransfer?.files?.[0];
      if (file) void uploadPdfToBackend(file);
    });
  }

  if (fileInput) {
    fileInput.addEventListener('change', (e) => {
      const file = e.target.files?.[0];
      if (file) void uploadPdfToBackend(file);
      fileInput.value = '';
    });
  }

  async function uploadPdfToBackend(file) {
    const sizeLabel =
      file.size >= 1024 * 1024
        ? `${(file.size / (1024 * 1024)).toFixed(1)} MB`
        : `${Math.max(1, Math.round(file.size / 1024))} KB`;

    const formData = new FormData();
    formData.append('file', file);

    document.querySelectorAll('[data-trigger-upload]').forEach((btn) => {
      btn.setAttribute('disabled', 'true');
      btn.classList.add('opacity-60');
    });

    try {
      const res = await fetch(`/upload-pdf?user_id=${encodeURIComponent(getCurrentUserId())}`, {
        method: 'POST',
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) {
        alert(data.detail || 'PDF upload failed.');
        return;
      }

      upsertDocumentInState({
        id: data.doc_id,
        name: data.filename,
        pages: data.pages_count,
        size: data.size_label || sizeLabel,
      });
      state.activeDocId = data.doc_id;
      state.techniqueHistory = [];
      renderDocuments();

      if (state.currentChatId && state.chatMessages.length > 0) {
        await saveCurrentChat();
      }
    } catch (err) {
      alert(err.message || 'Could not upload PDF.');
    } finally {
      document.querySelectorAll('[data-trigger-upload]').forEach((btn) => {
        btn.removeAttribute('disabled');
        btn.classList.remove('opacity-60');
      });
    }
  }

  // =========================================================
  // SAVED CHATS SIDEBAR (/chats, /chats/save, /chats/{id})
  // =========================================================
  function renderWelcomeCard() {
    if (!chatThread) return;
    chatThread.innerHTML = `
      <div class="bg-light-surface border border-warm-border rounded-xl p-lg lg:p-xl warm-card-shadow flex flex-col gap-md">
        <div class="flex items-center justify-between gap-md">
          <div class="flex items-center gap-sm">
            <div class="w-7 h-7 rounded-sm bg-terracotta-tint flex items-center justify-center shrink-0">
              <span class="material-symbols-outlined text-terracotta-deep text-title-md" aria-hidden="true">auto_stories</span>
            </div>
            <span class="font-title text-title-md text-charcoal">SmartDoc Tutor</span>
            <span class="hidden sm:inline font-mono text-mono-sm text-warm-gray">Ready to help</span>
          </div>
        </div>
        <div class="flex flex-col gap-sm text-charcoal max-w-prose">
          <p class="font-body text-body-md text-charcoal text-pretty">
            Start a new conversation below. Each chat—and any uploaded PDF linked to it—is saved in <strong class="font-semibold">Recent Chats</strong> so you can switch between topics anytime.
          </p>
        </div>
      </div>
    `;
  }

  function startNewChat() {
    state.currentChatId = null;
    state.currentChatTitle = '';
    state.activeDocId = null;
    state.chatHistory = [];
    state.chatMessages = [];
    state.chatInitialized = false;
    renderDocuments();
    renderWelcomeCard();
    renderChatList();
    switchView('chat');
    if (chatInput) chatInput.focus();
  }

  function renderChatList() {
    const containers = [
      document.getElementById('desktop-chat-list'),
      document.getElementById('mobile-chat-list'),
    ].filter(Boolean);

    const dict = i18n[state.lang];

    containers.forEach((container) => {
      if (state.savedChats.length === 0) {
        container.innerHTML = `<span class="px-sm py-xs font-body text-label-sm text-warm-gray">${escapeHtml(dict.noSavedChats)}</span>`;
        return;
      }

      container.innerHTML = state.savedChats
        .map((chat) => {
          const isActive = chat.id === state.currentChatId;
          const hasPdf = Boolean(chat.doc_id || chat.doc_name);
          const rowClass = isActive
            ? 'group flex items-center justify-between gap-xs px-sm py-xs rounded-md bg-terracotta-tint text-light-on-primary-container transition-colors'
            : 'group flex items-center justify-between gap-xs px-sm py-xs rounded-md text-warm-gray hover:bg-cream hover:text-charcoal transition-colors';

          return `
            <div class="${rowClass}">
              <button type="button" data-open-chat="${escapeHtml(chat.id)}" class="flex items-center gap-xs min-w-0 flex-1 text-left">
                <span class="material-symbols-outlined text-label-lg shrink-0 ${hasPdf ? 'text-terracotta' : ''}" aria-hidden="true">${hasPdf ? 'description' : 'chat_bubble_outline'}</span>
                <span class="flex flex-col min-w-0">
                  <span class="font-label text-label-sm truncate">${escapeHtml(chat.title)}</span>
                  ${
                    chat.doc_name
                      ? `<span class="font-mono text-[11px] opacity-75 truncate">${escapeHtml(chat.doc_name)}</span>`
                      : ''
                  }
                </span>
              </button>
              <button type="button" data-delete-chat="${escapeHtml(chat.id)}" title="Delete chat" aria-label="Delete chat" class="w-6 h-6 rounded-full flex items-center justify-center text-warm-gray hover:text-light-error hover:bg-light-surface shrink-0">
                <span class="material-symbols-outlined text-label-md" aria-hidden="true">delete</span>
              </button>
            </div>
          `;
        })
        .join('');

      container.querySelectorAll('[data-open-chat]').forEach((btn) => {
        btn.addEventListener('click', () => void openSavedChat(btn.dataset.openChat));
      });

      container.querySelectorAll('[data-delete-chat]').forEach((btn) => {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          void deleteSavedChat(btn.dataset.deleteChat);
        });
      });
    });
  }

  async function loadChatList() {
    try {
      const res = await fetch(`/chats?user_id=${encodeURIComponent(getCurrentUserId())}`);
      if (!res.ok) return;
      const data = await res.json();
      state.savedChats = Array.isArray(data.chats) ? data.chats : [];
      renderChatList();
    } catch (_) {
      state.savedChats = [];
      renderChatList();
    }
  }

  async function saveCurrentChat() {
    if (state.chatMessages.length === 0) return;
    const activeDoc = getActiveDocument();
    try {
      const res = await fetch('/chats/save', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chat_id: state.currentChatId,
          user_id: getCurrentUserId(),
          title: state.currentChatTitle || 'New Chat',
          subject: getSubjectValue(),
          doc_id: activeDoc ? activeDoc.id : '',
          doc_name: activeDoc ? activeDoc.name : '',
          messages: state.chatMessages,
        }),
      });
      if (!res.ok) return;
      const saved = await res.json();
      state.currentChatId = saved.id;
      await loadChatList();
    } catch (_) {}
  }

  async function openSavedChat(chatId) {
    try {
      const res = await fetch(`/chats/${encodeURIComponent(chatId)}?user_id=${encodeURIComponent(getCurrentUserId())}`);
      if (!res.ok) return;
      const chat = await res.json();

      state.currentChatId = chat.id;
      state.currentChatTitle = chat.title || 'Saved Chat';
      state.chatMessages = Array.isArray(chat.messages) ? chat.messages : [];
      state.chatHistory = state.chatMessages.map((m) => ({ role: m.role, text: m.text }));
      state.chatInitialized = state.chatMessages.length > 0;

      if (chat.subject) setSubjectValue(chat.subject);

      if (chat.document && chat.document.id) {
        upsertDocumentInState(chat.document);
        state.activeDocId = chat.document.id;
      } else {
        state.activeDocId = null;
      }
      renderDocuments();

      if (chatThread) {
        chatThread.innerHTML = '';
        if (state.chatMessages.length === 0) {
          renderWelcomeCard();
        } else {
          state.chatMessages.forEach((msg) => {
            if (msg.role === 'user') {
              appendUserBubble(msg.text);
            } else {
              appendTutorCard(msg.source || chat.doc_name || chat.subject || 'SmartDoc Tutor', formatMarkdownToHtml(msg.text), msg.text);
            }
          });
        }
      }

      renderChatList();
      switchView('chat');
    } catch (_) {}
  }

  async function deleteSavedChat(chatId) {
    try {
      await fetch(`/chats/${encodeURIComponent(chatId)}?user_id=${encodeURIComponent(getCurrentUserId())}`, {
        method: 'DELETE',
      });
      if (state.currentChatId === chatId) {
        startNewChat();
      }
      await loadChatList();
    } catch (_) {}
  }

  document.querySelectorAll('[data-new-chat]').forEach((btn) => {
    btn.addEventListener('click', startNewChat);
  });

  // =========================================================
  // VIEW 1: CHAT TUTOR (/chat)
  // =========================================================
  function appendUserBubble(text) {
    if (!chatThread) return;
    const wrapper = document.createElement('div');
    wrapper.className = 'flex justify-end';
    wrapper.innerHTML = `
      <div class="max-w-xl bg-terracotta-tint border border-warm-border text-light-on-primary-container rounded-xl px-lg lg:px-xl py-md warm-card-shadow">
        <p class="font-body text-body-md text-light-on-primary-container text-pretty">${escapeHtml(text)}</p>
      </div>
    `;
    chatThread.appendChild(wrapper);
    wrapper.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }

  function appendTutorCard(sourceLabel, bodyHtml, rawTextForCopy, isLoading = false) {
    if (!chatThread) return null;
    const article = document.createElement('div');
    article.className = 'bg-light-surface border border-warm-border rounded-xl p-lg lg:p-xl warm-card-shadow flex flex-col gap-md';
    article.innerHTML = `
      <div class="flex items-center justify-between gap-md">
        <div class="flex items-center gap-sm">
          <div class="w-7 h-7 rounded-sm bg-terracotta-tint flex items-center justify-center shrink-0">
            <span class="material-symbols-outlined text-terracotta-deep text-title-md" aria-hidden="true">auto_stories</span>
          </div>
          <span class="font-title text-title-md text-charcoal">SmartDoc Tutor</span>
          <span class="hidden sm:inline font-mono text-mono-sm text-warm-gray">${escapeHtml(sourceLabel)}</span>
        </div>
        ${
          isLoading
            ? ''
            : `<button type="button" data-copy-btn class="inline-flex items-center gap-xs px-sm lg:px-md py-xs rounded-sm border border-warm-border bg-cream text-warm-gray hover:bg-terracotta-tint hover:text-charcoal font-label text-label-sm transition-colors">
                <span class="material-symbols-outlined text-label-md shrink-0" aria-hidden="true">content_copy</span>
                <span data-copy-label>Copy</span>
              </button>`
        }
      </div>
      <div class="flex flex-col gap-sm text-charcoal max-w-prose">${bodyHtml}</div>
    `;

    if (!isLoading) {
      bindCopyButton(article.querySelector('[data-copy-btn]'), rawTextForCopy);
    }

    chatThread.appendChild(article);
    article.scrollIntoView({ behavior: 'smooth', block: 'end' });
    return article;
  }

  if (chatForm && chatInput) {
    chatForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const question = chatInput.value.trim();
      if (!question) return;

      if (!state.chatInitialized && chatThread) {
        chatThread.innerHTML = '';
        state.chatInitialized = true;
      }

      if (!state.currentChatTitle) {
        state.currentChatTitle = question.length > 42 ? `${question.slice(0, 42)}...` : question;
      }

      chatInput.value = '';
      appendUserBubble(question);

      const activeDoc = getActiveDocument();
      const sourceLabel = activeDoc ? activeDoc.name : getSubjectValue();
      const loadingCard = appendTutorCard(
        sourceLabel,
        '<p class="font-body text-body-md text-warm-gray">Thinking...</p>',
        '',
        true
      );

      if (chatSendBtn) chatSendBtn.setAttribute('disabled', 'true');

      try {
        const res = await fetch('/chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            doc_id: state.activeDocId,
            subject: getSubjectValue(),
            question,
            history: state.chatHistory,
          }),
        });
        const data = await res.json();
        if (loadingCard) loadingCard.remove();

        if (!res.ok) {
          const errMsg = data.detail || 'Chat request failed.';
          appendTutorCard('Error', `<p class="font-body text-body-md text-light-error">${escapeHtml(errMsg)}</p>`, errMsg);
          return;
        }

        const resolvedSource = data.source || sourceLabel;
        appendTutorCard(resolvedSource, formatMarkdownToHtml(data.answer), data.answer);

        state.chatHistory.push({ role: 'user', text: question });
        state.chatHistory.push({ role: 'model', text: data.answer });

        state.chatMessages.push({ role: 'user', text: question, source: resolvedSource });
        state.chatMessages.push({ role: 'model', text: data.answer, source: resolvedSource });

        await saveCurrentChat();
      } catch (err) {
        if (loadingCard) loadingCard.remove();
        appendTutorCard(
          'Error',
          `<p class="font-body text-body-md text-light-error">${escapeHtml(err.message)}</p>`,
          err.message
        );
      } finally {
        if (chatSendBtn) chatSendBtn.removeAttribute('disabled');
        chatInput.focus();
      }
    });
  }

  document.querySelectorAll('[data-clear-chat]').forEach((btn) => {
    btn.addEventListener('click', startNewChat);
  });

  // =========================================================
  // VIEW 2: PRACTICE QUIZ (/generate-quiz)
  // =========================================================
  document.querySelectorAll('.quiz-count-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const raw = Number(btn.dataset.quizCount) || 5;
      state.quizConfig.count = Math.min(15, Math.max(3, raw));
      document.querySelectorAll('.quiz-count-btn').forEach((b) => {
        const active = b === btn;
        b.className = active
          ? 'quiz-count-btn flex-1 px-sm py-xs rounded-sm bg-light-surface border border-warm-border text-charcoal font-label text-label-md warm-card-shadow'
          : 'quiz-count-btn flex-1 px-sm py-xs rounded-sm text-warm-gray hover:text-charcoal font-label text-label-md';
      });
    });
  });

  document.querySelectorAll('.quiz-diff-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const map = { Basic: 'easy', Medium: 'medium', Exam: 'hard' };
      state.quizConfig.difficulty = map[btn.dataset.quizDiff] || 'medium';
      document.querySelectorAll('.quiz-diff-btn').forEach((b) => {
        const active = b === btn;
        b.className = active
          ? 'quiz-diff-btn flex-1 px-sm py-xs rounded-sm bg-light-surface border border-warm-border text-charcoal font-label text-label-sm warm-card-shadow'
          : 'quiz-diff-btn flex-1 px-sm py-xs rounded-sm text-warm-gray hover:text-charcoal font-label text-label-sm';
      });
    });
  });

  document.querySelectorAll('.quiz-format-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.quizConfig.format = btn.dataset.quizFormat || 'MCQ';
      document.querySelectorAll('.quiz-format-btn').forEach((b) => {
        const active = b === btn;
        b.className = active
          ? 'quiz-format-btn flex-1 px-md py-xs rounded-sm bg-light-surface border border-warm-border text-charcoal font-label text-label-sm warm-card-shadow'
          : 'quiz-format-btn flex-1 px-md py-xs rounded-sm text-warm-gray hover:text-charcoal font-label text-label-sm';
      });
    });
  });

  function renderQuizQuestion() {
    const total = state.quizQuestions.length;
    const q = state.quizQuestions[state.quizIndex];
    if (!q) return;

    const progressLabel = document.getElementById('question-progress-label');
    const progressBar = document.getElementById('question-progress-bar');
    const scoreLabel = document.getElementById('quiz-score-label');
    const sourceTag = document.getElementById('quiz-source-tag');
    const topicTag = document.getElementById('quiz-topic-tag');
    const questionText = document.getElementById('quiz-question-text');
    const optionsContainer = document.getElementById('quiz-options');
    const explanationBox = document.getElementById('quiz-explanation');
    const checkBtn = document.getElementById('check-answer-btn');

    if (progressLabel) progressLabel.textContent = `Question ${state.quizIndex + 1} of ${total}`;
    if (progressBar) progressBar.style.width = `${Math.round(((state.quizIndex + 1) / total) * 100)}%`;
    if (scoreLabel) scoreLabel.textContent = `Score: ${state.quizScore} / ${state.quizAnswered}`;

    const activeDoc = getActiveDocument();
    if (sourceTag) sourceTag.textContent = activeDoc ? activeDoc.name : getSubjectValue();
    if (topicTag) topicTag.textContent = state.quizConfig.difficulty.toUpperCase();
    if (questionText) questionText.textContent = q.question;
    if (explanationBox) explanationBox.hidden = !state.quizChecked;

    if (checkBtn) {
      const span = checkBtn.querySelector('span');
      const dict = i18n[state.lang];
      if (span) span.textContent = state.quizChecked ? dict.nextQuestion : dict.checkAnswer;
    }

    if (!optionsContainer) return;
    const letters = ['A', 'B', 'C', 'D'];

    optionsContainer.innerHTML = q.options
      .map((optText, idx) => {
        const isSelected = state.quizSelectedOption === idx;
        const isCorrect = idx === q.correct_index;

        let wrapperClass =
          'quiz-option w-full text-left flex items-center gap-sm lg:gap-md p-md lg:p-lg rounded-md border border-warm-border bg-cream hover:bg-neutral-tint transition-colors';
        let letterClass =
          'opt-letter w-7 h-7 rounded-full border border-warm-border bg-light-surface flex items-center justify-center font-mono text-mono-sm text-warm-gray shrink-0';
        let textClass = 'opt-text font-body text-body-md text-charcoal';

        if (state.quizChecked) {
          if (isCorrect) {
            wrapperClass =
              'quiz-option w-full text-left flex items-center gap-sm lg:gap-md p-md lg:p-lg rounded-md border border-terracotta bg-terracotta-tint transition-colors';
            letterClass =
              'opt-letter w-7 h-7 rounded-full bg-light-primary text-light-on-primary flex items-center justify-center font-mono text-mono-sm shrink-0';
            textClass = 'opt-text font-body text-body-md text-light-on-primary-container font-medium';
          } else if (isSelected) {
            wrapperClass =
              'quiz-option w-full text-left flex items-center gap-sm lg:gap-md p-md lg:p-lg rounded-md border border-light-error bg-cream transition-colors';
            letterClass =
              'opt-letter w-7 h-7 rounded-full bg-light-error text-light-on-error flex items-center justify-center font-mono text-mono-sm shrink-0';
          }
        } else if (isSelected) {
          wrapperClass =
            'quiz-option w-full text-left flex items-center gap-sm lg:gap-md p-md lg:p-lg rounded-md border border-terracotta bg-terracotta-tint transition-colors';
          letterClass =
            'opt-letter w-7 h-7 rounded-full bg-light-primary text-light-on-primary flex items-center justify-center font-mono text-mono-sm shrink-0';
          textClass = 'opt-text font-body text-body-md text-light-on-primary-container';
        }

        return `
          <button type="button" data-option-idx="${idx}" aria-checked="${isSelected ? 'true' : 'false'}" class="${wrapperClass}">
            <span class="${letterClass}">${letters[idx] || idx + 1}</span>
            <span class="${textClass}">${escapeHtml(optText)}</span>
          </button>
        `;
      })
      .join('');

    optionsContainer.querySelectorAll('[data-option-idx]').forEach((optBtn) => {
      optBtn.addEventListener('click', () => {
        if (state.quizChecked) return;
        state.quizSelectedOption = Number(optBtn.dataset.optionIdx);
        renderQuizQuestion();
      });
    });

    if (state.quizChecked) {
      const expTitle = document.getElementById('quiz-explanation-title');
      const expBody = document.getElementById('quiz-explanation-body');
      const rightLetter = letters[q.correct_index] || 'Correct';
      if (expTitle) {
        expTitle.textContent =
          state.quizSelectedOption === q.correct_index
            ? `Correct! (${rightLetter})`
            : `Correct answer: ${rightLetter}`;
      }
      if (expBody) expBody.textContent = q.explanation;
    }
  }

  const generateQuizBtn = document.getElementById('generate-quiz-btn');
  if (generateQuizBtn) {
    generateQuizBtn.addEventListener('click', async () => {
      const label = generateQuizBtn.querySelector('[data-i18n]');
      const prevText = label ? label.textContent : 'Generate Quiz';
      if (label) label.textContent = 'Generating...';
      generateQuizBtn.setAttribute('disabled', 'true');

      try {
        const res = await fetch('/generate-quiz', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            doc_id: state.activeDocId,
            topic: getEffectiveTopic(),
            num_questions: state.quizConfig.count,
            difficulty: state.quizConfig.difficulty,
            language: i18n[state.lang].apiLanguage,
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          alert(data.detail || 'Quiz generation failed.');
          return;
        }

        if (Array.isArray(data.questions) && data.questions.length > 0) {
          state.quizQuestions = data.questions;
          state.quizIndex = 0;
          state.quizSelectedOption = null;
          state.quizChecked = false;
          state.quizScore = 0;
          state.quizAnswered = 0;
          renderQuizQuestion();
        }
      } catch (err) {
        alert(err.message || 'Could not generate quiz.');
      } finally {
        if (label) label.textContent = prevText;
        generateQuizBtn.removeAttribute('disabled');
      }
    });
  }

  const checkAnswerBtn = document.getElementById('check-answer-btn');
  if (checkAnswerBtn) {
    checkAnswerBtn.addEventListener('click', () => {
      const q = state.quizQuestions[state.quizIndex];
      if (!q) return;

      if (!state.quizChecked) {
        if (state.quizSelectedOption === null) {
          alert('Please select an answer option first.');
          return;
        }
        state.quizChecked = true;
        state.quizAnswered += 1;
        if (state.quizSelectedOption === q.correct_index) {
          state.quizScore += 1;
        }
        renderQuizQuestion();
      } else if (state.quizIndex < state.quizQuestions.length - 1) {
        state.quizIndex += 1;
        state.quizSelectedOption = null;
        state.quizChecked = false;
        renderQuizQuestion();
      } else {
        alert(`Quiz complete! Final score: ${state.quizScore} / ${state.quizQuestions.length}`);
      }
    });
  }

  const skipQuestionBtn = document.getElementById('skip-question-btn');
  if (skipQuestionBtn) {
    skipQuestionBtn.addEventListener('click', () => {
      if (state.quizQuestions.length <= 1) return;
      state.quizIndex = (state.quizIndex + 1) % state.quizQuestions.length;
      state.quizSelectedOption = null;
      state.quizChecked = false;
      renderQuizQuestion();
    });
  }

  // =========================================================
  // VIEW 3: FLASHCARDS (/generate-flashcards)
  // =========================================================
  function renderFlashcard() {
    const total = state.cards.length;
    const card = state.cards[state.cardIndex];
    if (!card) return;

    const progressLabel = document.getElementById('card-progress-label');
    const progressBar = document.getElementById('card-progress-bar');
    const masteredLabel = document.getElementById('mastered-label');
    const sideBadge = document.getElementById('card-side-badge');
    const sourceBadge = document.getElementById('card-source-badge');
    const frontDiv = document.getElementById('card-front');
    const backDiv = document.getElementById('card-back');
    const frontText = document.getElementById('card-front-text');
    const backText = document.getElementById('card-back-text');
    const backDetail = document.getElementById('card-back-detail');

    if (progressLabel) progressLabel.textContent = `Card ${state.cardIndex + 1} of ${total}`;
    if (progressBar) progressBar.style.width = `${Math.round(((state.cardIndex + 1) / total) * 100)}%`;
    if (masteredLabel) masteredLabel.textContent = `Mastered: ${state.masteredSet.size}`;

    const activeDoc = getActiveDocument();
    if (sourceBadge) sourceBadge.textContent = activeDoc ? activeDoc.name : getSubjectValue();
    if (sideBadge) sideBadge.textContent = state.cardFlipped ? 'Back • Answer' : 'Front • Concept';

    if (frontText) frontText.textContent = card.front;
    if (backText) backText.textContent = card.back;
    if (backDetail) backDetail.textContent = card.hint ? `Hint: ${card.hint}` : '';

    if (frontDiv) frontDiv.hidden = state.cardFlipped;
    if (backDiv) backDiv.hidden = !state.cardFlipped;
  }

  function toggleCardFlip() {
    state.cardFlipped = !state.cardFlipped;
    renderFlashcard();
  }

  const flipBtn = document.getElementById('flip-card-btn');
  const flashcardEl = document.getElementById('flashcard');
  if (flipBtn) {
    flipBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      toggleCardFlip();
    });
  }
  if (flashcardEl) flashcardEl.addEventListener('click', toggleCardFlip);

  const prevCardBtn = document.getElementById('prev-card-btn');
  const nextCardBtn = document.getElementById('next-card-btn');
  if (prevCardBtn) {
    prevCardBtn.addEventListener('click', () => {
      state.cardIndex = (state.cardIndex - 1 + state.cards.length) % state.cards.length;
      state.cardFlipped = false;
      renderFlashcard();
    });
  }
  if (nextCardBtn) {
    nextCardBtn.addEventListener('click', () => {
      state.cardIndex = (state.cardIndex + 1) % state.cards.length;
      state.cardFlipped = false;
      renderFlashcard();
    });
  }

  document.querySelectorAll('[data-rate-card]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const rating = btn.dataset.rateCard;
      if (rating === 'mastered') {
        state.masteredSet.add(state.cardIndex);
      } else {
        state.masteredSet.delete(state.cardIndex);
      }
      state.cardIndex = (state.cardIndex + 1) % state.cards.length;
      state.cardFlipped = false;
      renderFlashcard();
    });
  });

  const generateDeckBtn = document.getElementById('generate-deck-btn');
  if (generateDeckBtn) {
    generateDeckBtn.addEventListener('click', async () => {
      const label = generateDeckBtn.querySelector('[data-i18n]');
      const prevText = label ? label.textContent : 'Generate Deck';
      if (label) label.textContent = 'Generating...';
      generateDeckBtn.setAttribute('disabled', 'true');

      try {
        const res = await fetch('/generate-flashcards', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            doc_id: state.activeDocId,
            topic: getEffectiveTopic(),
            num_cards: 8,
            language: i18n[state.lang].apiLanguage,
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          alert(data.detail || 'Flashcard generation failed.');
          return;
        }

        if (Array.isArray(data.cards) && data.cards.length > 0) {
          state.cards = data.cards;
          state.cardIndex = 0;
          state.cardFlipped = false;
          state.masteredSet.clear();
          renderFlashcard();
        }
      } catch (err) {
        alert(err.message || 'Could not generate flashcards.');
      } finally {
        if (label) label.textContent = prevText;
        generateDeckBtn.removeAttribute('disabled');
      }
    });
  }

  // =========================================================
  // VIEW 4: STUDY TECHNIQUES (/study-technique)
  // =========================================================
  const techConfigs = {
    feynman: {
      icon: 'record_voice_over',
      title: 'Feynman Technique: Teach It Simply',
      prompt: 'Explain a concept in plain language below (or leave blank to start a guided Feynman prompt):',
      btn: 'Analyze My Explanation',
    },
    socratic: {
      icon: 'help_outline',
      title: 'Socratic Method: Guided Inquiry',
      prompt: 'Enter a topic or answer the tutor’s question below to reason step by step:',
      btn: 'Start / Continue Socratic Session',
    },
    eli5: {
      icon: 'child_care',
      title: 'ELI5: Explain Like I’m 5',
      prompt: 'Enter a complex term or concept to translate it into an everyday analogy:',
      btn: 'Simplify Concept',
    },
    summary: {
      icon: 'summarize',
      title: 'Smart Summary: Structured Study Notes',
      prompt: 'Optional: Enter a specific chapter or focus area, or click below to summarize your entire study source:',
      btn: 'Generate Smart Summary',
    },
  };

  document.querySelectorAll('.tech-card').forEach((card) => {
    card.addEventListener('click', () => {
      const selected = (card.dataset.tech || 'feynman').toLowerCase();
      state.activeTechnique = selected;
      state.techniqueHistory = [];

      document.querySelectorAll('.tech-card').forEach((c) => {
        const active = (c.dataset.tech || '').toLowerCase() === selected;
        c.className = active
          ? 'tech-card h-full text-left bg-terracotta-tint border border-terracotta rounded-lg p-md lg:p-lg warm-card-shadow flex flex-col gap-xs lg:gap-sm transition-colors'
          : 'tech-card h-full text-left bg-light-surface border border-warm-border rounded-lg p-md lg:p-lg hover:bg-neutral-tint warm-card-shadow flex flex-col gap-xs lg:gap-sm transition-colors';
        const pill = c.querySelector('.tech-active-pill');
        if (pill) pill.classList.toggle('hidden', !active);
      });

      const cfg = techConfigs[selected];
      if (cfg) {
        document.getElementById('tech-card-icon').textContent = cfg.icon;
        document.getElementById('tech-card-title').textContent = cfg.title;
        document.getElementById('tech-card-prompt').textContent = cfg.prompt;
        document.getElementById('run-technique-label').textContent = cfg.btn;
      }
    });
  });

  const runTechniqueBtn = document.getElementById('run-technique-btn');
  if (runTechniqueBtn) {
    runTechniqueBtn.addEventListener('click', async () => {
      const inputEl = document.getElementById('technique-input');
      const outputTitle = document.getElementById('technique-output-title');
      const outputBody = document.getElementById('technique-output-body');
      const btnLabel = document.getElementById('run-technique-label');

      const userInput = inputEl ? inputEl.value.trim() : '';
      const prevBtnText = btnLabel ? btnLabel.textContent : 'Run';

      if (btnLabel) btnLabel.textContent = 'Analyzing...';
      runTechniqueBtn.setAttribute('disabled', 'true');
      if (outputBody) {
        outputBody.innerHTML = '<p class="font-body text-body-md text-warm-gray">SmartDoc Tutor is preparing your response...</p>';
      }

      try {
        const res = await fetch('/study-technique', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            doc_id: state.activeDocId,
            technique: state.activeTechnique,
            topic: getEffectiveTopic(),
            user_input: userInput,
            history: state.techniqueHistory,
            language: i18n[state.lang].apiLanguage,
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          if (outputBody) {
            outputBody.innerHTML = `<p class="font-body text-body-md text-light-error">${escapeHtml(data.detail || 'Study technique request failed.')}</p>`;
          }
          return;
        }

        if (outputTitle) outputTitle.textContent = `Tutor Response • ${data.source}`;
        if (outputBody) outputBody.innerHTML = formatMarkdownToHtml(data.response);

        if (userInput) state.techniqueHistory.push({ role: 'user', text: userInput });
        state.techniqueHistory.push({ role: 'model', text: data.response });
      } catch (err) {
        if (outputBody) {
          outputBody.innerHTML = `<p class="font-body text-body-md text-light-error">${escapeHtml(err.message)}</p>`;
        }
      } finally {
        if (btnLabel) btnLabel.textContent = prevBtnText;
        runTechniqueBtn.removeAttribute('disabled');
      }
    });
  }

  // =========================================================
  // GE / EN LANGUAGE SWITCHER
  // =========================================================
  function applyLanguage(lang) {
    state.lang = lang;
    const dict = i18n[lang];

    document.querySelectorAll('[data-lang-btn]').forEach((btn) => {
      const active = btn.dataset.langBtn === lang;
      btn.className = active
        ? 'px-sm py-xs rounded-full font-label text-label-sm bg-terracotta-tint text-light-on-primary-container transition-colors'
        : 'px-sm py-xs rounded-full font-label text-label-sm text-warm-gray hover:text-charcoal transition-colors';
    });

    document.querySelectorAll('[data-i18n]').forEach((el) => {
      const key = el.dataset.i18n;
      if (dict[key]) el.textContent = dict[key];
    });

    if (chatInput) chatInput.placeholder = dict.chatPlaceholder;
    renderDocuments();
    renderChatList();
    renderQuizQuestion();
    renderAuthUI();
  }

  document.querySelectorAll('[data-lang-btn]').forEach((btn) => {
    btn.addEventListener('click', () => applyLanguage(btn.dataset.langBtn));
  });

  // =========================================================
  // GOOGLE SIGN-IN (OAUTH 2.0)
  // =========================================================
  const googleButtonSvg = `
    <svg width="15" height="15" viewBox="0 0 24 24" aria-hidden="true">
      <path fill="#4285F4" d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"></path>
      <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"></path>
      <path fill="#FBBC05" d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"></path>
      <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"></path>
    </svg>
  `;

  function renderAuthUI() {
    const desktopSlot = document.getElementById('google-auth-desktop');
    const mobileSlot = document.getElementById('google-auth-mobile');
    const dict = i18n[state.lang];

    if (currentUser) {
      const safeName = escapeHtml(currentUser.name || 'Student');
      const safePic = escapeHtml(currentUser.picture || '');
      const avatarHtml = safePic
        ? `<img src="${safePic}" alt="${safeName}" referrerpolicy="no-referrer" class="w-6 h-6 rounded-full border border-warm-border object-cover shrink-0" />`
        : `<span class="w-6 h-6 rounded-full bg-terracotta-tint text-terracotta-deep font-label text-label-sm flex items-center justify-center shrink-0">${safeName.charAt(0).toUpperCase()}</span>`;

      if (desktopSlot) {
        desktopSlot.innerHTML = `
          <div class="inline-flex items-center gap-sm pl-sm pr-md py-xs rounded-md bg-light-surface border border-warm-border warm-card-shadow">
            ${avatarHtml}
            <span class="font-label text-label-md text-charcoal max-w-[140px] truncate">${safeName}</span>
            <button type="button" data-google-signout class="ml-xs pl-sm border-l border-warm-border font-label text-label-sm text-warm-gray hover:text-terracotta-deep transition-colors">
              ${state.lang === 'GE' ? 'გასვლა' : 'Sign out'}
            </button>
          </div>
        `;
      }

      if (mobileSlot) {
        mobileSlot.innerHTML = `
          <button type="button" data-google-signout title="Sign out (${safeName})" class="inline-flex items-center gap-xs px-sm py-xs rounded-md bg-light-surface border border-warm-border text-charcoal font-label text-label-sm warm-card-shadow">
            ${avatarHtml}
            <span>${state.lang === 'GE' ? 'გასვლა' : 'Out'}</span>
          </button>
        `;
      }

      document.querySelectorAll('[data-google-signout]').forEach((btn) => {
        btn.addEventListener('click', () => {
          currentUser = null;
          localStorage.removeItem(AUTH_STORAGE_KEY);
          renderAuthUI();
          startNewChat();
          void loadDocuments();
          void loadChatList();
        });
      });
    } else {
      if (desktopSlot) {
        desktopSlot.innerHTML = `
          <button type="button" id="google-signin-btn-desktop" class="inline-flex items-center gap-sm px-lg py-sm rounded-md bg-light-surface border border-warm-border text-charcoal hover:bg-neutral-tint font-label text-label-md warm-card-shadow transition-colors">
            ${googleButtonSvg}
            <span data-i18n="signInGoogle">${dict.signInGoogle}</span>
          </button>
        `;
      }

      if (mobileSlot) {
        mobileSlot.innerHTML = `
          <button type="button" id="google-signin-btn-mobile" aria-label="Sign in with Google" class="inline-flex items-center gap-xs px-sm py-xs rounded-md bg-light-surface border border-warm-border text-charcoal font-label text-label-sm warm-card-shadow">
            ${googleButtonSvg}
            <span data-i18n="signInShort">${dict.signInShort}</span>
          </button>
        `;
      }

      ['google-signin-btn-desktop', 'google-signin-btn-mobile'].forEach((id) => {
        const btn = document.getElementById(id);
        if (btn) btn.addEventListener('click', triggerGoogleSignIn);
      });
    }
  }

  function triggerGoogleSignIn() {
    if (!googleClientId) {
      alert('GOOGLE_CLIENT_ID was not returned by /auth/config. Check your .env file and restart Uvicorn.');
      return;
    }

    if (!window.google || !window.google.accounts || !window.google.accounts.oauth2) {
      alert('Google Identity library did not load. Check your internet connection or disable ad-blockers for accounts.google.com.');
      return;
    }

    if (!googleTokenClient) {
      googleTokenClient = window.google.accounts.oauth2.initTokenClient({
        client_id: googleClientId,
        scope: 'openid email profile',
        callback: async (tokenResponse) => {
          if (!tokenResponse || !tokenResponse.access_token) return;
          try {
            const res = await fetch('/auth/google', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ access_token: tokenResponse.access_token }),
            });
            const data = await res.json();
            if (!res.ok) {
              alert(data.detail || 'Google Sign-In failed.');
              return;
            }
            currentUser = data;
            localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(data));
            renderAuthUI();
            startNewChat();
            await loadDocuments();
            await loadChatList();
          } catch (err) {
            alert(err.message || 'Could not complete Google Sign-In.');
          }
        },
      });
    }

    googleTokenClient.requestAccessToken({ prompt: 'select_account' });
  }

  async function initGoogleAuth() {
    try {
      const saved = localStorage.getItem(AUTH_STORAGE_KEY);
      if (saved) currentUser = JSON.parse(saved);
    } catch (_) {
      localStorage.removeItem(AUTH_STORAGE_KEY);
    }

    renderAuthUI();
    await loadDocuments();
    await loadChatList();

    try {
      const res = await fetch('/auth/config');
      if (!res.ok) return;
      const data = await res.json();
      googleClientId = data.google_client_id || '';
    } catch (_) {
      googleClientId = '';
    }
  }

  // =========================================================
  // INITIALIZE UI
  // =========================================================
  renderDocuments();
  renderQuizQuestion();
  renderFlashcard();
  void initGoogleAuth();
})();