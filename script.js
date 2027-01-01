/**
 * Yogesh Yadav (heyogeshcode) — Personal Portfolio
 * Lightweight vanilla interactions: typewriter, scroll states, reveal,
 * interactive terminal, distro explorer, copy actions, and mobile navigation.
 */

(function () {
    'use strict';

    const root = document.documentElement;
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const canHover = window.matchMedia('(hover: hover) and (pointer: fine)').matches;

    const $ = (selector, scope) => (scope || document).querySelector(selector);
    const $$ = (selector, scope) => Array.from((scope || document).querySelectorAll(selector));

    /* -------------------------------------------------------------------------- */
    /* Clipboard                                                                  */
    /* -------------------------------------------------------------------------- */

    function legacyCopy(text) {
        return new Promise(function (resolve, reject) {
            const textarea = document.createElement('textarea');
            textarea.value = text;
            textarea.setAttribute('readonly', '');
            textarea.style.position = 'fixed';
            textarea.style.top = '-1000px';
            textarea.style.opacity = '0';
            document.body.appendChild(textarea);
            textarea.select();

            try {
                const ok = document.execCommand('copy');
                document.body.removeChild(textarea);
                if (ok) {
                    resolve();
                } else {
                    reject(new Error('Copy command was rejected.'));
                }
            } catch (error) {
                document.body.removeChild(textarea);
                reject(error);
            }
        });
    }

    function copyText(text) {
        if (navigator.clipboard && window.isSecureContext) {
            return navigator.clipboard.writeText(text).catch(function () {
                return legacyCopy(text);
            });
        }
        return legacyCopy(text);
    }

    /* -------------------------------------------------------------------------- */
    /* Header, scroll progress, back-to-top, active nav link                      */
    /* -------------------------------------------------------------------------- */

    const header = document.getElementById('siteHeader');
    const progressBar = document.getElementById('scrollProgress');
    const backToTop = document.getElementById('backToTop');
    const scrollRing = document.getElementById('scrollRing');
    const navToggle = document.getElementById('navToggle');
    const navLinks = document.getElementById('navLinks');
    const navBackdrop = document.getElementById('navBackdrop');
    const sections = $$('main section[id]');
    const navSectionLinks = $$('.nav-link[href^="#"]', navLinks || document);
    const RING_CIRCUMFERENCE = 2 * Math.PI * 24;

    let lastScrollY = window.scrollY;
    let scrollTicking = false;

    function updateScrollState() {
        const y = Math.max(window.scrollY, 0);
        const docHeight = Math.max(document.documentElement.scrollHeight - window.innerHeight, 1);
        const progress = Math.min(Math.max(y / docHeight, 0), 1);

        if (progressBar) {
            progressBar.style.transform = 'scaleX(' + progress.toFixed(4) + ')';
        }

        if (backToTop) {
            backToTop.classList.toggle('is-visible', y > 480);
        }

        if (scrollRing) {
            scrollRing.style.strokeDashoffset = (RING_CIRCUMFERENCE * (1 - progress)).toFixed(2);
        }

        if (header) {
            const menuOpen = navLinks && navLinks.classList.contains('is-open');
            const focusInHeader = header.contains(document.activeElement);
            const shouldHide = !menuOpen && !focusInHeader && y > lastScrollY + 2 && y > 220;
            const shouldShow = y < lastScrollY - 2 || y <= 220;

            header.classList.toggle('is-scrolled', y > 16);
            if (shouldHide) {
                header.classList.add('is-hidden');
            } else if (shouldShow || menuOpen) {
                header.classList.remove('is-hidden');
            }
        }

        if (navSectionLinks.length) {
            const marker = y + (header ? header.offsetHeight : 80) + 140;
            let currentId = '';

            sections.forEach(function (section) {
                if (marker >= section.offsetTop) {
                    currentId = section.id;
                }
            });

            navSectionLinks.forEach(function (link) {
                link.classList.toggle('is-active', link.getAttribute('href') === '#' + currentId);
            });
        }

        lastScrollY = y;
        scrollTicking = false;
    }

    function requestScrollUpdate() {
        if (!scrollTicking) {
            scrollTicking = true;
            window.requestAnimationFrame(updateScrollState);
        }
    }

    window.addEventListener('scroll', requestScrollUpdate, { passive: true });
    window.addEventListener('resize', requestScrollUpdate);

    if (header) {
        header.addEventListener('focusin', function () {
            header.classList.remove('is-hidden');
        });
    }

    if (navToggle && navLinks) {
        window.addEventListener('load', requestScrollUpdate);
    }

    if (backToTop) {
        backToTop.addEventListener('click', function () {
            window.scrollTo({
                top: 0,
                behavior: reduceMotion.matches ? 'auto' : 'smooth'
            });
        });
    }

    /* -------------------------------------------------------------------------- */
    /* Mobile navigation                                                          */
    /* -------------------------------------------------------------------------- */

    function setMenu(open) {
        if (!navToggle || !navLinks) return;

        navLinks.classList.toggle('is-open', open);
        navToggle.classList.toggle('is-open', open);
        if (navBackdrop) navBackdrop.classList.toggle('is-open', open);
        document.body.classList.toggle('menu-open', open);
        navToggle.setAttribute('aria-expanded', String(open));
        navToggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');

        if (open && header) {
            header.classList.remove('is-hidden');
        }
    }

    if (navToggle && navLinks) {
        navToggle.addEventListener('click', function (event) {
            event.stopPropagation();
            setMenu(!navLinks.classList.contains('is-open'));
        });

        if (navBackdrop) {
            navBackdrop.addEventListener('click', function () {
                setMenu(false);
            });
        }

        $$('a', navLinks).forEach(function (link) {
            link.addEventListener('click', function () {
                setMenu(false);
            });
        });

        document.addEventListener('keydown', function (event) {
            if (event.key === 'Escape' && navLinks.classList.contains('is-open')) {
                setMenu(false);
                navToggle.focus();
            }
        });

        document.addEventListener('click', function (event) {
            if (!navLinks.classList.contains('is-open')) return;
            if (!navLinks.contains(event.target) && !navToggle.contains(event.target)) {
                setMenu(false);
            }
        });

        window.addEventListener('resize', function () {
            if (window.innerWidth > 900 && navLinks.classList.contains('is-open')) {
                setMenu(false);
            }
        });
    }

    /* -------------------------------------------------------------------------- */
    /* Hero typewriter                                                            */
    /* -------------------------------------------------------------------------- */

    function initTypewriter() {
        const element = document.getElementById('typewriterText');
        if (!element) return;

        const phrases = [
            'Student & technology enthusiast.',
            'Poking systems until they make sense.',
            'Distro-hopping across Linux kernels.',
            'Building bots & utilities in Python.',
            'AI workflows & Claude Code CLI.',
            'Breaking things to understand them.',
            'Build it. Break it. Understand it.'
        ];

        let phraseIndex = 0;
        let charIndex = phrases[0].length;
        let deleting = true;
        let timer = null;

        function stop() {
            if (timer) {
                window.clearTimeout(timer);
                timer = null;
            }
        }

        function tick() {
            const phrase = phrases[phraseIndex];

            if (deleting) {
                if (charIndex > 0) {
                    charIndex -= 1;
                    element.textContent = phrase.slice(0, charIndex);
                    timer = window.setTimeout(tick, 22 + Math.random() * 10);
                } else {
                    deleting = false;
                    phraseIndex = (phraseIndex + 1) % phrases.length;
                    charIndex = 0;
                    timer = window.setTimeout(tick, 300);
                }
                return;
            }

            const nextPhrase = phrases[phraseIndex];
            if (charIndex < nextPhrase.length) {
                charIndex += 1;
                element.textContent = nextPhrase.slice(0, charIndex);
                const character = nextPhrase.charAt(charIndex - 1);
                const punctuationPause = /[.,&]/.test(character) ? 90 : 0;
                timer = window.setTimeout(tick, 42 + Math.random() * 22 + punctuationPause);
            } else {
                deleting = true;
                timer = window.setTimeout(tick, 2100);
            }
        }

        function start() {
            stop();
            if (reduceMotion.matches) {
                element.textContent = phrases[0];
                return;
            }
            phraseIndex = 0;
            charIndex = phrases[0].length;
            deleting = true;
            element.textContent = phrases[0];
            timer = window.setTimeout(tick, 2400);
        }

        start();

        if (reduceMotion.addEventListener) {
            reduceMotion.addEventListener('change', start);
        } else if (reduceMotion.addListener) {
            reduceMotion.addListener(start);
        }
    }

    /* -------------------------------------------------------------------------- */
    /* Scroll reveal                                                              */
    /* -------------------------------------------------------------------------- */

    function initReveal() {
        const items = $$('.reveal');
        if (!items.length) return;

        if (reduceMotion.matches || !('IntersectionObserver' in window)) {
            items.forEach(function (item) {
                item.classList.add('is-visible');
            });
            return;
        }

        const observer = new IntersectionObserver(function (entries, obs) {
            entries.forEach(function (entry) {
                if (!entry.isIntersecting) return;
                entry.target.classList.add('is-visible');
                obs.unobserve(entry.target);
            });
        }, {
            root: null,
            rootMargin: '0px 0px -7% 0px',
            threshold: 0.1
        });

        items.forEach(function (item) {
            observer.observe(item);
        });

        if (reduceMotion.addEventListener) {
            reduceMotion.addEventListener('change', function (event) {
                if (!event.matches) return;
                items.forEach(function (item) {
                    item.classList.add('is-visible');
                });
            });
        }
    }

    /* -------------------------------------------------------------------------- */
    /* Portrait tilt                                                              */
    /* -------------------------------------------------------------------------- */

    function initTilt() {
        const wrap = $('[data-tilt]');
        if (!wrap || !canHover) return;

        const card = $('.portrait-card', wrap);
        if (!card) return;

        wrap.addEventListener('pointermove', function (event) {
            if (reduceMotion.matches) return;
            const rect = wrap.getBoundingClientRect();
            const px = (event.clientX - rect.left) / rect.width - 0.5;
            const py = (event.clientY - rect.top) / rect.height - 0.5;
            card.style.setProperty('--tilt-y', (px * 7).toFixed(2) + 'deg');
            card.style.setProperty('--tilt-x', (-py * 7).toFixed(2) + 'deg');
        });

        wrap.addEventListener('pointerleave', function () {
            card.style.setProperty('--tilt-x', '0deg');
            card.style.setProperty('--tilt-y', '0deg');
        });
    }

    /* -------------------------------------------------------------------------- */
    /* Hero status ping                                                           */
    /* -------------------------------------------------------------------------- */

    function initStatusPing() {
        const ping = document.getElementById('statusPing');
        if (!ping || reduceMotion.matches) return;

        window.setInterval(function () {
            ping.textContent = String(18 + Math.floor(Math.random() * 14));
        }, 3000);
    }

    /* -------------------------------------------------------------------------- */
    /* Interactive terminal                                                       */
    /* -------------------------------------------------------------------------- */

    const TERMINAL_PROMPT = 'heyogesh@arch:~$';

    const TERMINAL_COMMANDS = {
        'whoami': 'Student, technology enthusiast, and professional problem creator.',
        'cat philosophy.txt': '"Build it. Break it. Understand it."',
        'philosophy': '"Build it. Break it. Understand it."',
        'sudo rm -rf /social-life': '[sudo] password for heyogesh: **********\nDone. More time allocated for Linux, Python & system experimentation.',
        'distros': 'Explored: Arch Linux, Ubuntu, Fedora, Debian, Kali Linux, Manjaro, openSUSE, Linux Mint, Pop!_OS, EndeavourOS.',
        'stack': 'Core Tools: Python, Linux, Docker, Git, GitHub, AI/LLMs, OpenAI Codex, Claude Code CLI, Terminal & Bash, Networking.',
        'uname -a': 'Linux arch-heyogesh 6.14.0-zen #1 SMP PREEMPT_DYNAMIC x86_64 GNU/Linux',
        'uptime': 'up 42 days, 13:37, 1 user, load average: 0.12, 0.08, 0.04 (Curiosity: 100%)',
        'neofetch': 'OS: Arch Linux x86_64\nHost: Personal Machine\nKernel: 6.14.0-zen\nUptime: 42d 13h 37m\nPackages: 1337 (pacman)\nShell: zsh 5.9\nTerminal: kitty\nMemory: 99% allocated to experiments',
        'help': 'Available commands: whoami, philosophy, distros, stack, neofetch, uname -a, uptime, clear, help'
    };

    function resolveTerminalCommand(raw) {
        const trimmed = raw.trim();
        const lower = trimmed.toLowerCase();

        if (Object.prototype.hasOwnProperty.call(TERMINAL_COMMANDS, lower)) {
            return TERMINAL_COMMANDS[lower];
        }
        if (lower.indexOf('whoami') !== -1) return TERMINAL_COMMANDS['whoami'];
        if (lower.indexOf('philosophy') !== -1) return TERMINAL_COMMANDS['philosophy'];
        if (lower.indexOf('distro') !== -1) return TERMINAL_COMMANDS['distros'];
        if (lower.indexOf('neofetch') !== -1) return TERMINAL_COMMANDS['neofetch'];
        if (lower.indexOf('stack') !== -1) return TERMINAL_COMMANDS['stack'];
        if (lower.indexOf('uptime') !== -1) return TERMINAL_COMMANDS['uptime'];
        if (lower.indexOf('uname') !== -1) return TERMINAL_COMMANDS['uname -a'];
        if (lower.indexOf('rm -rf') !== -1) return TERMINAL_COMMANDS['sudo rm -rf /social-life'];
        if (lower === 'clear') return '';
        return 'zsh: command not found: ' + trimmed + ". Type 'help' for available commands.";
    }

    function initTerminal() {
        const terminalBody = document.getElementById('terminalBody');
        const historyElement = document.getElementById('terminalHistory');
        const input = document.getElementById('terminalInput');
        const copyButton = document.getElementById('terminalCopyBtn');

        if (!terminalBody || !historyElement || !input) return;

        const history = [
            {
                cmd: 'whoami',
                output: TERMINAL_COMMANDS['whoami'],
                isDim: false
            },
            {
                cmd: 'cat philosophy.txt',
                output: TERMINAL_COMMANDS['cat philosophy.txt'],
                isDim: false
            },
            {
                cmd: 'sudo rm -rf /social-life',
                output: TERMINAL_COMMANDS['sudo rm -rf /social-life'],
                isDim: true
            }
        ];

        let historyIndex = -1;
        let copiedTimer = null;

        function scrollToBottom() {
            terminalBody.scrollTop = terminalBody.scrollHeight;
        }

        function buildEntry(item, animate) {
            const entry = document.createElement('div');
            entry.className = 'terminal-entry' + (animate ? ' is-new' : '');

            const line = document.createElement('div');
            line.className = 'terminal-line';

            const prompt = document.createElement('span');
            prompt.className = 't-prompt';
            prompt.textContent = TERMINAL_PROMPT;

            const command = document.createElement('span');
            command.className = 't-cmd';
            command.textContent = item.cmd;

            line.appendChild(prompt);
            line.appendChild(command);

            const output = document.createElement('div');
            output.className = 't-output' + (item.isDim ? ' t-dim' : '');
            output.textContent = item.output;

            entry.appendChild(line);
            entry.appendChild(output);
            return entry;
        }

        function execute(rawCommand) {
            const trimmed = rawCommand.trim();
            if (!trimmed) return;

            const lower = trimmed.toLowerCase();
            if (lower === 'clear') {
                history.length = 0;
                historyElement.replaceChildren();
                input.value = '';
                historyIndex = -1;
                return;
            }

            const item = {
                cmd: trimmed,
                output: resolveTerminalCommand(trimmed),
                isDim: lower.indexOf('sudo') !== -1
            };

            history.push(item);
            historyElement.appendChild(buildEntry(item, true));
            input.value = '';
            historyIndex = -1;
            scrollToBottom();
        }

        function showCopyState(label, copied) {
            if (!copyButton) return;
            const text = $('.copy-text', copyButton);
            copyButton.classList.toggle('is-copied', copied);
            if (text) text.textContent = label;
            if (copiedTimer) window.clearTimeout(copiedTimer);
            copiedTimer = window.setTimeout(function () {
                copyButton.classList.remove('is-copied');
                if (text) text.textContent = 'Copy';
            }, 2000);
        }

        input.addEventListener('keydown', function (event) {
            if (event.key === 'Enter') {
                event.preventDefault();
                execute(input.value);
                return;
            }

            if (event.key === 'ArrowUp') {
                event.preventDefault();
                if (!history.length) return;
                historyIndex = historyIndex === -1 ? history.length - 1 : Math.max(0, historyIndex - 1);
                input.value = history[historyIndex].cmd;
                const length = input.value.length;
                window.setTimeout(function () {
                    input.setSelectionRange(length, length);
                }, 0);
                return;
            }

            if (event.key === 'ArrowDown') {
                event.preventDefault();
                if (historyIndex === -1) return;
                if (historyIndex < history.length - 1) {
                    historyIndex += 1;
                    input.value = history[historyIndex].cmd;
                } else {
                    historyIndex = -1;
                    input.value = '';
                }
            }
        });

        terminalBody.addEventListener('click', function (event) {
            if (event.target === input) return;
            const selection = window.getSelection ? window.getSelection().toString() : '';
            if (selection) return;
            input.focus({ preventScroll: true });
        });

        $$('.terminal-quick-btn').forEach(function (button) {
            button.addEventListener('click', function () {
                execute(button.getAttribute('data-command') || '');
            });
        });

        if (copyButton) {
            copyButton.addEventListener('click', function () {
                if (!history.length) {
                    showCopyState('Nothing here', false);
                    return;
                }

                const transcript = history.map(function (item) {
                    return TERMINAL_PROMPT + ' ' + item.cmd + '\n' + item.output;
                }).join('\n\n');

                copyText(transcript).then(function () {
                    showCopyState('Copied!', true);
                }).catch(function () {
                    showCopyState('Copy failed', false);
                });
            });
        }
    }

    /* -------------------------------------------------------------------------- */
    /* Distro explorer                                                            */
    /* -------------------------------------------------------------------------- */

    const DISTROS = {
        'Arch Linux': {
            category: 'Arch / Rolling',
            kernel: 'Zen / Hardened',
            pkg: 'pacman + yay (AUR)',
            note: 'BTW, I used it. Mastered the manual install, partitioned drives by hand, broke the bootloader twice, and loved every minute.'
        },
        'Ubuntu': {
            category: 'Debian Based',
            kernel: 'Generic Linux',
            pkg: 'apt / snap',
            note: 'The gateway drug to Linux. Reliable workhorse for spinning up test servers and quick containers.'
        },
        'Fedora': {
            category: 'RedHat / RPM',
            kernel: 'Latest Vanilla Linux',
            pkg: 'dnf',
            note: 'Bleeding-edge upstream GNOME and pristine Wayland integration. Excellent engineering playground.'
        },
        'Debian': {
            category: 'Debian Based',
            kernel: 'LTS Stable',
            pkg: 'apt',
            note: 'Unshakable rock-solid stability. When you need a system that simply never dies, Debian is the default.'
        },
        'Kali Linux': {
            category: 'Security & Forensics',
            kernel: 'Custom Penetration Kernel',
            pkg: 'apt',
            note: 'Security diagnostics and networking tools exploration. Learning defense by understanding how attacks operate.'
        },
        'Manjaro': {
            category: 'Arch / Rolling',
            kernel: 'Manjaro Curated',
            pkg: 'pamac / pacman',
            note: 'Arch foundation with curated package updates and out-of-the-box hardware detection drivers.'
        },
        'openSUSE': {
            category: 'RedHat / RPM',
            kernel: 'Tumbleweed Rolling',
            pkg: 'zypper + YaST',
            note: 'YaST system control center and automated Btrfs snapshots. High respect for its administrative polish.'
        },
        'Linux Mint': {
            category: 'Debian Based',
            kernel: 'Mint Ubuntu LTS',
            pkg: 'apt',
            note: 'Comfortable, zero-fuss desktop experience. The standard recommendation when introducing newcomers.'
        },
        'Pop!_OS': {
            category: 'Debian Based',
            kernel: 'System76 Tuned',
            pkg: 'apt / flatpak',
            note: 'Auto-tiling COSMIC window management and seamless hybrid GPU switching for dev workloads.'
        },
        'EndeavourOS': {
            category: 'Arch / Rolling',
            kernel: 'Arch Linux Stock',
            pkg: 'pacman / yay',
            note: 'Pure Arch with a clean Calamares installer, terminal welcome app, and a warm, helpful community.'
        }
    };

    function initDistroExplorer() {
        const inspector = document.getElementById('distroInspector');
        const chips = $$('.distro-badge[data-distro]');
        const filterButtons = $$('.filter-btn[data-filter]');
        if (!inspector || !chips.length) return;

        const defaultInspector = inspector.innerHTML;
        const icons = {};
        let activeFilter = 'All';
        let selectedDistro = null;
        let lastSelectedChip = null;

        chips.forEach(function (chip) {
            const name = chip.getAttribute('data-distro');
            const icon = $('svg', chip);
            if (name && icon) icons[name] = icon.outerHTML;
        });

        function updateChipStates() {
            chips.forEach(function (chip) {
                const isSelected = chip.getAttribute('data-distro') === selectedDistro;
                chip.classList.toggle('is-selected', isSelected);
                chip.setAttribute('aria-pressed', String(isSelected));
            });
        }

        function slugify(name) {
            return name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
        }

        function resetInspector() {
            inspector.classList.remove('has-selection', 'is-switching');
            inspector.innerHTML = defaultInspector;
        }

        function renderInspector(name) {
            const distro = DISTROS[name];
            if (!distro) return;

            inspector.classList.add('has-selection');
            inspector.innerHTML =
                '<div class="inspector-top">' +
                    '<div class="inspector-heading">' +
                        '<span class="inspector-icon" aria-hidden="true">' + (icons[name] || '') + '</span>' +
                        '<div>' +
                            '<span class="inspector-eyebrow">&gt; ' + slugify(name) + '</span>' +
                            '<h4 class="inspector-name">' + name + '</h4>' +
                        '</div>' +
                    '</div>' +
                    '<button class="inspector-close" type="button" aria-label="Close ' + name + ' details">' +
                        '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>' +
                    '</button>' +
                '</div>' +
                '<span class="inspector-category">' + distro.category + '</span>' +
                '<p class="inspector-note">' + distro.note + '</p>' +
                '<div class="inspector-meta">' +
                    '<div><span>Package manager</span><strong>' + distro.pkg + '</strong></div>' +
                    '<div><span>Kernel flavor</span><strong>' + distro.kernel + '</strong></div>' +
                '</div>';

            inspector.classList.remove('is-switching');
            void inspector.offsetWidth;
            inspector.classList.add('is-switching');

            const closeButton = $('.inspector-close', inspector);
            if (closeButton) {
                closeButton.addEventListener('click', function () {
                    clearSelection(true);
                });
            }
        }

        function clearSelection(returnFocus) {
            selectedDistro = null;
            updateChipStates();
            resetInspector();
            if (returnFocus && lastSelectedChip) {
                lastSelectedChip.focus();
            }
        }

        chips.forEach(function (chip) {
            chip.addEventListener('click', function () {
                const name = chip.getAttribute('data-distro');
                if (!name || !DISTROS[name]) return;

                if (selectedDistro === name) {
                    clearSelection(false);
                    return;
                }

                selectedDistro = name;
                lastSelectedChip = chip;
                updateChipStates();
                renderInspector(name);
            });
        });

        filterButtons.forEach(function (button) {
            button.addEventListener('click', function () {
                const filter = button.getAttribute('data-filter') || 'All';
                activeFilter = filter;

                filterButtons.forEach(function (item) {
                    const isActive = item === button;
                    item.classList.toggle('is-active', isActive);
                    item.setAttribute('aria-pressed', String(isActive));
                });

                chips.forEach(function (chip) {
                    const name = chip.getAttribute('data-distro');
                    const category = name && DISTROS[name] ? DISTROS[name].category : '';
                    chip.hidden = !(filter === 'All' || category === filter);
                });

                if (selectedDistro && filter !== 'All' && DISTROS[selectedDistro].category !== filter) {
                    clearSelection(false);
                }
            });
        });
    }

    /* -------------------------------------------------------------------------- */
    /* Quote copy                                                                 */
    /* -------------------------------------------------------------------------- */

    function initQuoteCopy() {
        const quoteCard = document.getElementById('quoteCard');
        const label = document.getElementById('quoteCopyLabel');
        if (!quoteCard || !label) return;

        const quote = 'Build it. Break it. Understand it.';
        let resetTimer = null;

        quoteCard.addEventListener('click', function () {
            copyText(quote).then(function () {
                quoteCard.classList.add('is-copied');
                label.textContent = 'copied!';
                if (resetTimer) window.clearTimeout(resetTimer);
                resetTimer = window.setTimeout(function () {
                    quoteCard.classList.remove('is-copied');
                    label.textContent = 'click to copy';
                }, 2200);
            }).catch(function () {
                label.textContent = 'copy failed';
                if (resetTimer) window.clearTimeout(resetTimer);
                resetTimer = window.setTimeout(function () {
                    label.textContent = 'click to copy';
                }, 2200);
            });
        });
    }

    /* -------------------------------------------------------------------------- */
    /* Initialize                                                                 */
    /* -------------------------------------------------------------------------- */

    initTypewriter();
    initReveal();
    initTilt();
    initStatusPing();
    initTerminal();
    initDistroExplorer();
    initQuoteCopy();

    updateScrollState();
})();
