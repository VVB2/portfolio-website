// Each <section class="app"> in index.html becomes a window. Content lives in the HTML, window behaviour here.
(function () {
  'use strict';
  var $ = function (s, root) { return (root || document).querySelector(s); };
  var $$ = function (s, root) { return Array.from((root || document).querySelectorAll(s)); };
  var root = document.documentElement;
  var desktop = $('#desktop');
  var tasks = $('#tasks');
  var phone = matchMedia('(max-width: 767px), (max-height: 480px)'); // same query as style.css
  var z = 10;
  var opened = 0;

  // Keeps a window reachable: part of its title bar always stays on screen.
  function clampPos(x, y, w, areaW, areaH) {
    var keep = 140, bar = 44;
    return [
      Math.max(keep - w, Math.min(x, areaW - keep)),
      Math.max(0, Math.min(y, areaH - bar))
    ];
  }

  function iconButton(cls, label, icon, onClick) {
    var b = document.createElement('button');
    b.type = 'button';
    b.className = cls;
    b.setAttribute('aria-label', label);
    b.innerHTML = '<svg class="i" aria-hidden="true"><use href="#i-' + icon + '"/></svg>';
    b.addEventListener('click', onClick);
    return b;
  }

  /* Windows */
  function setup(win) {
    var link = $('.icons a[href="#' + win.id + '"]') || $('.icons a[data-pdf]');
    var title = win.id === 'viewer' ? 'Document' : $('.name', link).textContent;
    var bar = document.createElement('div');
    var name = document.createElement('span');
    bar.className = 'titlebar';
    name.className = 'title';
    name.textContent = title;
    bar.append(
      $('.tile', link).cloneNode(true), name,
      iconButton('min', 'Minimise ' + title, 'minus', function () { minimise(win); }),
      iconButton('full', 'Maximise ' + title, 'maximize', function () { toggleMax(win); }),
      iconButton('close', 'Close ' + title, 'x', function () { close(win); })
    );
    win.prepend(bar);
    win.tabIndex = -1;
    win.hidden = true;
    win.setAttribute('aria-label', title);

    var task = document.createElement('button');
    var label = document.createElement('span');
    task.type = 'button';
    task.hidden = true;
    label.className = 'label';
    label.textContent = title;
    task.append($('.tile', link).cloneNode(true), label);
    task.addEventListener('click', function () {
      if (win.classList.contains('active')) minimise(win); else show(win);
    });
    tasks.append(task);
    win.task = task;

    win.addEventListener('pointerdown', function () { activate(win); });
    win.addEventListener('focusin', function () { activate(win); });
    bar.addEventListener('dblclick', function (e) { if (!e.target.closest('button')) toggleMax(win); });
    bar.addEventListener('pointerdown', function (e) {
      if (e.button || phone.matches || win.classList.contains('max') || e.target.closest('button')) return;
      var dx = e.clientX - win.offsetLeft, dy = e.clientY - win.offsetTop;
      bar.setPointerCapture(e.pointerId);
      root.classList.add('dragging');
      function move(ev) { place(win, ev.clientX - dx, ev.clientY - dy); }
      function up() {
        root.classList.remove('dragging');
        bar.removeEventListener('pointermove', move);
        bar.removeEventListener('lostpointercapture', up);
      }
      bar.addEventListener('pointermove', move);
      bar.addEventListener('lostpointercapture', up);
    });
  }

  function place(win, x, y) {
    var p = clampPos(x, y, win.offsetWidth, desktop.clientWidth, desktop.clientHeight);
    win.style.left = p[0] + 'px';
    win.style.top = p[1] + 'px';
  }

  function activate(win) {
    if (win && win.classList.contains('active')) return;
    $$('.app').forEach(function (w) {
      w.classList.toggle('active', w === win);
      w.task.setAttribute('aria-pressed', String(w === win));
    });
    if (win) win.style.zIndex = ++z;
  }

  function activateTop() {
    var top = $$('.app:not([hidden])').sort(function (a, b) { return b.style.zIndex - a.style.zIndex; })[0];
    activate(top);
    (top || $('#start')).focus({ preventScroll: true });
  }

  function show(win, at) {
    win.hidden = false;
    if (win.task.hidden) { // not open yet: size and place it
      var size = win.dataset.size.split('x');
      win.style.width = Math.min(size[0], desktop.clientWidth - 24) + 'px';
      win.style.height = Math.min(size[1], desktop.clientHeight - 24) + 'px';
      if (!at) {
        var step = (opened++ % 5) * 28;
        var roomX = desktop.clientWidth - win.offsetWidth, roomY = desktop.clientHeight - win.offsetHeight;
        at = [Math.min(roomX / 2 + step, roomX - 12), Math.max(12, Math.min(roomY / 2 - 40 + step, roomY - 12))];
      }
      place(win, at[0], at[1]);
      win.task.hidden = false;
      win.classList.add('opening');
      win.addEventListener('animationend', function () { win.classList.remove('opening'); }, { once: true });
    }
    activate(win);
    (win.id === 'terminal' ? $('#cmd') : win).focus({ preventScroll: true });
  }

  function minimise(win) {
    win.hidden = true;
    activateTop();
  }

  function close(win) {
    win.task.hidden = true;
    if (win.classList.contains('max')) toggleMax(win);
    if (win.id === 'viewer') $('#pdf').removeAttribute('src');
    history.replaceState(null, '', location.pathname + location.search);
    minimise(win);
  }

  function toggleMax(win) {
    if (phone.matches) return;
    var on = win.classList.toggle('max');
    $('.full', win).setAttribute('aria-label', (on ? 'Restore ' : 'Maximise ') + $('.title', win).textContent);
  }

  function showDesktop() {
    $$('.app').forEach(function (w) { w.hidden = true; });
    activate(null);
  }

  function open(id) {
    var win = document.getElementById(id);
    if (!win || !win.classList.contains('app') || id === 'viewer') return false;
    show(win);
    // On a phone each app is a history entry, so the system Back gesture returns to the home screen.
    if (location.hash !== '#' + id) history[phone.matches ? 'pushState' : 'replaceState'](null, '', '#' + id);
    return true;
  }

  function openPdf(link) {
    var win = $('#viewer'), title = link.dataset.pdf;
    $('#pdf-open').href = $('#pdf-save').href = $('#pdf').src = link.href;
    $('#pdf').title = title;
    $('.title', win).textContent = $('.label', win.task).textContent = title;
    win.setAttribute('aria-label', title);
    show(win);
  }

  $$('.app').forEach(setup);
  // Clicks inside the PDF frame never reach this page, it only loses focus to the frame.
  addEventListener('blur', function () { if (document.activeElement === $('#pdf')) activate($('#viewer')); });

  document.addEventListener('click', function (e) {
    var link = e.target.closest('a');
    if (!link || e.ctrlKey || e.metaKey || e.shiftKey) return;
    // Phones open PDFs in their own viewer: most mobile browsers cannot show one inside a page.
    if (link.dataset.pdf && !phone.matches) openPdf(link);
    else if (!link.hash || link.pathname !== location.pathname || !open(link.hash.slice(1))) return;
    e.preventDefault();
    $$('[popover]').forEach(function (p) { p.hidePopover(); });
  });
  addEventListener('popstate', function () { if (!open(location.hash.slice(1)) && phone.matches) showDesktop(); });
  addEventListener('resize', function () {
    $$('.app:not([hidden])').forEach(function (w) { place(w, w.offsetLeft, w.offsetTop); });
  });

  /* Experience and Projects */
  $$('.split').forEach(function (win) {
    var buttons = $$('.side button', win);
    function pick(b) {
      buttons.forEach(function (x) {
        if (x === b) x.setAttribute('aria-current', 'true'); else x.removeAttribute('aria-current');
        document.getElementById(x.dataset.panel).classList.toggle('on', x === b);
      });
      $('.body', win).scrollTop = 0;
    }
    buttons.forEach(function (b) { b.addEventListener('click', function () { pick(b); }); });
    pick(buttons[0]);
  });

  /* Taskbar, launcher, right-click menu */
  function labelTheme() { $('#theme').setAttribute('aria-label', 'Switch to ' + (root.dataset.theme === 'dark' ? 'light' : 'dark') + ' theme'); }
  function flipTheme() {
    root.dataset.theme = root.dataset.theme === 'dark' ? 'light' : 'dark';
    try { localStorage.setItem('theme', root.dataset.theme); } catch (e) { /* private mode: lasts for this visit */ }
    labelTheme();
  }
  labelTheme();
  $('#theme').addEventListener('click', flipTheme);
  $('#home').addEventListener('click', showDesktop);

  function tick() {
    $('#clock time').textContent = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit' }).format(new Date());
  }
  tick();
  setInterval(tick, 5000);

  var launcher = $('#launcher'), find = $('input', launcher);
  $('ul', launcher).innerHTML = $('.icons').innerHTML;
  function filter() {
    var q = find.value.trim().toLowerCase(), hits = 0;
    $$('li', launcher).forEach(function (li) {
      var link = $('a', li), app = link.hash && $(link.hash);
      var hit = (link.textContent + ' ' + (app ? app.textContent : '')).toLowerCase().includes(q);
      li.hidden = !hit;
      hits += hit;
    });
    $('.none', launcher).hidden = hits > 0;
  }
  launcher.addEventListener('toggle', function (e) {
    if (e.newState !== 'open') return;
    find.value = '';
    filter();
    if (!phone.matches) find.focus();
  });
  find.addEventListener('input', filter);
  find.addEventListener('keydown', function (e) {
    var first = $('li:not([hidden]) a', launcher);
    if (e.key === 'Enter' && first) first.click();
  });

  var menu = $('#menu');
  desktop.addEventListener('contextmenu', function (e) {
    if (e.target.closest('.app, a') || phone.matches) return;
    e.preventDefault();
    menu.showPopover();
    menu.style.left = Math.min(e.clientX, innerWidth - menu.offsetWidth - 8) + 'px';
    menu.style.top = Math.min(e.clientY, innerHeight - menu.offsetHeight - 8) + 'px';
  });
  menu.addEventListener('click', function (e) {
    if (e.target.dataset.do === 'theme') flipTheme();
    else if (e.target.dataset.do === 'desktop') showDesktop();
    else return;
    menu.hidePopover();
  });

  /* Terminal */
  var out = $('#out'), cmd = $('#cmd'), past = [], at = 0;
  var names = $$('.icons a').map(function (a) { return a.hash ? a.hash.slice(1) : 'resume'; });
  function print(text, strong) {
    var el = document.createElement(strong ? 'b' : 'span');
    el.textContent = text + '\n';
    out.append(el);
  }
  // Text of an app, one line per heading, paragraph or list item.
  function read(id) {
    return $$('h1, h3, p:not(.actions), .panel li, .stack li, .links li, .files li, .posts li, .services li', $('#' + id + ' .body'))
      .filter(function (el) { return !$('.btn', el); })
      .map(function (el) {
        var parts = [], walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
        while (walk.nextNode()) if (walk.currentNode.data.trim()) parts.push(walk.currentNode.data.trim());
        return (/^H/.test(el.tagName) ? '\n' : '  ') + parts.join('  ');
      })
      .filter(function (line, i, all) { return all.indexOf(line) === i; })
      .join('\n').trim();
  }
  var commands = {
    help: function () {
      return ['ls           list apps', 'open <app>   open an app, e.g. open projects', 'cat <app>    print it here, e.g. cat skills',
        'resume       open the resume', 'contact      email, phone and profiles', 'theme        switch light and dark',
        'play         play Stack Smash, a game about my work', 'clear        clear the screen', 'exit         close the terminal'].join('\n');
    },
    ls: function () { return names.join('  '); },
    open: function (id) {
      if (id === 'resume') return commands.resume();
      return open(id) ? 'Opened ' + id + '.' : 'open: no app called "' + id + '". Type ls to list them.';
    },
    cat: function (id) {
      if (names.includes(id) && id !== 'terminal' && id !== 'resume') return read(id);
      return 'cat: cannot print "' + id + '". Type ls to list the apps.';
    },
    resume: function () { $('.icons a[data-pdf]').click(); return 'Opened the resume.'; },
    contact: function () {
      return $$('#about .links a').map(function (a) { return a.textContent.trim() + (a.protocol === 'https:' ? '  ' + a.href : ''); }).join('\n');
    },
    play: function () { open('game'); return 'Opened Stack Smash.'; },
    whoami: function () { return 'guest, reading about Vinod Bhat, software engineer in Mumbai'; },
    theme: function () { flipTheme(); return 'Theme is now ' + root.dataset.theme + '.'; },
    clear: function () { out.textContent = ''; },
    exit: function () { close($('#terminal')); }
  };
  print('Type help to see the commands.');
  $('#prompt').addEventListener('submit', function (e) {
    e.preventDefault();
    var line = cmd.value.trim(), parts = line.toLowerCase().split(/\s+/);
    cmd.value = '';
    print('guest@vinod:~$ ' + line, true);
    if (!line) return;
    past.push(line);
    at = past.length;
    var known = Object.prototype.hasOwnProperty.call(commands, parts[0]);
    var reply = known ? commands[parts[0]](parts[1] || '') : parts[0] + ': command not found. Type help to see the commands.';
    if (reply) print(reply);
    cmd.scrollIntoView({ block: 'nearest' });
  });
  cmd.addEventListener('keydown', function (e) {
    if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return;
    e.preventDefault();
    at = Math.max(0, Math.min(past.length, at + (e.key === 'ArrowUp' ? -1 : 1)));
    cmd.value = past[at] || '';
  });
  $('#terminal .body').addEventListener('click', function () { if (!String(getSelection())) cmd.focus(); });

  /* Blog: the HTML holds the known posts. Replace them when the feed answers, keep them when it does not. */
  fetch('https://api.rss2json.com/v1/api.json?rss_url=https://medium.com/feed/@vinodvamanbhat')
    .then(function (r) { return r.json(); })
    .then(function (feed) {
      var items = (feed.items || []).filter(function (p) { return /^https:\/\/medium\.com\//.test(p.link); });
      if (!items.length) return;
      $('.posts').replaceChildren.apply($('.posts'), items.map(function (p) {
        var li = document.createElement('li'), a = document.createElement('a');
        var title = document.createElement('span'), time = document.createElement('time');
        a.href = p.link.split('?')[0];
        a.target = '_blank';
        a.rel = 'noopener';
        title.textContent = new DOMParser().parseFromString(p.title, 'text/html').body.textContent; // decodes entities
        time.dateTime = p.pubDate.slice(0, 10);
        time.textContent = new Date(time.dateTime).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }).replace('Sept', 'Sep');
        a.append(title, time);
        li.append(a);
        return li;
      }));
    })
    .catch(function () { /* offline or rate limited: the posts in the HTML stay */ });

  /* Start */
  if (!open(location.hash.slice(1)) && !phone.matches) {
    if (desktop.clientWidth >= 1200) {
      show($('#experience'), [Math.min(588, desktop.clientWidth - 852), Math.max(12, Math.min(150, desktop.clientHeight - 602))]);
      show($('#about'), [130, Math.max(12, Math.min(48, desktop.clientHeight - 602))]);
    } else {
      show($('#about'));
    }
    document.activeElement.blur();
  }

  // Self-check: open index.html?test and read the console.
  if (location.search === '?test') {
    console.assert(String(clampPos(50, 60, 500, 1000, 800)) === '50,60', 'inside stays put');
    console.assert(String(clampPos(-900, -50, 500, 1000, 800)) === '-360,0', 'left and top clamp');
    console.assert(String(clampPos(5000, 5000, 500, 1000, 800)) === '860,756', 'right and bottom clamp');
    $$('.icons a[href^="#"]').forEach(function (a) { console.assert($(a.hash + '.app'), 'no window for ' + a.hash); });
    $$('.side button').forEach(function (b) { console.assert(document.getElementById(b.dataset.panel), 'no panel ' + b.dataset.panel); });
    ['about', 'experience', 'blog'].forEach(function (id) { console.assert(read(id).length > 100, 'cat ' + id); });
    console.log('self-check done');
  }
})();
